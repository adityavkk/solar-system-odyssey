// ============================================================================
// 03c-comet-radar.js — Halley's Comet (dark nucleus, GPU ion + dust tails,
// surfable ice shards) and the orrery radar. Mixed into SolarWorld.
// ============================================================================
Object.assign(SolarWorld.prototype, {
  // Halley's Comet: dark potato nucleus, glowing coma and GPU particle ion +
  // dust tails long and wide enough to fly through (tail surfing).
  buildHalleyComet() {
    const group = new THREE.Group();
    this.scene.add(group);
    const nucleus = addPart(group, GEO.dodeca, sciFiMat(0x403c3a, { roughness: 0.9, metalness: 0.05, rimColor: 0x9fe8ff, rimStrength: 0.35 }), [0, 0, 0], { scale: [0.62, 0.42, 0.8] });
    const coma = makeCoronaSprite(12, 0x6fe6ff, 0.85);
    group.add(coma);
    this.cometTailPivot = new THREE.Group();
    group.add(this.cometTailPivot);
    this.cometIon = buildCometTail('ion', 1100);
    this.cometDust = buildCometTail('dust', 900);
    this.cometTailPivot.add(this.cometIon, this.cometDust);
    // Collectible cometary ice shards ride inside the tail
    this.cometShards = [];
    const shardMat = markShared(iceShardMat(0xa8f4ff));
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(GEO_SHARD, shardMat);
      const z = 10 + i * 6.2;
      const a = i * 2.4, r = cometTailRadius(z) * 0.45;
      m.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.3, z);
      m.userData.home = m.position.clone();
      m.scale.setScalar(0.85);
      this.cometTailPivot.add(m);
      this.cometShards.push({ mesh: m, taken: false, respawn: 0, k: i });
    }

    // v4: Clean deep-space silhouette (no floating 3D pill label; shown via EVE bracket & Overview)

    const rec = {
      id: 'comet',
      def: {
        id: 'comet', name: "Halley's Comet", kind: 'Periodic Comet',
        au: '0.59 – 35 AU', diameter: '11 km nucleus', moonsCount: '0', dayLen: '53 hours', yearLen: '75.3 Earth years',
        gravity: '0.0001g', temp: '-70 to 77 °C',
        fact: 'Halley’s Comet is a cosmic snowball whose shimmering tails ALWAYS point directly away from the Sun, pushed by solar wind!'
      },
      group, mesh: nucleus, angle: 0.65, radius: 1.35, worldPos: new THREE.Vector3()
    };
    this.cometRec = rec;
    this.bodies.set('comet', rec);
    this.updateCometPos(0);
  },

  // Tail surfing: ship position in tail space, shard pickups and respawns.
  updateCometTail(dt, t, shipPos, magnetR, cb) {
    const piv = this.cometTailPivot;
    piv.updateMatrixWorld(true);
    const local = piv.worldToLocal(this._tmpV.copy(shipPos));
    const inTail = local.z > 1 && local.z < COMET_TAIL_LEN && Math.hypot(local.x, local.y * 1.3) < cometTailRadius(local.z) * 1.05;
    for (const s of this.cometShards) {
      const m = s.mesh;
      if (s.taken) {
        s.respawn -= dt;
        if (s.respawn <= 0) { s.taken = false; m.visible = true; m.position.copy(m.userData.home); m.scale.setScalar(0.85); }
        continue;
      }
      m.rotation.set(t * 1.3 + s.k, t * 0.9, t * 0.7 + s.k);
      const d = m.position.distanceTo(local);
      if (d < magnetR) m.position.lerp(local, clamp(dt * 6, 0, 1));
      else m.position.lerp(m.userData.home, clamp(dt * 1.5, 0, 1));
      if (d < 2.8) {
        s.taken = true; s.respawn = 22; m.visible = false;
        cb.onShard?.(piv.localToWorld(m.position.clone()));
      }
    }
    return inTail;
  },

  getCometPos(angle) {
    // Eccentric orbit sweeping from near Venus (perihelion 54 * ORBIT_SCALE = 594 u >> Sun r=138)
    // out to Uranus (aphelion 310 * ORBIT_SCALE = 3410 u) across the vast solar system!
    const x = (Math.cos(angle) * 182 - 128) * ORBIT_SCALE;
    const z = Math.sin(angle) * 132 * ORBIT_SCALE;
    const y = Math.sin(angle) * 4.5; // stays near the ecliptic so you can fly through its tails
    return new THREE.Vector3(x, y, z);
  },

  updateCometPos(dt) {
    const rec = this.cometRec;
    rec.angle += dt * 0.018;
    const p = this.getCometPos(rec.angle);
    rec.group.position.copy(p);
    rec.worldPos.copy(p);
    // Point comet tail strictly AWAY from the Sun (0,0,0) — cosmically accurate!
    const away = this._tmpV.copy(p).normalize().multiplyScalar(10).add(p);
    this.cometTailPivot.lookAt(away);
  },

  // Render crisp Solar Orrery Mini-Map Radar in HUD (DPR-aware, keeps completed worlds,
  // shows heading cone + autopilot line).
  drawRadar(canvas, shipPos, shipHeading, bases, activeTarget, isDone = () => false) {
    const cssSize = canvas.clientWidth || 132;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(cssSize * pr);
    if (canvas.width !== px) { canvas.width = px; canvas.height = px; this._radarCtx = null; }
    const ctx = this._radarCtx || (this._radarCtx = canvas.getContext('2d'));
    const w = canvas.width, h = canvas.height;
    const cx = w / 2, cy = h / 2;
    // Square-root radial projection: Sedna, Voyagers & Planet Nine? fit while the
    // inner planets stay crisp and readable.
    const R = 640 * ORBIT_SCALE, Rpx = w * 0.46;
    const rr = r => Math.min(Math.sqrt(Math.max(0, r) / R), 1.02) * Rpx;
    const P = (x, z) => { const r = Math.hypot(x, z); const k = r > 0.001 ? rr(r) / r : 0; return [cx + x * k, cy + z * k]; };
    const u = w / 160; // design units (v1 was authored at 160px)

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(11, 16, 42, 0.84)';
    ctx.beginPath(); ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(112, 224, 255, 0.45)'; ctx.lineWidth = 2.5 * u; ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 185, 255, 0.24)'; ctx.lineWidth = 1 * u;
    for (const def of SOLAR_BODIES) {
      if (def.orbitR <= 0) continue;
      ctx.beginPath(); ctx.arc(cx, cy, rr(def.orbitR), 0, Math.PI * 2); ctx.stroke();
    }
    // Shaded + stippled Main Asteroid Belt band between Mars & Jupiter
    const abIn = rr(106 * ORBIT_SCALE), abOut = rr(150 * ORBIT_SCALE);
    ctx.strokeStyle = 'rgba(218, 196, 158, 0.18)';
    ctx.lineWidth = Math.max(2 * u, abOut - abIn);
    ctx.beginPath(); ctx.arc(cx, cy, (abIn + abOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 212, 174, 0.42)';
    ctx.lineWidth = 1.2 * u;
    ctx.setLineDash([1.6 * u, 2.4 * u]);
    ctx.beginPath(); ctx.arc(cx, cy, (abIn + abOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    // Shaded + stippled Kuiper Belt band beyond Neptune
    const kbIn = rr(364 * ORBIT_SCALE), kbOut = rr(545 * ORBIT_SCALE);
    ctx.strokeStyle = 'rgba(135, 200, 245, 0.15)';
    ctx.lineWidth = Math.max(2.4 * u, kbOut - kbIn);
    ctx.beginPath(); ctx.arc(cx, cy, (kbIn + kbOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(162, 216, 255, 0.38)';
    ctx.lineWidth = 1.1 * u;
    ctx.setLineDash([2 * u, 2.8 * u]);
    ctx.beginPath(); ctx.arc(cx, cy, (kbIn + kbOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    // Frosted Inner Oort Cloud spherical halo perimeter
    const ocIn = rr(572 * ORBIT_SCALE), ocOut = rr(648 * ORBIT_SCALE);
    ctx.strokeStyle = 'rgba(168, 182, 255, 0.17)';
    ctx.lineWidth = Math.max(2.2 * u, ocOut - ocIn);
    ctx.beginPath(); ctx.arc(cx, cy, (ocIn + ocOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(196, 212, 255, 0.32)';
    ctx.lineWidth = 1 * u;
    ctx.setLineDash([1.2 * u, 3.2 * u]);
    ctx.beginPath(); ctx.arc(cx, cy, (ocIn + ocOut) * 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    for (const rec of this.bodies.values()) {
      if (rec.parentId || rec.id === 'comet') continue;
      ctx.fillStyle = '#' + rec.def.color.toString(16).padStart(6, '0');
      const r = (rec.id === 'sun' ? 5.5 : Math.max(2.0, Math.sqrt(rec.radius) * 0.72)) * u;
      const [px_, pz_] = P(rec.worldPos.x, rec.worldPos.z);
      ctx.beginPath(); ctx.arc(px_, pz_, r, 0, Math.PI * 2); ctx.fill();
    }

    const [sx, sy] = P(shipPos.x, shipPos.z);

    // Autopilot course line
    if (activeTarget) {
      ctx.strokeStyle = 'rgba(88, 220, 255, 0.85)'; ctx.lineWidth = 1.4 * u; ctx.setLineDash([3 * u, 3 * u]);
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(...P(activeTarget.root.position.x, activeTarget.root.position.z)); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Mission bases: gold = unexplored, green = complete (they stay on the map)
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
    for (const b of bases) {
      const [bx, by] = P(b.root.position.x, b.root.position.z);
      const done = isDone(b);
      const col = done ? '#4ce3a0' : '#ffd24a';
      if (!done || b === activeTarget) {
        ctx.strokeStyle = col; ctx.lineWidth = 1.6 * u;
        ctx.beginPath(); ctx.arc(bx, by, (4 + pulse * 3.5) * u, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(bx, by, (done ? 2.2 : 2.8) * u, 0, Math.PI * 2); ctx.fill();
    }

    // Ship arrow + forward view cone
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-shipHeading + Math.PI);
    const cone = ctx.createRadialGradient(0, 0, 0, 0, 0, 26 * u);
    cone.addColorStop(0, 'rgba(255,255,255,0.28)'); cone.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 26 * u, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5 * u); ctx.lineTo(4.2 * u, 4.5 * u); ctx.lineTo(0, 2 * u); ctx.lineTo(-4.2 * u, 4.5 * u);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
});
