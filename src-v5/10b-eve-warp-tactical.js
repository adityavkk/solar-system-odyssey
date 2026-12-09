// ============================================================================
// 10b-eve-warp-tactical.js — EVE Online core spaceflight systems:
//   1. WarpTunnelFX    3D volumetric GPU relativistic warp tunnel + stretched
//                      star-needle streaks + hull harmonic warp bubble shimmer
//   2. WarpDrive       Align -> Spool -> Warp Tunnel -> Terminator Decel
//                      state machine framing every world's sunlit terminator!
//   3. OrbitPilot      Smooth automated orbital flyby (inclined over Saturn's
//                      rings!) freeing the player to use the 360° camera
//   4. TacticalOverlay Optional (O key, OFF by default) crisp 3D concentric
//                      distance rings & heading / target orbital vectors
// ============================================================================

class WarpTunnelFX {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);

    // Outer & inner open-ended cylinders oriented along +z (ship forward axis)
    const cylOuter = new THREE.CylinderGeometry(1.1, 11, 130, 48, 1, true);
    cylOuter.rotateX(Math.PI / 2);
    this.tunnelMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uIntensity: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime, uIntensity;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y);
        }
        void main() {
          float ang = vUv.x * 6.283185;
          float z = vUv.y; // 1 = vanishing point far ahead, 0 = open aft mouth behind camera
          // Seamless periodic angular coordinates; features stream aft (toward z = 0)
          vec2 u1 = vec2(cos(ang) * 3.0 + sin(ang) * 3.0, z * 3.2 + uTime * 4.4);
          vec2 u2 = vec2(cos(ang * 2.0) * 5.0, z * 5.5 + uTime * 7.8);
          float streak1 = pow(n2(vec2(vUv.x * 38.0, z * 2.2 + uTime * 5.5)), 2.2);
          float streak2 = pow(n2(vec2(vUv.x * 72.0 + 13.7, z * 3.5 + uTime * 9.5)), 3.0);
          float ribbon = n2(u1) * 0.6 + n2(u2) * 0.4;
          float endFade = smoothstep(0.0, 0.3, z);
          float core = smoothstep(0.7, 1.0, z);
          ribbon += core * 0.9; streak1 += core * 0.5;
          vec3 colCyan = vec3(0.24, 0.78, 1.0) * (streak1 * 0.95 + ribbon * 0.35);
          vec3 colViolet = vec3(0.32, 0.38, 0.95) * ribbon * 0.42;
          vec3 colCore = vec3(0.88, 0.97, 1.0) * streak2 * 1.15;
          vec3 col = (colCyan + colViolet + colCore) * endFade * uIntensity;
          float a = clamp((streak1 * 0.5 + streak2 * 0.65 + ribbon * 0.22) * endFade * uIntensity, 0.0, 0.92);
          gl_FragColor = vec4(col, a);
        }`
    });
    const outerMesh = new THREE.Mesh(cylOuter, this.tunnelMat);
    outerMesh.position.z = 26;
    this.root.add(outerMesh);

    // Relativistic star-streak lines (instanced razor-thin stretched planes streaming aft!)
    const streakCount = 160;
    const planeGeo = new THREE.PlaneGeometry(0.09, 1);
    planeGeo.rotateX(Math.PI / 2);
    this.streakMat = new THREE.MeshBasicMaterial({
      color: 0xd8f6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, depthWrite: false, fog: false
    });
    this.streaks = new THREE.InstancedMesh(planeGeo, this.streakMat, streakCount);
    this.streaks.frustumCulled = false;
    this._streakMeta = [];
    const rng = makeRng(7713);
    for (let i = 0; i < streakCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = 1.8 + Math.pow(rng(), 0.75) * 9.5;
      this._streakMeta.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        a,
        z: (rng() - 0.3) * 110,
        len: 7 + rng() * 18,
        spd: 140 + rng() * 150
      });
    }
    this.root.add(this.streaks);

    // Subtle harmonic warp bubble shell hugging the frigate during spool & transit
    this.bubbleMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: GLOBAL_TIME, uAlpha: { value: 0 } },
      vertexShader: `
        varying vec3 vN; varying vec3 vW; varying vec3 vP;
        void main() {
          vP = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        varying vec3 vN; varying vec3 vW; varying vec3 vP;
        uniform float uTime, uAlpha;
        void main() {
          vec3 V = normalize(cameraPosition - vW);
          float fres = pow(1.0 - abs(dot(normalize(vN), V)), 2.6);
          float wave = 0.65 + 0.35 * sin(vP.z * 9.0 - uTime * 16.0);
          float bow = smoothstep(-1.0, 0.85, vP.z);
          float a = fres * wave * (0.35 + 0.65 * bow) * uAlpha;
          vec3 col = mix(vec3(0.32, 0.80, 1.0), vec3(0.92, 0.98, 1.0), bow * fres);
          gl_FragColor = vec4(col * a * 1.4, clamp(a, 0.0, 1.0));
        }`
    });
    this.bubble = new THREE.Mesh(GEO.sphereHi, this.bubbleMat);
    this.bubble.scale.set(1.25, 0.82, 1.95);
    this.bubble.position.set(0, 0.22, 0.05);
    this.root.add(this.bubble);

    // Distant warp exit flash ring ahead along axis
    this.vortexSprite = makeCoronaSprite(16, 0x8be8ff, 0.0);
    this.vortexSprite.position.set(0, 0.4, 72);
    this.root.add(this.vortexSprite);

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3();
    this._p = new THREE.Vector3();
  }

  update(dt, pos, heading, tunnelAmt, bubbleAmt) {
    const show = tunnelAmt > 0.01 || bubbleAmt > 0.01;
    this.root.visible = show;
    if (!show) return;
    this.root.position.copy(pos);
    this.root.rotation.set(0, heading, 0);

    this.tunnelMat.uniforms.uIntensity.value = tunnelAmt * 0.88;
    this.bubbleMat.uniforms.uAlpha.value = bubbleAmt * 0.62;
    this.streakMat.opacity = tunnelAmt * 0.85;
    if (this.vortexSprite.material.uniforms?.uStrength) {
      this.vortexSprite.material.uniforms.uStrength.value = tunnelAmt * 0.95;
    }

    if (tunnelAmt > 0.01) {
      for (let i = 0; i < this._streakMeta.length; i++) {
        const s = this._streakMeta[i];
        s.z -= s.spd * (0.4 + tunnelAmt * 1.2) * dt;
        if (s.z < -38) s.z += 118;
        this._p.set(s.x, s.y + 0.4, s.z);
        this._e.set(0, 0, s.a);
        this._q.setFromEuler(this._e);
        this._s.set(0.9 + tunnelAmt * 0.5, 1, s.len * (0.35 + tunnelAmt * 1.25));
        this._m.compose(this._p, this._q, this._s);
        this.streaks.setMatrixAt(i, this._m);
      }
      this.streaks.instanceMatrix.needsUpdate = true;
    }
  }
}

// --- Terminator-Aware Arrival Calculator -----------------------------------
// Drops the frigate onto the dramatic sunlit terminator flank so Earth reveals
// glowing city lights alongside sunlit oceans/clouds, Saturn reveals crisp ring
// shadows, and Sun arrives at monumental solar-visor scale!
function computeArrivalPose(world, sigs, ref) {
  const center = new THREE.Vector3();
  let standOff = 12;
  let elev = 1.6;
  let orbitR = 12;
  let incline = 0.06;

  if (ref.kind === 'sig') {
    const it = sigs.get(ref.id);
    if (!it) return null;
    center.copy(it.worldPos);
    orbitR = it.def.orbitRadius || 4.5;
    standOff = orbitR;
    const elevMag = clamp(orbitR * 0.22, 0.9, 3.8);
    elev = it.id === 'enceladus_plume' ? -elevMag : elevMag;
    incline = 0.14;
    // Place on sunlit 3/4 side looking back across the probe toward stars/sun flank
    const toSun = center.lengthSq() > 1 ? center.clone().negate().normalize() : new THREE.Vector3(1, 0, 0);
    const side = new THREE.Vector3(-toSun.z, 0, toSun.x).normalize();
    const offset = toSun.multiplyScalar(standOff * 0.65).addScaledVector(side, standOff * 0.76);
    if (it.id === 'jwst') offset.negate(); // frame JWST's gleaming 18 gold hexagonal mirrors!
    const pos = center.clone().add(offset);
    pos.y = center.y + elev;
    const heading = Math.atan2(center.x - pos.x, center.z - pos.z);
    return { center, pos, heading, orbitR, elev, incline, name: it.def.name };
  }

  const rec = world.bodies.get(ref.id);
  if (!rec) return null;
  world.getBodyWorldPos(ref.id, center);
  const r = rec.radius || 3;
  const hasRings = !!(rec.def && rec.def.rings);

  if (ref.id === 'sun') {
    standOff = r * 2.65; // ~365 u: monumental granulation/sunspots via solar-visor auto-exposure!
    orbitR = standOff;
    elev = 28;
    incline = 0.08;
  } else if (hasRings && ref.id === 'saturn') {
    standOff = rec.def.rings.outer + 40; // ~146 u
    orbitR = standOff;
    elev = 36; // elevated above ring plane for breathtaking Cassini Division vista!
    incline = 0.24;
  } else if (hasRings) {
    standOff = rec.def.rings.outer + clamp(r * 0.8, 5.5, 22);
    orbitR = standOff;
    elev = clamp(r * 0.5, 2.2, 14);
    incline = 0.16;
  } else if (ref.id === 'comet') {
    standOff = 8.5;
    orbitR = 8.5;
    elev = 1.6;
    incline = 0.08;
  } else {
    standOff = clamp(r * 2.75, 5.4, 155);
    orbitR = standOff;
    elev = clamp(r * 0.30, 0.9, 18);
    incline = 0.08;
  }

  // Angle ~62 deg off the sunline puts the terminator square across the planet's face!
  // On Earth this frames glowing night city lights right next to sunlit oceans & clouds.
  const sunAng = ref.id === 'sun' ? 0.68 : Math.atan2(-center.z, -center.x);
  const termOffset = ref.id === 'earth' ? 1.48 : ref.id === 'saturn' ? 1.02 : 1.12;
  const a = sunAng + termOffset;
  const pos = new THREE.Vector3(
    center.x + Math.cos(a) * standOff,
    center.y + elev,
    center.z + Math.sin(a) * standOff
  );
  const heading = Math.atan2(center.x - pos.x, center.z - pos.z);
  return { center, pos, heading, orbitR, elev, incline, name: rec.def.name };
}

// --- EVE Warp Drive State Machine: idle | align | spool | warp | decel -----
class WarpDrive {
  constructor() {
    this.stage = 'idle'; // idle | align | spool | warp | decel
    this.target = null;  // { kind: 'world'|'sig', id }
    this.autoLand = false;
    this.autoOrbit = true;
    this.t = 0;
    this.dur = 1;
    this.startPos = new THREE.Vector3();
    this.endPos = new THREE.Vector3();
    this.startHeading = 0;
    this.warpHeading = 0;
    this.totalDist = 0;
    this.auPerSec = 0;
    this.tunnelAmt = 0;
    this.bubbleAmt = 0;
    this.spoolFrac = 0;
    this.arrival = null;
    this._sunArcDir = new THREE.Vector3();
    this._sunArcAmp = 0;
    this._sunArcPow = 1;
    this._warpFrac = 0.94;
    this._prevPos = new THREE.Vector3();
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._tmpC = new THREE.Vector3();
  }

  _computeSunAvoidance(world) {
    this._sunArcAmp = 0;
    this._sunArcPow = 1;
    this._sunArcDir.set(0, 1, 0);
    // Keep decel handoff within ~28 u of target so long interplanetary warps never drop short inside the Sun
    this._warpFrac = 1 - Math.min(0.06, 28 / Math.max(20, this.totalDist));
    const sunRec = world && world.bodies ? world.bodies.get('sun') : null;
    const sunR = (sunRec && sunRec.radius) ? sunRec.radius : 138;
    const safeR = sunR + 28; // ~166 u clearance around giant Sun core

    const ab = this._tmpA.subVectors(this.endPos, this.startPos);
    const lenSq = ab.lengthSq();
    if (lenSq < 1) return;

    // Closest point on chord [startPos, endPos] to Sun origin (0, 0, 0)
    const tClose = clamp(-this.startPos.dot(ab) / lenSq, 0, 1);
    const closest = this._tmpB.copy(this.startPos).addScaledVector(ab, tClose);
    const closestDist = closest.length();
    if (closestDist >= safeR) return;

    // Perpendicular lateral + vertical arch direction away from the Sun
    const abHat = this._tmpC.copy(ab).divideScalar(Math.sqrt(lenSq));
    const upPerp = new THREE.Vector3(0, 1, 0).addScaledVector(abHat, -abHat.y);
    if (upPerp.lengthSq() > 1e-4) upPerp.normalize();
    else upPerp.set(0, 1, 0);

    const latPerp = new THREE.Vector3();
    if (closestDist > 1.0) {
      latPerp.copy(closest).addScaledVector(abHat, -closest.dot(abHat));
    }
    if (latPerp.lengthSq() > 1e-4) {
      latPerp.normalize();
    } else {
      latPerp.set(-abHat.z, 0, abHat.x);
      if (latPerp.lengthSq() > 1e-4) latPerp.normalize();
      else latPerp.set(1, 0, 0);
    }

    // Blend lateral sweep with a graceful vertical arch, keeping dot(closest, arcDir) >= 0
    const upSign = (closestDist > 1.0 && closest.dot(upPerp) < -0.5 * closestDist) ? -1 : 1;
    this._sunArcDir.copy(latPerp).multiplyScalar(0.88).addScaledVector(upPerp, 0.47 * upSign);
    this._sunArcDir.addScaledVector(abHat, -this._sunArcDir.dot(abHat));
    if (this._sunArcDir.lengthSq() > 1e-4) this._sunArcDir.normalize();
    else this._sunArcDir.copy(latPerp);

    // Peak sinusoidal arch right at chord fraction tClose: sin(PI * t^p) = 1 when t = tClose
    const tc = clamp(tClose, 0.01, 0.99);
    this._sunArcPow = Math.log(0.5) / Math.log(tc);
    const cosProj = closestDist > 1e-4 ? Math.max(0, closest.dot(this._sunArcDir) / closestDist) : 0;
    this._sunArcAmp = Math.max(0, safeR - closestDist * cosProj) + 12;
  }

  get active() { return this.stage !== 'idle'; }

  cancel() {
    this.stage = 'idle';
    this.target = null;
    this.autoLand = false;
    this.tunnelAmt = 0;
    this.bubbleAmt = 0;
    this.spoolFrac = 0;
    this.auPerSec = 0;
  }

  begin(ref, shipPos, shipHeading, world, sigs, { autoLand = false, autoOrbit = true } = {}) {
    const arr = computeArrivalPose(world, sigs, ref);
    if (!arr) return false;
    const dist = shipPos.distanceTo(arr.pos);
    this.target = { kind: ref.kind, id: ref.id };
    this.arrival = arr;
    this.autoLand = autoLand;
    this.autoOrbit = autoOrbit;
    this.startPos.copy(shipPos);
    this.endPos.copy(arr.pos);
    this.startHeading = shipHeading;
    this.totalDist = dist;
    this.warpHeading = dist > 0.5 ? Math.atan2(arr.pos.x - shipPos.x, arr.pos.z - shipPos.z) : shipHeading;
    this.t = 0;

    if (dist < 16) {
      // Already right next to target: smooth short glide right into decel!
      this.stage = 'decel';
      this.dur = 0.55;
      this.tunnelAmt = 0;
      this.bubbleAmt = 0.25;
      return 'short';
    }
    this.stage = 'align';
    this.dur = 0.72;
    this.spoolFrac = 0;
    this.tunnelAmt = 0;
    this.bubbleAmt = 0.1;
    return 'warp';
  }

  // Advances warp drive and writes updated kinematics into out = { pos, heading, speed, bank, pitch, fov }
  // Returns stage transition events: 'spool' | 'enter' | 'exit' | 'arrived' | null
  update(dt, world, sigs, out) {
    if (this.stage === 'idle') return null;
    this.t += dt;
    let evt = null;

    // Track moving planets / probes smoothly
    const liveArr = computeArrivalPose(world, sigs, this.target);
    if (liveArr) {
      this.arrival = liveArr;
      this.endPos.copy(liveArr.pos);
    }

    if (this.stage === 'align') {
      const u = clamp(this.t / this.dur, 0, 1);
      const want = Math.atan2(this.endPos.x - out.pos.x, this.endPos.z - out.pos.z);
      this.warpHeading = want;
      let diff = want - out.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      out.heading += clamp(diff, -5.2 * dt, 5.2 * dt);
      out.bank = clamp(-diff * 0.9, -0.58, 0.58);
      out.speed = damp(out.speed, 32, 3.8, dt);
      out.pos.x += Math.sin(out.heading) * out.speed * dt;
      out.pos.z += Math.cos(out.heading) * out.speed * dt;
      this.spoolFrac = u * 0.42;
      this.bubbleAmt = u * 0.35;
      this.tunnelAmt = 0;
      this.auPerSec = 0;
      out.fov = 52 - u * 3.5;

      if (u >= 1 || (u > 0.45 && Math.abs(diff) < 0.08)) {
        this.stage = 'spool';
        this.t = 0;
        this.dur = 0.65;
        this.startPos.copy(out.pos);
        evt = 'spool';
      }
    } else if (this.stage === 'spool') {
      const u = clamp(this.t / this.dur, 0, 1);
      const e = u * u;
      this.warpHeading = Math.atan2(this.endPos.x - out.pos.x, this.endPos.z - out.pos.z);
      let diff = this.warpHeading - out.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      out.heading += diff * clamp(dt * 10, 0, 1);
      out.bank = damp(out.bank, 0, 6, dt);
      out.speed = lerp(32, 95, e);
      out.pos.x += Math.sin(out.heading) * out.speed * dt;
      out.pos.z += Math.cos(out.heading) * out.speed * dt;
      this.spoolFrac = 0.42 + u * 0.58;
      this.bubbleAmt = 0.35 + u * 0.65;
      this.tunnelAmt = Math.pow(u, 2.4) * 0.32;
      this.auPerSec = 0;
      out.fov = 48.5 - u * 4.5 + Math.pow(u, 4) * 14; // crisp anticipation pullback

      if (u >= 1) {
        this.stage = 'warp';
        this.t = 0;
        this.startPos.copy(out.pos);
        this.totalDist = Math.max(20, this.startPos.distanceTo(this.endPos));
        // Punchy, dramatic, never tedious: 1.5s for nearby worlds up to 3.6s across grand frontier
        this.dur = clamp(1.35 + Math.sqrt(this.totalDist) * 0.028, 1.5, 3.6);
        this._computeSunAvoidance(world);
        // Real heliocentric AU covered (scene is compressed) drives the AU/s readout
        this.realAU = Math.max(0.02, toRealAU(this.startPos, _realA).distanceTo(toRealAU(this.endPos, _realB)));
        evt = 'enter';
      }
    } else if (this.stage === 'warp') {
      const u = clamp(this.t / this.dur, 0, 1);
      // Smooth S-curve relativistic transit with slight plateau at peak velocity
      const s = u < 0.5
        ? 4 * u * u * u
        : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const bell = Math.sin(u * Math.PI);
      const chordT = s * this._warpFrac;
      this._prevPos.copy(out.pos);
      out.pos.lerpVectors(this.startPos, this.endPos, chordT);
      if (this._sunArcAmp > 0) {
        // Sun-avoidance curved warp arc peaks right at closest solar approach so ship clears the 138 u core
        const arch = chordT > 0 ? Math.sin(Math.PI * Math.pow(chordT, this._sunArcPow)) : 0;
        out.pos.addScaledVector(this._sunArcDir, arch * this._sunArcAmp);
      } else {
        // Gentle subtle vertical arc on clear interplanetary chords
        out.pos.y += bell * clamp(this.totalDist * 0.02, 2, 24);
      }
      const dx = out.pos.x - this._prevPos.x;
      const dz = out.pos.z - this._prevPos.z;
      this.warpHeading = (this._sunArcAmp > 0 && (dx * dx + dz * dz) > 1e-4)
        ? Math.atan2(dx, dz)
        : Math.atan2(this.endPos.x - this.startPos.x, this.endPos.z - this.startPos.z);
      out.heading = this.warpHeading;
      out.bank = Math.sin(u * Math.PI * 2) * 0.05;
      this.spoolFrac = 1;
      this.tunnelAmt = clamp(0.32 + Math.pow(bell, 0.55) * 0.78, 0, 1);
      this.bubbleAmt = 0.72 + bell * 0.28;
      this.auPerSec = (this.realAU / this.dur) * (0.18 + Math.pow(bell, 0.85) * 0.95) / 0.75;
      out.speed = 240 + bell * 360;
      out.fov = 58 + Math.pow(bell, 0.65) * 22;

      if (u >= 1) {
        this.stage = 'decel';
        this.t = 0;
        this.dur = 0.72;
        this.startPos.copy(out.pos);
        evt = 'exit';
      }
    } else if (this.stage === 'decel') {
      const u = clamp(this.t / this.dur, 0, 1);
      const e = 1 - Math.pow(1 - u, 3);
      out.pos.lerpVectors(this.startPos, this.endPos, e);
      // Smoothly turn tangent/toward the arrived target for gorgeous framing
      const arrH = this.arrival ? this.arrival.heading : out.heading;
      let diff = arrH - out.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      out.heading += diff * clamp(dt * 4.5, 0, 1);
      out.bank = clamp(-diff * 0.35 * (1 - u), -0.35, 0.35);
      this.tunnelAmt = Math.pow(1 - u, 2.2) * 0.35;
      this.bubbleAmt = (1 - u) * 0.45;
      this.spoolFrac = 1 - u;
      this.auPerSec = u < 0.35 ? (1 - u / 0.35) * 0.4 : 0;
      out.speed = lerp(120, 16, e);
      out.fov = lerp(64, 50, e);

      if (u >= 1) {
        out.pos.copy(this.endPos);
        this.tunnelAmt = 0;
        this.bubbleAmt = 0;
        this.spoolFrac = 0;
        this.auPerSec = 0;
        this.stage = 'idle';
        evt = 'arrived';
      }
    }
    return evt;
  }
}
