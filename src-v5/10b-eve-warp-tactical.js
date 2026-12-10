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
          float streak1 = pow(max(n2(vec2(vUv.x * 38.0, z * 2.2 + uTime * 5.5)), 0.0001), 2.2);
          float streak2 = pow(max(n2(vec2(vUv.x * 72.0 + 13.7, z * 3.5 + uTime * 9.5)), 0.0001), 3.0);
          float ribbon = n2(u1) * 0.6 + n2(u2) * 0.4;
          float endFade = smoothstep(0.0, 0.3, z) * smoothstep(0.96, 0.58, z);
          float core = smoothstep(0.7, 1.0, z);
          ribbon += core * 0.35; streak1 += core * 0.22;
          vec3 colCyan = vec3(0.24, 0.78, 1.0) * (streak1 * 0.95 + ribbon * 0.35);
          vec3 colViolet = vec3(0.32, 0.38, 0.95) * ribbon * 0.42;
          vec3 colCore = vec3(0.88, 0.97, 1.0) * streak2 * 1.15;
          vec3 col = (colCyan + colViolet + colCore) * endFade * uIntensity * 0.52;
          float a = clamp((streak1 * 0.5 + streak2 * 0.65 + ribbon * 0.22) * endFade * uIntensity * 0.68, 0.0, 0.58);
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
      const r = 2.6 + Math.pow(rng(), 0.75) * 9.5;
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
          float fres = pow(max(1.0 - abs(dot(normalize(vN), V)), 0.0001), 2.6);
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

    this.tunnelMat.uniforms.uIntensity.value = tunnelAmt * 0.72;
    this.bubbleMat.uniforms.uAlpha.value = bubbleAmt * 0.48;
    this.streakMat.opacity = tunnelAmt * 0.52;
    if (this.vortexSprite.material.uniforms?.uStrength) {
      this.vortexSprite.material.uniforms.uStrength.value = tunnelAmt * 0.45;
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
  const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
  const arrivalMul = Math.max(0.25, ec?.arrivalDist ?? 1);
  const center = new THREE.Vector3();
  let standOff = 12;
  let elev = 1.6;
  let orbitR = 12;
  let incline = 0.06;

  if (ref.kind === 'sig') {
    const it = sigs.get(ref.id);
    if (!it) return null;
    center.copy(it.worldPos);
    orbitR = Math.max(3.2, (it.def.orbitRadius || 4.5) * arrivalMul);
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
    standOff = r * 2.65; // ~170 u at r=64: monumental granulation/sunspots via solar-visor auto-exposure!
    orbitR = standOff;
    elev = clamp(r * 0.24, 12, 28);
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
  } else if (rec.parentId) {
    // Keep every moon's arrival orbit strictly inside _moonCloseInnerUnits so lunar altitude
    // stays rock-solid (~2,034 km at Moon) across all orbital phases and OrbitPilot motion!
    standOff = clamp(r * 2.15, 4.8, 12.2);
    orbitR = standOff;
    elev = clamp(r * 0.30, 0.9, 18);
    incline = 0.08;
  } else {
    standOff = clamp(r * 2.75, 5.4, 155);
    orbitR = standOff;
    elev = clamp(r * 0.30, 0.9, 18);
    incline = 0.08;
  }

  // Apply live EngineConfig.arrivalDist multiplier with strict minimum safe clearance
  const minClear = Math.max(r * 1.45, hasRings ? (rec.def.rings.outer + 8) : 0);
  if (Math.abs(arrivalMul - 1) > 0.001) {
    standOff = Math.max(minClear, standOff * arrivalMul);
    orbitR = Math.max(minClear, orbitR * arrivalMul);
  } else {
    standOff = Math.max(minClear, standOff);
    orbitR = Math.max(minClear, orbitR);
  }

  // Place arrival pose on the LEADING sunlit flank so OrbitPilot (which advances angle += +angSpd * dt)
  // sweeps serenely ACROSS the sunlit 3/4 face (keeping Earth, Moon & Pluto brightly sunlit for 50-85+ s!):
  // - Earth: sunAng - 0.58 -> sweeps through radiant full Blue Marble (-0.58 -> 0.0 -> +0.75) into golden cities!
  // - Saturn: sunAng - 0.50 -> sunlit globe + crisp Cassini ring shadow vista!
  // - Pluto, Ceres, moons & all other planets: sunAng - 0.34 -> squarely sunlit arrival framing Tombaugh Regio & Occator!
  const toSun = center.lengthSq() > 1
    ? new THREE.Vector3(-center.x, 0, -center.z).normalize()
    : new THREE.Vector3(1, 0, 0);
  const sunAng = ref.id === 'sun' ? 0.68 : Math.atan2(toSun.z, toSun.x);
  const termOffset = ref.id === 'sun'
    ? 0.0
    : ref.id === 'earth'
      ? -0.58
      : ref.id === 'saturn'
        ? -0.50
        : -0.34;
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
    this.displaySpeedKmS = 0;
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
    this._tmpD = new THREE.Vector3();
    this._tmpE = new THREE.Vector3();
    this._tmpF = new THREE.Vector3();
    this._startTargetOff = new THREE.Vector3();
    this._decelStartOff = new THREE.Vector3();
    this._lastCenter = new THREE.Vector3();
    this._hasLastCenter = false;
    this._initialDist = 0;
    this._alignMoved = 0;
    this._spoolMoved = 0;
    this._usePolarWarp = false;
    this._usePolarDecel = false;
    this._warpEntrySlope = 0.12;
    this._warpExitSlope = 0.25;
    this._decelDur = 0.72;
    this._startSpeedKmS = 5.0;
    this._alignEndSpeedKmS = 12.0;
    this._spoolStartSpeedKmS = 12.0;
    this._warpEntrySpeedKmS = 2000;
    this._warpAvgKmS = 20000;
    this._decelStartSpeedKmS = 2000;
    this._targetOrbSpeedKmS = 1.5;
    this._decelStartR = 0;
    this._decelPrevR = Infinity;
    this._decelPrevKm = Infinity;
  }

  _warpSpeedScale() {
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    return clamp(ec?.warpSpeed ?? 1, 0.25, 4.0);
  }

  _measureGapKm(pos, world, sigs) {
    if (!pos || typeof computeSpaceGapKm !== 'function') return Infinity;
    let targetPos = this.arrival?.center || this.endPos;
    let targetR = 0;
    let targetRec = null;
    if (this.target?.kind === 'world' && world?.bodies) {
      const rec = world.bodies.get(this.target.id);
      if (rec && rec.worldPos) {
        targetPos = rec.worldPos;
        targetR = rec.radius || 0;
        targetRec = rec;
      }
    } else if (this.target?.kind === 'sig' && sigs) {
      const it = sigs.get(this.target.id);
      if (it && it.worldPos) targetPos = it.worldPos;
    }
    return computeSpaceGapKm(pos, targetPos, targetR, targetRec, world);
  }

  _computeTargetOrbSpeedKmS(arr, world, sigs) {
    if (typeof computeOrbitSpeedKmS === 'function' && this.target && arr?.pos) {
      return computeOrbitSpeedKmS(this.target, arr.pos, world, sigs, 1.0);
    }
    if (this.target?.kind === 'world' && this.target.id === 'comet') return 0.6;
    if (this.target?.kind === 'world' && this.target.id === 'moon') return 1.1;
    if (this.target?.kind === 'world' && this.target.id === 'earth') return 4.8;
    return 1.2;
  }

  _slerpDir(startOff, endOff, frac, outDir) {
    const r0 = startOff.length();
    const r1 = endOff.length();
    if (r0 < 1e-4 || r1 < 1e-4) {
      outDir.lerpVectors(startOff, endOff, frac);
      const l = outDir.length();
      return l > 1e-6 ? outDir.divideScalar(l) : outDir.set(1, 0, 0);
    }
    const d0 = this._tmpD.copy(startOff).divideScalar(r0);
    const d1 = this._tmpE.copy(endOff).divideScalar(r1);
    const dot = clamp(d0.dot(d1), -1, 1);
    if (dot > 0.9995) {
      return outDir.lerpVectors(d0, d1, frac).normalize();
    } else if (dot < -0.999) {
      if (Math.abs(d0.y) < 0.85) outDir.set(-d0.z, 0, d0.x).normalize();
      else outDir.set(1, 0, 0);
      const ang = Math.PI * frac;
      return outDir.multiplyScalar(Math.sin(ang)).addScaledVector(d0, Math.cos(ang)).normalize();
    }
    const omega = Math.acos(dot);
    const sinO = Math.sin(omega);
    const w0 = Math.sin((1 - frac) * omega) / sinO;
    const w1 = Math.sin(frac * omega) / sinO;
    return outDir.copy(d0).multiplyScalar(w0).addScaledVector(d1, w1).normalize();
  }

  _chordClipsTarget(startPos, endPos, targetCenter, safeR) {
    const ab = this._tmpA.subVectors(endPos, startPos);
    const lenSq = ab.lengthSq();
    if (lenSq < 1e-4) return false;
    const toC = this._tmpB.subVectors(targetCenter, startPos);
    const tClose = clamp(toC.dot(ab) / lenSq, 0, 1);
    if (tClose >= 0.995) return false;
    const closest = this._tmpC.copy(startPos).addScaledVector(ab, tClose);
    return closest.distanceTo(targetCenter) < safeR;
  }

  _slerpOrbitPos(center, startOff, endOff, frac, outPos) {
    const r0 = startOff.length();
    const r1 = endOff.length();
    if (r0 < 1e-4 || r1 < 1e-4) {
      return outPos.copy(center).add(this._tmpD.lerpVectors(startOff, endOff, frac));
    }
    const d0 = this._tmpD.copy(startOff).divideScalar(r0);
    const d1 = this._tmpE.copy(endOff).divideScalar(r1);
    const dot = clamp(d0.dot(d1), -1, 1);
    const r = lerp(r0, r1, frac);
    const dir = this._tmpF;
    if (dot > 0.9995) {
      dir.lerpVectors(d0, d1, frac).normalize();
    } else if (dot < -0.999) {
      if (Math.abs(d0.y) < 0.85) dir.set(-d0.z, 0, d0.x).normalize();
      else dir.set(1, 0, 0);
      const ang = Math.PI * frac;
      dir.multiplyScalar(Math.sin(ang)).addScaledVector(d0, Math.cos(ang)).normalize();
    } else {
      const omega = Math.acos(dot);
      const sinO = Math.sin(omega);
      const w0 = Math.sin((1 - frac) * omega) / sinO;
      const w1 = Math.sin(frac * omega) / sinO;
      dir.copy(d0).multiplyScalar(w0).addScaledVector(d1, w1).normalize();
    }
    return outPos.copy(center).addScaledVector(dir, r);
  }

  _prepareDecel(curPos, world, sigs) {
    this._usePolarDecel = false;
    const c = this.arrival?.center;
    if (!c) {
      this._decelStartR = curPos.distanceTo(this.endPos);
      this._decelPrevR = this._decelStartR;
      this._decelPrevKm = this._measureGapKm(curPos, world, sigs);
      return;
    }
    const r0 = curPos.distanceTo(c);
    const r1 = this.endPos.distanceTo(c);
    this._lastCenter.copy(c);
    this._hasLastCenter = true;
    // Always use target-centered monotonic polar decel when a target center exists:
    // tracks moving moons/planets in their own frame AND shrinks radius strictly
    // monotonically from r0 -> r1 with zero chord dip and zero outward wobble!
    if (r0 > 0.5 && r1 > 0.5) {
      this._usePolarDecel = true;
      this._decelStartOff.subVectors(curPos, c);
      this._decelStartR = r0;
      this._decelPrevR = r0;
      this._decelPrevKm = this._measureGapKm(curPos, world, sigs);
    } else {
      this._decelStartR = curPos.distanceTo(this.endPos);
      this._decelPrevR = this._decelStartR;
      this._decelPrevKm = this._measureGapKm(curPos, world, sigs);
    }
  }

  _applyDecelPose(e, world, sigs, outPos) {
    const c = this.arrival?.center;
    if (this._usePolarDecel && c) {
      const endOff = this._tmpA.subVectors(this.endPos, c);
      const r1 = endOff.length();
      const r0 = this._decelStartR;
      const nextR = lerp(r0, r1, e);
      const approaching = r0 >= r1;
      let curR = approaching ? Math.max(r1, Math.min(this._decelPrevR, nextR)) : nextR;
      const dir = this._slerpDir(this._decelStartOff, endOff, e, this._tmpF);
      outPos.copy(c).addScaledVector(dir, curR);

      // Guarantee physical km distance NEVER increases even 0.1 km during decel
      let curKm = this._measureGapKm(outPos, world, sigs);
      if (approaching && isFinite(this._decelPrevKm) && isFinite(curKm) && curKm > this._decelPrevKm + 0.05 && curR > r1 + 1e-4) {
        let lo = r1;
        let hi = curR;
        for (let iter = 0; iter < 6; iter++) {
          const mid = 0.5 * (lo + hi);
          outPos.copy(c).addScaledVector(dir, mid);
          const midKm = this._measureGapKm(outPos, world, sigs);
          if (midKm <= this._decelPrevKm) {
            lo = mid;
            curR = mid;
            curKm = midKm;
          } else {
            hi = mid;
          }
        }
        outPos.copy(c).addScaledVector(dir, curR);
        curKm = this._measureGapKm(outPos, world, sigs);
      }
      this._decelPrevR = curR;
      if (isFinite(curKm)) this._decelPrevKm = approaching ? Math.min(this._decelPrevKm, curKm) : curKm;
    } else {
      outPos.lerpVectors(this.startPos, this.endPos, e);
    }
  }

  // Post-world.update() target-frame sync during decel so moving moons/planets/comet
  // NEVER add +km drift between updateRoam() and render/HUD telemetry!
  syncPostWorld(world, sigs, pos) {
    if (!this.active || this.stage !== 'decel' || !this._hasLastCenter || !this.target) return false;
    const liveArr = computeArrivalPose(world, sigs, this.target);
    if (!liveArr || !liveArr.center) return false;
    const dcx = liveArr.center.x - this._lastCenter.x;
    const dcy = liveArr.center.y - this._lastCenter.y;
    const dcz = liveArr.center.z - this._lastCenter.z;
    const d2 = dcx * dcx + dcy * dcy + dcz * dcz;
    if (d2 > 1e-12 && d2 < 10000) {
      pos.x += dcx;
      pos.y += dcy;
      pos.z += dcz;
      this.startPos.x += dcx;
      this.startPos.y += dcy;
      this.startPos.z += dcz;
    }
    this.arrival = liveArr;
    this.endPos.copy(liveArr.pos);
    this._lastCenter.copy(liveArr.center);
    return true;
  }

  _computeSunAvoidance(world) {
    this._sunArcAmp = 0;
    this._sunArcPow = 1;
    this._sunArcDir.set(0, 1, 0);
    // Keep decel handoff within ~28 u of target so long interplanetary warps never drop short inside the Sun
    this._warpFrac = 1 - Math.min(0.06, 28 / Math.max(20, this.totalDist));
    const sunRec = world && world.bodies ? world.bodies.get('sun') : null;
    const sunR = (sunRec && sunRec.radius) ? sunRec.radius : 64;
    const safeR = sunR + 28; // safe clearance around Sun core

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
    this.displaySpeedKmS = 0;
    this._hasLastCenter = false;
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
    this._initialDist = dist;
    this._alignMoved = 0;
    this._spoolMoved = 0;
    this._usePolarWarp = false;
    this._usePolarDecel = false;
    this._lastCenter.copy(arr.center);
    this._hasLastCenter = true;
    this.warpHeading = dist > 0.5 ? Math.atan2(arr.pos.x - shipPos.x, arr.pos.z - shipPos.z) : shipHeading;
    this.t = 0;

    // Seed continuous warp telemetry from current HUD velocity and target post-arrival orbital velocity
    const curHudSpd = (typeof eveHud !== 'undefined' && typeof eveHud._lastTrueSpeedKms === 'number' && isFinite(eveHud._lastTrueSpeedKms))
      ? eveHud._lastTrueSpeedKms
      : 4.8;
    this._startSpeedKmS = clamp(curHudSpd > 0.15 ? curHudSpd : 0.4, 0.2, 50000);
    this._targetOrbSpeedKmS = this._computeTargetOrbSpeedKmS(arr, world, sigs);
    this._alignEndSpeedKmS = Math.max(this._startSpeedKmS * 1.25, Math.min(this._startSpeedKmS + 10, 65));
    this.displaySpeedKmS = this._startSpeedKmS;

    const ws = this._warpSpeedScale();
    if (dist < 16) {
      // Already right next to target: smooth short glide right into decel!
      this.stage = 'decel';
      this.dur = Math.max(0.30, 0.55 / ws);
      this.tunnelAmt = 0;
      this.bubbleAmt = 0.25;
      const gapNow = this._measureGapKm(shipPos, world, sigs);
      const gapEnd = this._measureGapKm(arr.pos, world, sigs);
      const remKm = (isFinite(gapNow) && isFinite(gapEnd)) ? Math.max(50, Math.abs(gapNow - gapEnd)) : 500;
      this._decelStartSpeedKmS = Math.max(this._startSpeedKmS, (remKm / this.dur) * 1.6, this._targetOrbSpeedKmS * 1.8);
      this.displaySpeedKmS = this._decelStartSpeedKmS;
      this._prepareDecel(shipPos, world, sigs);
      return 'short';
    }
    this.stage = 'align';
    this.dur = Math.max(0.30, 0.72 / ws);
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
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const ws = this._warpSpeedScale();
    const baseFov = ec?.baseFov ?? 50;

    // Track moving planets / probes smoothly
    const liveArr = computeArrivalPose(world, sigs, this.target);
    if (liveArr) {
      this.arrival = liveArr;
      this.endPos.copy(liveArr.pos);
      this._lastCenter.copy(liveArr.center);
      this._hasLastCenter = true;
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
      // Hold position with gentle alignment drift (<= 1.5 u/s, <= 2% of total distance)
      // so short-range warps (e.g. Earth -> Moon) never cross the target before warp entry!
      const maxAlignTotal = Math.max(0, this._initialDist * 0.02);
      const alignSpdCap = Math.min(1.5, maxAlignTotal / Math.max(0.25, this.dur));
      const remAlign = Math.max(0, maxAlignTotal - this._alignMoved);
      const distNow = out.pos.distanceTo(this.endPos);
      const step = Math.min(alignSpdCap * dt, remAlign, Math.max(0, distNow * 0.02));
      out.pos.x += Math.sin(out.heading) * step;
      out.pos.z += Math.cos(out.heading) * step;
      this._alignMoved += step;
      out.speed = dt > 1e-4 ? step / dt : 0;
      this.spoolFrac = u * 0.42;
      this.bubbleAmt = u * 0.35;
      this.tunnelAmt = 0;
      this.auPerSec = 0;
      const eAlign = u * u * (3 - 2 * u);
      this.displaySpeedKmS = lerp(this._startSpeedKmS, this._alignEndSpeedKmS, eAlign);
      out.fov = (baseFov + 2) - u * 3.5;

      if (u >= 1 || (u > 0.45 && Math.abs(diff) < 0.08)) {
        this.stage = 'spool';
        this.t = 0;
        this.dur = Math.max(0.30, 0.65 / ws);
        this.startPos.copy(out.pos);
        this._spoolMoved = 0;
        this._spoolStartSpeedKmS = Math.max(0.2, this.displaySpeedKmS);
        // Pre-compute analytic warp entry speed so spool(u=1) meets warp(u=0) with ZERO seam!
        const estDist = out.pos.distanceTo(this.endPos);
        const estDur = Math.max(0.30, clamp(1.35 + Math.sqrt(Math.max(20, estDist)) * 0.028, 1.5, 3.6) / ws);
        const gapNow = this._measureGapKm(out.pos, world, sigs);
        const gapArr = this._measureGapKm(this.endPos, world, sigs);
        const estKm = (isFinite(gapNow) && isFinite(gapArr)) ? Math.max(200, Math.abs(gapNow - gapArr)) : Math.max(500, estDist * 528);
        const estAvgKmS = (estKm * 0.94) / estDur;
        this._warpEntrySpeedKmS = Math.max(this._spoolStartSpeedKmS * 2.5, estAvgKmS * 0.12);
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
      // Minimal warp-bubble anticipation creep (<= 2.5 u/s, <= 2.5% of total distance; align+spool < 5%)
      const maxSpoolTotal = Math.max(0, this._initialDist * 0.025);
      const spoolSpdCap = Math.min(2.5, maxSpoolTotal / Math.max(0.25, this.dur));
      const wantSpd = lerp(Math.min(0.4, spoolSpdCap), spoolSpdCap, e);
      const remSpool = Math.max(0, maxSpoolTotal - this._spoolMoved);
      const distNow = out.pos.distanceTo(this.endPos);
      const step = Math.min(wantSpd * dt, remSpool, Math.max(0, distNow * 0.03));
      out.pos.x += Math.sin(out.heading) * step;
      out.pos.z += Math.cos(out.heading) * step;
      this._spoolMoved += step;
      out.speed = dt > 1e-4 ? step / dt : 0;
      this.spoolFrac = 0.42 + u * 0.58;
      this.bubbleAmt = 0.35 + u * 0.65;
      this.tunnelAmt = Math.pow(u, 2.4) * 0.32;
      // Smooth strictly monotonic log-space ease-in from orbital speed up to warp-tunnel entry
      const sEase = u * u * (3 - 2 * u);
      const v0 = Math.max(0.2, this._spoolStartSpeedKmS);
      const v1 = Math.max(v0 * 1.1, this._warpEntrySpeedKmS);
      const spoolSpd = v0 * Math.pow(v1 / v0, sEase);
      this.displaySpeedKmS = Math.max(this.displaySpeedKmS, spoolSpd);
      this.auPerSec = this.displaySpeedKmS / (typeof KM_PER_AU !== 'undefined' ? KM_PER_AU : 149597870.7);
      out.fov = (baseFov - 1.5) - u * 4.5 + Math.pow(u, 4) * 14; // crisp anticipation pullback

      if (u >= 1) {
        this.startPos.copy(out.pos);
        const liveDist = this.startPos.distanceTo(this.endPos);
        this.totalDist = liveDist;
        if (liveDist < 6) {
          this.stage = 'decel';
          this.t = 0;
          this.dur = Math.max(0.30, 0.55 / ws);
          this._decelStartSpeedKmS = Math.max(this._targetOrbSpeedKmS * 1.5, this.displaySpeedKmS);
          this._prepareDecel(out.pos, world, sigs);
          evt = 'exit';
        } else {
          this.stage = 'warp';
          this.t = 0;
          // Punchy, dramatic, scaled by EngineConfig.warpSpeed (clamped >= 0.30 s for C1 Hermite continuity)
          this.dur = Math.max(0.30, clamp(1.35 + Math.sqrt(Math.max(20, this.totalDist)) * 0.028, 1.5, 3.6) / ws);
          this._computeSunAvoidance(world);
          this._usePolarWarp = false;
          const tCenter = this.arrival?.center;
          const tOrbitR = this.arrival?.orbitR || 0;
          const tRec = (this.target?.kind === 'world' && world?.bodies) ? world.bodies.get(this.target.id) : null;
          if (tCenter && tOrbitR > 1) {
            const r0 = this.startPos.distanceTo(tCenter);
            const r1 = this.endPos.distanceTo(tCenter);
            const isMoon = !!(tRec && tRec.parentId && typeof _moonCloseOuterUnits === 'function' && typeof _moonCloseInnerUnits === 'function');
            const mInner = isMoon ? _moonCloseInnerUnits(tRec, _moonCloseOuterUnits(tRec)) : 0;
            // Exact 3D chord-sphere entry fraction t where |startPos + t*(endPos - startPos) - tCenter| === sphereR
            const entryFracForRadius = (sphereR) => {
              const ax = this.startPos.x - tCenter.x;
              const ay = this.startPos.y - tCenter.y;
              const az = this.startPos.z - tCenter.z;
              const dx = this.endPos.x - this.startPos.x;
              const dy = this.endPos.y - this.startPos.y;
              const dz = this.endPos.z - this.startPos.z;
              const qa = dx * dx + dy * dy + dz * dz;
              if (qa < 1e-4) return null;
              const qb = 2 * (ax * dx + ay * dy + az * dz);
              const qc = (ax * ax + ay * ay + az * az) - sphereR * sphereR;
              const disc = qb * qb - 4 * qa * qc;
              if (disc < 0) return null;
              const tIn = (-qb - Math.sqrt(disc)) / (2 * qa);
              return (tIn > 0.05 && tIn < 1) ? tIn : null;
            };
            if (this.totalDist < tOrbitR * 12 && r0 > r1 * 0.98 && this._chordClipsTarget(this.startPos, this.endPos, tCenter, r1 * 1.005)) {
              // Short-range warp whose chord would cut through or dip inside arrival radius:
              // sweep smoothly around target limb with strictly monotonic radius!
              this._usePolarWarp = true;
              this._sunArcAmp = 0;
              this._startTargetOff.subVectors(this.startPos, tCenter);
            } else if (isMoon) {
              // Drop into decel strictly between arrival radius r1 and the moon's isotropic closeInner shell!
              const goalDecelR = clamp(mInner - 0.5, r1 * 1.08, Math.max(r1 * 1.45, mInner - 0.5));
              const tHit = r0 > goalDecelR ? entryFracForRadius(goalDecelR) : null;
              if (tHit !== null) {
                this._warpFrac = clamp(tHit, 0.78, 0.9995);
              } else {
                const maxMoonDecel = Math.max(2.5, mInner - r1 - 0.5);
                const minWarpFrac = 1 - Math.min(0.18, maxMoonDecel / Math.max(10, this.totalDist));
                this._warpFrac = Math.max(this._warpFrac, clamp(minWarpFrac, 0.80, 0.9995));
              }
            } else if (this._chordClipsTarget(this.startPos, this.endPos, tCenter, r1 * 1.005)) {
              // Long interplanetary warp approaching far sunlit flank: exit warp cleanly on near flank before target center
              const nearFlankR = Math.max(r1 * 1.25, 28);
              const tHit = r0 > nearFlankR ? entryFracForRadius(nearFlankR) : null;
              const tStop = tHit !== null ? tHit : (r0 - nearFlankR) / Math.max(1, this.totalDist);
              this._warpFrac = Math.min(this._warpFrac, clamp(tStop, 0.78, 0.9995));
            }
          }
          // Match warp-exit velocity cleanly to quadratic decel entry velocity (C1 continuous, zero decel spike!)
          const minDecel = Math.max(0.30, 0.55 / ws);
          const maxDecel = Math.max(minDecel, 1.15 / ws);
          const refDecel = Math.max(0.30, 0.72 / ws);
          const remFrac = Math.max(0.01, 1 - this._warpFrac);
          const rawM1 = (2 * remFrac * this.dur) / Math.max(1e-4, refDecel * this._warpFrac);
          this._warpExitSlope = clamp(rawM1, 0.14, 0.85);
          this._decelDur = Math.max(0.30, clamp((2 * remFrac * this.dur) / Math.max(1e-4, this._warpExitSlope * this._warpFrac), minDecel, maxDecel));

          // Real physical km covered drives exact analytic C1 Hermite speed curve (continuous with spool & decel!)
          const auFn = typeof pointToTrueAU === 'function' ? pointToTrueAU : toRealAU;
          const kmPerAu = typeof KM_PER_AU !== 'undefined' ? KM_PER_AU : 149597870.7;
          this.realAU = Math.max(0.0005, auFn(this.startPos, _realA, world).distanceTo(auFn(this.endPos, _realB, world)));
          const gapStart = this._measureGapKm(this.startPos, world, sigs);
          const gapEnd = this._measureGapKm(this.endPos, world, sigs);
          const warpTotalKm = (isFinite(gapStart) && isFinite(gapEnd))
            ? Math.max(200, Math.abs(gapStart - gapEnd))
            : Math.max(500, this.realAU * kmPerAu);
          const rawAvgKmS = (warpTotalKm * this._warpFrac) / this.dur;
          this._warpEntrySlope = clamp(this.displaySpeedKmS / Math.max(1, rawAvgKmS), 0.04, 0.45);
          this._warpAvgKmS = Math.max(rawAvgKmS, this.displaySpeedKmS / this._warpEntrySlope);
          // Re-lock m0 so _warpAvgKmS * m0 === displaySpeedKmS seamlessly on frame 1 of warp!
          this._warpEntrySlope = clamp(this.displaySpeedKmS / Math.max(1, this._warpAvgKmS), 0.04, 0.45);
          this.auPerSec = this.displaySpeedKmS / kmPerAu;
          evt = 'enter';
        }
      }
    } else if (this.stage === 'warp') {
      const u = clamp(this.t / this.dur, 0, 1);
      // Smooth C1 unimodal Hermite relativistic transit: enters at exact spool speed (m0),
      // crests at single smooth cruise peak, and exits at exact decel speed (m1)!
      const m0 = this._warpEntrySlope || 0.12;
      const m1 = this._warpExitSlope || 0.25;
      const s = (m0 + m1 - 2) * u * u * u + (3 - 2 * m0 - m1) * u * u + m0 * u;
      const hPrime = Math.max(0.02, 3 * (m0 + m1 - 2) * u * u + (6 - 4 * m0 - 2 * m1) * u + m0);
      const bell = Math.sin(u * Math.PI);
      const chordT = s * this._warpFrac;
      this._prevPos.copy(out.pos);
      if (this._usePolarWarp && this.arrival?.center) {
        const endOff = this._tmpA.subVectors(this.endPos, this.arrival.center);
        this._slerpOrbitPos(this.arrival.center, this._startTargetOff, endOff, chordT, out.pos);
      } else {
        out.pos.lerpVectors(this.startPos, this.endPos, chordT);
        if (this._sunArcAmp > 0) {
          // Sun-avoidance curved warp arc peaks right at closest solar approach and smoothly zeroes at s=1
          const arch = s > 0 ? Math.sin(Math.PI * Math.pow(s, this._sunArcPow)) : 0;
          out.pos.addScaledVector(this._sunArcDir, arch * this._sunArcAmp);
        } else {
          // Gentle subtle vertical arc on clear interplanetary chords
          out.pos.y += bell * clamp(this.totalDist * 0.018, 0.5, 24);
        }
      }
      const dx = out.pos.x - this._prevPos.x;
      const dz = out.pos.z - this._prevPos.z;
      this.warpHeading = ((this._sunArcAmp > 0 || this._usePolarWarp) && (dx * dx + dz * dz) > 1e-6)
        ? Math.atan2(dx, dz)
        : Math.atan2(this.endPos.x - this.startPos.x, this.endPos.z - this.startPos.z);
      out.heading = this.warpHeading;
      out.bank = Math.sin(u * Math.PI * 2) * 0.05;
      this.spoolFrac = 1;
      this.tunnelAmt = clamp(0.32 + Math.pow(bell, 0.55) * 0.78, 0, 1);
      this.bubbleAmt = 0.72 + bell * 0.28;
      this.displaySpeedKmS = Math.max(this._targetOrbSpeedKmS, this._warpAvgKmS * hPrime);
      this.auPerSec = this.displaySpeedKmS / (typeof KM_PER_AU !== 'undefined' ? KM_PER_AU : 149597870.7);
      out.speed = 240 + bell * 360;
      out.fov = (baseFov + 8) + Math.pow(bell, 0.65) * 22;

      if (u >= 1) {
        const overDt = Math.max(0, this.t - this.dur);
        this.stage = 'decel';
        this.t = overDt;
        this.dur = Math.max(0.30, this._decelDur || (0.72 / ws));
        this.startPos.copy(out.pos);
        this._decelStartSpeedKmS = Math.max(this._targetOrbSpeedKmS * 1.5, this.displaySpeedKmS);
        this._prepareDecel(out.pos, world, sigs);
        // Carry exact sub-frame remainder seamlessly into decel so the transition frame
        // covers a full dt with zero velocity dip or flat speedometer plateau!
        if (overDt > 1e-5 && this.dur > 1e-4) {
          const ud = clamp(overDt / this.dur, 0, 1);
          const ed = 1 - (1 - ud) * (1 - ud);
          this._applyDecelPose(ed, world, sigs, out.pos);
        }
        evt = 'exit';
      }
    } else if (this.stage === 'decel') {
      const u = clamp(this.t / this.dur, 0, 1);
      // Strictly monotonic constant-deceleration braking (e'(0) = 2 matches warp exit, e'(1) = 0 smooth stop)
      const e = 1 - (1 - u) * (1 - u);
      this._applyDecelPose(e, world, sigs, out.pos);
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
      // Smooth strictly decreasing log-geometric braking cleanly down to post-arrival orbital speed vOrb
      const v0 = Math.max(this._targetOrbSpeedKmS, this._decelStartSpeedKmS || 100);
      const v1 = Math.max(0.1, this._targetOrbSpeedKmS || 1.0);
      const vDecel = v0 > v1 ? v0 * Math.pow(v1 / v0, Math.pow(u, 0.92)) : lerp(v0, v1, u);
      this.displaySpeedKmS = Math.min(this.displaySpeedKmS, vDecel);
      this.auPerSec = this.displaySpeedKmS / (typeof KM_PER_AU !== 'undefined' ? KM_PER_AU : 149597870.7);
      out.speed = lerp(120, 16, e);
      out.fov = lerp(baseFov + 14, baseFov, e);

      if (u >= 1) {
        const finalArr = computeArrivalPose(world, sigs, this.target);
        if (finalArr) {
          this.arrival = finalArr;
          this.endPos.copy(finalArr.pos);
          this._lastCenter.copy(finalArr.center);
        }
        out.pos.copy(this.endPos);
        if (this.arrival) out.heading = this.arrival.heading;
        this.tunnelAmt = 0;
        this.bubbleAmt = 0;
        this.spoolFrac = 0;
        this.auPerSec = 0;
        this.displaySpeedKmS = this._targetOrbSpeedKmS;
        this.stage = 'idle';
        evt = 'arrived';
      }
    }
    return evt;
  }
}
