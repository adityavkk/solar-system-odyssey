// ============================================================================
// 09-space-gameplay.js — Space mechanics that replace v1's floating
// number-puzzle rings:
//   GravityAssists    golden sweet-spot arc near each planet; skim it
//                     tangentially for a real-physics speed surge.
//   TelescopeCapture  frame a nearby world through the onboard telescope to
//                     unlock its real NASA / ESA photograph.
//   TargetPip         unobtrusive on-screen / edge-of-screen marker for the
//                     current destination.
// ============================================================================

// --- Gravity assists -------------------------------------------------------
const ASSIST_BAND = 4.5;      // half-width of the sweet spot (world units)
const ASSIST_SHOW = 85;       // arc fades in within this distance of the band
const ASSIST_COOLDOWN = 25;   // seconds before the same planet can assist again
const ASSIST_THETA_START = -0.8;
const ASSIST_THETA_LEN = 1.6;

function makeAssistArcMat(innerR, outerR, thetaStart, thetaLen, isEdge = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uColor: { value: new THREE.Color(isEdge ? 0xe8a838 : 0xffd268) },
      uCoreCol: { value: new THREE.Color(0xfff1c4) },
      uOpacity: { value: 0 },
      uTime: typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : { value: 0 },
      uInnerR: { value: innerR },
      uOuterR: { value: outerR },
      uThetaStart: { value: thetaStart },
      uThetaLen: { value: thetaLen },
      uSharp: { value: isEdge ? 4.5 : 18.0 },
      uIsEdge: { value: isEdge ? 1.0 : 0.0 }
    },
    vertexShader: `
      varying vec2 vLocal;
      varying vec3 vWorldPos;
      void main() {
        vLocal = position.xy;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uCoreCol;
      uniform float uOpacity, uTime, uInnerR, uOuterR, uThetaStart, uThetaLen, uSharp, uIsEdge;
      varying vec2 vLocal;
      varying vec3 vWorldPos;
      void main() {
        float r = length(vLocal);
        float rNorm = clamp((r - uInnerR) / max(uOuterR - uInnerR, 0.0001), 0.0, 1.0);
        float dR = (rNorm - 0.5) * 2.0;
        // Radial Gaussian feather brightest along delicate central hairline, strictly 0.0 at inner & outer borders
        float radBorder = smoothstep(0.0, 0.18, rNorm) * smoothstep(1.0, 0.82, rNorm);
        float radGauss = exp(-dR * dR * uSharp) * radBorder;
        // Smooth angular fade to 0.0 at both arc ends
        float ang = atan(vLocal.y, vLocal.x);
        float aNorm = clamp((ang - uThetaStart) / max(uThetaLen, 0.0001), 0.0, 1.0);
        float angFade = smoothstep(0.0, 0.24, aNorm) * smoothstep(1.0, 0.76, aNorm);
        // Smooth camera-proximity fade so close approaches never show a flat yellow slab
        float proxFade = smoothstep(6.0, 22.0, length(cameraPosition - vWorldPos));
        float flow = 0.88 + 0.12 * sin(aNorm * 16.0 - uTime * 2.4);
        float a = clamp(uOpacity, 0.0, 0.22) * radGauss * angFade * proxFade * flow;
        if (a < 0.001) discard;
        vec3 col = mix(uColor, uCoreCol, (1.0 - uIsEdge) * exp(-dR * dR * 42.0) * 0.55);
        gl_FragColor = vec4(col * a, a);
      }`
  });
}

class GravityAssists {
  constructor(world, scene) {
    this.items = [];
    for (const rec of world.bodies.values()) {
      const cat = rec.def?.category;
      const rad = rec.radius || 0;
      const isPlanet = !rec.parentId && cat === 'planet';
      const isMajorDwarf = !rec.parentId && (rec.id === 'pluto' || rec.id === 'ceres');
      const isLargeMoon = !!rec.parentId && cat === 'moon' && rad >= 2.0;
      if (!isPlanet && !isMajorDwarf && !isLargeMoon) continue;
      const capR = rec.def?.rings
        ? (rec.def.rings.outer + clamp(rad * 0.8, 5.5, 22))
        : (rec.parentId ? clamp(rad * 2.15, 4.8, 12.2) : clamp(rad * 2.75, 5.4, 155));
      const rs = isLargeMoon
        ? Math.max(capR + 2.4, rad + clamp(rad * 0.85, 3.2, 6.5))
        : isMajorDwarf
          ? Math.max(capR + 3.5, rad + clamp(rad * 0.9, 4.5, 9.0))
          : Math.max(capR + clamp(rad * 0.28, 6, 18), (rec.def?.rings ? rec.def.rings.outer : rad) + clamp(rad * 0.45, 7, 26) + 8);
      const band = isLargeMoon
        ? Math.min(ASSIST_BAND, Math.max(2.6, rad * 0.55))
        : Math.max(ASSIST_BAND, rad * 0.28);
      const mat = makeAssistArcMat(rs - 1.1, rs + 1.1, ASSIST_THETA_START, ASSIST_THETA_LEN, false);
      const arc = new THREE.Mesh(new THREE.RingGeometry(rs - 1.1, rs + 1.1, 64, 1, ASSIST_THETA_START, ASSIST_THETA_LEN), mat);
      arc.rotation.x = -Math.PI / 2;
      const edgeMat = makeAssistArcMat(rs - band, rs + band, ASSIST_THETA_START, ASSIST_THETA_LEN, true);
      const edge = new THREE.Mesh(new THREE.RingGeometry(rs - band, rs + band, 64, 1, ASSIST_THETA_START, ASSIST_THETA_LEN), edgeMat);
      edge.rotation.x = -Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.add(arc, edge);
      pivot.visible = false;
      scene.add(pivot);
      this.items.push({ rec, rs, band, pivot, mat, edgeMat, cd: 0, glow: 0 });
    }
    this.hint = null; // planet whose arc is currently shown (for the HUD)
    this.cooldownT = 0;
    this.manualTime = 0;
    this._assistOpts = { oberth: false, periapsisRatio: 0.5, dist: 0 };
  }

  // Call when disengaging orbit, warp, or autopilot to prevent free instant assists
  notifyAutoExit(sec = 1.6) {
    this.manualTime = 0;
    this.cooldownT = Math.max(this.cooldownT, sec);
  }

  // shipState: { pos, heading, speed, manual }
  update(dt, t, shipState, onAssist) {
    this.hint = null;
    const isManual = !!(shipState && shipState.manual);
    if (!isManual) {
      this.manualTime = 0;
      this.cooldownT = Math.max(this.cooldownT, 1.4);
      if (typeof orbitPilot !== 'undefined' && orbitPilot?.active && orbitPilot.target?.kind === 'world' && orbitPilot.target.id) {
        if (typeof G !== 'undefined' && G) G._slingshotDepartedBodyId = orbitPilot.target.id;
      }
    } else {
      this.manualTime += dt;
      this.cooldownT = Math.max(0, this.cooldownT - dt);
    }
    const baseEnv = (typeof G !== 'undefined' && G && G._lastBaseMaxSpd) ? G._lastBaseMaxSpd : 4.85;
    const minSlingshotSpd = Math.min(8.0, Math.max(2.4, baseEnv * 0.30));
    const spdNow = Math.abs(shipState?.speed || 0);
    const isBoosting = !!(shipState?.boost || (typeof G !== 'undefined' && G && (G.boostT > 0 || (G.overdriveT || 0) > 0.05)));
    const canAward = isManual && this.manualTime > 1.2 && this.cooldownT <= 0 && spdNow >= minSlingshotSpd;
    const nowMs = performance.now();
    for (const it of this.items) {
      it.cd = Math.max(0, it.cd - dt);
      const c = it.rec.worldPos;
      const dx = shipState.pos.x - c.x, dz = shipState.pos.z - c.z;
      const d = Math.hypot(dx, dz);
      const off = Math.abs(d - it.rs);
      const band = it.band || ASSIST_BAND;
      const showLim = it.rec.parentId ? Math.min(ASSIST_SHOW, 34) : ASSIST_SHOW;
      const nearPlane = Math.abs(shipState.pos.y - c.y) < Math.max(it.rs * 0.85, 10);
      const bodyLocked = typeof G !== 'undefined' && G && G._slingshotBodyUntil && nowMs < (G._slingshotBodyUntil[it.rec.id] || 0);
      // Distance-based orbit-departure guard: never pay out a free slingshot on the world the ship just departed
      // until the ship has genuinely flown well past its full assist band, rings & hyperbolic corridor!
      let departedLocked = false;
      if (typeof G !== 'undefined' && G && G._slingshotDepartedBodyId === it.rec.id) {
        const ringOut = it.rec.def?.rings?.outer || 0;
        const rEff = Math.max(it.rec.radius || 5, ringOut * 0.88);
        const rearmR = Math.max(it.rs + band + 42, rEff * 3.0 + 36, (it.rec.radius || 5) * 3.6 + 32);
        if (d > rearmR) G._slingshotDepartedBodyId = null;
        else departedLocked = true;
      }
      const show = isManual && it.cd === 0 && !bodyLocked && !departedLocked && nearPlane && off < showLim;
      const inBand = show && off < band;
      const want = show ? clamp(1 - (off - band) / Math.max(4, showLim - band), 0, 1) : 0;
      it.glow = damp(it.glow, want, 5, dt);
      const oberthBoostGlow = (inBand && isBoosting) ? 0.04 : 0;
      it.mat.uniforms.uOpacity.value = Math.min(0.21, it.glow * (0.11 + 0.025 * Math.sin(t * 4)) + (inBand ? 0.035 : 0) + oberthBoostGlow);
      it.edgeMat.uniforms.uOpacity.value = Math.min(0.06, it.glow * 0.032 + (inBand ? 0.018 : 0) + oberthBoostGlow * 0.3);
      it.pivot.visible = it.glow > 0.01;
      if (it.pivot.visible) {
        it.pivot.position.set(c.x, shipState.pos.y - 0.3, c.z);
        it.pivot.rotation.y = -Math.atan2(dz, dx); // arc always faces the ship
        if (!this.hint || off < this.hint.off) this.hint = { rec: it.rec, off };
      }
      if (inBand && canAward && !bodyLocked) {
        // Only a genuine manual tangential slingshot skim counts (never firing on orbit exit).
        const radial = (Math.sin(shipState.heading) * dx + Math.cos(shipState.heading) * dz) / Math.max(d, 0.001);
        if (Math.abs(radial) < 0.58) {
          it.cd = ASSIST_COOLDOWN;
          this.cooldownT = Math.max(this.cooldownT, 4.0);
          this._assistOpts.oberth = isBoosting;
          this._assistOpts.periapsisRatio = clamp(1 - off / Math.max(0.5, band), 0, 1);
          this._assistOpts.dist = d;
          onAssist(it.rec, this._assistOpts);
        }
      }
    }
  }

  hideAll() {
    for (const it of this.items) {
      it.glow = 0;
      it.mat.uniforms.uOpacity.value = 0;
      it.edgeMat.uniforms.uOpacity.value = 0;
      it.pivot.visible = false;
    }
    this.hint = null;
    this.manualTime = 0;
    this.cooldownT = Math.max(this.cooldownT, 1.4);
  }
}

// --- Telescope capture -------------------------------------------------------
const SCOPE_FRAME_TIME = 1.1;

class TelescopeCapture {
  constructor(world) {
    this.world = world;
    this.state = 'idle';    // idle | framing
    this.target = null;     // body record being framed
    this.t = 0;
    this.candidate = null;  // nearest photographable world in range
    this.ids = WORLD_MISSIONS.map(m => m.bodyId);
  }

  range(rec) { return Math.max(60, Math.max(rec.radius, rec.def?.rings?.outer || 0) * 5.2) * gearTuning().scopeRange; }

  // Prefer worlds not yet photographed: the nearest new world in range wins
  // over a closer one already in the Space Log (v2 always took the nearest).
  findCandidate(shipPos) {
    let best = null, bestScore = Infinity;
    for (const id of this.ids) {
      const rec = this.world.bodies.get(id);
      if (!rec) continue;
      const d = shipPos.distanceTo(rec.worldPos) - rec.radius;
      if (d >= this.range(rec)) continue;
      const score = d + (SAVE.photos && SAVE.photos[id] ? 1e5 : 0);
      if (score < bestScore) { bestScore = score; best = rec; }
    }
    this.candidate = best;
    return best;
  }

  begin() {
    if (this.state !== 'idle' || !this.candidate) return false;
    this.state = 'framing';
    this.target = this.candidate;
    this.t = 0;
    return true;
  }

  cancel() { this.state = 'idle'; this.target = null; this.t = 0; }

  // Returns 'captured' on the frame the shutter fires, 'lost' if the target
  // drifted out of range, otherwise null.
  update(dt, shipPos) {
    if (this.state !== 'framing') return null;
    const rec = this.target;
    if (shipPos.distanceTo(rec.worldPos) - rec.radius > this.range(rec) * 1.3) { this.cancel(); return 'lost'; }
    this.t += dt;
    if (this.t >= SCOPE_FRAME_TIME * gearTuning().scopeHold) { this.state = 'idle'; return 'captured'; }
    return null;
  }

  get progress() { return this.state === 'framing' ? clamp(this.t / (SCOPE_FRAME_TIME * gearTuning().scopeHold), 0, 1) : 0; }
}

// --- Destination pip ---------------------------------------------------------
class TargetPip {
  constructor(el) {
    this.el = el;
    this.arrow = el.querySelector('.pip-arrow');
    this.label = el.querySelector('.pip-label');
    this.v = new THREE.Vector3();
    this.lastTxt = '';
    this.visible = false;
  }

  hide() {
    if (this.visible) { this.el.classList.add('hidden'); this.visible = false; }
  }

  update(camera, pos, text) {
    if (!pos) { this.hide(); return; }
    const v = this.v.copy(pos).project(camera);
    const w = window.innerWidth, h = window.innerHeight;
    const behind = v.z > 1;
    let x = v.x, y = v.y;
    if (behind) { x = -x; y = -y; }
    const onScreen = !behind && Math.abs(x) < 0.9 && Math.abs(y) < 0.82;
    let px, py, ang = 0;
    if (onScreen) {
      px = (x * 0.5 + 0.5) * w; py = (-y * 0.5 + 0.5) * h;
    } else {
      // Clamp the direction to a screen-edge ellipse and point the arrow out.
      ang = Math.atan2(-y, x);
      const ex = w * 0.5 - 70, ey = h * 0.5 - 90;
      px = w * 0.5 + Math.cos(ang) * ex; py = h * 0.5 + Math.sin(ang) * ey;
    }
    if (!this.visible) { this.el.classList.remove('hidden'); this.visible = true; }
    this.el.classList.toggle('edge', !onScreen);
    this.el.style.transform = `translate(${px.toFixed(0)}px, ${py.toFixed(0)}px)`;
    this.arrow.style.transform = onScreen ? '' : `rotate(${ang.toFixed(2)}rad)`;
    if (text !== this.lastTxt) { this.lastTxt = text; this.label.textContent = text; }
  }
}
