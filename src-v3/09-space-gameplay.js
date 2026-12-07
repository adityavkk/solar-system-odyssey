// ============================================================================
// 09-space-gameplay.js — Space mechanics for Solar System Odyssey v3:
//   GravityAssists    sleek tapered golden sweet-spot arc near each planet;
//                     skim it tangentially for a real-physics speed surge.
//   TelescopeCapture  prioritizes UNPHOTOGRAPHED worlds in range first,
//                     scales with the Deep-Space Telephoto Lens gear upgrade.
//   CometTailSurf     scoop shimmering cometary ice shards streaming down
//                     Halley's anti-sunward ion & dust tails for combo streaks.
//   TargetPip         unobtrusive on-screen / edge-of-screen marker.
// ============================================================================

// --- Gravity assists -------------------------------------------------------
const ASSIST_BAND = 2.6;      // half-width of the sweet spot (world units)
const ASSIST_SHOW = 38;       // arc fades in within this distance of the band
const ASSIST_COOLDOWN = 22;   // seconds before the same planet can assist again

class GravityAssists {
  constructor(world, scene) {
    this.items = [];
    for (const rec of world.bodies.values()) {
      if (rec.parentId || rec.def.category !== 'planet') continue;
      const rs = rec.radius + (rec.def.rings ? 12.5 : 5.5) + 7.5;
      const mat = new THREE.ShaderMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false,
        uniforms: {
          uColor: { value: new THREE.Color(0xffcf5c) },
          uOpacity: { value: 0 },
          uTime: GLOBAL_TIME,
          uInner: { value: rs - ASSIST_BAND },
          uOuter: { value: rs + ASSIST_BAND }
        },
        vertexShader: `
          varying vec2 vPos;
          void main() {
            vPos = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor; uniform float uOpacity, uTime, uInner, uOuter;
          varying vec2 vPos;
          void main() {
            float r = length(vPos);
            float mid = 0.5 * (uInner + uOuter);
            float halfW = 0.5 * (uOuter - uInner);
            float rd = abs(r - mid) / max(halfW, 0.001);
            float ang = atan(vPos.y, vPos.x);
            float angFade = smoothstep(0.86, 0.25, abs(ang));
            float core = exp(-rd * rd * 16.0);
            float halo = (1.0 - smoothstep(0.0, 1.0, rd)) * 0.28;
            float chevron = 0.78 + 0.22 * sin(ang * 24.0 - uTime * 5.0);
            float a = (core * chevron + halo) * angFade * uOpacity;
            vec3 col = mix(uColor, vec3(1.0, 0.97, 0.85), core * 0.55);
            gl_FragColor = vec4(col * a, a);
          }
        `
      });
      const arc = new THREE.Mesh(new THREE.RingGeometry(rs - ASSIST_BAND, rs + ASSIST_BAND, 64, 1, -0.88, 1.76), mat);
      arc.rotation.x = -Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.add(arc);
      pivot.visible = false;
      scene.add(pivot);
      this.items.push({ rec, rs, pivot, mat, cd: 0, glow: 0 });
    }
    this.hint = null;
  }

  // ship: { pos, heading, speed, manual }
  update(dt, t, ship, onAssist) {
    this.hint = null;
    for (const it of this.items) {
      it.cd = Math.max(0, it.cd - dt);
      const c = it.rec.worldPos;
      const dx = ship.pos.x - c.x, dz = ship.pos.z - c.z;
      const d = Math.hypot(dx, dz);
      const off = Math.abs(d - it.rs);
      const show = ship.manual && it.cd === 0 && off < ASSIST_SHOW;
      const inBand = show && off < ASSIST_BAND;
      const want = show ? clamp(1 - (off - ASSIST_BAND) / (ASSIST_SHOW - ASSIST_BAND), 0, 1) : 0;
      it.glow = damp(it.glow, want, 5, dt);
      it.mat.uniforms.uOpacity.value = it.glow * (0.68 + 0.2 * Math.sin(t * 4)) + (inBand ? 0.35 : 0);
      it.pivot.visible = it.glow > 0.01;
      if (it.pivot.visible) {
        it.pivot.position.set(c.x, ship.pos.y - 0.25, c.z);
        it.pivot.rotation.y = -Math.atan2(dz, dx);
        if (!this.hint || off < this.hint.off) this.hint = { rec: it.rec, off };
      }
      if (inBand && ship.speed > 12) {
        const radial = (Math.sin(ship.heading) * dx + Math.cos(ship.heading) * dz) / Math.max(d, 0.001);
        if (Math.abs(radial) < 0.58) {
          it.cd = ASSIST_COOLDOWN;
          onAssist(it.rec);
        }
      }
    }
  }

  hideAll() {
    for (const it of this.items) { it.glow = 0; it.pivot.visible = false; }
    this.hint = null;
  }
}

// --- Telescope capture (unphotographed priority + Telephoto upgrade) ---------
const SCOPE_FRAME_TIME = 1.05;

class TelescopeCapture {
  constructor(world) {
    this.world = world;
    this.state = 'idle';    // idle | framing
    this.target = null;
    this.t = 0;
    this.candidate = null;
    this.ids = WORLD_MISSIONS.map(m => m.bodyId);
  }

  range(rec) {
    const mult = typeof getGearBonus === 'function' ? getGearBonus('telephotoRange') : 1;
    return Math.max(50, rec.radius * 6.2) * mult;
  }

  get frameTime() {
    const mult = typeof getGearBonus === 'function' ? getGearBonus('telephotoTime') : 1;
    return SCOPE_FRAME_TIME * mult;
  }

  // Prefer unphotographed worlds in range first; fall back to already-captured worlds.
  findCandidate(shipPos) {
    let bestNew = null, bestNewD = Infinity;
    let bestOld = null, bestOldD = Infinity;
    for (const id of this.ids) {
      const rec = this.world.bodies.get(id);
      if (!rec) continue;
      const d = shipPos.distanceTo(rec.worldPos) - rec.radius;
      if (d >= this.range(rec)) continue;
      const captured = !!(SAVE.photos && SAVE.photos[id]);
      if (!captured) {
        if (d < bestNewD) { bestNewD = d; bestNew = rec; }
      } else {
        if (d < bestOldD) { bestOldD = d; bestOld = rec; }
      }
    }
    this.candidate = bestNew || bestOld;
    return this.candidate;
  }

  begin() {
    if (this.state !== 'idle' || !this.candidate) return false;
    this.state = 'framing';
    this.target = this.candidate;
    this.t = 0;
    return true;
  }

  cancel() { this.state = 'idle'; this.target = null; this.t = 0; }

  update(dt, shipPos) {
    if (this.state !== 'framing') return null;
    const rec = this.target;
    if (shipPos.distanceTo(rec.worldPos) - rec.radius > this.range(rec) * 1.35) { this.cancel(); return 'lost'; }
    this.t += dt;
    if (this.t >= this.frameTime) { this.state = 'idle'; return 'captured'; }
    return null;
  }

  get progress() { return this.state === 'framing' ? clamp(this.t / this.frameTime, 0, 1) : 0; }
}

// --- Halley's Comet Tail Surfing -------------------------------------------
// 14 luminous cometary ice shards continuously stream down Halley's anti-sunward
// ion and dust tail. Fly through the tail to scoop them in streak combos!
class CometTailSurf {
  constructor(world, scene) {
    this.world = world;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.shards = [];
    this.combo = 0;
    this.comboT = 0;
    this.inTail = false;
    this.hinted = false;
    this._tailDir = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._tmp = new THREE.Vector3();

    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xc2f6ff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xffe8b8, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const glowMatIce = new THREE.SpriteMaterial({
      map: TEX_STAR, color: 0x70f2ff, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const glowMatGold = new THREE.SpriteMaterial({
      map: TEX_STAR, color: 0xffe09a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false
    });
    markShared(shardMat, dustMat, glowMatIce, glowMatGold);

    const rng = makeRng(19860308);
    const count = 14;
    for (let i = 0; i < count; i++) {
      const isDust = i % 3 === 2;
      const g = new THREE.Group();
      const core = new THREE.Mesh(GEO.dodeca, isDust ? dustMat : shardMat);
      core.scale.set(0.24, 0.16, 0.42);
      g.add(core);
      const sp = new THREE.Sprite(isDust ? glowMatGold : glowMatIce);
      sp.scale.setScalar(isDust ? 1.85 : 2.15);
      g.add(sp);
      this.group.add(g);
      this.shards.push({
        g, core, isDust,
        u: i / count,                     // normalized distance along tail (0..1)
        speed: 0.085 + rng() * 0.045,     // drift rate along tail
        lat: (rng() - 0.5) * 3.8 + (isDust ? 1.9 : 0),
        vert: (rng() - 0.5) * 2.2,
        phase: rng() * Math.PI * 2,
        respawnT: 0
      });
    }
  }

  getShardWorldPos(s, cometPos, tailDir, side, out) {
    const dist = 5.5 + s.u * 40;
    const spread = 0.55 + s.u * 1.15;
    out.copy(cometPos)
      .addScaledVector(tailDir, dist)
      .addScaledVector(side, s.lat * spread + Math.sin(s.phase) * 0.6);
    out.y += s.vert * spread * 0.6;
    return out;
  }

  update(dt, t, shipPos, active, onScoop) {
    const rec = this.world.cometRec;
    if (!rec) return;
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }

    const cp = rec.worldPos;
    this._tailDir.copy(cp);
    if (this._tailDir.lengthSq() < 0.01) this._tailDir.set(1, 0, 0);
    this._tailDir.normalize();
    this._side.crossVectors(this._up, this._tailDir);
    if (this._side.lengthSq() < 0.01) this._side.set(0, 0, 1);
    this._side.normalize();

    const magnetMult = typeof getGearBonus === 'function' ? getGearBonus('magnetMult') : 1;
    const pullR = 5.8 * magnetMult;
    const scoopR = 3.2 + (magnetMult - 1) * 0.9;

    // Check if ship is inside Halley's tail corridor (for ambient shimmer FX)
    this.inTail = false;
    if (active && shipPos) {
      this._tmp.copy(shipPos).sub(cp);
      const along = this._tmp.dot(this._tailDir);
      if (along > 3.5 && along < 48) {
        const perp = Math.hypot(
          this._tmp.x - this._tailDir.x * along,
          this._tmp.z - this._tailDir.z * along
        );
        if (perp < 7.5 + along * 0.14) this.inTail = true;
      }
    }

    for (const s of this.shards) {
      s.phase += dt * 2.2;
      if (s.respawnT > 0) {
        s.respawnT -= dt;
        s.g.visible = false;
        continue;
      }
      s.u += s.speed * dt;
      if (s.u > 1) s.u -= 1;
      s.g.visible = true;
      const wp = this.getShardWorldPos(s, cp, this._tailDir, this._side, this._tmp);
      // Slight gentle pull when ship flies close
      if (active && shipPos) {
        const d = wp.distanceTo(shipPos);
        if (d < pullR && d > 0.01) {
          const pullK = clamp(1 - d / pullR, 0, 1);
          s.g.position.lerpVectors(wp, shipPos, pullK * 0.65);
        } else {
          s.g.position.copy(wp);
        }
        const sd = s.g.position.distanceTo(shipPos);
        // Also match planar proximity slightly generously because comet y is tilted above ecliptic!
        const planarD = Math.hypot(wp.x - shipPos.x, wp.z - shipPos.z);
        const yDiff = Math.abs(wp.y - shipPos.y);
        if (sd < scoopR || (planarD < scoopR * 1.15 && yDiff < 14)) {
          s.respawnT = 5.0;
          s.u = Math.random() * 0.15;
          s.g.visible = false;
          this.combo++;
          this.comboT = 5.0;
          const reward = 3 + Math.min(3, this.combo - 1);
          onScoop?.(s.g.position.clone(), this.combo, reward, s.isDust);
          continue;
        }
      } else {
        s.g.position.copy(wp);
      }
      const pulse = 0.82 + 0.25 * Math.sin(t * 4.5 + s.phase);
      const fadeEnds = Math.min(1, s.u * 7) * Math.min(1, (1 - s.u) * 5);
      s.g.scale.setScalar(pulse * Math.max(0.15, fadeEnds));
      s.core.rotation.set(t * 2.1 + s.phase, t * 3.0, s.phase);
    }
  }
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
