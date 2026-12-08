// ============================================================================
// 06h-survey-route.js — Landmark Survey Routes. Scanning a landmark unlocks a
// timed loop of beacon gates sweeping around (and over) it: low gates you run
// through, mid gates you jump, high gates that need the jetpack. Clock starts
// at the first gate; finish under par for gold. Works on foot or in the rover.
//   surface.startRoute(featureId) / surface.cancelRoute()
//   callbacks.onRoute('gate' | 'done' | 'fail', info)
// ============================================================================
const ROUTE = { gates: 6, gateR: 2.5, timeout: 60, leash: 70, medalK: { gold: 1, silver: 1.35 } };

Object.assign(PlanetSurfaceWorld.prototype, {
  startRoute(featId) {
    const f = this.features.find(x => x.def.id === featId);
    if (!f) return false;
    this.cancelRoute();
    const deck = this.spec.mode === 'clouddeck';
    const R = deck ? 7.5 : 15;
    // Start on the player's side of the landmark and sweep around it.
    const a0 = Math.atan2(this.pos.x - f.pos.x, this.pos.z - f.pos.z);
    const lowJump = (this.spec.jumpVel * this.spec.jumpVel) / (2 * this.spec.gravity); // apex height
    const heights = [1.6, Math.min(lowJump * 0.7, 4.5) + 1.4, 8.5, 2.0, 11, 1.8];
    const gates = [];
    let pathLen = 0, prev = this.pos.clone();
    for (let i = 0; i < ROUTE.gates; i++) {
      const a = a0 + (i / ROUTE.gates) * Math.PI * 2 * 0.92;
      const r = R * (i % 2 ? 1.18 : 0.92);
      const x = clamp(f.pos.x + Math.sin(a) * r, -64, 64);
      const z = clamp(f.pos.z + Math.cos(a) * r, -64, 64);
      const gy = deck ? 0 : this.getHeight(x, z);
      const pos = new THREE.Vector3(x, gy + heights[i % heights.length], z);
      const col = i === ROUTE.gates - 1 ? 0xffd24a : 0x6ee7ff;
      const g = new THREE.Group();
      g.position.copy(pos);
      const ring = addPart(g, GEO.torus, holoRingMat(col), [0, 0, 0], { scale: [ROUTE.gateR, ROUTE.gateR, ROUTE.gateR * 0.6] });
      const inner = addPart(g, GEO.torusThin, holoRingMat(0xffffff), [0, 0, 0], { scale: ROUTE.gateR * 0.82 });
      // Tall guide beam so the next gate is findable from anywhere on the map
      const beam = addPart(g, GEO.cyl, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }), [0, 30 - (pos.y - gy), 0], { scale: [0.12, 60, 0.12] });
      this.worldGroup.add(g);
      gates.push({ g, ring, inner, beam, pos, passed: false });
      pathLen += prev.distanceTo(pos);
      prev = pos;
    }
    // Face each gate along the path so you fly straight through it
    for (let i = 0; i < gates.length; i++) {
      const nxt = gates[Math.min(i + 1, gates.length - 1)].pos, cur = gates[i].pos;
      const from = i === gates.length - 1 ? gates[i - 1].pos : cur;
      const dir = (i === gates.length - 1 ? cur.clone().sub(from) : nxt.clone().sub(cur)).setY(0);
      gates[i].g.rotation.y = Math.atan2(dir.x, dir.z);
    }
    const par = Math.round(pathLen / 9.5 + ROUTE.gates * 0.6);
    this.route = { featId, name: f.def.name, gates, idx: 0, t: 0, started: false, par, done: false };
    return true;
  },

  cancelRoute() {
    if (!this.route) return;
    for (const gt of this.route.gates) {
      this.worldGroup.remove(gt.g);
      disposeTree(gt.g);
    }
    this.route = null;
  },

  getRouteStatus() {
    const r = this.route;
    if (!r) return null;
    return { name: r.name, idx: r.idx, total: r.gates.length, t: r.t, par: r.par, started: r.started };
  },

  _updateRoute(dt, t, callbacks) {
    const r = this.route;
    if (!r) return;
    if (r.started) r.t += dt;
    const body = this.pos.clone().add(new THREE.Vector3(0, 1.0, 0));
    for (let i = 0; i < r.gates.length; i++) {
      const gt = r.gates[i];
      if (gt.passed) continue;
      const isNext = i === r.idx;
      gt.ring.rotation.z = t * (isNext ? 1.6 : 0.4);
      const pulse = isNext ? 1 + Math.sin(t * 6) * 0.06 : 0.85;
      gt.g.scale.setScalar(pulse);
      gt.ring.material.uniforms.uAlpha.value = isNext ? 1.25 : 0.32;
      gt.inner.material.uniforms.uAlpha.value = isNext ? 0.7 : 0.1;
      gt.beam.material.opacity = isNext ? 0.22 + Math.sin(t * 4) * 0.06 : 0;
      if (isNext && body.distanceTo(gt.pos) < ROUTE.gateR * 1.15) {
        gt.passed = true;
        gt.g.visible = false;
        this.fx.burst(gt.pos, { count: 26, speed: 7, size: 0.45, life: 0.7, colors: [0x6ee7ff, 0xffffff, 0xffd24a] });
        if (!r.started) r.started = true;
        r.idx++;
        audio.tone(660 + r.idx * 110, { type: 'triangle', dur: 0.16, vol: 0.11, slide: 880 + r.idx * 140, echo: true });
        if (r.idx >= r.gates.length) {
          const medal = r.t <= r.par * ROUTE.medalK.gold ? 'gold' : r.t <= r.par * ROUTE.medalK.silver ? 'silver' : 'bronze';
          const info = { featId: r.featId, name: r.name, time: r.t, par: r.par, medal };
          this.cancelRoute();
          callbacks.onRoute?.('done', info);
          return;
        }
        callbacks.onRoute?.('gate', { idx: r.idx, total: r.gates.length });
      }
    }
    const first = r.gates[0].pos;
    if ((r.started && r.t > ROUTE.timeout) || Math.hypot(this.pos.x - first.x, this.pos.z - first.z) > ROUTE.leash) {
      const name = r.name;
      this.cancelRoute();
      callbacks.onRoute?.('fail', { name });
    }
  }
});
