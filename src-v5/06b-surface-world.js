// ============================================================================
// 06b-surface-world.js — 3D Open-World Planetary Surface Scene & Controller
// v5.2: anisotropic geological heightfields (Valles Marineris chasm, Olympus
// Mons shield & basal scarp, thrust-fault cliffs, alpine ridges, Tombaugh
// heart glacier), brightened planetary daylight/lighting, effortless walk-up
// auto-discovery (zero Resonance Lock mini-game), and tap-to-walk/drive beacon.
// ============================================================================
const SCAN_RANGE = 10.5;
const SCAN_TIME = 0.0; // legacy constant kept for compatibility
const _SW_POS = new THREE.Vector3();
const _SW_VEL = new THREE.Vector3();

// ============================================================================
// SurfaceFootprintPool — Fixed 36-slot pooled InstancedMesh boot-print ring
// buffer (ZERO per-step allocation, ZERO WebGL leaks, disposed cleanly on exit)
// ============================================================================
class SurfaceFootprintPool {
  constructor(opts = {}) {
    const max = opts.max || 36;
    this.max = max;
    this.lifetime = opts.lifetime || 42;
    this._cursor = 0;
    this._seqCount = 0;
    this._side = 1;
    this._born = new Float32Array(max).fill(-1e5);
    this._seq = new Float32Array(max).fill(-1e5);
    this._alphas = new Float32Array(max);
    this._vN = new THREE.Vector3();
    this._vF = new THREE.Vector3();
    this._vX = new THREE.Vector3();
    this._mat = new THREE.Matrix4();

    const geo = new THREE.PlaneGeometry(0.28, 0.44);
    geo.rotateX(-Math.PI / 2);
    this._alphaAttr = new THREE.InstancedBufferAttribute(this._alphas, 1);
    geo.setAttribute('aAlpha', this._alphaAttr);

    this._shader = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      uniforms: {
        uColor: { value: new THREE.Color(opts.color ?? 0x2c2a2e) },
        uOpacity: { value: opts.opacity ?? 0.36 }
      },
      vertexShader: `
        attribute float aAlpha;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          if (vAlpha < 0.006) discard;
          // Crisp, subtle oval boot-sole & heel impression with horizontal tread ribs
          vec2 p = vUv * 2.0 - 1.0;
          // Slight waist pinch between forefoot (p.y > 0) and heel (p.y < -0.18)
          float wy = (p.y + 0.18) / 0.24;
          float pinch = 1.0 - 0.16 * exp(-(wy * wy));
          float rx = p.x / (0.78 * pinch);
          float ry = p.y / 0.90;
          float d = sqrt(rx * rx + ry * ry);
          float sole = smoothstep(1.0, 0.70, d);
          if (sole < 0.01) discard;
          // Subtle recessed heel gap + 5 tactile Apollo-style boot tread bars
          float hy = (p.y + 0.24) / 0.075;
          float heelGap = 1.0 - 0.55 * exp(-(hy * hy));
          float ribs = 0.72 + 0.28 * smoothstep(-0.2, 0.55, sin(p.y * 22.0));
          float rimShadow = 0.80 + 0.20 * smoothstep(0.35, 0.92, d);
          float a = sole * heelGap * ribs * vAlpha * uOpacity;
          if (a < 0.008) discard;
          gl_FragColor = vec4(uColor * rimShadow, a);
        }
      `
    });

    this.mesh = new THREE.InstancedMesh(geo, this._shader, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this._mat.makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this._mat);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.root = this.mesh;
    this._disposed = false;
  }

  stamp(x, z, yaw, surfaceOrFn, t, side = null) {
    if (this._disposed) return;
    const s = side != null ? side : (this._side = -this._side);
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const fx = x + s * 0.17 * cy;
    const fz = z - s * 0.17 * sy;
    const hC = surfaceOrFn
      ? (typeof surfaceOrFn === 'function' ? surfaceOrFn(fx, fz) : surfaceOrFn.getHeight(fx, fz))
      : 0;
    const hX = surfaceOrFn
      ? (typeof surfaceOrFn === 'function' ? surfaceOrFn(fx + 0.18, fz) : surfaceOrFn.getHeight(fx + 0.18, fz))
      : hC;
    const hZ = surfaceOrFn
      ? (typeof surfaceOrFn === 'function' ? surfaceOrFn(fx, fz + 0.18) : surfaceOrFn.getHeight(fx, fz + 0.18))
      : hC;

    this._vN.set(hC - hX, 0.18, hC - hZ).normalize();
    this._vF.set(sy, 0, cy).addScaledVector(this._vN, -(sy * this._vN.x + cy * this._vN.z));
    if (this._vF.lengthSq() < 1e-5) this._vF.set(0, 0, 1);
    else this._vF.normalize();
    this._vX.crossVectors(this._vN, this._vF).normalize();

    this._mat.makeBasis(this._vX, this._vN, this._vF).setPosition(fx, hC + 0.042, fz);
    const idx = this._cursor;
    this._cursor = (this._cursor + 1) % this.max;
    this._seqCount += 1;
    this._born[idx] = t;
    this._seq[idx] = this._seqCount;
    this._alphas[idx] = 1.0;
    this.mesh.setMatrixAt(idx, this._mat);
    this.mesh.instanceMatrix.needsUpdate = true;
    this._alphaAttr.needsUpdate = true;
  }

  update(t) {
    if (this._disposed) return;
    let dirty = false;
    const curSeq = this._seqCount;
    const max = this.max;
    const fadeTail = 10;
    for (let i = 0; i < max; i++) {
      const age = t - this._born[i];
      let next = 0;
      if (age >= 0 && age < this.lifetime) {
        const timeK = clamp(1 - Math.max(0, age / this.lifetime - 0.55) / 0.45, 0, 1);
        const ringAge = curSeq - this._seq[i];
        const ringK = ringAge <= (max - fadeTail) ? 1.0 : clamp((max - ringAge) / fadeTail, 0, 1);
        next = timeK * ringK;
      }
      if (Math.abs(next - this._alphas[i]) > 0.002) {
        this._alphas[i] = next;
        dirty = true;
      }
    }
    if (dirty) this._alphaAttr.needsUpdate = true;
  }

  clear() {
    if (this._disposed) return;
    this._born.fill(-1e5);
    this._seq.fill(-1e5);
    this._alphas.fill(0);
    this._seqCount = 0;
    this._alphaAttr.needsUpdate = true;
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.mesh.geometry?.dispose?.();
    this._shader?.dispose?.();
    this.mesh.dispose?.();
  }
}

class PlanetSurfaceWorld {
  constructor() {
    this.scene = new THREE.Scene();
    this.active = false;
    this.bodyId = null;
    this.spec = null;
    this.mission = null;

    this.hemi = new THREE.HemisphereLight(0xd8ecff, 0x3b3552, 1.75);
    this.scene.add(this.hemi);
    this.sunL = new THREE.DirectionalLight(0xfff6e0, 2.6);
    this.sunL.position.set(40, 65, 35);
    this.scene.add(this.sunL);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.astronaut = null;
    this.ship = null;
    this.companion = null;
    this.fx = new ParticleSystem(this.scene, 320);

    // Exploration state
    this.pos = new THREE.Vector3(0, 0, 14);
    this.vel = new THREE.Vector3();
    this.velY = 0;
    this.grounded = true;
    this.airT = 0;          // true airtime since last grounded (coyote + low-G leap tracking)
    this.airX = 0;
    this.airZ = 13;
    this._peakAirH = 0;
    this._coyoteUsed = false;
    this._leapStuntCd = 0;
    this._jetGlideT = 0;
    this._surgeFovW = 0;
    this._toysGeyserMul = 1;
    this._wingGliding = false;
    this._wingMesh = null;
    this._reboundWindowT = 0;
    this._cushionActive = false;
    this._airDashCd = 0;
    this._airDashT = 0;
    this._airDashUsed = false;
    this._baseSunInt = 2.6;
    this._baseHemiInt = 1.75;
    this.jumpBuf = 0;       // buffered jump press
    this.squash = 0;        // landing squash amount
    this.stepT = 0;
    this.camShakeY = 0;
    this.yaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.28;
    this.camDist = 11.5;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.walkTarget = null;
    this.walkTargetOpts = null;
    this.walkBeacon = null;
    this.features = [];     // { def, pos, group, ring, tag, scanned, _arriveCooldown }
    this.samples = [];
    this.samplesTaken = 0;
    this.weatherPts = null;
    this.skyAnims = [];
    this.basePos = new THREE.Vector3(-12, 0, 12);
    this.shipPos = new THREE.Vector3(11, 0, 15);
    this.nearFeature = null;
    this.nearBase = false;
    this.nearShip = false;
    this.scanBeam = null;
    this.scanBeamT = 0;
    this.scan = null;       // Always null (Resonance Lock removed; walk-up auto-discovery active)
    this.onFeatureArrive = null;
    this.onFeatureScanned = null;
    this.shadow = null;
    this.fellT = 0;
  }

  // Gas giants & the Sun: walkable only on the hub, observation decks and
  // bridges. Off-deck there is nothing below but cloud.
  _onDeck(x, z) {
    if (Math.hypot(x, z - 14) < 17) return true;
    for (const f of this.spec.features) {
      if (Math.hypot(x - f.x, z - f.z) < 12) return true;
      const ax = 0, az = 14, bx = f.x - ax, bz = f.z - az;
      const L2 = bx * bx + bz * bz;
      const u = clamp(((x - ax) * bx + (z - az) * bz) / L2, 0, 1);
      if (Math.hypot(x - (ax + bx * u), z - (az + bz * u)) < 2.4) return true;
    }
    return false;
  }

  _isTitanSea(f) {
    return !!(f && f.kind === 'lake' && this.bodyId === 'titan' && (f.methane || f.id === 'kraken'));
  }

  _lakeShapeMod(f, ang) {
    if (f.cryobot) return 1.0;
    if (this._isTitanSea(f)) {
      return 0.94 + 0.05 * Math.sin(ang * 3 + 0.5) + 0.03 * Math.cos(ang * 5 - 1.1);
    }
    return 0.86 + 0.14 * Math.sin(ang * 3 + 0.5) + 0.08 * Math.cos(ang * 5 - 1.1);
  }

  _lakeMetrics(f) {
    // Level coastal rim so Titan's Kraken Mare spans wall-to-wall with a cleanly submerged -2.2 basin!
    const rimY = 0.25;
    const basinDepth = 2.2;
    const waterY = rimY - 0.35; // -0.10 -> 1.85 units above the carved sea floor (-1.95)
    return {
      rimY,
      waterY,
      floorY: rimY - basinDepth,
      poolR: f.r * 1.06,
      waterEdgeFrac: 0.93,
      shoreClampFrac: 0.885
    };
  }

  _featureArriveRadius(f) {
    const def = f?.def || f;
    const base = Math.max(9.5, (def?.ringR || 4.5) * 1.65);
    if (this._isTitanSea(def)) {
      // Strictly larger than shoreline radius so walking up to the pebble beach triggers Kraken Mare discovery cleanly
      return Math.max(base, def.r * 1.15);
    }
    return base;
  }

  _clampLakeShorePos(x, z, extraMargin = 0) {
    if (!this.spec || this.bodyId !== 'titan') {
      return { x, z, nx: 0, nz: 1, clamped: false, wading: false, waterY: 0, feat: null };
    }
    for (const f of this.spec.features) {
      if (!this._isTitanSea(f)) continue;
      const dx = x - f.x, dz = z - f.z;
      const d = Math.hypot(dx, dz);
      const ang = d > 1e-4 ? Math.atan2(dz, dx) : Math.PI * 0.5;
      const rMod = this._lakeShapeMod(f, ang);
      const m = this._lakeMetrics(f);
      const waterEdgeR = f.r * rMod * m.waterEdgeFrac;
      const shoreClampR = f.r * rMod * m.shoreClampFrac + extraMargin;
      if (d < shoreClampR) {
        const ux = d > 1e-4 ? dx / d : 0;
        const uz = d > 1e-4 ? dz / d : 1;
        return {
          x: f.x + ux * shoreClampR,
          z: f.z + uz * shoreClampR,
          nx: ux, nz: uz,
          clamped: true,
          wading: true,
          waterY: m.waterY,
          feat: f
        };
      }
      if (d < waterEdgeR) {
        const inv = 1 / Math.max(d, 1e-4);
        return { x, z, nx: dx * inv, nz: dz * inv, clamped: false, wading: true, waterY: m.waterY, feat: f };
      }
    }
    return { x, z, nx: 0, nz: 1, clamped: false, wading: false, waterY: 0, feat: null };
  }

  // Analytical terrain height including anisotropic canyons, shield volcanoes,
  // lobate thrust-fault cliffs, alpine ridges, heart glaciers & terraced craters!
  getHeight(x, z) {
    if (!this.spec) return 0;
    if (this.spec.mode === 'clouddeck') return 0; // decks at y = 0 (see _onDeck)
    // Gentle flat landing zone around (0, 14)
    const dLanding = Math.hypot(x, z - 14);
    const flatMask = clamp((dLanding - 10) / 14, 0, 1);

    let h = (fbm2(x * 0.032, z * 0.032, 4) * 3.4 + fbm2(x * 0.09, z * 0.09, 2) * 0.65) * flatMask;

    // Blend in each bespoke sculpted geological landmark!
    for (const f of this.spec.features) {
      if (f.kind === 'canyon') {
        // Massive curved/winding tectonic rift chasm with 3 stepped strata benches & side gullies!
        const ev = surfaceCanyonEval(x, z, f);
        if (ev) h += (ev.depth + ev.rim) * flatMask;
        continue;
      }
      if (f.kind === 'cliff') {
        // Elongated curved lobate thrust-fault escarpment (high plateau -> steep cliff drop)
        const lin = surfaceLinearEval(x, z, f);
        if (lin && lin.endMask > 0.001) {
          const step = 1 / (1 + Math.exp(lin.ac * 0.58)); // 1 on high side (ac < 0), 0 on low side
          const apron = Math.exp(-Math.pow((lin.ac + lin.w * 0.65) / (lin.w * 1.15), 2));
          const strata = Math.sin(step * Math.PI * 4) * 0.25 * (1 - Math.abs(step * 2 - 1));
          const rugged = 0.86 + 0.14 * fbm2(x * 0.14, z * 0.14, 2);
          h += (step * apron * f.h * rugged + strata) * lin.endMask * flatMask;
        }
        continue;
      }
      if (f.kind === 'ridge') {
        // Elongated multi-peak jagged mountain chain (or Europa parallel double-ridge!)
        const lin = surfaceLinearEval(x, z, f);
        if (lin && lin.endMask > 0.001) {
          if (f.doubleRidge) {
            const crestL = Math.exp(-Math.pow((lin.ac + 3.6) / 3.2, 2));
            const crestR = Math.exp(-Math.pow((lin.ac - 3.6) / 3.2, 2));
            const trough = -Math.exp(-Math.pow(lin.ac / 1.9, 2)) * 2.2;
            const undul = 0.78 + 0.22 * Math.sin(lin.along * 0.22 + 0.6);
            h += ((crestL + crestR) * f.h * 0.72 * undul + trough) * lin.endMask * flatMask;
          } else {
            const cross = Math.exp(-Math.pow(lin.ac / (lin.w * 0.58), 2));
            const peaks = 0.56 + 0.44 * Math.abs(Math.sin(lin.along * 0.22 + 0.7));
            const crags = 0.82 + 0.26 * Math.abs(fbm2(x * 0.13, z * 0.13, 3));
            h += cross * peaks * crags * f.h * lin.endMask * flatMask;
          }
        }
        continue;
      }
      if (f.kind === 'heartglacier') {
        // True parametric heart-shaped bright nitrogen-ice basin (Tombaugh Regio!)
        const he = surfaceHeartEval(x, z, f);
        if (he) {
          const inside = clamp(-he.hv * 1.65, 0, 1);
          const rim = Math.exp(-Math.pow(he.hv * 4.0, 2)) * 2.2;
          const cells = inside > 0.15 ? Math.sin(he.nx * 16) * Math.sin(he.nz * 16) * 0.14 * inside : 0;
          h = lerp(h + rim, f.h + cells, inside * 0.92);
        }
        continue;
      }

      const dx = x - f.x, dz = z - f.z;
      const d = Math.hypot(dx, dz);
      if (d > f.r * 1.7) continue;
      const u = clamp(d / f.r, 0, 1.7);

      if (f.kind === 'volcano') {
        if (f.cryo) {
          // Wright Mons: broad annular icy cryovolcano with deep sunken central pit & hummocky flanks
          const flank = u < 1.15 ? Math.pow(Math.cos(clamp((u - 0.42) / 0.73, -1, 1) * Math.PI * 0.5), 1.4) * f.h : 0;
          const hummock = (0.88 + 0.22 * fbm2(x * 0.16, z * 0.16, 2));
          const pit = u < 0.42 ? (1 - Math.pow(u / 0.42, 2.2)) * (f.h * 0.62) : 0;
          h = lerp(h, flank * hummock - pit, clamp(1.32 - u, 0, 1));
        } else {
          // True broad gentle-sloped shield volcano (Olympus Mons / Maat Mons)
          // with steep basal scarp cliff near foot + wide nested summit caldera!
          const scarpU = f.scarp || 0.78;
          const calU = f.calderaR || 0.28;
          // Basal scarp shelf rises sharply between u=scarpU+0.12 and u=scarpU-0.06
          const scarp = clamp((scarpU + 0.10 - u) / 0.18, 0, 1);
          const scarpSmooth = scarp * scarp * (3 - 2 * scarp);
          const shieldSlope = Math.pow(clamp(1 - (u / scarpU) * 0.68, 0, 1), 1.15);
          const baseHeight = scarpSmooth * (f.h * 0.34 + shieldSlope * f.h * 0.66);
          // Multi-stepped nested summit caldera depression with raised rim lip!
          let caldera = 0;
          const rimBump = Math.exp(-Math.pow((u - calU * 1.06) / 0.085, 2)) * 1.9;
          if (u < calU) {
            const cu = u / calU;
            const outerStep = (1 - Math.pow(cu, 2.8)) * 4.2;
            const innerPit = cu < 0.56 ? (1 - Math.pow(cu / 0.56, 2.2)) * 2.8 : 0;
            caldera = outerStep + innerPit;
          }
          const radialFlank = 1 + 0.045 * Math.sin(Math.atan2(dz, dx) * 9 + u * 5);
          h = lerp(h, baseHeight * radialFlank + rimBump - caldera, clamp(1.38 - u, 0, 1));
        }
      } else if (f.kind === 'saltcrater') {
        // Proper terraced bowl crater (raised rim + inner bench + flat floor)
        const rim = Math.exp(-Math.pow((u - 0.92) * 5.0, 2)) * 2.5;
        const terrace = Math.exp(-Math.pow((u - 0.72) * 8.0, 2)) * 0.55;
        const bowl = u < 0.92 ? f.h * Math.pow(Math.cos((u / 0.92) * Math.PI * 0.5), 0.75) : 0;
        h += rim + terrace + bowl;
      } else if (f.kind === 'lake') {
        // Recessed natural irregular shoreline basin (or circular bore-hole shelf on Europa)
        const ang = Math.atan2(dz, dx);
        const rMod = this._lakeShapeMod(f, ang);
        const lu = clamp(d / (f.r * rMod), 0, 1.5);
        if (this._isTitanSea(f)) {
          // Titan Kraken Mare: level coastal pebble rim + cleanly carved -2.2 submerged sea basin
          const m = this._lakeMetrics(f);
          const levelT = clamp((1.45 - lu) / 0.45, 0, 1);
          const levelK = levelT * levelT * (3 - 2 * levelT);
          const berm = Math.exp(-Math.pow((lu - 1.05) * 6.0, 2)) * 0.26;
          const shoreH = lerp(h, m.rimY + berm, levelK);
          if (lu < 1.0) {
            const tIn = clamp((1.0 - lu) / 0.28, 0, 1);
            const carve = tIn * tIn * (3 - 2 * tIn);
            h = lerp(shoreH, m.floorY, carve);
          } else {
            h = shoreH;
          }
        } else {
          const shore = Math.exp(-Math.pow((lu - 1.04) * 4.5, 2)) * (f.cryobot ? 1.4 : 0.9);
          const basin = lu < 1.0 ? f.h * Math.pow(Math.cos(lu * Math.PI * 0.5), 0.7) : 0;
          h = lerp(h + shore, basin, lu < 0.95 ? clamp((0.95 - lu) * 2.4, 0, 0.92) : 0);
        }
      } else if (f.kind === 'craterpeak') {
        // Wide sharp-rimmed terraced crater with prominent central rebound mountain peak!
        const rim = Math.exp(-Math.pow((u - 0.92) * 4.6, 2)) * 3.4;
        const terrace = Math.exp(-Math.pow((u - 0.72) * 7.5, 2)) * 0.95;
        const outerRing = f.multiRing ? Math.exp(-Math.pow((u - 1.28) * 5.0, 2)) * 1.9 : 0;
        const bowl = u < 0.92 ? -3.6 * Math.pow(Math.cos((u / 0.92) * Math.PI * 0.5), 0.75) : 0;
        const peak = u < 0.30 ? Math.pow(1 - u / 0.30, 1.35) * f.h : 0;
        h += rim + terrace + outerRing + bowl + peak;
      } else if (f.kind === 'rover') {
        // Jezero Crater: subtle flat-floored crater + raised ancient braided river-delta fan from NW!
        const rim = Math.exp(-Math.pow((u - 0.96) * 4.8, 2)) * 1.8;
        const floor = u < 0.92 ? (f.h || -2.0) * Math.pow(Math.cos((u / 0.92) * Math.PI * 0.5), 0.6) : 0;
        // Braided delta fan entering from (-x, -z)
        const ang = Math.atan2(dz, dx);
        const fanDir = Math.exp(-Math.pow((ang + Math.PI * 0.75) * 1.6, 2));
        const fan = u < 0.9 ? fanDir * Math.pow(u / 0.9, 0.7) * 1.5 * (0.8 + 0.2 * Math.sin(ang * 18)) : 0;
        h += (rim + floor + fan) * flatMask;
      } else if (f.kind === 'icedome') {
        if (f.flatTop) {
          // Ahuna Mons: flat-topped steep-sided cryovolcanic dome!
          const plateau = u < 0.55 ? 1.0 : Math.pow(clamp(1 - (u - 0.55) / 0.45, 0, 1), 1.6);
          h += plateau * f.h * (0.94 + 0.06 * fbm2(x * 0.18, z * 0.18, 2));
        } else {
          const peak = Math.pow(Math.cos(Math.min(u, 1) * Math.PI * 0.5), 1.25) * f.h;
          h += peak * (0.86 + 0.14 * fbm2(x * 0.15, z * 0.15, 2));
        }
      } else if (f.kind === 'spire') {
        const peak = Math.pow(Math.cos(Math.min(u, 1) * Math.PI * 0.5), 1.65) * f.h;
        h += peak * (0.85 + 0.15 * fbm2(x * 0.15, z * 0.15, 2));
      }
    }
    return this._applyPlanetHeightOffset ? this._applyPlanetHeightOffset(x, z, h) : h;
  }


  enter(bodyId, mission, look) {
    this.exit(); // dispose any previous world first
    this.features = [];
    this.samples = [];
    this.samplesTaken = 0;
    this.skyAnims = [];
    this.bodyId = bodyId;
    this.mission = mission;
    this.spec = SURFACE_SPECS[bodyId] || SURFACE_SPECS.mars;
    this.active = true;
    this.walkTarget = null;
    this.walkTargetOpts = null;
    this.walkBeacon = null;
    this.nearFeature = null;
    this.scan = null;

    this._applyVista(); // per-world sun placement + sky palette (06f)
    this.scene.background = new THREE.Color(this.spec.skyTop);
    this.scene.fog = new THREE.Fog(this.spec.fogColor, this.spec.fogNear, this.spec.fogFar);
    GLOBAL_SKY_COL.value.setHex(this.spec.skyHoriz);

    // Brightened per-world lighting & ground bounce so every planet reads crisply & vividly!
    const bounceHex = bodyId === 'earth' ? 0x529e66
      : bodyId === 'mars' ? 0xa85536
      : bodyId === 'venus' ? 0x9c6e3b
      : bodyId === 'titan' ? 0x996d3d
      : bodyId === 'moon' ? 0x8d93a1
      : bodyId === 'mercury' ? 0x857f77
      : (this.spec.groundB || this.spec.deckB || 0x3b486e);
    GLOBAL_GROUND_COL.value.setHex(bounceHex);
    this.sunL.position.copy(this.sunDir).multiplyScalar(100);
    this.sunL.color.setHex(this.vista.sunCol);
    this.sunL.intensity = bodyId === 'earth' ? 2.9
      : bodyId === 'mars' ? 2.7
      : (bodyId === 'moon' || bodyId === 'mercury') ? 2.65
      : (bodyId === 'venus' || bodyId === 'titan') ? 2.55
      : 2.5;
    this.hemi.color.setHex(this.spec.skyHoriz);
    this.hemi.groundColor.setHex(bounceHex);
    this.hemi.intensity = bodyId === 'earth' ? 2.05
      : bodyId === 'mars' ? 2.0
      : (bodyId === 'venus' || bodyId === 'titan') ? 1.85
      : (bodyId === 'moon' || bodyId === 'mercury') ? 1.65
      : 1.7;

    this._buildSkyDome();
    this._baseSunInt = this.sunL.intensity;
    this._baseHemiInt = this.hemi.intensity;
    if (this.sunL.userData) this.sunL.userData.baseInt = this._baseSunInt;
    if (this.hemi.userData) this.hemi.userData.baseInt = this._baseHemiInt;
    if (!this._v10Wrapped) {
      const ecEnter = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
      const lbEnter = ecEnter?.lightBrightness ?? 1;
      this.sunL.intensity = this._baseSunInt * lbEnter;
      this.hemi.intensity = this._baseHemiInt * lbEnter;
    }
    this._buildHorizon();
    this._buildSkyProps();
    this._roverSuperCam = null;
    this._biomeAnims = [];
    this._airFovW = 0;
    this._surgeFovW = 0;
    this._jetGlideT = 0;
    if (this.spec.mode === 'clouddeck') this._buildCloudDeckWorld();
    else this._buildSolidTerrainWorld();
    this._buildBiomeScenery?.();

    this._buildLandmarks();
    this._buildLandingZone(look);
    this._buildCollectibleSamples();
    this._buildWeather();
    this._buildToys();
    this._toysGeyserMul = hasGear('geyserJets') ? 1.4 : 1;
    this._buildPlanetModule?.();
    audio?.updateSurfaceAmbience?.(this.bodyId, true);

    // Subtle headlamp on bright sunlit worlds; gently visible on dim outer/airless worlds
    const deepDimWorlds = ['pluto', 'haumea', 'makemake', 'eris', 'comet'];
    const dimWorlds = ['neptune', 'uranus', 'moon', 'europa', 'ceres', 'mercury'];
    const brightDayWorlds = ['earth', 'mars', 'venus', 'titan', 'sun', 'jupiter', 'saturn'];
    const lampLvl = brightDayWorlds.includes(bodyId) ? 0.08
      : deepDimWorlds.includes(bodyId) ? 0.95
      : dimWorlds.includes(bodyId) ? 0.78 : 0.35;
    if (this.astronaut) {
      this.astronaut.setDust?.(this._dustColor(), this.spec.mode === 'clouddeck' ? 0.05 : 0.72);
      this.astronaut.setHeadlamp?.(lampLvl);
      this.astronaut.setTool?.(this.activeTool || 'scan');
    }
    this.shoulderDrone = typeof CompanionDrone !== 'undefined' ? new CompanionDrone(this.mission?.color || 0x6ee7ff) : null;
    if (this.shoulderDrone) this.worldGroup.add(this.shoulderDrone.root);
    this.footprints = (this.spec.mode !== 'clouddeck')
      ? new SurfaceFootprintPool({ max: 36, lifetime: 42, color: this._footprintColor(), opacity: 0.36 })
      : null;
    if (this.footprints) this.worldGroup.add(this.footprints.root);
    this._stepSide = 1;
    this._fpDistAcc = 0;
    this._fpLastX = 0;
    this._fpLastZ = 13;
    this._fpHasLast = true;
    this._prevYaw = Math.PI;
    this._buildV5Tools?.();

    const sy = this.getHeight(0, 13);
    this.pos.set(0, sy, 13);
    this.vel.set(0, 0, 0);
    this.velY = 0;
    this.grounded = true;
    this.airT = 0;
    this.airX = 0;
    this.airZ = 13;
    this._peakAirH = 0;
    this._coyoteUsed = false;
    this._leapStuntCd = 0;
    this._jetGlideT = 0;
    this._wingGliding = false;
    this._wingMesh = null;
    this._reboundWindowT = 0;
    this._cushionActive = false;
    this._airDashCd = 0;
    this._airDashT = 0;
    this._airDashUsed = false;
    this.jumpBuf = 0;
    this.yaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = 0.16;
    this.introT = SURFACE_INTRO_T;
    this.camPos.set(0, sy + 9, 34);
    this.camLook.set(0, sy + 6, -10);
    if (this.astronaut?.root) {
      this.astronaut.root.position.copy(this.pos);
      this.astronaut.root.rotation.set(0, this.yaw, 0);
    }
    if (this.shadow) this.shadow.position.set(0, sy + 0.06, 13);
  }

  exit() {
    this.cancelScan();
    this.cancelRoute();
    this.scanTarget = null;
    this.walkBeacon = null;
    this._exitPlanetModule?.();
    this._exitToys();
    this._exitV5Tools?.();
    this._disposeRoverWake?.();
    this.shoulderDrone = null;
    if (this.footprints) {
      if (this.footprints.root?.parent) this.footprints.root.parent.remove(this.footprints.root);
      this.footprints.dispose?.();
      this.footprints = null;
    }
    this._fpDistAcc = 0;
    this._fpHasLast = false;
    audio.jet(false);
    audio?.updateSurfaceAmbience?.(this.bodyId, false);
    this.active = false;
    this.walkTarget = null;
    this.walkTargetOpts = null;
    disposeChildren(this.worldGroup);
    this.terrainMesh = null;
    this.astronaut = this.ship = this.companion = this.scanBeam = this.shadow = this.weatherPts = null;
    this.features = [];
    this.samples = [];
    this.skyAnims = [];
    this._biomeAnims = [];
    this._roverSuperCam = null;
    this._airFovW = 0;
    this._surgeFovW = 0;
    this._jetGlideT = 0;
    this._toysGeyserMul = 1;
    this._wingGliding = false;
    this._wingMesh = null;
    this._reboundWindowT = 0;
    this._cushionActive = false;
    this._airDashCd = 0;
    this._airDashT = 0;
    this._airDashUsed = false;
    this._peakAirH = 0;
    this._coyoteUsed = false;
    this._leapStuntCd = 0;
    this.nearStation = false;
    this.seaMat = this.skyMat = this.phobos = null;
    this.lightningT = undefined;
    GLOBAL_SKY_COL.value.setHex(0x9ecbff);
    GLOBAL_GROUND_COL.value.setHex(0x1f2440);
    GLOBAL_LIGHT_DIR.value.set(0.55, 0.72, 0.42).normalize();
  }

  // --- Effortless Landmark Auto-Discovery (Resonance Lock removed!) --------
  // Walking/driving up to a landmark automatically discovers it and opens
  // its info + trivia card. Pressing E or tapping a discovered landmark
  // immediately reopens its card anytime.
  beginScan(onScanned) {
    if (this.drone?.active) return false;
    const f = this.nearFeature;
    if (!f) return false;
    if (!f.scanned) {
      f._arriveCooldown = 14;
      this._finishScan(f, onScanned);
    } else {
      this._openFeatureCard(f, false);
    }
    this.scan = null;
    return false; // Never enter Resonance Lock mini-game
  }

  cancelScan() {
    this.scan = null;
    if (this.scanBeam) this.scanBeam.visible = false;
    if (this.scanTarget) this.scanTarget.visible = false;
    audio?.scanSweep?.(null);
  }

  scanPulse() { return null; }
  tapScan() { return null; }

  _openFeatureCard(f, isNew) {
    if (!f) return;
    if (typeof this.onFeatureArrive === 'function') {
      this.onFeatureArrive(f, { isNew, bodyId: this.bodyId });
    } else if (typeof window !== 'undefined' && typeof window.__openFeatureDiscovery === 'function') {
      window.__openFeatureDiscovery({
        bodyId: this.bodyId,
        name: f.def.name,
        fact: f.def.fact,
        isNew,
        kind: f.def.kind
      });
    }
  }

  _finishScan(f, onDone) {
    if (!f) return;
    const wasNew = !f.scanned;
    const to = f.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
    this.scan = null;
    if (this.scanTarget) this.scanTarget.visible = false;
    audio?.scanSweep?.(null);
    if (this.scanBeam) {
      this._aimBeam(f, 0.65);
      this.scanBeam.visible = true;
      this.scanBeamT = 0.55;
    }
    this.fx.burst(to, { count: 40, speed: 7.2, size: 0.46, life: 0.95, colors: [f.def.glow, 0xffffff, 0x55e2ff] });
    this.fx.burst(f.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), { count: 22, speed: 8.5, size: 0.34, life: 0.65, colors: [0x5ae6a8, 0xffd24a] });
    audio?.fanfare?.();
    f.scanned = true;
    if (f.ring?.material) {
      f.ring.material.color.setHex(0x5ae6a8);
      f.ring.material.opacity = 0.52;
    }
    const doneCb = typeof onDone === 'function'
      ? onDone
      : typeof this.onFeatureScanned === 'function'
        ? this.onFeatureScanned
        : (typeof onLandmarkScanned === 'function' ? onLandmarkScanned : null);
    doneCb?.(f.def, { perfects: 0, misses: 0 });
    this._openFeatureCard(f, wasNew);
  }

  // Instant discovery kept for tooling / tests (v1 API).
  scanActiveFeature(onScanned) {
    if (!this.nearFeature) return;
    this._finishScan(this.nearFeature, onScanned);
  }

  get scanProgress() { return 0; }

  _aimBeam(f, widen = 1) {
    const from = this.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    const to = f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
    const len = Math.max(0.5, from.distanceTo(to));
    this.scanBeam.position.copy(from).lerp(to, 0.5);
    this.scanBeam.scale.set(widen, len, widen);
    this.scanBeam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    return f.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
  }

  // --- Tap-to-Walk / Rover Waypoint Beacon ---------------------------------
  _ensureWalkBeacon() {
    if (this.walkBeacon) return this.walkBeacon;
    const g = new THREE.Group();
    const outerM = new THREE.MeshBasicMaterial({
      color: 0x55f0ff, transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const innerM = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.65,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 36), outerM);
    outer.rotation.x = -Math.PI / 2;
    const inner = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.36, 28), innerM);
    inner.rotation.x = -Math.PI / 2;
    g.add(outer, inner);
    g.visible = false;
    this.worldGroup.add(g);
    this.walkBeacon = { g, outer, inner, outerM, innerM };
    return this.walkBeacon;
  }

  setWalkTarget(x, z, opts = null) {
    if (!this.active) return;
    let cx = clamp(x, -116, 116), cz = clamp(z, -116, 116);
    const shoreMargin = opts?.feature ? 0.8 : 0.15;
    const shore = this._clampLakeShorePos(cx, cz, shoreMargin);
    if (shore.clamped) { cx = shore.x; cz = shore.z; }
    const cy = this.getHeight(cx, cz);
    this.walkTarget = new THREE.Vector3(cx, cy, cz);
    this.walkTargetOpts = opts || null;
    const b = this._ensureWalkBeacon();
    b.g.position.set(cx, cy + 0.08, cz);
    b.g.visible = true;
  }

  _clearWalkTarget() {
    this.walkTarget = null;
    this.walkTargetOpts = null;
    if (this.walkBeacon) this.walkBeacon.g.visible = false;
  }

  _onWalkTargetArrive() {
    const opts = this.walkTargetOpts;
    this._clearWalkTarget();
    if (opts?.feature) {
      const f = opts.feature;
      if (!f.scanned) {
        f._arriveCooldown = 14;
        this._finishScan(f);
      } else {
        this._openFeatureCard(f, false);
      }
    }
  }

  walkToFeature(featId) {
    const f = this.features.find(x => x.def.id === featId);
    if (!f) return;
    const arriveR = this._featureArriveRadius(f);
    const d = Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
    if (d <= arriveR) {
      if (!f.scanned) {
        f._arriveCooldown = 14;
        this._finishScan(f);
      } else {
        this._openFeatureCard(f, false);
      }
      return;
    }
    let tx = f.pos.x, tz = f.pos.z;
    if (this._isTitanSea(f.def)) {
      const ang = Math.atan2(this.pos.z - f.pos.z, this.pos.x - f.pos.x);
      const rMod = this._lakeShapeMod(f.def, ang);
      const m = this._lakeMetrics(f.def);
      const shoreR = f.def.r * rMod * m.shoreClampFrac + 1.0;
      tx = f.pos.x + Math.cos(ang) * shoreR;
      tz = f.pos.z + Math.sin(ang) * shoreR;
    }
    this.setWalkTarget(tx, tz, { feature: f });
  }

  // Bearings for the HUD compass (radians relative to the camera, + = right).
  getCompassTargets() {
    const out = [];
    const rel = (x, z) => {
      let a = Math.atan2(x - this.pos.x, z - this.pos.z) - Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return -a;
    };
    for (const f of this.features) {
      out.push({ id: f.def.id, label: f.def.name, kind: 'landmark', done: f.scanned, bearing: rel(f.pos.x, f.pos.z), dist: Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z), color: f.def.glow });
    }
    out.push({ id: 'base', label: 'Base', kind: 'base', bearing: rel(this.basePos.x, this.basePos.z), dist: Math.hypot(this.basePos.x - this.pos.x, this.basePos.z - this.pos.z), color: 0xffd24a });
    out.push({ id: 'ship', label: 'Ship', kind: 'ship', bearing: rel(this.shipPos.x, this.shipPos.z), dist: Math.hypot(this.shipPos.x - this.pos.x, this.shipPos.z - this.pos.z), color: 0x55e2ff });
    return out;
  }

  // input: { mx, my (camera-relative analog, -1..1), jump (edge), jumpHeld, jetpack }
  update(dt, t, input, callbacks) {
    if (!this.active) return;
    const spec = this.spec;
    if (this.introT > 0) this.introT = Math.max(0, this.introT - dt * ((Math.hypot(input.mx, input.my) > 0.1 || this.walkTarget) ? 4 : 1));

    // Rover driving (also supports tap-to-drive walkTarget!)
    if (this.rover?.active) {
      let rvInput = input;
      if (Math.hypot(input.mx, input.my) > 0.05) {
        this._clearWalkTarget();
      } else if (this.walkTarget) {
        const dx = this.walkTarget.x - this.pos.x, dz = this.walkTarget.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        const rvStopR = this.walkTargetOpts?.feature ? 5.5 : 1.4;
        if (dist < rvStopR) {
          this._onWalkTargetArrive();
        } else {
          const wantH = Math.atan2(dx, dz);
          let dh = wantH - this.rover.heading;
          while (dh > Math.PI) dh -= Math.PI * 2;
          while (dh < -Math.PI) dh += Math.PI * 2;
          rvInput = Object.assign({}, input, {
            mx: clamp(-dh * 1.4, -1, 1),
            my: Math.abs(dh) > 1.3 ? 0.35 : clamp(dist / 10, 0.28, 1)
          });
        }
      }
      this._updateRover(dt, t, rvInput, callbacks);
      // Keep hover-rover cleanly on the Kraken Mare pebble beach (never driving across open liquid methane!)
      const rvShore = this._clampLakeShorePos(this.pos.x, this.pos.z, 1.4);
      if (rvShore.clamped && this.pos.y <= rvShore.waterY + 2.2) {
        this.pos.x = rvShore.x;
        this.pos.z = rvShore.z;
        const gy = this.getHeight(this.pos.x, this.pos.z);
        if (this.pos.y < gy) this.pos.y = gy;
        const vn = this.rover.vel.x * rvShore.nx + this.rover.vel.z * rvShore.nz;
        if (vn < 0) {
          this.rover.vel.x -= vn * rvShore.nx;
          this.rover.vel.z -= vn * rvShore.nz;
          this.vel.copy(this.rover.vel);
        }
        if (this.rover.model) {
          const hb = 0.55 + Math.sin(t * 6) * 0.05;
          this.rover.model.root.position.set(this.pos.x, this.pos.y + hb, this.pos.z);
          if (this.rover.model.shadow) this.rover.model.shadow.position.set(this.pos.x, gy + 0.06, this.pos.z);
        }
      }
      this._updateWorldCommon(dt, t, callbacks);
      return;
    }

    if (this.drone?.active && this._updateScoutDrone) {
      this._updateScoutDrone(dt, t, input, callbacks);
      this._updateWorldCommon(dt, t, callbacks);
      return;
    }

    // 1. Desired planar velocity (camera-relative; analog magnitude preserved)
    const fwdX = -Math.sin(this.camYaw), fwdZ = -Math.cos(this.camYaw);
    const rgtX = Math.cos(this.camYaw), rgtZ = -Math.sin(this.camYaw);
    let wantX = 0, wantZ = 0;
    const inMag = Math.min(1, Math.hypot(input.mx, input.my));
    let groundWalkArrive = false;
    let groundWalkDist = Infinity;
    let groundSnapped = false;
    if (inMag > 0.02) {
      this._clearWalkTarget();
      wantX = fwdX * input.my + rgtX * input.mx;
      wantZ = fwdZ * input.my + rgtZ * input.mx;
      const l = Math.hypot(wantX, wantZ) || 1;
      wantX = (wantX / l) * inMag; wantZ = (wantZ / l) * inMag;
    } else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.pos.x, dz = this.walkTarget.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      const isGroundTarget = !this.walkTargetOpts?.feature;
      const stopR = isGroundTarget ? 0.16 : 4.5;
      const towardSpd = dist > 1e-4 ? Math.max(0, (this.vel.x * dx + this.vel.z * dz) / dist) : 0;
      if (isGroundTarget) groundWalkDist = dist;
      if (isGroundTarget && dist <= Math.max(stopR, Math.min(0.45, towardSpd * dt * 1.15))) {
        // Exact ground-target landing: eliminates slow exponential braking tail & low-FPS undershoot/overshoot
        this.pos.x = clamp(this.walkTarget.x, -118, 118);
        this.pos.z = clamp(this.walkTarget.z, -118, 118);
        this.vel.x = 0;
        this.vel.z = 0;
        groundWalkArrive = true;
        groundSnapped = true;
        this._onWalkTargetArrive();
      } else if (!isGroundTarget && dist < stopR) {
        this._onWalkTargetArrive();
      } else {
        const k = isGroundTarget ? clamp(dist / 1.6, 0.26, 1) : clamp(dist / 6, 0.38, 1);
        wantX = (dx / dist) * k;
        wantZ = (dz / dist) * k;
      }
    }
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const rpg = typeof window !== 'undefined' ? window.RPGProgression?.tuning?.() : null;
    const walkMul = ec?.walkSpeed ?? 1;
    const jumpMul = ec?.jumpPower ?? 1;
    const jetMul = ec?.jetpackPower ?? 1;
    const gravScale = ec?.gravityScale ?? 1;
    const jetGlideMul = rpg?.jetGlideMul ?? 1.0;
    const wantMag = Math.hypot(wantX, wantZ);
    if (this._airDashCd > 0) this._airDashCd = Math.max(0, this._airDashCd - dt);
    if (this._airDashT > 0) this._airDashT = Math.max(0, this._airDashT - dt);
    if (this._reboundWindowT > 0) this._reboundWindowT = Math.max(0, this._reboundWindowT - dt);

    // Jetpack Feather-Glide: holding Jetpack + moving forward ramps speed smoothly, composed with Suit Mk.II+ glide boost
    if (input.jetpack && wantMag > 0.25) {
      this._jetGlideT = clamp((this._jetGlideT || 0) + dt * 1.15, 0, 1);
    } else {
      this._jetGlideT = Math.max(0, (this._jetGlideT || 0) - dt * 2.4);
    }
    const baseTop = input.jetpack
      ? lerp(16.5, 20.5, this._jetGlideT) * jetGlideMul
      : this._wingGliding
        ? 14.6 * jetGlideMul
        : 11.2;
    const topSpeed = baseTop * walkMul;
    if (!groundSnapped) {
      const accel = this._airDashT > 0
        ? 1.4
        : this.grounded
          ? ((groundWalkArrive || groundWalkDist < 2.2) ? 18 : 13)
          : input.jetpack
            ? (5.2 * (rpg && rpg.suitTier >= 2 ? 1.25 : 1.0))
            : this._wingGliding
              ? 4.6
              : 3.2; // crisp arrival braking; athletic jetpack/wing glide; weighty air control in low-G
      this.vel.x = damp(this.vel.x, wantX * topSpeed, accel, dt);
      this.vel.z = damp(this.vel.z, wantZ * topSpeed, accel, dt);
      const stepX = this.vel.x * dt;
      const stepZ = this.vel.z * dt;
      if (this.walkTarget && !this.walkTargetOpts?.feature) {
        const remX = this.walkTarget.x - this.pos.x;
        const remZ = this.walkTarget.z - this.pos.z;
        const remLenSq = remX * remX + remZ * remZ;
        if (remLenSq > 0 && (stepX * remX + stepZ * remZ) >= remLenSq) {
          this.pos.x = clamp(this.walkTarget.x, -118, 118);
          this.pos.z = clamp(this.walkTarget.z, -118, 118);
          this.vel.x = 0;
          this.vel.z = 0;
          this._onWalkTargetArrive();
        } else {
          // v5: 3x larger explorable terrain (matches full 320x320 sculpted world!)
          this.pos.x = clamp(this.pos.x + stepX, -118, 118);
          this.pos.z = clamp(this.pos.z + stepZ, -118, 118);
        }
      } else {
        // v5: 3x larger explorable terrain (matches full 320x320 sculpted world!)
        this.pos.x = clamp(this.pos.x + stepX, -118, 118);
        this.pos.z = clamp(this.pos.z + stepZ, -118, 118);
      }
    }
    const planar = Math.hypot(this.vel.x, this.vel.z);
    // Titan Kraken Mare shoreline wade & stop constraint: admire the glassy sea from the shallow pebble edge!
    const shoreRes = this._clampLakeShorePos(this.pos.x, this.pos.z, 0);
    if (shoreRes.wading && this.pos.y <= shoreRes.waterY + 1.5) {
      const drag = 1 - clamp(dt * 3.2, 0, 0.35);
      this.vel.x *= drag;
      this.vel.z *= drag;
      if (planar > 1.2 && Math.random() < clamp(dt * 12, 0.12, 0.65)) {
        const a = Math.random() * Math.PI * 2;
        _SW_POS.set(this.pos.x + Math.cos(a) * 0.32, shoreRes.waterY + 0.06, this.pos.z + Math.sin(a) * 0.32);
        _SW_VEL.set(Math.cos(a) * 1.1, 0.45, Math.sin(a) * 1.1);
        this.fx.spawn(_SW_POS, {
          color: 0xd99242, size: 0.36, life: 0.45, normal: true, opacity: 0.48,
          vel: _SW_VEL, drag: 2.5
        });
      }
    }
    if (shoreRes.clamped && this.pos.y <= shoreRes.waterY + 1.6) {
      this.pos.x = shoreRes.x;
      this.pos.z = shoreRes.z;
      const vn = this.vel.x * shoreRes.nx + this.vel.z * shoreRes.nz;
      if (vn < 0) {
        this.vel.x -= vn * shoreRes.nx;
        this.vel.z -= vn * shoreRes.nz;
      }
    }
    const prevYaw = this.yaw;
    if (planar > 0.6) {
      const wantYaw = Math.atan2(this.vel.x, this.vel.z);
      let d = wantYaw - this.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * clamp(dt * 12, 0, 1);
    }
    let yawRate = this.yaw - prevYaw;
    while (yawRate > Math.PI) yawRate -= Math.PI * 2;
    while (yawRate < -Math.PI) yawRate += Math.PI * 2;
    this._turnBank = damp(this._turnBank || 0, clamp(-yawRate / Math.max(dt, 0.016) * 0.075, -0.28, 0.28), 8, dt);

    // 2. Gravity, coyote time, jump buffer, jetpack feather-glide & low-G leap tracking
    if (this._leapStuntCd > 0) this._leapStuntCd = Math.max(0, this._leapStuntCd - dt);
    let groundY = this.getHeight(this.pos.x, this.pos.z);
    const deckless = spec.mode === 'clouddeck' && !this._onDeck(this.pos.x, this.pos.z);
    if (deckless) groundY = -60;
    if (input.jump) this.jumpBuf = 0.15;
    else this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    if (this.grounded) {
      this.airT = 0;
      this._peakAirH = 0;
      this._coyoteUsed = false;
      this._airDashUsed = false;
      this._cushionActive = false;
      this._wingGliding = false;
      this.airX = this.pos.x;
      this.airZ = this.pos.z;
    } else {
      this.airT += dt;
      const hAbove = Math.max(0, this.pos.y - groundY);
      if (hAbove > (this._peakAirH || 0)) this._peakAirH = hAbove;
    }
    if (this.jumpBuf > 0 && (this.grounded || (!this._coyoteUsed && this.airT < 0.12)) && this.velY <= 0.5) {
      const isRebound = !!(rpg?.reboundHop && this.grounded && (this._reboundWindowT || 0) > 0);
      if (this.grounded) {
        this.airX = this.pos.x;
        this.airZ = this.pos.z;
        this._peakAirH = 0;
        this.airT = 0;
      }
      this.velY = spec.jumpVel * (isRebound ? 1.25 : 1.0) * jumpMul;
      this.grounded = false;
      this._coyoteUsed = true;
      this._reboundWindowT = 0;
      this.jumpBuf = 0;
      if (isRebound) {
        this.vel.x *= 1.12;
        this.vel.z *= 1.12;
        audio.tone(440, { type: 'sine', dur: 0.20, vol: 0.11, slide: 739.99, echo: true });
        _SW_POS.set(this.pos.x, this.pos.y + 0.18, this.pos.z);
        this.fx.burst(_SW_POS, { count: 16, speed: 4.5, size: 0.34, life: 0.50, colors: [0x6ef4ff, 0xffd24a, 0xffffff] });
      } else {
        audio.jump();
        _SW_POS.set(this.pos.x, this.pos.y + 0.2, this.pos.z);
        this.fx.burst(_SW_POS, { count: 8, speed: 2.5, size: 0.3, life: 0.45, colors: [this._dustColor()], normal: true });
      }
    }

    // Suit Mk.IV Quantum Horizon Exo-Rig: directional 3D air-dash on Shift edge or double-tap Jump while airborne
    if (rpg?.airDash && !this.grounded && !this._airDashUsed && this._airDashCd <= 0 && this.airT > 0.14
        && (input.jetpackEdge || (input.jump && this._coyoteUsed))) {
      let dX = Math.sin(this.yaw), dZ = Math.cos(this.yaw);
      if (wantMag > 0.12) { dX = wantX / wantMag; dZ = wantZ / wantMag; }
      const dashSpd = 27.0 * walkMul * Math.max(1, jetGlideMul * 0.85);
      this.vel.x = dX * dashSpd;
      this.vel.z = dZ * dashSpd;
      this.velY = Math.max(this.velY, 3.8 * jumpMul);
      this.yaw = Math.atan2(dX, dZ);
      this._airDashUsed = true;
      this._airDashT = 0.24;
      this._airDashCd = 1.05;
      this._wingGliding = false;
      this.jumpBuf = 0;
      audio?.airDash?.();
      _SW_POS.set(this.pos.x, this.pos.y + 0.9, this.pos.z);
      this.fx.burst(_SW_POS, { count: 22, speed: 6.8, size: 0.36, life: 0.48, colors: [0x58f0ff, 0xffd24a, 0xffffff] });
    }

    const wasGrounded = this.grounded;
    const hAboveNow = Math.max(0, this.pos.y - groundY);

    // Suit Mk.III Aero-Winglet: holding Jump while descending deploys zero-fuel holographic glider wings
    const wantWings = !!(rpg?.wingGlider && !this.grounded && !input.jetpack && !deckless
      && input.jumpHeld && this.velY < 0.25 && this.airT > 0.22 && hAboveNow > 0.85 && !(this._airDashT > 0));
    if (wantWings && !this._wingGliding) {
      this._wingGliding = true;
      audio?.wingDeploy?.();
      _SW_POS.set(this.pos.x, this.pos.y + 1.15, this.pos.z);
      this.fx.burst(_SW_POS, { count: 14, speed: 3.8, size: 0.30, life: 0.42, colors: [0x6ef4ff, 0xcffafe, 0xffffff] });
    } else if (!wantWings) {
      this._wingGliding = false;
    }

    if (input.jetpack) {
      if (wasGrounded) {
        this.airX = this.pos.x;
        this.airZ = this.pos.z;
        this._peakAirH = 0;
        this.airT = 0;
        this._coyoteUsed = true;
      }
      const jetLiftVal = rpg?.jetLift ?? gearTuning().jetLift;
      this.velY = lerp(this.velY, jetLiftVal * jetMul, clamp(dt * 6, 0, 1));
      this.grounded = false;
      const gliding = wantMag > 0.25;
      if (Math.random() < (gliding ? 0.82 : 0.55)) {
        const bx = -Math.sin(this.yaw) * 0.32, bz = -Math.cos(this.yaw) * 0.32;
        const sideOff = gliding ? (Math.random() < 0.5 ? -0.14 : 0.14) : 0;
        const sx = Math.cos(this.yaw) * sideOff, sz = -Math.sin(this.yaw) * sideOff;
        _SW_POS.set(this.pos.x + bx + sx, this.pos.y + 0.55, this.pos.z + bz + sz);
        _SW_VEL.set(
          gliding ? (-this.vel.x * 0.22 + (Math.random() - 0.5) * 0.6) : 0,
          gliding ? (-4.2 - this._jetGlideT * 1.4) : -4,
          gliding ? (-this.vel.z * 0.22 + (Math.random() - 0.5) * 0.6) : 0
        );
        const pCol = gliding
          ? (Math.random() < 0.68 ? 0x6ef4ff : 0xffe2a4) // warm cyan-tinted feather-glide exhaust plumes
          : pickOne(resolveLook(SAVE.look).thruster.colors);
        this.fx.spawn(_SW_POS, { color: pCol, size: gliding ? (0.40 + this._jetGlideT * 0.14) : 0.38, life: gliding ? 0.44 : 0.38, vel: _SW_VEL });
      }
      // Subtle ground downdraft dust kicks whenever altitude < 4.5 m
      const altNow = this.pos.y - groundY;
      if (!deckless && altNow >= 0 && altNow < 4.5 && Math.random() < (0.14 + 0.42 * (1 - altNow / 4.5))) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.45 + Math.random() * 0.85;
        const kick = lerp(3.4, 1.3, altNow / 4.5);
        _SW_POS.set(this.pos.x + Math.cos(ang) * rad, groundY + 0.12, this.pos.z + Math.sin(ang) * rad);
        _SW_VEL.set(Math.cos(ang) * kick, 0.42 + Math.random() * 0.52, Math.sin(ang) * kick);
        this.fx.spawn(_SW_POS, { color: this._dustColor(), size: 0.40 + (1 - altNow / 4.5) * 0.24, life: 0.56, normal: true, opacity: 0.44, drag: 2.4, vel: _SW_VEL });
      }
    } else if (this._wingGliding) {
      // Zero-fuel holographic wing glide: gentle controlled descent + gossamer wingtip trails
      const maxSink = -2.35 * Math.sqrt(Math.max(0.25, gravScale));
      this.velY -= spec.gravity * gravScale * 0.22 * dt;
      if (this.velY < maxSink) this.velY = damp(this.velY, maxSink, 9.5, dt);
      if (Math.random() < 0.55) {
        const side = Math.random() < 0.5 ? -1.15 : 1.15;
        const wx = Math.cos(this.yaw) * side - Math.sin(this.yaw) * 0.25;
        const wz = -Math.sin(this.yaw) * side - Math.cos(this.yaw) * 0.25;
        _SW_POS.set(this.pos.x + wx, this.pos.y + 1.18, this.pos.z + wz);
        _SW_VEL.set(-this.vel.x * 0.15, 0.15, -this.vel.z * 0.15);
        this.fx.spawn(_SW_POS, { color: 0x7ef6ff, size: 0.22, life: 0.36, opacity: 0.55, vel: _SW_VEL });
      }
    } else {
      this.velY -= spec.gravity * gravScale * (this.velY < 0 ? 1.18 : 1) * dt;
      // Suit Mk.IV Quantum Hover Cushion: auto-decelerate high cliff drops before touchdown
      if (rpg?.hoverCushion && !this.grounded && !deckless
          && (this._peakAirH > 4.5 || this.velY < -7.5) && hAboveNow > 0.05 && hAboveNow < 3.6 && this.velY < -3.0) {
        this._cushionActive = true;
        this.velY = damp(this.velY, -2.2, 14.5, dt);
        if (Math.random() < 0.72) {
          const ang = Math.random() * Math.PI * 2;
          _SW_POS.set(this.pos.x + Math.cos(ang) * 0.55, this.pos.y + 0.15, this.pos.z + Math.sin(ang) * 0.55);
          _SW_VEL.set(Math.cos(ang) * 2.2, -1.8, Math.sin(ang) * 2.2);
          this.fx.spawn(_SW_POS, { color: 0x5ae6a8, size: 0.28, life: 0.30, vel: _SW_VEL });
        }
      }
    }
    audio.jet(!!input.jetpack);
    if (this.updraft > 0) {
      if (wasGrounded) {
        this.airX = this.pos.x;
        this.airZ = this.pos.z;
        this._peakAirH = 0;
        this.airT = 0;
        this._coyoteUsed = true;
      }
      const updraftExtra = (rpg?.updraftMul ?? 1) / (this._toysGeyserMul || 1);
      this.velY = Math.max(this.velY, this.updraft * Math.max(1, updraftExtra));
      this.grounded = false;
    }
    const impactV = this.velY;
    this.pos.y += this.velY * dt;
    if (wasGrounded && !deckless && !input.jetpack && !(this.updraft > 0) && this.velY <= 0.01 &&
        this.pos.y > groundY && this.pos.y - groundY < 0.35 + planar * dt * 1.6) {
      this.pos.y = groundY;
    }
    if (this.pos.y <= groundY) {
      this.pos.y = groundY;
      if (!wasGrounded) {
        const dropPeakH = this._peakAirH || 0;
        const hangT = this.airT || 0;
        const leapDist = Math.hypot(this.pos.x - (this.airX ?? this.pos.x), this.pos.z - (this.airZ ?? this.pos.z));
        if (rpg?.reboundHop && hangT > 0.18) {
          this._reboundWindowT = 0.18;
        }
        if (this._cushionActive) {
          this._land(2.5, 0);
        } else if (impactV < -5 || dropPeakH > 4.5) {
          this._land(Math.max(-impactV, dropPeakH > 4.5 ? 8.5 : 0), dropPeakH);
        }
        if (!deckless && spec.mode !== 'clouddeck' && this.footprints && dropPeakH > 0.45) {
          this.footprints.stamp(this.pos.x, this.pos.z, this.yaw, this, t, -1);
          this.footprints.stamp(this.pos.x, this.pos.z, this.yaw, this, t, 1);
          this._fpLastX = this.pos.x;
          this._fpLastZ = this.pos.z;
          this._fpHasLast = true;
          this._fpDistAcc = 0;
        }
        // Big low-G leap payoff (airT >= 1.8 s or >= 20 m horizontal leap, 12 s cooldown)
        if (!deckless && (hangT >= 1.8 || leapDist >= 20) && dropPeakH >= 1.2 && this._leapStuntCd <= 0) {
          this._leapStuntCd = 12.0;
          audio?.crystal?.(true);
          if (typeof _awardSurfaceCrystals === 'function') _awardSurfaceCrystals(4);
          else if (typeof SAVE !== 'undefined') {
            SAVE.crystals = (SAVE.crystals || 0) + 4;
            if (typeof persistSave === 'function') persistSave();
            if (typeof updateHudReadouts === 'function') updateHudReadouts();
          }
          if (typeof showBanner === 'function') {
            showBanner(`🚀 <b>Low-G Hang Time:</b> ${hangT.toFixed(1)}s · ${Math.round(leapDist)} m leap! (+4 ◆)`, 3.2);
          }
        }
      }
      this.velY = 0;
      this.grounded = true;
      this.airT = 0;
      this._peakAirH = 0;
      this._coyoteUsed = false;
      this._airDashUsed = false;
      this._cushionActive = false;
      this._wingGliding = false;
    } else if (this.pos.y > groundY + 0.05) {
      this.grounded = false;
    }
    const jetCeil = groundY + 26 * Math.max(1, jetMul);
    if (this.pos.y > jetCeil && !deckless) { this.pos.y = jetCeil; this.velY = Math.min(0, this.velY); }

    if (spec.mode === 'clouddeck' && this.pos.y < -9) {
      this.pos.set(0, 0, 13); this.vel.set(0, 0, 0); this.velY = 0; this.grounded = true;
      this.airT = 0; this._peakAirH = 0; this._coyoteUsed = false;
      this.fellT = 3.5;
      callbacks.onFell?.();
    }
    if (this.fellT > 0) this.fellT -= dt;

    // 3. Footsteps, distance-pooled boot footprints (~1.15 m stride) & gravity-tuned dust arcs
    const effGrav = spec.gravity * gravScale;
    if (this.grounded && !deckless && spec.mode !== 'clouddeck' && this.footprints) {
      if (!this._fpHasLast) {
        this._fpLastX = this.pos.x;
        this._fpLastZ = this.pos.z;
        this._fpHasLast = true;
      } else {
        const dStep = Math.hypot(this.pos.x - this._fpLastX, this.pos.z - this._fpLastZ);
        if (dStep > 6.0) {
          this._fpLastX = this.pos.x;
          this._fpLastZ = this.pos.z;
          this._fpDistAcc = 0;
        } else if (dStep > 0.001) {
          this._fpDistAcc += dStep;
          this._fpLastX = this.pos.x;
          this._fpLastZ = this.pos.z;
          if (this._fpDistAcc >= 1.15) {
            this._fpDistAcc = this._fpDistAcc % 1.15;
            this._stepSide = -(this._stepSide || 1);
            this.footprints.stamp(this.pos.x, this.pos.z, this.yaw, this, t, this._stepSide);
          }
        }
      }
    } else if (!this.grounded) {
      this._fpHasLast = false;
    }
    if (this.grounded && planar > 2.0 && !deckless) {
      this.stepT -= dt * (planar / 11.2);
      if (this.stepT <= 0) {
        this.stepT = effGrav < 10 ? 0.40 : 0.28;
        audio.footstep(spec.mode === 'clouddeck' ? 0.9 : 0.4);
        if (spec.mode !== 'clouddeck') {
          const rx = Math.cos(this.yaw) * 0.16 * (this._stepSide || 1);
          const rz = -Math.sin(this.yaw) * 0.16 * (this._stepSide || 1);
          const fx_ = this.pos.x + rx, fz = this.pos.z + rz;
          const fy = this.getHeight(fx_, fz);
          _SW_POS.set(fx_, fy + 0.10, fz);
          _SW_VEL.set(-this.vel.x * 0.10, effGrav < 10 ? 1.35 : 0.85, -this.vel.z * 0.10);
          this.fx.spawn(_SW_POS, {
            color: this._dustColor(), size: 0.38, life: effGrav < 10 ? 0.85 : 0.55, normal: true, opacity: 0.52,
            vel: _SW_VEL, drag: 2.2
          });
        }
      }
    }

    // 4. Auto-follow chase camera
    this.lookIdle = this.lookHeld ? 0 : (this.lookIdle || 0) + dt;
    if (this.lookIdle > 0.35 && planar > 1.8 && this.introT <= 0 && !this.probeCamW) {
      const behind = this.yaw + Math.PI;
      let d = behind - this.camYaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const away = -(this.vel.x * Math.sin(this.camYaw) + this.vel.z * Math.cos(this.camYaw)) / planar;
      const strafeSafe = Math.abs(input.mx) > 0.7 && Math.abs(input.my) < 0.25 ? 0.28 : 1.0;
      const rate = 2.6 * strafeSafe * clamp(planar / Math.max(1, topSpeed), 0.25, 1) * (0.42 + 0.58 * Math.max(0, away)) * clamp((this.lookIdle - 0.35) * 2.5, 0, 1);
      this.camYaw += d * clamp(dt * rate, 0, 1);
    }

    // 5. Full articulated IK astronaut animation
    this.squash = damp(this.squash, 0, 8.2, dt);
    this.astronaut.root.position.copy(this.pos);
    this.astronaut.root.rotation.set(0, this.yaw, 0);
    this.astronaut.root.scale.set(1 + this.squash * 0.14, 1 - this.squash * 0.18, 1 + this.squash * 0.14);
    const animMode = input.jetpack ? 'jet' : (!this.grounded && (this._coyoteUsed || this.airT > 0.12)) ? (this.velY > 0.8 ? 'jump' : 'fall') : planar > 1.0 ? 'walk' : 'idle';
    const spdK = clamp(planar / 11.2, 0, 1.35);
    const gaitRate = effGrav < 10 ? (3.9 + 3.1 * spdK) : (5.4 + 5.2 * spdK);
    this.gait = ((this.gait || 0) + dt * gaitRate) % (Math.PI * 200);
    let interestPos = this.nearFeature?.pos || null;
    if (!interestPos) {
      let bestD = 36;
      for (const f of this.features) {
        if (f.scanned) continue;
        const fd = Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
        if (fd < bestD) { bestD = fd; interestPos = f.pos; }
      }
    }
    this.astronaut.update(t, animMode, {
      gait: this.gait,
      dt,
      lean: spdK * (effGrav < 10 ? 0.22 : 0.15),
      turnBank: this._turnBank || 0,
      stride: clamp(0.45 + spdK * 0.65, 0.45, 1.15),
      speed: planar,
      velY: this.velY,
      gravity: effGrav,
      grounded: this.grounded && !deckless,
      jetpack: !!input.jetpack,
      groundY,
      squash: this.squash,
      scanning: !!this._toolActive || this.scanBeamT > 0,
      lookTarget: interestPos,
      getHeight: (spec.mode !== 'clouddeck') ? (x, z) => this.getHeight(x, z) : null
    });
    this.shoulderDrone?.update(dt, t, this.pos, this.yaw, interestPos);

    // Suit Mk.III holographic glider winglets visual attached to astronaut backpack
    if (this._wingGliding) {
      const wm = this._ensureHoloWings();
      if (wm) {
        wm.visible = true;
        wm.rotation.z = clamp((this._turnBank || 0) * 1.4, -0.36, 0.36);
        wm.scale.set(1.0 + Math.sin(t * 14) * 0.03, 1, 1);
      }
    } else if (this._wingMesh) {
      this._wingMesh.visible = false;
    }

    // Contact shadow: shrinks & fades with height
    if (this.shadow) {
      const h = Math.max(0, this.pos.y - groundY);
      this.shadow.visible = !deckless;
      this.shadow.position.set(this.pos.x, groundY + 0.06, this.pos.z);
      this.shadow.scale.setScalar(clamp(0.95 - h * 0.025, 0.35, 0.95));
      this.shadow.material.opacity = clamp(1 - h * 0.05, 0.15, 1);
    }

    this._updateWorldCommon(dt, t, callbacks);
  }

  // Shared per-frame world update (walking or driving).
  _updateWorldCommon(dt, t, callbacks) {
    const spec = this.spec;
    const ecLight = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    if (this._baseSunInt !== undefined && !this._skyTransition) {
      const lb = ecLight?.lightBrightness ?? 1;
      if (this.sunL.userData) this.sunL.userData.baseInt = this._baseSunInt;
      if (this.hemi.userData) this.hemi.userData.baseInt = this._baseHemiInt;
      this.sunL.intensity = this._baseSunInt * lb;
      this.hemi.intensity = this._baseHemiInt * lb;
    }
    if (this.companion) this.companion.userData.update(t, this.scanBeamT > 0 ? 'happy' : 'idle');
    if (this.scanBeamT > 0 && this.scanBeam) {
      this.scanBeamT -= dt;
      this.scanBeam.material.opacity = clamp(this.scanBeamT / 0.55, 0, 1) * 0.72;
      if (this.scanBeamT <= 0) this.scanBeam.visible = false;
    }

    // Update pulsing tap-to-walk / rover waypoint beacon
    if (this.walkTarget) {
      const b = this._ensureWalkBeacon();
      b.g.visible = true;
      b.g.position.set(this.walkTarget.x, this.getHeight(this.walkTarget.x, this.walkTarget.z) + 0.08, this.walkTarget.z);
      const pulse = (t * 1.45) % 1;
      b.outer.scale.setScalar(0.75 + pulse * 1.35);
      b.outerM.opacity = (1 - pulse) * 0.85;
      b.inner.scale.setScalar(0.9 + Math.sin(t * 5) * 0.12);
    } else if (this.walkBeacon) {
      this.walkBeacon.g.visible = false;
    }

    // 5. Sky props & weather
    for (const sa of this.skyAnims) {
      if (sa.spinY) sa.obj.rotation.y += sa.spinY * dt;
      if (sa.spinZ) sa.obj.rotation.z += sa.spinZ * dt;
      if (sa.wave) sa.obj.position.y += Math.sin(t * 1.4 + sa.wave) * 0.04;
      if (sa.bobY !== undefined) sa.obj.position.y = sa.bobY + Math.sin(t * (sa.bobFreq || 1.6) + (sa.phase || 0)) * (sa.bobAmp || 0.35);
    }
    if (this.weatherPts) {
      const a = this.weatherPts.geometry.attributes.position;
      const fall = spec.weather === 'embers' ? -2.4 : spec.weather === 'diamonds' ? 7.5 : spec.weather === 'rain' ? 9 : 3.2;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) - fall * dt;
        if (y < 0) y = 34;
        if (y > 34) y = 0;
        a.setY(i, y);
      }
      a.needsUpdate = true;
      this.weatherPts.position.set(this.pos.x * 0.6, 0, this.pos.z * 0.6);
    }

    // 6. Samples (gentle magnet when close + proximity shimmer + named geological specimens!)
    const rpgSurf = typeof window !== 'undefined' ? window.RPGProgression?.tuning?.() : null;
    const effMagnetR = Math.max(
      this.magnetR || 4.2,
      rpgSurf?.surfMagnet || 4.2,
      (this.rover?.active && rpgSurf?.roverGraviton) ? 14.0 : 0
    );
    for (const s of this.samples) {
      if (s.taken) continue;
      const d = s.mesh.position.distanceTo(this.pos);
      const nearShimmer = d < 14 ? (1 + 0.14 * Math.sin(t * 6.5 + s.k)) : 1.0;
      s.mesh.rotation.y = t * (d < 14 ? 3.2 : 2.0) + s.k;
      s.mesh.position.y = s.baseY + Math.sin(t * 3 + s.k) * 0.2;
      s.mesh.scale.setScalar(1.15 * nearShimmer);
      if (d < effMagnetR) {
        _SW_POS.set(this.pos.x, this.pos.y + 1, this.pos.z);
        s.mesh.position.lerp(_SW_POS, clamp(dt * 6, 0, 1));
      }
      if (d < 2.2) {
        s.taken = true;
        s.mesh.visible = false;
        this.samplesTaken++;
        const acc = s.accent || this.spec?.features?.[0]?.glow || 0x55e8ff;
        this.fx.burst(s.mesh.position, { count: 20, speed: 5.0, size: 0.40, life: 0.75, colors: [acc, 0xffd24a, 0xffffff] });
        callbacks.onSample(this.samplesTaken, this.samples.length);
        if (s.specimen && this.samplesTaken < this.samples.length && typeof showBanner === 'function') {
          showBanner(`Collected <b>${s.specimen}</b> (${this.samplesTaken}/${this.samples.length}) · +3 ◆`, 2.2);
        }
      }
    }

    // 7. Proximity & Effortless Walk-Up Auto-Discovery!
    const inDrone = !!this.drone?.active;
    let bestF = null, bestFD = Infinity;
    for (const f of this.features) {
      if (f._arriveCooldown > 0) f._arriveCooldown = Math.max(0, f._arriveCooldown - dt);
      // Subtle, tasteful pulsing ground halo
      const baseR = f.scanned ? 1.55 : 2.1;
      if (f.ring) f.ring.scale.setScalar(baseR + Math.sin(t * 2.2) * (f.scanned ? 0.05 : 0.1));
      if (!inDrone) {
        const d = Math.hypot(this.pos.x - f.pos.x, this.pos.z - f.pos.z);
        const arriveR = this._featureArriveRadius(f);
        const scanR = Math.max(SCAN_RANGE, arriveR);
        if (d < scanR && d < bestFD) { bestFD = d; bestF = f; }
        if (!f.scanned && d <= arriveR && !(f._arriveCooldown > 0)) {
          f._arriveCooldown = 14;
          this._finishScan(f, callbacks?.onFeatureScanned || this.onFeatureScanned);
        }
      }
    }
    this.nearFeature = inDrone ? null : bestF;
    this.nearBase = !inDrone && Math.hypot(this.pos.x - this.basePos.x, this.pos.z - this.basePos.z) < 7.0;
    this.nearShip = !inDrone && Math.hypot(this.pos.x - this.shipPos.x, this.pos.z - this.shipPos.z) < 6.5;

    this._updateSky(dt, t);
    this._updateBiomeScenery?.(dt, t);
    this._updateToys(dt, t, callbacks);
    this._updatePlanetModule?.(dt, t, callbacks);
    this._updateRoute(dt, t, callbacks);
    this._updateV5Tools?.(dt, t, callbacks);
    this.footprints?.update(t);
    this._updateRoverWake?.(dt, t);
    this.fx.update(dt);
  }

  _dustColor() {
    return this.spec.groundA ?? this.spec.deckB ?? 0xb0b5bf;
  }

  _footprintColor() {
    if (this.bodyId === 'comet') return 0x42586e;
    if (this.bodyId === 'europa' || this.bodyId === 'enceladus' || this.bodyId === 'haumea' || this.bodyId === 'eris') return 0x4e6c88;
    if (this.bodyId === 'triton') return 0x6c5460;
    if (this.bodyId === 'ceres') return 0x262930;
    const hex = this._dustColor();
    const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
    const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    // Gently darkened relative to ground color for subtle, physically grounded boot impressions
    const k = lum > 0.55 ? 0.44 : 0.38;
    return ((Math.round(r * k) & 255) << 16) | ((Math.round(g * k) & 255) << 8) | (Math.round(b * k) & 255);
  }

  _ensureHoloWings() {
    if (this._wingMesh) return this._wingMesh;
    if (!this.astronaut?.root) return null;
    const grp = new THREE.Group();
    grp.position.set(0, 1.18, -0.22);
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0x58f0ff, transparent: true, opacity: 0.42,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ribMat = new THREE.MeshBasicMaterial({
      color: 0xe6fbff, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const wingGeo = typeof GEO !== 'undefined' && GEO.box ? GEO.box : new THREE.BoxGeometry(1, 1, 1);
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(wingGeo, wingMat);
      panel.scale.set(1.18, 0.03, 0.46);
      panel.position.set(s * 0.72, 0.04, -0.06);
      panel.rotation.set(0.08, -s * 0.24, s * 0.12);
      grp.add(panel);
      const rib = new THREE.Mesh(wingGeo, ribMat);
      rib.scale.set(1.22, 0.04, 0.06);
      rib.position.set(s * 0.72, 0.05, 0.12);
      rib.rotation.set(0.06, -s * 0.24, s * 0.12);
      grp.add(rib);
    }
    grp.visible = false;
    this.astronaut.root.add(grp);
    this._wingMesh = grp;
    return grp;
  }

  _land(speed, peakH = 0) {
    if (this._cushionActive) {
      // Suit Mk.IV Quantum Hover Cushion: silky zero-impact landing with zero shake!
      this.squash = 0.14;
      audio?.tone?.(587.33, { type: 'sine', dur: 0.22, vol: 0.075, slide: 440, lp: 2200, echo: true });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        _SW_POS.set(this.pos.x + Math.cos(a) * 0.65, this.pos.y + 0.14, this.pos.z + Math.sin(a) * 0.65);
        _SW_VEL.set(Math.cos(a) * 3.8, 0.45, Math.sin(a) * 3.8);
        this.fx.spawn(_SW_POS, { color: 0x5ae6a8, size: 0.30, life: 0.48, vel: _SW_VEL });
      }
      return;
    }
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const gravScale = ec?.gravityScale ?? 1;
    const shakeMul = ec?.shakeScale ?? 1;
    const grav = (this.spec?.gravity || 12) * gravScale;
    const lowG = clamp((14 - grav) / 10, 0, 1);
    const s = clamp((speed - 4.5) / 10, 0, 1);
    const heavyDrop = peakH > 4.5;
    const dropBoost = heavyDrop ? clamp((peakH - 4.5) / 8, 0.28, 0.85) : 0;
    this.squash = clamp(0.35 + s * 0.65 + (heavyDrop ? 0.34 + dropBoost * 0.24 : 0), 0, 1.32);
    const reduced = !!(PLATFORM.reducedMotion || window.ComfortUI?.isReducedMotion?.());
    if (!reduced && shakeMul > 0) {
      const gravSpring = lerp(1.0, 0.72, lowG);
      this.camShakeY = (-0.34 - s * 0.56 - dropBoost * 0.34) * gravSpring * shakeMul;
    }
    audio.landThud(clamp(s + dropBoost * 0.45, 0.2, 1.25));
    const dustCol = this._dustColor();
    const n = Math.round(12 + s * 20 + (heavyDrop ? 12 : 0));
    const dustLife = lerp(0.68, 1.24, lowG) * (heavyDrop ? 1.18 : 1.0);
    const ringSpd = (3.2 + s * 4.4 + dropBoost * 2.8) * lerp(1.0, 1.24, lowG);
    const ringR = heavyDrop ? 0.76 : 0.55;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      _SW_POS.set(this.pos.x + Math.cos(a) * ringR, this.pos.y + 0.14, this.pos.z + Math.sin(a) * ringR);
      _SW_VEL.set(Math.cos(a) * ringSpd, 0.65 + Math.random() * (0.9 + lowG * 0.9 + dropBoost * 0.75), Math.sin(a) * ringSpd);
      this.fx.spawn(_SW_POS, {
        color: dustCol, size: 0.46 + s * 0.24 + dropBoost * 0.16, life: dustLife, normal: true, opacity: heavyDrop ? 0.66 : 0.58, drag: lerp(3.0, 1.65, lowG),
        vel: _SW_VEL
      });
    }
    if (s > 0.35 || heavyDrop) {
      _SW_POS.set(this.pos.x, this.pos.y + 0.22, this.pos.z);
      this.fx.burst(_SW_POS, {
        count: Math.round(6 + s * 10 + (heavyDrop ? 8 : 0)), speed: 2.8 + s * 2.4 + dropBoost * 1.9, size: 0.36 + dropBoost * 0.12, life: dustLife * 0.75,
        colors: [dustCol, this.spec?.features?.[0]?.glow || 0x8ef2ff], normal: true
      });
    }
  }
}
