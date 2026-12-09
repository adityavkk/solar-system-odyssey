// ============================================================================
// 02e-models-props.js — Cosmic friend droids, badge sprites, holographic
// space-base docking platforms (v3: docking rings + chasing approach lights
// replace v2's cone beams) and contact shadows.
// ============================================================================

// ============================================================================
// Sleek Sci-Fi Companion / Field Science Droid Builder (Replaces blocky cartoon toys)
// ============================================================================
function buildCosmicFriend(entry) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const col = entry.color || 0x55d8ff;
  const mainM = sciFiMat(col, { roughness: 0.28, metalness: 0.45 });
  const ceramicM = sciFiMat(0xeef4fc, { roughness: 0.35, metalness: 0.15 });
  const darkM = sciFiMat(0x1b2238, { roughness: 0.25, metalness: 0.7 });
  const glowM = new THREE.MeshBasicMaterial({ color: col });

  // Sleek hovering field-science companion droid with expressive glowing optics & orbital halo!
  addPart(body, GEO.sphere, ceramicM, [0, 0.86, 0], { scale: [0.46, 0.42, 0.44] });
  addPart(body, GEO.sphere, mainM, [0, 0.94, -0.02], { scale: [0.47, 0.24, 0.45] });
  addPart(body, GEO.box, darkM, [0, 0.86, 0.34], { scale: [0.46, 0.22, 0.14] });
  addCuteEye(body, [-0.12, 0.87, 0.42], 0.07, 0x62f5ff);
  addCuteEye(body, [0.12, 0.87, 0.42], 0.07, 0x62f5ff);
  // Subtle gyroscopic telemetry ring
  const ring = addPart(body, GEO.torusThin, glowM, [0, 0.86, 0], { scale: 0.68, rot: [1.1, 0.2, 0.3] });
  // Lower hover thruster pod
  addPart(body, GEO.cyl, darkM, [0, 0.36, 0], { scale: [0.16, 0.24, 0.16] });
  addPart(body, GEO.sphere, glowM, [0, 0.2, 0], { scale: 0.09 });
  // Antenna spire
  addPart(body, GEO.cyl, darkM, [0.24, 1.32, -0.05], { scale: [0.02, 0.34, 0.02] });
  addPart(body, GEO.sphere, glowM, [0.24, 1.5, -0.05], { scale: 0.055 });

  root.userData = {
    height: 1.6,
    update(t, mood = 'idle') {
      const happy = mood === 'happy';
      body.position.y = happy ? Math.abs(Math.sin(t * 7)) * 0.36 : Math.sin(t * 2.2) * 0.1;
      ring.rotation.z = t * (happy ? 3.5 : 1.2);
      ring.rotation.x = 1.1 + Math.sin(t * 1.5) * 0.2;
    }
  };
  return root;
}

// Sleek Minimal Sci-Fi World Label Sprite (no cartoon thick borders or emoji clutter!)
function makeBadgeSprite(text, bg = 'rgba(10,16,38,0.72)', accent = '#55d8ff') {
  const tex = makeCanvasTex(320, 64, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(8, 10, w - 16, h - 20, 22); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#eef5ff';
    ctx.font = '600 24px Fredoka, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 1);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(4.8, 0.96, 1);
  return sp;
}

// ============================================================================
// v4 Minimalist EVE-Style Orbital Beacon Ring / Research Station
// Scale-appropriate so it NEVER dwarfs planets or small moons; zero bulky
// saucers, zero floating 3D badge pills cluttering space!
// ============================================================================
class SpaceBaseEncounter {
  constructor(entry, bodyRadius = 3) {
    this.entry = entry;
    this.state = 'waiting';
    this.freed = false;
    this.t = Math.random() * 10;
    this.root = new THREE.Group();

    // Scale harmoniously relative to its host world & 0.40x ship (compact around moons & dwarfs)
    const sc = clamp(0.24 + Math.sqrt(Math.max(1.2, bodyRadius)) * 0.055, 0.28, 0.52);
    const pivot = new THREE.Group();
    pivot.scale.setScalar(sc);
    this.root.add(pivot);

    const col = entry.color || 0x6ee7ff;
    const titaniumM = sciFiMat(0x182030, { roughness: 0.32, metalness: 0.84, env: 0.45 });
    const ceramicM = sciFiMat(0xdce5f0, { roughness: 0.28, metalness: 0.35, env: 0.4 });
    const solarM = sciFiMat(0x112a5c, { roughness: 0.18, metalness: 0.85, env: 0.65 });
    const beaconGlowM = new THREE.MeshBasicMaterial({ color: 0x6ee7ff });
    const statusGlowM = new THREE.MeshBasicMaterial({ color: col });

    // Slender vertical research spire (minimalist EVE warp/cyno beacon silhouette)
    addPart(pivot, GEO.cyl, titaniumM, [0, 0, 0], { scale: [0.22, 3.1, 0.22] });
    addPart(pivot, GEO.cyl, ceramicM, [0, 0.35, 0], { scale: [0.34, 0.92, 0.34] });
    addPart(pivot, GEO.cyl, ceramicM, [0, -0.58, 0], { scale: [0.28, 0.55, 0.28] });
    // Thin illuminated docking ring collar + vertical status slit
    for (const s of [-1, 1]) {
      addPart(pivot, GEO.box, beaconGlowM, [s * 0.34, 0.35, 0], { scale: [0.025, 0.62, 0.06] });
      // Delicate cantilevered photovoltaic wing trusses
      addPart(pivot, GEO.box, titaniumM, [s * 1.15, 0.35, 0], { scale: [1.5, 0.04, 0.06] });
      addPart(pivot, GEO.box, solarM, [s * 1.48, 0.35, 0], { scale: [1.05, 0.022, 0.46] });
    }
    // High-gain telemetry dish at dorsal spire tip
    addPart(pivot, GEO.cyl, ceramicM, [0, 1.78, 0], { scale: [0.04, 0.55, 0.04] });
    this.dish = addPart(pivot, GEO.sphere, titaniumM, [0, 2.02, 0], { scale: [0.42, 0.1, 0.42], rot: [0.48, 0, 0] });

    // Primary sleek counter-rotating centrifuge / docking ring (physical hull + hairline holo)
    this.outerRing = new THREE.Group();
    addPart(this.outerRing, GEO.torusThin, ceramicM, [0, 0, 0], { scale: [1.85, 1.85, 1.0], rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addPart(this.outerRing, GEO.box, titaniumM, [Math.cos(a) * 1.85, 0, Math.sin(a) * 1.85], { scale: [0.26, 0.14, 0.26], rot: [0, -a, 0] });
      if (i % 2 === 0) addPart(this.outerRing, GEO.box, titaniumM, [Math.cos(a) * 0.92, 0, Math.sin(a) * 0.92], { scale: [1.55, 0.045, 0.09], rot: [0, -a, 0] });
    }
    pivot.add(this.outerRing);

    // Subtle holographic orbital docking gate ring (whisper-clean, never garish)
    this.ringMat = holoRingMat(col);
    this.ringMat.uniforms.uAlpha.value = 0.26;
    this.holoRing = addPart(pivot, GEO.torusThin, this.ringMat, [0, 0, 0], { scale: [2.25, 2.25, 0.65], rot: [Math.PI / 2, 0, 0] });
    this.padRing = addPart(pivot, GEO.torusThin, statusGlowM, [0, -1.18, 0], { scale: 0.72, rot: [Math.PI / 2, 0, 0] });

    // 4 crisp subtle approach nav strobes
    this.approach = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const l = navLight(i % 2 === 0 ? 0x6ee7ff : col, 0.34);
      l.position.set(Math.cos(a) * 2.02, 0.1, Math.sin(a) * 2.02);
      pivot.add(l);
      this.approach.push(l);
    }
    // Single dorsal spire strobe
    this.tipLight = navLight(0x9ff4ff, 0.42);
    this.tipLight.position.set(0, 2.18, 0);
    pivot.add(this.tipLight);
  }

  reveal() {
    this.state = 'freed';
    this.freed = true;
    this.ringMat.uniforms.uColor.value.setHex(0x4ce3a0);
  }

  update(dt, t) {
    this.t += dt;
    this.dish.rotation.y = t * 0.45;
    this.outerRing.rotation.y = t * 0.18;
    this.holoRing.rotation.z = -t * 0.25;
    this.padRing.scale.setScalar(0.70 + Math.sin(t * 2.0) * 0.03);
    this.ringMat.uniforms.uAlpha.value = this.freed ? 0.18 : 0.28 + Math.sin(t * 1.8) * 0.06;
    this.approach.forEach((l, i) => {
      const phase = ((t * 0.65 - i / 4) % 1 + 1) % 1;
      l.material.opacity = phase < 0.14 ? 0.85 : 0.14;
    });
    const tp = (t * 0.55 + this.t * 0.02) % 1;
    this.tipLight.material.opacity = tp < 0.08 ? 0.95 : 0.18;
  }
}

// Soft ground contact shadow (unlit, depth-tested, never writes depth).
function makeBlobShadow(size = 1) {
  const m = new THREE.Mesh(GEO.disc, new THREE.MeshBasicMaterial({
    map: TEX_SHADOW, transparent: true, depthWrite: false, opacity: 1,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  }));
  m.rotation.x = -Math.PI / 2;
  m.scale.setScalar(size);
  m.renderOrder = 2;
  return m;
}
