// ============================================================================
// planets/venus.js — Authentic Venus Surface Module (Venera 9/10/13/14 + Magellan)
//
// Sculpting & Visual Craft:
//   • Steep-sided flat-topped volcanic Pancake Domes (Farra) + folded Tesserae
//     tectonic ridge block + stepped flood-basalt cooling slabs & shallow rifts
//   • Crushing 92-bar butterscotch-amber overcast atmosphere (zero blue sky,
//     no sharp solar disc piercing 20 km of H2SO4 clouds)
//   • Layered super-rotating sulfuric-acid cloud decks overhead with muffled
//     amber-white internal cloud lightning (respecting isReducedMotion())
//   • Instanced platy Venera-13 basalt flagstones & pulsing hairline magma cracks
//   • High-altitude Vega-style cloud-deck aerobot balloon above the aerostat tether
//   • Metallic pyrite ("fool's gold") frost glints on Maxwell Montes & Tessera ridge
//
// Interactive Planetary Science Activities (walk-up / E / Tap):
//   1. Venera-13 Titanium Lander Site (-18, 1): articulated core drill + XRF readout
//   2. Pancake Dome Supercritical CO2 Updraft Vent (18, -20): 92-bar geyser lift
//   3. Tesserae Ridge & Magellan SAR Pyrite Transponder (28, 12): radar wave scan
// ============================================================================
(() => {
  if (typeof registerPlanetModule !== 'function') return;

  // --- Shared Coordinates (strictly clear of pad (0,13), ship, base, maat, maxwell, aerostat) ---
  const VENERA_X = -18, VENERA_Z = 1;
  const DOME_X = 18, DOME_Z = -20;       // Primary sculpted Pancake Dome (Farra) + CO2 updraft vent
  const DOME2_X = -34, DOME2_Z = 22;     // Companion Alpha-Regio style Pancake Dome
  const TESS_X = 28, TESS_Z = 12;        // Tesserae outcrop & Magellan SAR transponder
  const AERO_X = 32, AERO_Z = -10;       // Existing aerostat tether anchor (Vega balloon floats high above)

  // --- Fast deterministic 2D noise helpers for heightOffset (zero allocations) ---
  function _hash2(ix, iz) {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }
  function _vnoise2(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = _hash2(ix, iz);
    const b = _hash2(ix + 1, iz);
    const c = _hash2(ix, iz + 1);
    const d = _hash2(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }
  function _smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  // Pancake dome (farsum) radial elevation profile: flat circular viscous-lava top,
  // steep outer scarp, subtle concentric cooling wrinkles, and shallow summit sag pit.
  function _pancakeProfile(d, flatR, outerR, height, pitDepth, pitR) {
    if (d >= outerR) return 0;
    let h;
    if (d <= flatR) {
      h = height;
    } else {
      const t = (d - flatR) / (outerR - flatR);
      const s = 1 - t * t * (3 - 2 * t);
      h = height * Math.pow(s, 1.35);
    }
    // Concentric cooling ridges near the upper margin
    const rimBand = Math.exp(-Math.pow((d - flatR * 0.88) / 1.15, 2));
    h += rimBand * 0.16 * Math.sin(d * 2.8);
    // Shallow summit collapse dimple
    if (pitDepth > 0 && d < pitR) {
      const pt = 1 - d / pitR;
      h -= pitDepth * pt * pt * (3 - 2 * pt);
    }
    return h;
  }

  // Mask that smoothly protects existing Venus landmarks & landing zone pads from sculpting
  function _featureClearMask(x, z) {
    let m = 1;
    // Maat Mons Volcano (2, -40), r=24
    const dMaat = Math.hypot(x - 2, z + 40);
    if (dMaat < 26) m *= _smoothstep(18, 26, dMaat);
    // Maxwell Montes (-34, -16), r=16
    const dMax = Math.hypot(x + 34, z + 16);
    if (dMax < 22) m *= _smoothstep(14, 22, dMax);
    // Aerostat Tether (32, -10), r=10
    const dAero = Math.hypot(x - 32, z + 10);
    if (dAero < 13) m *= _smoothstep(8, 13, dAero);
    // Outpost Base (-12, 12) & Starship (11, 15)
    const dBase = Math.hypot(x + 12, z - 12);
    if (dBase < 9) m *= _smoothstep(5.5, 9, dBase);
    const dShip = Math.hypot(x - 11, z - 15);
    if (dShip < 9) m *= _smoothstep(5.5, 9, dShip);
    return m;
  }

  // --- Lazy-built shared static geometries (marked shared -> zero GPU leaks) ---
  let _SHARED = null;
  function _getSharedGeos(helpers) {
    if (_SHARED) return _SHARED;
    const mark = (g) => (helpers.markShared ? helpers.markShared(g) : g);

    // 1. Irregular fractured Venera-13 platy basalt flagstone (7-sided rough beveled slab)
    const slabGeo = new THREE.CylinderGeometry(0.92, 1.06, 0.24, 7, 1);
    const sp = slabGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const vx = sp.getX(i), vy = sp.getY(i), vz = sp.getZ(i);
      const ang = Math.atan2(vz, vx);
      const r = Math.hypot(vx, vz);
      if (r > 0.05) {
        const jagged = 0.86 + 0.16 * Math.sin(ang * 3.0 + 0.7) + 0.10 * Math.cos(ang * 5.0 - 1.1);
        const topStep = vy > 0 ? (0.035 * Math.sin(vx * 3.1 + vz * 2.4)) : 0;
        sp.setXYZ(i, vx * jagged, vy + topStep, vz * jagged);
      }
    }
    slabGeo.computeVertexNormals();

    // 2. Jagged hairline magma fissure ribbon (tapered organic basalt crack)
    const fisGeo = new THREE.BufferGeometry();
    const fisVerts = new Float32Array([
      -1.00, 0.0,  0.00,   -0.55, 0.0, -0.14,   -0.52, 0.0,  0.11,
      -0.55, 0.0, -0.14,   -0.08, 0.0, -0.18,   -0.52, 0.0,  0.11,
      -0.52, 0.0,  0.11,   -0.08, 0.0, -0.18,    0.02, 0.0,  0.16,
      -0.08, 0.0, -0.18,    0.46, 0.0, -0.11,    0.02, 0.0,  0.16,
       0.02, 0.0,  0.16,    0.46, 0.0, -0.11,    0.54, 0.0,  0.14,
       0.46, 0.0, -0.11,    1.00, 0.0,  0.02,    0.54, 0.0,  0.14
    ]);
    fisGeo.setAttribute('position', new THREE.Float32BufferAttribute(fisVerts, 3));
    fisGeo.computeVertexNormals();

    // 3. Venera-13 aerodynamic drag-brake flared ring & lower shroud (LatheGeometry via Vector3)
    const brakePts = [
      new THREE.Vector3(0.68, 0.00, 0),
      new THREE.Vector3(0.86, 0.14, 0),
      new THREE.Vector3(1.56, 0.24, 0),
      new THREE.Vector3(1.66, 0.34, 0),
      new THREE.Vector3(1.58, 0.38, 0),
      new THREE.Vector3(0.82, 0.26, 0),
      new THREE.Vector3(0.64, 0.10, 0)
    ];
    const brakeGeo = new THREE.LatheGeometry(brakePts, 28);
    brakeGeo.computeVertexNormals();

    // 4. Supercritical CO2 geyser plume column (narrow vent throat widening upward)
    const plumePts = [
      new THREE.Vector3(0.32, 0.00, 0),
      new THREE.Vector3(0.46, 0.16, 0),
      new THREE.Vector3(0.66, 0.42, 0),
      new THREE.Vector3(0.95, 0.72, 0),
      new THREE.Vector3(1.26, 0.94, 0),
      new THREE.Vector3(0.98, 1.00, 0)
    ];
    const plumeGeo = new THREE.LatheGeometry(plumePts, 20);
    plumeGeo.computeVertexNormals();

    // 5. Overhead sulfuric-acid cloud shelf disc (slightly domed canopy)
    const cloudGeo = new THREE.PlaneGeometry(340, 340, 20, 20);
    cloudGeo.rotateX(Math.PI * 0.5);
    const cp = cloudGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const cx = cp.getX(i), cz = cp.getZ(i);
      const r2 = (cx * cx + cz * cz) / (170 * 170);
      cp.setY(i, -r2 * 7.5);
    }
    cloudGeo.computeVertexNormals();

    // 6. Soft radial glow sprite texture (shared across lightning clouds, thermal shimmer, beacons)
    const softGlowTex = helpers.makeCanvasTex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.48);
      g.addColorStop(0, 'rgba(255, 248, 220, 1.0)');
      g.addColorStop(0.28, 'rgba(255, 205, 115, 0.68)');
      g.addColorStop(0.65, 'rgba(235, 130, 35, 0.22)');
      g.addColorStop(1, 'rgba(180, 75, 10, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });

    // 7. Authentic Venera-13 Color Calibration Bar texture (White/Blue/Green/Yellow/Red/Black patches)
    const colorBarTex = helpers.makeCanvasTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#33363b';
      ctx.fillRect(0, 0, w, h);
      const swatches = ['#f2efe6', '#2b6cd4', '#2ea354', '#f2cc38', '#d63e2a', '#1d1f22'];
      const pad = 8, sw = (w - pad * 2) / swatches.length;
      for (let i = 0; i < swatches.length; i++) {
        ctx.fillStyle = swatches[i];
        ctx.fillRect(pad + i * sw + 2, 10, sw - 4, h - 20);
      }
      ctx.strokeStyle = '#9aa0a8';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    });

    // 8. Authentic Soviet Vega PTFE superpressure balloon meridian-gore texture
    const vegaTex = helpers.makeCanvasTex(256, 128, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#f5ebd1');
      grad.addColorStop(0.45, '#e8d7ad');
      grad.addColorStop(0.55, '#d9b25f');
      grad.addColorStop(1, '#c99c4e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Equatorial telemetry band
      ctx.fillStyle = 'rgba(196, 68, 28, 0.72)';
      ctx.fillRect(0, h * 0.46, w, h * 0.07);
      // Meridional fabric gores
      ctx.strokeStyle = 'rgba(110, 74, 32, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const x = (i / 16) * w;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    });

    _SHARED = {
      slab: mark(slabGeo),
      fissure: mark(fisGeo),
      brake: mark(brakeGeo),
      plume: mark(plumeGeo),
      cloud: mark(cloudGeo),
      softGlowTex: mark(softGlowTex),
      colorBarTex: mark(colorBarTex),
      vegaTex: mark(vegaTex)
    };
    return _SHARED;
  }

  // --- Reusable scratch math objects (ZERO per-frame allocations inside update!) ---
  const _tmpPos = new THREE.Vector3();
  const _tmpVel = new THREE.Vector3();
  const _tmpScale = new THREE.Vector3();
  const _tmpEuler = new THREE.Euler();
  const _tmpQuat = new THREE.Quaternion();
  const _tmpMat = new THREE.Matrix4();
  const _tmpCol = new THREE.Color();
  const _sparkOpts = {
    color: 0xffc852,
    size: 0.28,
    life: 0.46,
    vel: _tmpVel,
    drag: 2.0
  };

  // --- Helper: build Venera-13 Titanium Lander Diorama ---
  function _buildVeneraLander(root, helpers, shared) {
    const { GEO, addPart, sciFiMat } = helpers;
    const tiDark = sciFiMat(0x5b5d62, { roughness: 0.44, metalness: 0.68, rimColor: 0xffb85c, rimStrength: 0.30 });
    const tiHull = sciFiMat(0x9b9fa6, { roughness: 0.34, metalness: 0.72, rimColor: 0xffcf7a, rimStrength: 0.34 });
    const tiGold = sciFiMat(0xcfa14b, { roughness: 0.32, metalness: 0.76, rimColor: 0xffe28f, rimStrength: 0.36 });
    const heatBlack = sciFiMat(0x282320, { roughness: 0.72, metalness: 0.22, rimColor: 0xff8c38, rimStrength: 0.22 });
    const quartzLens = sciFiMat(0x243448, { roughness: 0.12, metalness: 0.85, emissive: 0x3888b8, emissiveIntensity: 0.35, rimColor: 0x90e8ff, rimStrength: 0.6 });
    const amberBeaconMat = new THREE.MeshBasicMaterial({ color: 0xffb848 });
    const xrfGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff9830, transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false
    });

    const lander = new THREE.Group();
    root.add(lander);

    // 1. Iconic Toothed Crushable Titanium Shock-Absorber Ring
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.17, 10, 32), tiDark);
    baseRing.rotation.x = Math.PI * 0.5;
    baseRing.position.y = 0.20;
    lander.add(baseRing);

    // Inner cross-brace disc seated inside the ring
    addPart(lander, GEO.cyl, heatBlack, [0, 0.16, 0], { scale: [1.34, 0.12, 1.34] });

    // 18 sawtooth anti-roll / shock teeth ringing the outer perimeter (Venera-13 signature!)
    const toothCount = 18;
    for (let i = 0; i < toothCount; i++) {
      const a = (i / toothCount) * Math.PI * 2;
      const tx = Math.cos(a) * 1.66;
      const tz = Math.sin(a) * 1.66;
      addPart(lander, GEO.cone, tiHull, [tx, 0.23, tz], {
        scale: [0.14, 0.22, 0.11],
        rot: [0, -a, -Math.PI * 0.42]
      });
    }

    // 2. Four Sturdy Angled Titanium Support Struts
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      addPart(lander, GEO.cyl, tiHull, [Math.cos(a) * 1.05, 0.68, Math.sin(a) * 1.05], {
        scale: [0.09, 1.05, 0.09],
        rot: [Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34]
      });
    }

    // 3. Pressurized Spherical Titanium Electronics Hull (built for 92 bar / 737 K)
    addPart(lander, GEO.sphere, tiHull, [0, 1.24, 0], { scale: 0.88 });
    // Insulated equatorial bolted pressure flange
    const flange = new THREE.Mesh(new THREE.TorusGeometry(0.89, 0.07, 8, 24), tiGold);
    flange.rotation.x = Math.PI * 0.5;
    flange.position.y = 1.24;
    lander.add(flange);

    // Subsurface XRF spectrometer viewport glow inside the pressurized hull
    const xrfOrb = new THREE.Mesh(GEO.sphere, xrfGlowMat);
    xrfOrb.position.set(0, 1.24, 0.74);
    xrfOrb.scale.setScalar(0.24);
    lander.add(xrfOrb);

    // 4. Wide Flared Aerodynamic Drag-Brake Disc (iconic Venera umbrella profile)
    const dragBrake = new THREE.Mesh(shared.brake, tiHull);
    dragBrake.position.y = 1.82;
    lander.add(dragBrake);
    // 10 radial structural stiffening ribs on top of the drag-brake ring
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      addPart(lander, GEO.box, tiDark, [Math.cos(a) * 1.18, 2.08, Math.sin(a) * 1.18], {
        scale: [0.84, 0.04, 0.055],
        rot: [0, -a, 0.11]
      });
    }

    // 5. Upper Telemetry Turret & Helical Spiral Antenna
    addPart(lander, GEO.cyl, tiDark, [0, 2.38, 0], { scale: [0.54, 0.58, 0.54] });
    addPart(lander, GEO.cyl, tiGold, [0, 2.74, 0], { scale: [0.32, 0.18, 0.32] });
    addPart(lander, GEO.cyl, tiHull, [0, 3.16, 0], { scale: [0.06, 0.78, 0.06] });
    for (let k = 0; k < 4; k++) {
      const coil = new THREE.Mesh(GEO.torusThin, tiGold);
      coil.rotation.x = Math.PI * 0.5;
      coil.position.y = 2.92 + k * 0.17;
      coil.scale.setScalar(0.24 - k * 0.025);
      lander.add(coil);
    }
    const beacon = new THREE.Mesh(GEO.sphere, amberBeaconMat);
    beacon.position.set(0, 3.60, 0);
    beacon.scale.setScalar(0.11);
    lander.add(beacon);

    // 6. Two Opposed Hooded Panoramic Telephotometer Camera Ports
    for (const side of [-1, 1]) {
      const camX = side * 0.66, camZ = side * 0.42;
      const yaw = side > 0 ? 0.58 : Math.PI + 0.58;
      addPart(lander, GEO.box, tiDark, [camX, 1.56, camZ], { scale: [0.34, 0.24, 0.34], rot: [0.22, yaw, 0] });
      addPart(lander, GEO.cyl, quartzLens, [camX * 1.14, 1.54, camZ * 1.14], {
        scale: [0.11, 0.10, 0.11],
        rot: [Math.PI * 0.5, 0, -yaw]
      });
    }

    // 7. Authentic Red/Yellow/Green/Blue Color Calibration Bar on front-right apron
    const calMat = new THREE.MeshBasicMaterial({ map: shared.colorBarTex });
    const calGroup = new THREE.Group();
    calGroup.position.set(1.12, 0.30, 1.24);
    calGroup.rotation.set(0.24, -0.52, 0);
    addPart(calGroup, GEO.box, tiDark, [0, 0, 0], { scale: [0.84, 0.06, 0.24] });
    const calBar = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.19), calMat);
    calBar.position.set(0, 0.034, 0);
    calBar.rotation.x = -Math.PI * 0.5;
    calGroup.add(calBar);
    lander.add(calGroup);

    // 8. Jettisoned Circular Camera Lens Cap lying on the dark Venusian basalt rock!
    const capGroup = new THREE.Group();
    capGroup.position.set(-1.32, 0.07, 2.08);
    capGroup.rotation.set(0.08, 0.44, -0.11);
    addPart(capGroup, GEO.cyl, tiHull, [0, 0.04, 0], { scale: [0.24, 0.06, 0.24] });
    const capLip = new THREE.Mesh(GEO.torusThin, heatBlack);
    capLip.rotation.x = Math.PI * 0.5;
    capLip.position.y = 0.07;
    capLip.scale.setScalar(0.22);
    capGroup.add(capLip);
    addPart(capGroup, GEO.box, tiGold, [0.20, 0.05, 0], { scale: [0.14, 0.03, 0.05], rot: [0, 0, 0.3] });
    lander.add(capGroup);

    // 9. Articulated Spring-Loaded Soil-Drill Boom & Spinning Core Auger
    const drillPivot = new THREE.Group();
    drillPivot.position.set(0.0, 0.96, 0.96);
    lander.add(drillPivot);

    // Twin parallelogram boom struts
    addPart(drillPivot, GEO.box, tiHull, [-0.12, 0.04, 0.68], { scale: [0.05, 0.06, 1.38] });
    addPart(drillPivot, GEO.box, tiHull, [ 0.12, 0.04, 0.68], { scale: [0.05, 0.06, 1.38] });
    // Flexible sample-return conduit pipe
    addPart(drillPivot, GEO.cyl, tiGold, [0.0, 0.12, 0.62], { scale: [0.045, 1.25, 0.045], rot: [Math.PI * 0.5, 0, 0] });
    // Drill head housing & press collar at boom tip
    const drillHead = new THREE.Group();
    drillHead.position.set(0, -0.08, 1.36);
    drillPivot.add(drillHead);
    addPart(drillHead, GEO.cyl, tiDark, [0, 0.08, 0], { scale: [0.16, 0.36, 0.16] });
    addPart(drillHead, GEO.cyl, tiGold, [0, -0.14, 0], { scale: [0.20, 0.08, 0.20] });

    // Spinning core-drill auger bit
    const auger = new THREE.Group();
    auger.position.set(0, -0.44, 0);
    drillHead.add(auger);
    addPart(auger, GEO.cyl, tiHull, [0, 0, 0], { scale: [0.06, 0.62, 0.06] });
    for (let f = 0; f < 4; f++) {
      const flute = new THREE.Mesh(GEO.torusThin, tiGold);
      flute.rotation.set(Math.PI * 0.42, 0, f * 0.8);
      flute.position.y = -0.22 + f * 0.14;
      flute.scale.setScalar(0.095);
      auger.add(flute);
    }
    addPart(auger, GEO.cone, tiHull, [0, -0.36, 0], { scale: [0.075, 0.16, 0.075], rot: [Math.PI, 0, 0] });

    // Glowing superheated drill borehole ring on the basalt right beneath the vertical drill tip
    const boreMat = new THREE.MeshBasicMaterial({
      color: 0xff7e24, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const boreGlow = new THREE.Mesh(GEO.disc, boreMat);
    boreGlow.rotation.x = -Math.PI * 0.5;
    boreGlow.position.set(0, 0.06, 2.16);
    boreGlow.scale.setScalar(0.55);
    lander.add(boreGlow);

    // Orient diorama toward landing pad (0, 13) so drill, color bar & lens cap face approaching explorer
    const landerYaw = 0.55;
    lander.rotation.y = landerYaw;

    // Rest pose: parallelogram boom slightly elevated, drill head vertical
    drillPivot.rotation.x = -0.18;
    drillHead.rotation.x = 0.18;

    return {
      lander,
      drillPivot,
      drillHead,
      auger,
      boreGlow,
      boreMat,
      xrfGlowMat,
      amberBeaconMat,
      boreOffX: Math.sin(landerYaw) * 2.16,
      boreOffZ: Math.cos(landerYaw) * 2.16,
      drillTimer: 0,
      drillDuration: 4.4,
      sparkAcc: 0
    };
  }

  // --- Helper: build Pancake Dome Supercritical CO2 Updraft Vent ---
  function _buildPancakeVent(root, helpers, shared) {
    const { GEO, addPart, sciFiMat } = helpers;
    const crustMat = sciFiMat(0x4b2f20, { roughness: 0.82, metalness: 0.12, rimColor: 0xff9238, rimStrength: 0.25 });
    const tiPost = sciFiMat(0x7c828a, { roughness: 0.35, metalness: 0.72, rimColor: 0xffd078, rimStrength: 0.32 });
    const copperMat = sciFiMat(0xd48342, { roughness: 0.38, metalness: 0.70, rimColor: 0xffe088, rimStrength: 0.32 });

    // 1. Concentric viscous-lava fissure rim collars around summit collapse pit
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.18;
      const rx = Math.cos(a) * 1.42;
      const rz = Math.sin(a) * 1.42;
      addPart(root, GEO.dodeca, crustMat, [rx, 0.12, rz], {
        scale: [0.82, 0.36 + (i % 3) * 0.10, 0.55],
        rot: [0.15, -a, 0.1]
      });
    }

    // 2. Glowing supercritical CO2 fissure throat disc (animated ShaderMaterial)
    const throatMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uSurge: { value: 0.25 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSurge;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float swirl = 0.5 + 0.5 * sin(ang * 5.0 - uTime * 3.8 + r * 6.0);
          float core = smoothstep(1.0, 0.08, r);
          float crack = smoothstep(0.35, 0.95, swirl) * smoothstep(0.95, 0.2, r);
          vec3 col = mix(vec3(0.95, 0.32, 0.04), vec3(1.0, 0.86, 0.42), core * 0.72 + crack * 0.28);
          float alpha = clamp((core * 0.75 + crack * 0.35) * (0.45 + 0.65 * uSurge), 0.0, 0.95);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const throat = new THREE.Mesh(new THREE.CircleGeometry(1.55, 24), throatMat);
    throat.rotation.x = -Math.PI * 0.5;
    throat.position.y = 0.08;
    root.add(throat);

    // 3. Supercritical CO2 Geyser Column (swirling translucent amber-gold ShaderMaterial)
    const plumeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uPower: { value: 0.14 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uPower;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float y = vUv.y;
          float stream1 = 0.5 + 0.5 * sin(vUv.x * 18.8495 - uTime * 6.5 + y * 10.0);
          float stream2 = 0.5 + 0.5 * cos(vUv.x * 31.4159 + uTime * 9.2 - y * 14.0);
          float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.4);
          float fade = smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.16, y);
          vec3 col = mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.88, 0.52), stream1 * 0.65 + (1.0 - y) * 0.35);
          float alpha = fade * (0.28 + 0.42 * stream1 + 0.25 * stream2 + 0.35 * fres) * uPower;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
        }
      `
    });
    const plumeMesh = new THREE.Mesh(shared.plume, plumeMat);
    plumeMesh.position.y = 0.10;
    plumeMesh.scale.set(1.2, 2.4, 1.2);
    root.add(plumeMesh);

    // 4. Three rising supercritical buoyant convection rings
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffc852 : 0xff8c2b,
        transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const rMesh = new THREE.Mesh(GEO.torusThin, rMat);
      rMesh.rotation.x = Math.PI * 0.5;
      rMesh.position.y = 0.5 + i * 2.5;
      root.add(rMesh);
      rings.push({ mesh: rMesh, mat: rMat, phase: i / 3 });
    }

    // 5. 92-Bar Pressure-Crush Barometer Post standing beside the fissure lip
    const gauge = new THREE.Group();
    gauge.position.set(2.35, 0.0, 1.65);
    gauge.rotation.y = -0.65;
    addPart(gauge, GEO.cyl, tiPost, [0, 0.95, 0], { scale: [0.10, 1.9, 0.10] });
    addPart(gauge, GEO.box, tiPost, [0, 0.12, 0], { scale: [0.56, 0.20, 0.56] });
    // Pressure-crushed copper test sphere demonstration (pinched inward by 92-bar air!)
    addPart(gauge, GEO.sphere, copperMat, [0, 1.92, 0], { scale: [0.34, 0.22, 0.18] });
    addPart(gauge, GEO.cyl, copperMat, [0, 1.48, 0.18], { scale: [0.16, 0.08, 0.16], rot: [Math.PI * 0.5, 0, 0] });
    root.add(gauge);

    return {
      throatMat,
      plumeMat,
      plumeMesh,
      rings,
      surgeTimer: 0,
      surgeDuration: 6.8,
      power: 0.16,
      plumeSparkAcc: 0
    };
  }

  // --- Helper: build Tesserae Ridge & Magellan SAR Pyrite Transponder ---
  function _buildMagellanTransponder(root, helpers) {
    const { GEO, addPart, sciFiMat } = helpers;
    const goldFoil = sciFiMat(0xe6b647, { roughness: 0.28, metalness: 0.82, rimColor: 0xffe896, rimStrength: 0.42 });
    const frameMat = sciFiMat(0x525760, { roughness: 0.42, metalness: 0.68, rimColor: 0xffc66e, rimStrength: 0.28 });
    const pyriteMat = sciFiMat(0xdfbe5c, { roughness: 0.18, metalness: 0.92, emissive: 0x6b4f12, emissiveIntensity: 0.25, rimColor: 0xfff0a6, rimStrength: 0.55 });

    // Basalt tripod anchors & central mast
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      addPart(root, GEO.cyl, frameMat, [Math.cos(a) * 0.68, 0.52, Math.sin(a) * 0.68], {
        scale: [0.06, 1.18, 0.06],
        rot: [Math.sin(a) * 0.48, 0, -Math.cos(a) * 0.48]
      });
    }
    addPart(root, GEO.cyl, frameMat, [0, 1.15, 0], { scale: [0.14, 1.9, 0.14] });
    addPart(root, GEO.box, goldFoil, [0, 0.92, 0], { scale: [0.58, 0.46, 0.58] });

    // Rotating Magellan SAR parabolic gold dish assembly
    const dishPivot = new THREE.Group();
    dishPivot.position.set(0, 2.25, 0);
    root.add(dishPivot);

    const dishMat = sciFiMat(0xe6b647, { roughness: 0.26, metalness: 0.84, rimColor: 0xffe896, rimStrength: 0.45, side: THREE.DoubleSide });
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 0.26, 0.34, 16, 1, true), dishMat);
    dish.rotation.x = 0.58;
    dishPivot.add(dish);
    addPart(dishPivot, GEO.cyl, frameMat, [0, 0.24, 0.38], { scale: [0.05, 0.86, 0.05], rot: [0.58, 0, 0] });
    const hornMat = new THREE.MeshBasicMaterial({ color: 0xffe27a });
    const horn = new THREE.Mesh(GEO.sphere, hornMat);
    horn.position.set(0, 0.48, 0.72);
    horn.scale.setScalar(0.12);
    dishPivot.add(horn);

    // Glistening cubic pyrite-frost specimen cluster right next to the beacon
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const r = 1.25 + (i % 2) * 0.38;
      const s = 0.24 + (i % 3) * 0.11;
      addPart(root, GEO.box, pyriteMat, [Math.cos(a) * r, s * 0.55, Math.sin(a) * r], {
        scale: [s, s * 1.15, s],
        rot: [0.42 + i * 0.25, a, 0.35]
      });
    }

    // Expanding golden SAR radar pulse wave ring
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0xffd86b, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const waveRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 48), waveMat);
    waveRing.rotation.x = -Math.PI * 0.5;
    waveRing.position.y = 0.22;
    root.add(waveRing);

    return {
      dishPivot,
      hornMat,
      waveRing,
      waveMat,
      scanTimer: 0,
      scanDuration: 3.4
    };
  }

  // --- Helper: build Vega-Style Cloud-Deck Aerobot Balloon high above Aerostat Tether ---
  function _buildVegaAerobot(group, helpers, shared) {
    const { GEO, addPart, sciFiMat } = helpers;
    const baseY = helpers.getGroundY(AERO_X, AERO_Z) + 26.5;

    const aeroRoot = new THREE.Group();
    aeroRoot.position.set(AERO_X, baseY, AERO_Z);
    group.add(aeroRoot);

    // 1. Spherical PTFE-coated Soviet Vega helium superpressure balloon envelope
    const envMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: shared.vegaTex },
        uLightDir: { value: new THREE.Vector3(-0.35, 0.72, -0.55).normalize() }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uLightDir;
        varying vec2 vUv;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec3 tex = texture2D(uMap, vUv).rgb;
          vec3 N = normalize(vN);
          float wrap = max((dot(N, uLightDir) + 0.65) / 1.65, 0.0);
          float fres = pow(clamp(1.0 - max(dot(N, normalize(vV)), 0.0), 0.0, 1.0), 2.5);
          vec3 col = tex * (vec3(0.46, 0.30, 0.14) + vec3(0.95, 0.76, 0.44) * wrap) + vec3(1.0, 0.85, 0.52) * fres * 0.42;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const envelope = new THREE.Mesh(GEO.sphereHi, envMat);
    envelope.scale.setScalar(3.35);
    aeroRoot.add(envelope);

    // Polar caps & equatorial rigging harness ring
    const metalM = sciFiMat(0x88909a, { roughness: 0.32, metalness: 0.78, rimColor: 0xffd57c, rimStrength: 0.35 });
    const goldM = sciFiMat(0xe5b84c, { roughness: 0.28, metalness: 0.82, rimColor: 0xffe89c, rimStrength: 0.42 });
    const darkM = sciFiMat(0x2a2f38, { roughness: 0.48, metalness: 0.55 });
    addPart(aeroRoot, GEO.cyl, metalM, [0, 3.36, 0], { scale: [0.46, 0.18, 0.46] });
    addPart(aeroRoot, GEO.cyl, metalM, [0, -3.36, 0], { scale: [0.48, 0.22, 0.48] });
    const harness = new THREE.Mesh(GEO.torusThin, goldM);
    harness.rotation.x = Math.PI * 0.5;
    harness.position.y = -1.25;
    harness.scale.setScalar(3.16);
    aeroRoot.add(harness);

    // 4 diagonal shrouds converging to the suspended instrument gondola
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addPart(aeroRoot, GEO.cyl, metalM, [Math.cos(a) * 1.55, -2.95, Math.sin(a) * 1.55], {
        scale: [0.025, 4.35, 0.025],
        rot: [Math.sin(a) * 0.70, 0, -Math.cos(a) * 0.70]
      });
    }
    // Central vertical suspension tether to gondola
    addPart(aeroRoot, GEO.cyl, metalM, [0, -5.6, 0], { scale: [0.04, 4.5, 0.04] });

    // 2. Vega Meteorological Telemetry Gondola
    const gondola = new THREE.Group();
    gondola.position.set(0, -7.85, 0);
    aeroRoot.add(gondola);
    // Conical omnidirectional helical dish atop gondola
    addPart(gondola, GEO.cone, goldM, [0, 0.78, 0], { scale: [0.68, 0.55, 0.68], rot: [Math.PI, 0, 0] });
    // Instrument battery & nephelometer chassis
    addPart(gondola, GEO.cyl, darkM, [0, 0.0, 0], { scale: [0.44, 0.96, 0.44] });
    addPart(gondola, GEO.box, goldM, [0, -0.15, 0], { scale: [0.98, 0.10, 0.98] });
    // Spinning 3-cup anemometer boom
    const anemo = new THREE.Group();
    anemo.position.set(0.86, 0.16, 0);
    gondola.add(anemo);
    addPart(gondola, GEO.box, metalM, [0.54, 0.16, 0], { scale: [0.64, 0.05, 0.05] });
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2;
      addPart(anemo, GEO.box, metalM, [Math.cos(ca) * 0.14, 0, Math.sin(ca) * 0.14], {
        scale: [0.28, 0.03, 0.03], rot: [0, -ca, 0]
      });
      addPart(anemo, GEO.sphere, goldM, [Math.cos(ca) * 0.28, 0, Math.sin(ca) * 0.28], { scale: 0.07 });
    }

    // Glowing telemetry beacon + soft amber-cyan halo sprite
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x6ef6ff });
    const beaconMesh = new THREE.Mesh(GEO.sphere, beaconMat);
    beaconMesh.position.set(0, -0.66, 0);
    beaconMesh.scale.setScalar(0.24);
    gondola.add(beaconMesh);

    const haloMat = new THREE.SpriteMaterial({
      map: shared.softGlowTex, color: 0x72f4ff, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, -0.66, 0);
    halo.scale.set(4.2, 4.2, 1);
    gondola.add(halo);

    return {
      root: aeroRoot,
      gondola,
      anemo,
      beaconMat,
      haloMat,
      baseX: AERO_X,
      baseY,
      baseZ: AERO_Z
    };
  }

  // --- Helper: build Platy Venera-13 Basalt Pavement & Pulsing Hairline Magma Fissures ---
  function _buildBasaltPavement(surface, group, helpers, shared) {
    const rng = helpers.makeRng(19820301); // Venera-13 landing date: 1982-03-01!
    const fogCfg = {
      color: surface.scene?.fog ? surface.scene.fog.color : (surface.spec?.fogColor ?? 0xd89336),
      near: surface.scene?.fog ? surface.scene.fog.near : (surface.spec?.fogNear ?? 36),
      far: surface.scene?.fog ? surface.scene.fog.far : (surface.spec?.fogFar ?? 190)
    };

    // 1. Overlapping dark-weathered angular flood-basalt flagstones (InstancedMesh)
    const slabCount = 210;
    const slabMat = helpers.rockInstancedMat(0x523826, { fog: fogCfg });
    const slabInst = new THREE.InstancedMesh(shared.slab, slabMat, slabCount);

    let placed = 0;
    // Cluster ~36 iconic flagstones tightly around the Venera-13 landing apron first
    for (let i = 0; i < 36 && placed < slabCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = 2.0 + rng() * 6.8;
      const x = VENERA_X + Math.cos(a) * r;
      const z = VENERA_Z + Math.sin(a) * r;
      const y = helpers.getGroundY(x, z);
      const sx = 0.85 + rng() * 1.45;
      const sz = 0.72 + rng() * 1.25;
      const sy = 0.36 + rng() * 0.42;
      // Match local terrain tilt via finite differences
      const gx = helpers.getGroundY(x + 0.8, z) - helpers.getGroundY(x - 0.8, z);
      const gz = helpers.getGroundY(x, z + 0.8) - helpers.getGroundY(x, z - 0.8);
      _tmpPos.set(x, y + sy * 0.04, z);
      _tmpEuler.set(gz * 0.28 + (rng() - 0.5) * 0.14, rng() * Math.PI * 2, -gx * 0.28 + (rng() - 0.5) * 0.14);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(sx, sy, sz);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      slabInst.setMatrixAt(placed, _tmpMat);
      const sh = 0.72 + rng() * 0.34;
      slabInst.setColorAt(placed, _tmpCol.setRGB(sh * 1.04, sh * 0.88, sh * 0.74));
      placed++;
    }

    // Scatter remaining flagstones across the volcanic plains & around pancake dome / tesserae
    let tries = 0;
    while (placed < slabCount && tries < 900) {
      tries++;
      const a = rng() * Math.PI * 2;
      const r = 13.5 + Math.pow(rng(), 0.78) * 66;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 6;
      if (Math.hypot(x, z - 13) < 14.5) continue;
      if (Math.hypot(x + 12, z - 12) < 6.8) continue;
      if (Math.hypot(x - 11, z - 15) < 6.8) continue;
      if (Math.hypot(x - VENERA_X, z - VENERA_Z) < 2.2) continue;
      if (Math.hypot(x - DOME_X, z - DOME_Z) < 2.6) continue;
      if (Math.hypot(x - TESS_X, z - TESS_Z) < 2.4) continue;
      if (Math.hypot(x - 2, z + 40) < 15.0) continue;

      const y = helpers.getGroundY(x, z);
      const sx = 1.05 + rng() * 2.15;
      const sz = 0.85 + rng() * 1.75;
      const sy = 0.34 + rng() * 0.52;
      const gx = helpers.getGroundY(x + 1.0, z) - helpers.getGroundY(x - 1.0, z);
      const gz = helpers.getGroundY(x, z + 1.0) - helpers.getGroundY(x, z - 1.0);
      _tmpPos.set(x, y + sy * 0.03, z);
      _tmpEuler.set(gz * 0.32 + (rng() - 0.5) * 0.16, rng() * Math.PI * 2, -gx * 0.32 + (rng() - 0.5) * 0.16);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(sx, sy, sz);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      slabInst.setMatrixAt(placed, _tmpMat);
      const sh = 0.68 + rng() * 0.40;
      slabInst.setColorAt(placed, _tmpCol.setRGB(sh * 1.06, sh * 0.90, sh * 0.72));
      placed++;
    }
    slabInst.count = placed;
    slabInst.instanceMatrix.needsUpdate = true;
    if (slabInst.instanceColor) slabInst.instanceColor.needsUpdate = true;
    slabInst.computeBoundingSphere();
    group.add(slabInst);

    // 2. Superheated Hairline Lava Fissures pulsing subtly underneath the cracked crust
    const fisCount = 72;
    const fisMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uFogCol: { value: new THREE.Color(fogCfg.color) },
        uFogNear: { value: fogCfg.near },
        uFogFar: { value: fogCfg.far }
      },
      vertexShader: `
        varying vec3 vW;
        varying float vPhase;
        void main() {
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vPhase = instanceMatrix[3][0] * 0.31 + instanceMatrix[3][2] * 0.27;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uFogCol;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec3 vW;
        varying float vPhase;
        void main() {
          float pulse = 0.5 + 0.5 * sin(uTime * 1.9 + vPhase);
          float shimmer = 0.5 + 0.5 * sin(uTime * 4.3 + vPhase * 2.1);
          float heat = clamp(0.32 + 0.48 * pulse + 0.20 * shimmer, 0.0, 1.0);
          vec3 col = mix(vec3(0.85, 0.20, 0.02), vec3(1.0, 0.76, 0.24), heat);
          float dist = length(cameraPosition - vW);
          float fogF = smoothstep(uFogNear, uFogFar, dist);
          float alpha = (0.42 + 0.46 * heat) * (1.0 - fogF * 0.92);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const fisInst = new THREE.InstancedMesh(shared.fissure, fisMat, fisCount);
    let fPlaced = 0;
    for (let i = 0; i < 240 && fPlaced < fisCount; i++) {
      let x, z;
      if (fPlaced < 16) {
        // Radial cooling cracks ringing the primary Pancake Dome plateau!
        const a = (fPlaced / 16) * Math.PI * 2 + rng() * 0.3;
        const rr = 3.2 + rng() * 4.6;
        x = DOME_X + Math.cos(a) * rr;
        z = DOME_Z + Math.sin(a) * rr;
      } else {
        const a = rng() * Math.PI * 2;
        const rr = 16 + rng() * 58;
        x = Math.cos(a) * rr;
        z = Math.sin(a) * rr - 8;
        if (Math.hypot(x, z - 13) < 15.5) continue;
        if (Math.hypot(x - VENERA_X, z - VENERA_Z) < 3.6) continue;
      }
      const y = helpers.getGroundY(x, z);
      const gx = helpers.getGroundY(x + 0.9, z) - helpers.getGroundY(x - 0.9, z);
      const gz = helpers.getGroundY(x, z + 0.9) - helpers.getGroundY(x, z - 0.9);
      const len = 1.4 + rng() * 2.6;
      const wid = 0.42 + rng() * 0.45;
      _tmpPos.set(x, y + 0.09, z);
      _tmpEuler.set(gz * 0.34, rng() * Math.PI * 2, -gx * 0.34);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(len, 1.0, wid);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      fisInst.setMatrixAt(fPlaced, _tmpMat);
      fPlaced++;
    }
    fisInst.count = fPlaced;
    fisInst.instanceMatrix.needsUpdate = true;
    fisInst.computeBoundingSphere();
    group.add(fisInst);

    // 3. Metallic Pyrite ("Fool's Gold") Frost Crystal Shimmer on Maxwell Montes & Tessera Ridge
    const pyrCount = 58;
    const pyrMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0 },
        uLightDir: { value: new THREE.Vector3(-0.32, 0.78, -0.54).normalize() },
        uFogCol: { value: new THREE.Color(fogCfg.color) },
        uFogNear: { value: fogCfg.near },
        uFogFar: { value: fogCfg.far }
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBoost;
        uniform vec3 uLightDir;
        uniform vec3 uFogCol;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          vec3 H = normalize(uLightDir + V);
          float spec = pow(max(dot(N, H), 0.0), 36.0);
          float fres = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 2.2);
          float glint = 0.5 + 0.5 * sin(uTime * 2.4 + vW.x * 0.7 + vW.z * 0.5);
          vec3 brass = vec3(0.84, 0.70, 0.34);
          vec3 col = brass * (0.45 + 0.75 * max(dot(N, uLightDir), 0.0))
                   + vec3(1.0, 0.93, 0.62) * (spec * 1.15 + fres * 0.45 * glint + uBoost * 0.45);
          float fogF = smoothstep(uFogNear, uFogFar, length(cameraPosition - vW));
          gl_FragColor = vec4(mix(col, uFogCol, fogF), 1.0);
        }
      `
    });
    const pyrInst = new THREE.InstancedMesh(helpers.GEO.octa, pyrMat, pyrCount);
    let pPlaced = 0;
    for (let i = 0; i < pyrCount; i++) {
      let x, z;
      if (i < 30) {
        // Shimmering pyrite frost capping Maxwell Montes upper flanks (-34, -16)
        const a = rng() * Math.PI * 2;
        const rr = 2.5 + rng() * 11.5;
        x = -34 + Math.cos(a) * rr;
        z = -16 + Math.sin(a) * rr;
      } else {
        // Metallic pyrite frost outcrops along our folded Tesserae ridge (30..40, 8..22)
        const a = rng() * Math.PI * 2;
        const rr = 2.8 + rng() * 9.5;
        x = 34 + Math.cos(a) * rr;
        z = 15 + Math.sin(a) * rr;
      }
      const y = helpers.getGroundY(x, z);
      const s = 0.24 + rng() * 0.42;
      _tmpPos.set(x, y + s * 0.35, z);
      _tmpEuler.set(rng() * 1.2, rng() * Math.PI * 2, rng() * 1.2);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(s, s * (1.0 + rng() * 0.7), s);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      pyrInst.setMatrixAt(pPlaced, _tmpMat);
      pPlaced++;
    }
    pyrInst.count = pPlaced;
    pyrInst.instanceMatrix.needsUpdate = true;
    pyrInst.computeBoundingSphere();
    group.add(pyrInst);

    return { fisMat, pyrMat };
  }

  // --- Helper: build Overcast Sulfuric Cloud Decks, Muffled Lightning & Thermal Shimmer ---
  function _buildSulfuricAtmosphere(group, helpers, shared) {
    const cloudMats = [];
    const cloudSpecs = [
      { y: 35, speed: 0.022, scale: 2.6, tint: [0.92, 0.64, 0.24], op: 0.42, seed: 1.1 },
      { y: 43, speed: 0.036, scale: 2.0, tint: [0.85, 0.54, 0.16], op: 0.50, seed: 3.7 },
      { y: 52, speed: 0.052, scale: 1.5, tint: [0.68, 0.39, 0.10], op: 0.58, seed: 6.4 }
    ];

    for (let i = 0; i < cloudSpecs.length; i++) {
      const cs = cloudSpecs[i];
      const cMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: cs.speed },
          uScale: { value: cs.scale },
          uSeed: { value: cs.seed },
          uTint: { value: new THREE.Color(cs.tint[0], cs.tint[1], cs.tint[2]) },
          uOpacity: { value: cs.op },
          uLightning: { value: 0 },
          uBoltPos: { value: new THREE.Vector3(0, 42, -35) }
        },
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vW;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime, uSpeed, uScale, uSeed, uOpacity, uLightning;
          uniform vec3 uTint, uBoltPos;
          varying vec2 vUv;
          varying vec3 vW;
          float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n2(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
                       mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            vec2 c = vUv * 2.0 - 1.0;
            float rad = length(c);
            float edge = smoothstep(1.0, 0.22, rad);
            if (edge <= 0.001) discard;
            vec2 p = vUv * uScale + vec2(uTime * uSpeed, uTime * uSpeed * 0.25 + uSeed);
            float f = n2(p * 2.2) * 0.55 + n2(p * 4.8 + vec2(3.1, 1.7)) * 0.30 + n2(p * 9.5 - vec2(1.2, 4.4)) * 0.15;
            float billow = smoothstep(0.28, 0.82, f);
            // Localized muffled amber-white internal lightning illumination
            float dBolt = length(vW.xz - uBoltPos.xz);
            float boltGlow = exp(-dBolt * dBolt / 2800.0) * uLightning * (0.45 + 0.55 * billow);
            vec3 col = uTint * (0.72 + 0.56 * billow) + vec3(1.0, 0.89, 0.64) * boltGlow * 1.15;
            float alpha = clamp(edge * (0.28 + 0.72 * billow) * uOpacity + boltGlow * 0.22 * edge, 0.0, 0.92);
            gl_FragColor = vec4(col, alpha);
          }
        `
      });
      const mesh = new THREE.Mesh(shared.cloud, cMat);
      mesh.position.set(0, cs.y, -10);
      mesh.renderOrder = -2 + i;
      group.add(mesh);
      cloudMats.push(cMat);
    }

    // Muffled cloud-to-cloud lightning pocket glow sprite (smooth, non-strobing)
    const flashMat = new THREE.SpriteMaterial({
      map: shared.softGlowTex, color: 0xffe8a8, transparent: true, opacity: 0.0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const flashSprite = new THREE.Sprite(flashMat);
    flashSprite.position.set(0, 40, -55);
    flashSprite.scale.set(58, 22, 1);
    group.add(flashSprite);

    // Drifting superheated amber thermal shimmer & sulfuric haze motes (GPU vertex-animated!)
    const rng = helpers.makeRng(73792); // 737 K, 92 bar
    const moteCount = 170;
    const positions = new Float32Array(moteCount * 3);
    const phases = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const a = rng() * Math.PI * 2;
      const r = 4 + Math.sqrt(rng()) * 62;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.6 + rng() * 14.0;
      positions[i * 3 + 2] = Math.sin(a) * r - 6;
      phases[i * 3] = rng() * Math.PI * 2;     // phase
      phases[i * 3 + 1] = 0.45 + rng() * 0.85; // rise speed
      phases[i * 3 + 2] = 0.65 + rng() * 1.15; // size scale
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    moteGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 3));

    const moteMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMotion: { value: 1.0 }
      },
      vertexShader: `
        attribute vec3 aPhase;
        uniform float uTime;
        uniform float uMotion;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          float t = uTime * uMotion;
          float cyc = fract((p.y + t * aPhase.y * 0.85) / 15.0);
          p.y = 0.5 + cyc * 15.0;
          p.x += sin(t * 0.75 + aPhase.x + cyc * 5.0) * 1.25 * uMotion;
          p.z += cos(t * 0.60 + aPhase.x * 1.3 + cyc * 4.0) * 0.95 * uMotion;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = max(-mv.z, 1.0);
          gl_PointSize = clamp((28.0 * aPhase.z) / dist, 1.5, 11.0);
          vAlpha = sin(cyc * 3.14159265) * (0.28 + 0.24 * sin(t * 2.2 + aPhase.x));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d) * 2.0;
          if (r > 1.0) discard;
          float glow = pow(1.0 - r, 2.2);
          vec3 col = mix(vec3(1.0, 0.58, 0.14), vec3(1.0, 0.86, 0.45), glow);
          gl_FragColor = vec4(col, glow * vAlpha);
        }
      `
    });
    const shimmerPts = new THREE.Points(moteGeo, moteMat);
    group.add(shimmerPts);

    return {
      cloudMats,
      flashSprite,
      flashMat,
      moteMat,
      nextBoltT: 4.5,
      boltAge: 10,
      boltDur: 1.15,
      boltAz: -0.7
    };
  }

  // ==========================================================================
  // Register Venus Planet Module
  // ==========================================================================
  registerPlanetModule('venus', {
    // 1. Authentic Venusian Geological Sculpting
    heightOffset(x, z) {
      let delta = 0;

      // Primary flat-topped steep-sided Pancake Dome (Farra) at (18, -20)
      const dDome1 = Math.hypot(x - DOME_X, z - DOME_Z);
      if (dDome1 < 8.6) {
        delta += _pancakeProfile(dDome1, 5.1, 8.6, 3.15, 0.52, 2.1);
      }

      // Companion Alpha-Regio style Pancake Dome at (-34, 22)
      const dDome2 = Math.hypot(x - DOME2_X, z - DOME2_Z);
      if (dDome2 < 9.8) {
        delta += _pancakeProfile(dDome2, 6.0, 9.8, 3.55, 0.42, 2.4);
      }

      // Folded intersecting Tesserae tectonic ridge block centered near (35, 16)
      const dxT = (x - 35) / 14.5;
      const dzT = (z - 16) / 13.0;
      const rT2 = dxT * dxT + dzT * dzT;
      if (rT2 < 1.0) {
        const env = (1.0 - rT2);
        const env2 = env * env;
        // Two crossing compression-ridge families (~65 deg intersection)
        const r1 = Math.abs(Math.sin(x * 0.34 + z * 0.16));
        const r2 = Math.abs(Math.sin(x * 0.14 - z * 0.38 + 0.8));
        const tess = (1.25 + 1.15 * r1 + 0.85 * r2) * env2;
        // Keep the Magellan SAR transponder pad at (28, 12) smoothly perched
        const dBeacon = Math.hypot(x - TESS_X, z - TESS_Z);
        const padFlatten = _smoothstep(2.0, 4.8, dBeacon);
        delta += tess * (0.42 + 0.58 * padFlatten);
      }

      // Stepped basaltic flood-lava plates & shallow volcanic rifts across the plains
      const mask = _featureClearMask(x, z);
      if (mask > 0.01) {
        const dVen = Math.hypot(x - VENERA_X, z - VENERA_Z);
        const venApron = _smoothstep(3.4, 6.8, dVen);
        const domeExclude = _smoothstep(7.8, 10.5, dDome1) * _smoothstep(8.8, 11.5, dDome2);
        const plainMask = mask * venApron * domeExclude;

        if (plainMask > 0.01) {
          const n = _vnoise2(x * 0.085 + 7.3, z * 0.085 - 4.1);
          // Quantized stepped flood-basalt cooling terraces
          const steps = 4.0;
          const q = Math.floor(n * steps) / steps;
          const frac = (n * steps) - Math.floor(n * steps);
          const smoothStep = q + _smoothstep(0.35, 0.65, frac) / steps;
          const plateH = (smoothStep - 0.5) * 0.62;

          // Narrow shallow tectonic rift channels slicing the basalt plain
          const warp = (_vnoise2(x * 0.06, z * 0.06) - 0.5) * 2.4;
          const riftWave = Math.abs(Math.sin(x * 0.075 + z * 0.045 + warp));
          const rift = riftWave < 0.11 ? -0.44 * (1.0 - _smoothstep(0.0, 0.11, riftWave)) : 0;

          delta += (plateH + rift) * plainMask;
        }
      }

      return delta;
    },

    // 2. Crushing 92-Bar Butterscotch-Amber Overcast Sky & Lighting Calibration
    onEnterSky(surface) {
      // Suppress sharp solar disc (thick 20 km sulfuric clouds completely diffuse sunlight)
      if (surface.skyMat && surface.skyMat.uniforms) {
        const u = surface.skyMat.uniforms;
        if (u.uTop) u.uTop.value.setHex(0x6e390c);
        if (u.uMid) u.uMid.value.setHex(0xc87a1c);
        if (u.uHoriz) u.uHoriz.value.setHex(0xf0bf5e);
        if (u.uGlowCol) u.uGlowCol.value.setHex(0xffda7c);
        if (u.uSize) u.uSize.value = 0.0;
        if (u.uGlow) u.uGlow.value = 1.48;
        if (u.uClouds) u.uClouds.value = 1.45;
        if (u.uHaze) u.uHaze.value = 2.2;
        if (u.uFlash) u.uFlash.value = 0.0;
      }
      // Dense golden-ochre 92-bar supercritical CO2 atmospheric haze
      if (surface.scene) {
        if (surface.scene.background && surface.scene.background.setHex) {
          surface.scene.background.setHex(0x6e390c);
        }
        if (surface.scene.fog) {
          surface.scene.fog.color.setHex(0xd89336);
          surface.scene.fog.near = 36;
          surface.scene.fog.far = 195;
        }
      }
      // Rich diffused amber-butterscotch daylight with warm basalt ground bounce
      if (typeof GLOBAL_SKY_COL !== 'undefined' && GLOBAL_SKY_COL.value) {
        GLOBAL_SKY_COL.value.setHex(0xf0be5c);
      }
      if (typeof GLOBAL_GROUND_COL !== 'undefined' && GLOBAL_GROUND_COL.value) {
        GLOBAL_GROUND_COL.value.setHex(0x7d4c21);
      }
      if (surface.sunL) {
        surface.sunL.color.setHex(0xffdfa0);
        surface.sunL.intensity = 2.45;
      }
      if (surface.hemi) {
        surface.hemi.color.setHex(0xf4c464);
        surface.hemi.groundColor.setHex(0x7a4a20);
        surface.hemi.intensity = 1.98;
      }
      // Hand off lightning timing to our smooth, muffled cloud-shelf lightning controller
      surface.lightningT = 1e6;
      surface.flashT = 0;
    },

    // 3. Build Rich Venus Surface Landmarks, Atmosphere, Aerobot & Interactive Experiences
    build(surface, group, helpers) {
      const shared = _getSharedGeos(helpers);
      const basalt = _buildBasaltPavement(surface, group, helpers, shared);
      const atmo = _buildSulfuricAtmosphere(group, helpers, shared);
      const vega = _buildVegaAerobot(group, helpers, shared);

      // --- Activity 1: Venera-13 Titanium Lander Site (-18, 1) ---
      let veneraCtrl = null;
      const veneraItem = helpers.addInteractable({
        id: 'venus_venera13',
        label: 'Drill Basalt Core',
        badge: 'Venera-13 Lander · Drill Core',
        x: VENERA_X,
        z: VENERA_Z,
        color: 0xffb848,
        ringRadius: 2.35,
        badgeY: 4.55,
        radius: 7.8,
        autoRadius: 3.3,
        cooldown: 6.5,
        onTrigger: ({ helpers: h, firstTime }) => {
          if (veneraCtrl) {
            veneraCtrl.drillTimer = veneraCtrl.drillDuration;
            veneraCtrl.sparkAcc = 0;
          }
          // Acoustic basalt-drilling rumble + titanium telemetry chimes
          if (h.audio) {
            h.audio.noise?.({ dur: 1.45, vol: 0.16, freq: 240, type: 'lowpass' });
            h.audio.tone?.(82, { type: 'sawtooth', dur: 1.3, vol: 0.09, slide: 64, lp: 280 });
            h.audio.tone?.(587.33, { type: 'sine', dur: 0.34, vol: 0.10, at: 0.65, echo: true });
            h.audio.tone?.(880.0, { type: 'triangle', dur: 0.38, vol: 0.08, at: 0.85, echo: true });
          }
          if (firstTime) {
            h.awardCrystals(6);
            h.showBanner('<b>Venera-13 XRF Core Readout:</b> 737 K · 92 bar · tholeiitic flood basalt confirmed! <b>+6 ◆</b>', 4.4);
          } else {
            h.showBanner('<b>Venera-13 Core Drill Active:</b> 1982 Soviet titanium lander survived 127 min in 737 K · 92 bar heat & returned Venus’s first color panoramas!', 4.0);
          }
        }
      });
      veneraCtrl = _buildVeneraLander(veneraItem.root, helpers, shared);

      // --- Activity 2: Pancake Dome Pressure-Crush & Sulfuric Updraft Vent (18, -20) ---
      let ventCtrl = null;
      const domeItem = helpers.addInteractable({
        id: 'venus_pancake_vent',
        label: 'Trigger 92-Bar Vent',
        badge: 'Pancake Dome · 92-Bar Vent',
        x: DOME_X,
        z: DOME_Z,
        color: 0xff8c2b,
        ringRadius: 2.2,
        badgeY: 4.3,
        radius: 7.8,
        autoRadius: 3.4,
        cooldown: 7.2,
        onTrigger: ({ surface: s, helpers: h, firstTime }) => {
          if (ventCtrl) {
            ventCtrl.surgeTimer = ventCtrl.surgeDuration;
            ventCtrl.plumeSparkAcc = 0;
          }
          // Immediate buoyant impulse if player is right on the dome summit
          if (Math.hypot(s.pos.x - DOME_X, s.pos.z - DOME_Z) < 6.2) {
            s.updraft = Math.max(s.updraft || 0, 16.5);
          }
          if (h.audio) {
            h.audio.boost?.();
            h.audio.noise?.({ dur: 1.6, vol: 0.19, freq: 520, type: 'bandpass', q: 1.1 });
            h.audio.tone?.(110, { type: 'sine', dur: 1.1, vol: 0.13, slide: 260, lp: 640, echo: true });
          }
          if (firstTime) {
            h.awardCrystals(6);
            h.showBanner('<b>92-Bar Supercritical CO₂ Updraft!</b> Equivalent to 900 m beneath Earth’s ocean! <b>+6 ◆</b>', 4.4);
          } else {
            h.showBanner('<b>Pancake Dome (Farra) Surge:</b> Thick viscous lava formed this flat dome — ride the 92-bar supercritical thermal column!', 3.8);
          }
        }
      });
      ventCtrl = _buildPancakeVent(domeItem.root, helpers, shared);

      // --- Activity 3: Tesserae Ridge & Magellan SAR Pyrite Transponder (28, 12) ---
      let sarCtrl = null;
      const tessItem = helpers.addInteractable({
        id: 'venus_tessera_sar',
        label: 'Fire Magellan SAR',
        badge: 'Tessera Ridge · Magellan SAR',
        x: TESS_X,
        z: TESS_Z,
        color: 0xffe074,
        ringRadius: 2.0,
        badgeY: 4.1,
        radius: 7.5,
        autoRadius: 3.1,
        cooldown: 7.5,
        onTrigger: ({ helpers: h, firstTime }) => {
          if (sarCtrl) {
            sarCtrl.scanTimer = sarCtrl.scanDuration;
          }
          if (h.audio) {
            h.audio.dscanPing?.();
            h.audio.tone?.(440, { type: 'sine', dur: 0.55, vol: 0.09, at: 0.16, echo: true });
            h.audio.tone?.(659.25, { type: 'triangle', dur: 0.65, vol: 0.08, at: 0.30, echo: true });
          }
          if (firstTime) {
            h.awardCrystals(5);
            h.showBanner('<b>Magellan SAR Sweep:</b> Folded tesserae crust & radar-bright metallic pyrite frost mapped! <b>+5 ◆</b>', 4.4);
          } else {
            h.showBanner('<b>Magellan SAR Echo:</b> Heavy-metal pyrite (“fool’s gold”) mist condenses into shiny frost atop Venus’s coldest highlands!', 3.8);
          }
        }
      });
      sarCtrl = _buildMagellanTransponder(tessItem.root, helpers);

      return {
        basalt,
        atmo,
        vega,
        venera: veneraCtrl,
        veneraItem,
        vent: ventCtrl,
        domeItem,
        sar: sarCtrl
      };
    },

    // 4. Per-Frame Animations, Lightning, Drilling & Supercritical Updraft Physics (ZERO allocations!)
    update(dt, t, ctx) {
      const { surface, state, helpers } = ctx;
      if (!state) return;
      const reduced = helpers.isReducedMotion();
      const motionK = reduced ? 0.22 : 1.0;

      // 1. Hairline magma fissures & pyrite shimmer shaders
      if (state.basalt) {
        state.basalt.fisMat.uniforms.uTime.value = t * (reduced ? 0.35 : 1.0);
        state.basalt.pyrMat.uniforms.uTime.value = t * (reduced ? 0.35 : 1.0);
      }

      // 2. Overcast sulfuric cloud decks, thermal shimmer & muffled amber-white lightning
      if (state.atmo) {
        const a = state.atmo;
        const cloudT = t * (reduced ? 0.15 : 1.0);
        a.moteMat.uniforms.uTime.value = t;
        a.moteMat.uniforms.uMotion.value = motionK;

        let flashVal = 0;
        if (!reduced) {
          a.nextBoltT -= dt;
          if (a.nextBoltT <= 0) {
            a.nextBoltT = 5.8 + ((Math.sin(t * 7.31) * 0.5 + 0.5) * 4.8);
            a.boltAge = 0;
            a.boltAz += 1.65;
            const bx = Math.cos(a.boltAz) * 78;
            const bz = Math.sin(a.boltAz) * 78 - 14;
            a.flashSprite.position.set(bx, 40, bz);
            for (let i = 0; i < a.cloudMats.length; i++) {
              a.cloudMats[i].uniforms.uBoltPos.value.set(bx, 42, bz);
            }
            // Soft distant muffled atmospheric thunder rumble
            helpers.audio?.noise?.({ dur: 0.95, vol: 0.045, freq: 135, type: 'lowpass' });
          }
          if (a.boltAge < a.boltDur) {
            a.boltAge += dt;
            const p = a.boltAge / a.boltDur;
            // Smooth double-swell muffled cloud discharge (never harsh strobing)
            const env1 = Math.sin(Math.min(1, p * 2.2) * Math.PI);
            const env2 = p > 0.32 ? Math.sin(Math.min(1, (p - 0.32) * 1.9) * Math.PI) * 0.58 : 0;
            flashVal = Math.max(0, Math.min(1, env1 * 0.85 + env2));
          }
        }
        a.flashMat.opacity = flashVal * 0.55;
        a.flashSprite.visible = flashVal > 0.01;
        for (let i = 0; i < a.cloudMats.length; i++) {
          a.cloudMats[i].uniforms.uTime.value = cloudT;
          a.cloudMats[i].uniforms.uLightning.value = flashVal;
        }
        // Keep base skyDome lightning cleanly harmonized (and zero during reduced motion)
        surface.lightningT = 1e6;
        if (surface.skyMat && surface.skyMat.uniforms && surface.skyMat.uniforms.uFlash) {
          surface.skyMat.uniforms.uFlash.value = reduced ? 0 : flashVal * 0.28;
        }
      }

      // 3. High-altitude Vega-style Cloud-Deck Aerobot Balloon gentle sway & telemetry pulse
      if (state.vega) {
        const v = state.vega;
        const swayT = t * motionK;
        v.root.position.set(
          v.baseX + Math.sin(swayT * 0.28) * 2.1,
          v.baseY + Math.sin(swayT * 0.55) * 0.95,
          v.baseZ + Math.cos(swayT * 0.22) * 1.6
        );
        v.root.rotation.y = Math.sin(swayT * 0.18) * 0.45;
        v.gondola.rotation.z = Math.sin(swayT * 0.72) * 0.055;
        v.anemo.rotation.y += dt * (reduced ? 1.2 : 5.4);
        const blink = 0.5 + 0.5 * Math.sin(t * 2.8);
        v.haloMat.opacity = 0.35 + 0.45 * blink;
        v.beaconMat.color.setHex(blink > 0.55 ? 0x80f8ff : 0xffcc64);
      }

      // 4. Venera-13 Titanium Lander Core-Drill Animation & Sparks
      if (state.venera) {
        const vn = state.venera;
        const idlePulse = 0.5 + 0.5 * Math.sin(t * 2.4);
        vn.amberBeaconMat.color.setHex(idlePulse > 0.5 ? 0xffc852 : 0xd96b1c);

        if (vn.drillTimer > 0) {
          vn.drillTimer = Math.max(0, vn.drillTimer - dt);
          const u = 1.0 - vn.drillTimer / vn.drillDuration; // 0 -> 1
          // Boom lowers smoothly (0..0.22), holds plunged & drills (0.22..0.78), retracts (0.78..1.0)
          let plunge = 0;
          if (u < 0.22) plunge = _smoothstep(0, 0.22, u);
          else if (u < 0.78) plunge = 1.0;
          else plunge = 1.0 - _smoothstep(0.78, 1.0, u);

          const jitter = (!reduced && u > 0.20 && u < 0.78) ? Math.sin(t * 62.0) * 0.016 : 0;
          vn.drillPivot.rotation.x = -0.18 + plunge * 0.62 + jitter;
          // Parallelogram stabilization keeps the core-drill auger strictly vertical into the basalt
          vn.drillHead.rotation.x = -vn.drillPivot.rotation.x;
          vn.auger.rotation.y += dt * (18.0 * plunge + 2.0);
          vn.boreMat.opacity = plunge * (0.48 + 0.32 * Math.sin(t * 14.0));
          vn.boreGlow.scale.setScalar(0.35 + plunge * 0.38);
          vn.xrfGlowMat.opacity = 0.16 + plunge * 0.68;

          // Rock-grinding incandescent sparks at basalt drill contact point
          if (u > 0.22 && u < 0.76 && surface.fx) {
            vn.sparkAcc += dt;
            const interval = reduced ? 0.18 : 0.065;
            if (vn.sparkAcc >= interval) {
              vn.sparkAcc = 0;
              const baseItem = state.veneraItem;
              const ang = t * 17.3;
              _tmpPos.set(baseItem.x + vn.boreOffX, baseItem.y + 0.14, baseItem.z + vn.boreOffZ);
              _tmpVel.set(Math.cos(ang) * 2.6, 2.4 + (Math.sin(t * 23.0) * 0.5 + 0.5) * 2.1, Math.sin(ang) * 2.6);
              _sparkOpts.color = (Math.sin(t * 31.0) > 0) ? 0xffd86b : 0xff7b22;
              _sparkOpts.size = 0.24;
              _sparkOpts.life = 0.42;
              surface.fx.spawn(_tmpPos, _sparkOpts);
            }
          }
        } else {
          vn.drillPivot.rotation.x += (-0.18 - vn.drillPivot.rotation.x) * Math.min(1, dt * 5);
          vn.drillHead.rotation.x = -vn.drillPivot.rotation.x;
          vn.boreMat.opacity = Math.max(0, vn.boreMat.opacity - dt * 1.8);
          vn.xrfGlowMat.opacity = 0.10 + idlePulse * 0.08;
        }
      }

      // 5. Pancake Dome Supercritical CO2 Updraft Geyser & Player Lift Physics
      if (state.vent && state.domeItem) {
        const vt = state.vent;
        const active = vt.surgeTimer > 0;
        if (active) vt.surgeTimer = Math.max(0, vt.surgeTimer - dt);

        const targetPow = active ? (0.45 + 0.55 * Math.min(1, vt.surgeTimer / 1.2)) : 0.14;
        vt.power += (targetPow - vt.power) * Math.min(1, dt * 4.5);

        vt.throatMat.uniforms.uTime.value = t;
        vt.throatMat.uniforms.uSurge.value = vt.power;
        vt.plumeMat.uniforms.uTime.value = t;
        vt.plumeMat.uniforms.uPower.value = vt.power;

        const plumeH = 2.6 + vt.power * 15.8;
        const plumeW = 1.05 + vt.power * 1.15;
        vt.plumeMesh.scale.set(plumeW, plumeH, plumeW);

        // Animate 3 surging supercritical convection rings along the column
        for (let i = 0; i < vt.rings.length; i++) {
          const rg = vt.rings[i];
          const p = (t * (active ? 0.72 : 0.22) * motionK + rg.phase) % 1;
          rg.mesh.position.y = 0.35 + p * plumeH * 0.92;
          const sc = 0.95 + p * (1.2 + vt.power * 1.45);
          rg.mesh.scale.set(sc, sc, 0.55);
          rg.mat.opacity = Math.sin(p * Math.PI) * vt.power * 0.62;
        }

        // Apply buoyant high-pressure updraft lift while player is inside the supercritical column!
        const inDrone = !!(surface.drone && surface.drone.active);
        if (!inDrone && vt.power > 0.32) {
          const dx = surface.pos.x - DOME_X;
          const dz = surface.pos.z - DOME_Z;
          const dist = Math.hypot(dx, dz);
          const ventBaseY = state.domeItem.y;
          if (dist < 5.6 && surface.pos.y < ventBaseY + 21.5) {
            const radialFalloff = 1.0 - dist / 6.8;
            const lift = (12.5 + vt.power * 8.2) * radialFalloff;
            surface.updraft = Math.max(surface.updraft || 0, lift);
          }
        }

        // Rising golden-amber supercritical gas sparks during eruption
        if (active && surface.fx) {
          vt.plumeSparkAcc += dt;
          const step = reduced ? 0.16 : 0.055;
          if (vt.plumeSparkAcc >= step) {
            vt.plumeSparkAcc = 0;
            const a = t * 11.7;
            const rr = 0.4 + (Math.sin(t * 19.1) * 0.5 + 0.5) * 1.2;
            _tmpPos.set(DOME_X + Math.cos(a) * rr, state.domeItem.y + 0.4, DOME_Z + Math.sin(a) * rr);
            _tmpVel.set(Math.cos(a) * 1.4, 9.5 + vt.power * 7.5, Math.sin(a) * 1.4);
            _sparkOpts.color = (Math.cos(t * 13.0) > 0) ? 0xffd258 : 0xff7c24;
            _sparkOpts.size = 0.44;
            _sparkOpts.life = 0.78;
            surface.fx.spawn(_tmpPos, _sparkOpts);
          }
        }
      }

      // 6. Tesserae Ridge Magellan SAR Dish Rotation & Radar Pulse Ring
      if (state.sar) {
        const sr = state.sar;
        sr.dishPivot.rotation.y += dt * (sr.scanTimer > 0 ? 2.4 : 0.38) * motionK;
        if (sr.scanTimer > 0) {
          sr.scanTimer = Math.max(0, sr.scanTimer - dt);
          const u = 1.0 - sr.scanTimer / sr.scanDuration;
          const r = 1.4 + u * 27.0;
          sr.waveRing.scale.setScalar(r);
          sr.waveMat.opacity = Math.sin(u * Math.PI) * 0.72;
          sr.hornMat.color.setHex(0xffffff);
          if (state.basalt) state.basalt.pyrMat.uniforms.uBoost.value = Math.sin(u * Math.PI) * 1.1;
        } else {
          sr.waveMat.opacity = 0;
          sr.hornMat.color.setHex(0xffe27a);
          if (state.basalt) state.basalt.pyrMat.uniforms.uBoost.value = 0;
        }
      }
    }
  });
})();
