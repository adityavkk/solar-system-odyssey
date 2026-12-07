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
// Sleek 3D Orbital Research Beacon / Space Base (Zero chunky cartoon blocks!)
// ============================================================================
class SpaceBaseEncounter {
  constructor(entry) {
    this.entry = entry;
    this.state = 'waiting';
    this.freed = false;
    this.t = Math.random() * 10;
    this.root = new THREE.Group();

    const col = entry.color || 0x55d8ff;
    const metalM = sciFiMat(0x28324d, { roughness: 0.35, metalness: 0.68 });
    const whiteM = sciFiMat(0xdce6f5, { roughness: 0.32, metalness: 0.25 });
    const glassM = sciFiMat(0x70d8ff, { roughness: 0.1, metalness: 0.8, opacity: 0.32, transparent: true });
    const glowM = new THREE.MeshBasicMaterial({ color: col });

    // Sleek octagonal orbital docking platform
    addPart(this.root, GEO.cyl, metalM, [0, -0.2, 0], { scale: [3.6, 0.36, 3.6] });
    addPart(this.root, GEO.cyl, whiteM, [0, 0.02, 0], { scale: [3.15, 0.08, 3.15] });
    this.padRing = addPart(this.root, GEO.torusThin, glowM, [0, 0.12, 1.35], { scale: 1.4, rot: [Math.PI / 2, 0, 0] });

    // Illuminated Geodesic Research Dome
    addPart(this.root, GEO.sphere, glassM, [-1.35, 0.15, -1.2], { scale: [1.15, 0.9, 1.15] });
    addPart(this.root, GEO.cyl, metalM, [-1.35, 0.08, -1.2], { scale: [1.2, 0.16, 1.2] });
    addPart(this.root, GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffe4a8 }), [-1.35, 0.35, -1.2], { scale: 0.38 });

    // Comms Array & Solar Wings
    addPart(this.root, GEO.cyl, whiteM, [1.55, 0.72, -1.2], { scale: [0.1, 1.45, 0.1] });
    this.dish = addPart(this.root, GEO.sphere, metalM, [1.55, 1.54, -1.2], { scale: [0.48, 0.12, 0.48], rot: [0.55, 0, 0] });
    const panelM = sciFiMat(0x1f4db5, { roughness: 0.22, metalness: 0.75 });
    for (const s of [-1, 1]) addPart(this.root, GEO.box, panelM, [s * 4.2, 0.05, -0.75], { scale: [1.8, 0.05, 0.95] });

    // Companion Droid
    this.friend = buildCosmicFriend(entry);
    this.friend.position.set(0, 0.15, -0.5);
    this.root.add(this.friend);

    // v3: luminous holographic orbital docking rings (v2 had an opaque cone beam)
    this.ringMat = holoRingMat(col);
    this.dockRings = [
      addPart(this.root, GEO.torusThin, this.ringMat, [0, 2.4, 0], { scale: [4.4, 4.4, 1.6], rot: [Math.PI / 2, 0, 0] }),
      addPart(this.root, GEO.torusThin, this.ringMat, [0, 3.7, 0], { scale: [3.1, 3.1, 1.3], rot: [Math.PI / 2, 0, 0] }),
      addPart(this.root, GEO.torusThin, this.ringMat, [0, 4.8, 0], { scale: [1.9, 1.9, 1.0], rot: [Math.PI / 2, 0, 0] })
    ];
    this.approach = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const l = navLight(col, 0.55);
      l.position.set(Math.cos(a) * 3.55, 0.25, Math.sin(a) * 3.55);
      this.root.add(l);
      this.approach.push(l);
    }

    this.label = makeBadgeSprite(entry.baseName, 'rgba(10,16,38,0.8)', '#' + col.toString(16).padStart(6, '0'));
    this.label.position.set(0, 3.8, 0);
    this.root.add(this.label);
  }

  reveal() {
    this.state = 'freed';
    this.freed = true;
  }

  update(dt, t) {
    this.t += dt;
    this.dish.rotation.y = t * 0.9;
    this.padRing.scale.setScalar(1.38 + Math.sin(t * 2.8) * 0.06);
    this.dockRings.forEach((r, i) => {
      r.rotation.z = t * (0.35 + i * 0.2) * (i % 2 ? -1 : 1);
      r.position.y = 2.4 + i * 1.25 + Math.sin(t * 1.4 + i) * 0.12;
    });
    this.ringMat.uniforms.uAlpha.value = this.freed ? 0.35 : 0.75 + Math.sin(t * 2.2) * 0.15;
    this.approach.forEach((l, i) => { l.material.opacity = ((t * 1.2 - i / 8) % 1 + 1) % 1 < 0.18 ? 1 : 0.2; });
    this.friend.userData.update(t, this.freed ? 'happy' : 'idle');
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
