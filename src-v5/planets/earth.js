// ============================================================================
// planets/earth.js — Living Earth Surface Module
// Temperate alpine-coastal biosphere: sculpted rolling hillside terraces,
// travertine geothermal pools & rocky tidepool shelves; layered sunlit cumulus
// clouds; wind-swaying 4-tiered Sitka spruce groves, wildflower meadows &
// granite outcrops; articulated flapping coastal seabirds, fluttering meadow
// butterflies & sunlit pollen; Ocean Bay lapping surf-foam & intertidal
// anemones/starfish/kelp; plus 3 interactive Earth science experiences:
//   1. Grand Prismatic Geothermal Spring (-18, 2)
//   2. Coastal Tidepool & Moon-Tide Observatory Pier (17, -2)
//   3. Magnetic Field & Ozone Dome Projector (4, -20)
// ============================================================================

(function () {
  if (typeof registerPlanetModule !== 'function') return;

  // Landmark & interactive site coordinates (strictly clear of landing pad (0,13)
  // and existing features: aurora_obs (0,-34), alpine (-36,-18), oceanbay (34,-12))
  const BAY_X = 34, BAY_Z = -12, BAY_R = 25;
  const SPRING_X = -18, SPRING_Z = 2;
  const TERRACE_X = -16, TERRACE_Z = -24;
  const PIER_X = 17, PIER_Z = -2;
  const MAG_X = 4, MAG_Z = -20;
  const AURORA_X = 0, AURORA_Z = -34;

  function _smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  function _bayShapeMod(ang) {
    return 0.86 + 0.14 * Math.sin(ang * 3 + 0.5) + 0.08 * Math.cos(ang * 5 - 1.1);
  }

  // Lazy-initialized module-level shared geometries (all wrapped in markShared)
  // and pre-allocated math scratchpad for zero per-frame allocations in update().
  let _geos = null;
  let _scratch = null;

  function _getScratch() {
    if (!_scratch) {
      _scratch = {
        m4: new THREE.Matrix4(),
        pos: new THREE.Vector3(),
        scl: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
        euler: new THREE.Euler(0, 0, 0, 'YXZ'),
        col: new THREE.Color()
      };
    }
    return _scratch;
  }

  function _buildGeos(markSharedFn) {
    if (_geos) return _geos;
    const ms = typeof markSharedFn === 'function' ? markSharedFn : (g => g);

    // 1) 4-tiered Sitka spruce / Alpine fir crown (flared bough skirts -> spire tip)
    const sprucePts = [
      [0.06, 0.17], [0.56, 0.17], [0.22, 0.40],
      [0.48, 0.39], [0.18, 0.61], [0.37, 0.60],
      [0.14, 0.80], [0.24, 0.79], [0.002, 1.02]
    ].map(([r, y]) => new THREE.Vector3(r, y, 0));
    const spruceCrown = new THREE.LatheGeometry(sprucePts, 10);
    spruceCrown.computeVertexNormals();

    // 2) Tapered cedar-bark conifer trunk (base seated at y = -0.06 into terrain)
    const spruceTrunk = new THREE.CylinderGeometry(0.055, 0.135, 0.38, 7);
    spruceTrunk.translate(0, 0.13, 0);

    // 3) Coastal meadow wildflower cluster (3 angled grass blades + 3 elevated 4-petal blooms)
    const wfPos = [];
    const pushTri = (a, b, c) => {
      wfPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    };
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = -sa * 0.09, pz = ca * 0.09;
      const tipX = ca * 0.24, tipZ = sa * 0.24, tipY = 0.26 + (i % 2) * 0.07;
      pushTri([px, 0, pz], [-px, 0, -pz], [tipX, tipY, tipZ]);
      // Elevated open blossom head
      const bx = ca * 0.13, bz = sa * 0.13, by = 0.24 + i * 0.065;
      for (let p = 0; p < 4; p++) {
        const pa = a + (p / 4) * Math.PI * 2;
        const pca = Math.cos(pa), psa = Math.sin(pa);
        const r = 0.115;
        pushTri(
          [bx, by - 0.015, bz],
          [bx + pca * r - psa * 0.05, by + 0.035, bz + psa * r + pca * 0.05],
          [bx + pca * r + psa * 0.05, by + 0.035, bz + psa * r - pca * 0.05]
        );
      }
    }
    const wildflower = new THREE.BufferGeometry();
    wildflower.setAttribute('position', new THREE.Float32BufferAttribute(wfPos, 3));
    wildflower.computeVertexNormals();

    // 4) Articulated coastal seabird body + hinged left/right wings (points along +Z)
    const bodyVerts = [
      // Upper sleek fuselage + fanned tail (outward +Y normals)
      0, 0.07, 0.56,   0.11, 0.03, 0.05,  -0.11, 0.03, 0.05,
      -0.11, 0.03, 0.05,  0.11, 0.03, 0.05,  0, 0.02, -0.44,
      0, 0.02, -0.44,  0.16, 0.04, -0.62,  -0.16, 0.04, -0.62,
      // Lower belly keel (outward -Y normals)
      0, 0.07, 0.56,   0, -0.06, 0.06,   0.11, 0.03, 0.05,
      0, 0.07, 0.56,  -0.11, 0.03, 0.05,  0, -0.06, 0.06,
      -0.11, 0.03, 0.05,  0, 0.02, -0.44,  0, -0.06, 0.06,
      0.11, 0.03, 0.05,   0, -0.06, 0.06,  0, 0.02, -0.44
    ];
    const birdBody = new THREE.BufferGeometry();
    birdBody.setAttribute('position', new THREE.Float32BufferAttribute(bodyVerts, 3));
    birdBody.computeVertexNormals();

    function makeWing(sign) {
      // Swept gull wing hinged at x = 0: inner arm climbs gently, outer primary sweeps aft
      const s = sign;
      const v = [
        0, 0.03, 0.22,   s * 0.62, 0.14, 0.08,   0, 0.01, -0.18,
        s * 0.62, 0.14, 0.08,   s * 0.56, 0.10, -0.20,   0, 0.01, -0.18,
        s * 0.62, 0.14, 0.08,   s * 1.24, 0.02, -0.18,   s * 0.56, 0.10, -0.20
      ];
      if (s < 0) {
        for (let i = 0; i < v.length; i += 9) {
          const tx = v[i + 3], ty = v[i + 4], tz = v[i + 5];
          v[i + 3] = v[i + 6]; v[i + 4] = v[i + 7]; v[i + 5] = v[i + 8];
          v[i + 6] = tx; v[i + 7] = ty; v[i + 8] = tz;
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      return g;
    }
    const birdWingL = makeWing(-1);
    const birdWingR = makeWing(1);

    // 5) Butterfly left & right wings (delicate forewing + hindwing silhouette)
    function makeButterflyWing(sign) {
      const s = sign;
      const v = [
        // Forewing
        0, 0, 0.04,   s * 0.24, 0.03, 0.20,   s * 0.28, 0.01, -0.02,
        0, 0, 0.04,   s * 0.28, 0.01, -0.02,  0, 0, -0.05,
        // Hindwing
        0, 0, -0.03,  s * 0.21, 0.01, -0.06,  s * 0.14, -0.01, -0.22,
        0, 0, -0.03,  s * 0.14, -0.01, -0.22, 0, 0, -0.15
      ];
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      return g;
    }
    const bfWingL = makeButterflyWing(-1);
    const bfWingR = makeButterflyWing(1);

    // 6) Intertidal sea anemone (cupped stalk + flared radiating tentacle crown)
    const anemPts = [
      [0.24, 0.0], [0.22, 0.14], [0.34, 0.26], [0.46, 0.36],
      [0.32, 0.39], [0.20, 0.25], [0.06, 0.22], [0.002, 0.20]
    ].map(([r, y]) => new THREE.Vector3(r, y, 0));
    const anemone = new THREE.LatheGeometry(anemPts, 12);
    anemone.computeVertexNormals();

    // 7) 5-armed Pacific sea star (starfish) lying cleanly on tidepool shelves
    const starVerts = [];
    const arms = 5;
    for (let i = 0; i < arms; i++) {
      const a0 = (i / arms) * Math.PI * 2;
      const aL = a0 - Math.PI / arms;
      const aR = a0 + Math.PI / arms;
      const tip = [Math.cos(a0) * 0.56, 0.02, Math.sin(a0) * 0.56];
      const vL = [Math.cos(aL) * 0.19, 0.06, Math.sin(aL) * 0.19];
      const vR = [Math.cos(aR) * 0.19, 0.06, Math.sin(aR) * 0.19];
      const top = [0, 0.14, 0];
      // Outward +Y upward-facing normals for sunlit tidepool shelves
      starVerts.push(...top, ...tip, ...vL);
      starVerts.push(...top, ...vR, ...tip);
    }
    const starfish = new THREE.BufferGeometry();
    starfish.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
    starfish.computeVertexNormals();

    // 8) Swaying coastal kelp frond (anchored at y = 0, tapering upward)
    const kelpFrond = new THREE.PlaneGeometry(0.32, 1.55, 2, 7);
    kelpFrond.translate(0, 0.775, 0);
    const kp = kelpFrond.attributes.position;
    for (let i = 0; i < kp.count; i++) {
      const ky = kp.getY(i) / 1.55;
      const taper = Math.sin(Math.min(1, ky * 1.08) * Math.PI) * 0.85 + 0.18 * (1 - ky);
      kp.setX(i, kp.getX(i) * taper);
      kp.setZ(i, Math.sin(ky * Math.PI * 2.2) * 0.14 * ky);
    }
    kelpFrond.computeVertexNormals();

    // 9) Overhead sweeping geomagnetic aurora / field-ribbon arch
    const auroraRibbon = new THREE.PlaneGeometry(44, 10.5, 48, 5);
    const ap = auroraRibbon.attributes.position;
    for (let i = 0; i < ap.count; i++) {
      const ax = ap.getX(i);
      const ay = ap.getY(i);
      const u = ax / 22; // -1..1
      const archY = (1 - u * u) * 7.5;
      const waveZ = Math.sin(u * Math.PI * 1.8) * 4.2 + u * u * 3.0;
      ap.setXYZ(i, ax, ay + archY, waveZ);
    }
    auroraRibbon.computeVertexNormals();

    // 10) Translucent protective ozone-magnetosphere overhead canopy dome
    const ozoneDome = new THREE.SphereGeometry(20, 36, 16, 0, Math.PI * 2, 0, Math.PI * 0.44);

    // 11) High-tide surge wave ripple disc across Ocean Bay
    const surgeDisc = new THREE.CircleGeometry(21.25, 56);
    surgeDisc.rotateX(-Math.PI / 2);

    // 12) Grand Prismatic geothermal pool disc & satellite travertine terrace disc
    const springDisc = new THREE.CircleGeometry(5.15, 60);
    springDisc.rotateX(-Math.PI / 2);
    const terraceDisc = new THREE.CircleGeometry(3.25, 44);
    terraceDisc.rotateX(-Math.PI / 2);

    // 13) Shared wooden jetty plank geometry
    const plankGeo = new THREE.BoxGeometry(1, 1, 1);

    _geos = {
      spruceCrown: ms(spruceCrown),
      spruceTrunk: ms(spruceTrunk),
      wildflower: ms(wildflower),
      birdBody: ms(birdBody),
      birdWingL: ms(birdWingL),
      birdWingR: ms(birdWingR),
      bfWingL: ms(bfWingL),
      bfWingR: ms(bfWingR),
      anemone: ms(anemone),
      starfish: ms(starfish),
      kelpFrond: ms(kelpFrond),
      auroraRibbon: ms(auroraRibbon),
      ozoneDome: ms(ozoneDome),
      surgeDisc: ms(surgeDisc),
      springDisc: ms(springDisc),
      terraceDisc: ms(terraceDisc),
      plankGeo: ms(plankGeo)
    };
    return _geos;
  }

  // ==========================================================================
  // 1. GEOLOGICAL SCULPTING (heightOffset)
  // ==========================================================================
  function heightOffset(x, z, baseH, spec) {
    let delta = 0;

    // Ocean Bay distance & organic perimeter parameter (preserve bay center depth!)
    const dbx = x - BAY_X, dbz = z - BAY_Z;
    const dBay = Math.hypot(dbx, dbz);
    const bayAng = Math.atan2(dbz, dbx);
    const bayU = dBay / (BAY_R * _bayShapeMod(bayAng));

    const dAur = Math.hypot(x - AURORA_X, z - AURORA_Z);
    const dSpring = Math.hypot(x - SPRING_X, z - SPRING_Z);
    const dTerrace = Math.hypot(x - TERRACE_X, z - TERRACE_Z);
    const dPier = Math.hypot(x - PIER_X, z - PIER_Z);
    const dMag = Math.hypot(x - MAG_X, z - MAG_Z);

    // A) Gentle rolling coastal hillside terraces (damped inside bay & observatory)
    const landMask = _smoothstep(1.04, 1.32, bayU) * _smoothstep(9.5, 16.0, dAur);
    if (landMask > 0.001 && typeof fbm2 === 'function') {
      const rolls = fbm2(x * 0.048 + 4.1, z * 0.048 - 2.3, 2) * 0.62;
      const stepShelf = Math.sin(baseH * 1.55) * 0.14 * _smoothstep(0.4, 2.2, baseH);
      delta += (rolls + stepShelf) * landMask;
    }

    // B) Rocky tidepool shoreline shelves around Ocean Bay edge (bayU ~ 0.80..1.18)
    if (bayU > 0.72 && bayU < 1.24) {
      const rimBand = Math.exp(-Math.pow((bayU - 0.99) / 0.115, 2));
      const rockyLedge = (0.48 + 0.52 * Math.sin(bayAng * 9 + 1.15)) * 0.42;
      const tidePockets = -Math.pow(Math.max(0, Math.sin(bayAng * 15 - 0.4)), 4) * 0.24;
      const pierFade = _smoothstep(3.8, 8.2, dPier);
      delta += (rockyLedge + tidePockets) * rimBand * pierFade;
    }

    // Smooth coastal approach shelf right at the Moon-Tide Pier (17, -2)
    if (dPier < 7.5) {
      const mPier = 1.0 - _smoothstep(2.6, 7.5, dPier);
      // Keep approach gently above shallow water (-0.85..0.15) so player steps right onto pier
      const targetPierH = -0.35;
      delta += (targetPierH - (baseH + delta)) * mPier * 0.65;
    }

    // C) Shallow terraced geothermal travertine pool rim near (-16, -24)
    if (dTerrace < 9.5) {
      const mT = 1.0 - _smoothstep(4.6, 9.5, dTerrace);
      const sinterRim = Math.exp(-Math.pow((dTerrace - 4.0) / 0.72, 2)) * 0.48
        + Math.exp(-Math.pow((dTerrace - 5.25) / 0.65, 2)) * 0.22;
      const targetFloor = 0.64;
      const insidePool = 1.0 - _smoothstep(3.15, 3.85, dTerrace);
      const flatDelta = (targetFloor - (baseH + delta)) * mT;
      delta += flatDelta + sinterRim - insidePool * 0.28;
    }

    // D) Level sculpted travertine basin for Grand Prismatic Geothermal Spring (-18, 2)
    if (dSpring < 11.2) {
      const mS = 1.0 - _smoothstep(6.2, 11.2, dSpring);
      const sinterApron = Math.exp(-Math.pow((dSpring - 5.75) / 0.78, 2)) * 0.42
        + Math.exp(-Math.pow((dSpring - 7.05) / 0.72, 2)) * 0.18;
      const bowl = (1.0 - _smoothstep(4.85, 5.55, dSpring)) * -0.28;
      const targetSpringH = 0.60;
      delta += (targetSpringH - (baseH + delta)) * mS + sinterApron + bowl;
    }

    // E) Gentle leveled meadow dais beneath Magnetosphere Projector (4, -20)
    if (dMag < 6.8) {
      const mM = 1.0 - _smoothstep(2.6, 6.8, dMag);
      delta += (0.42 - (baseH + delta)) * mM * 0.72;
    }

    return delta;
  }

  // ==========================================================================
  // 2. SKY / ATMOSPHERE POLISH (onEnterSky)
  // ==========================================================================
  function onEnterSky(surface, helpers) {
    // Crisp vibrant sunny daylight illumination & lush chlorophyll ground bounce
    if (surface.sunL) {
      surface.sunL.color.setHex(0xfff9ea);
      surface.sunL.intensity = 2.95;
    }
    if (surface.hemi) {
      surface.hemi.color.setHex(0xb4e3ff);
      surface.hemi.groundColor.setHex(0x4e9962);
      surface.hemi.intensity = 2.1;
    }
  }

  // ==========================================================================
  // 3. BUILD LIVING EARTH BIOSPHERE & 3 INTERACTIVE EXPERIENCES
  // ==========================================================================
  function build(surface, group, helpers) {
    const geos = _buildGeos(helpers.markShared);
    const rng = helpers.makeRng ? helpers.makeRng(51907) : helpers.rng;
    const sc = _getScratch();
    const spec = surface.spec || {};
    const fogColor = spec.fogColor ?? 0x8ec9f5;
    const fogNear = spec.fogNear ?? 110;
    const fogFar = spec.fogFar ?? 380;
    const fogCfg = { color: fogColor, near: fogNear, far: fogFar };
    const touch = typeof PLATFORM !== 'undefined' && !!PLATFORM.touchPrimary;
    const uTimeRef = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME : { value: 0 };
    const uLightRef = typeof GLOBAL_LIGHT_DIR !== 'undefined'
      ? GLOBAL_LIGHT_DIR : { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() };
    const uSkyRef = typeof GLOBAL_SKY_COL !== 'undefined'
      ? GLOBAL_SKY_COL : { value: new THREE.Color(0xa9dcff) };
    const uGroundRef = typeof GLOBAL_GROUND_COL !== 'undefined'
      ? GLOBAL_GROUND_COL : { value: new THREE.Color(0x4e9962) };

    const bayF = (spec.features || []).find(f => f.id === 'oceanbay') || { x: BAY_X, z: BAY_Z, r: BAY_R };
    const bayCenterY = helpers.getGroundY(bayF.x, bayF.z);
    const bayWaterY = bayCenterY + 0.75;

    const springFloorY = helpers.getGroundY(SPRING_X, SPRING_Z);
    const springWaterY = springFloorY + 0.36;
    const terraceFloorY = helpers.getGroundY(TERRACE_X, TERRACE_Z);
    const terraceWaterY = terraceFloorY + 0.34;
    const pierGroundY = helpers.getGroundY(PIER_X, PIER_Z);
    const magGroundY = helpers.getGroundY(MAG_X, MAG_Z);

    const state = {
      time: 0,
      springPulse: 0,
      tideSurge: 0,
      magWave: 0,
      uWindAmp: { value: 1.0 },
      uSpringPulse: { value: 0.0 },
      uTideSurge: { value: 0.0 },
      uMagWave: { value: 0.0 },
      clouds: [],
      cloudInst: null,
      birds: [],
      birdBodyInst: null,
      birdWingLInst: null,
      birdWingRInst: null,
      butterflies: [],
      bfWingLInst: null,
      bfWingRInst: null,
      steamUniforms: null,
      surfUniforms: null,
      surgeUniforms: null,
      surgeMesh: null,
      tideFloat: null,
      tideFloatBaseY: 0,
      tideMoonPivot: null,
      tideBeaconMat: null,
      specScanCone: null,
      specScanMat: null,
      magCoreGroup: null,
      magBeamMat: null,
      auroraUniforms: [],
      ozoneUniforms: null,
      solarWindUniforms: null,
      solarWindPts: null
    };

    // ------------------------------------------------------------------------
    // A. REGISTER THE 3 INTERACTIVE PLANETARY EXPERIENCES FIRST
    //    (so helpers.isClear automatically keeps all 3 sites clutter-free!)
    // ------------------------------------------------------------------------

    // 1) Grand Prismatic Geothermal Spring (-18, 2)
    const springItem = helpers.addInteractable({
      id: 'earth_prismatic_spring',
      label: 'Scan Prismatic Spring',
      badge: 'Grand Prismatic Spring',
      x: SPRING_X,
      z: SPRING_Z,
      y: springWaterY,
      color: 0x26e8ff,
      ringRadius: 5.4,
      radius: 9.2,
      autoRadius: 6.1,
      badgeY: 4.35,
      cooldown: 7.5,
      onTrigger: ({ firstTime }) => {
        state.springPulse = 1.0;
        // Optical biosphere spectrometer chime + gentle warm steam pulse
        if (helpers.audio) {
          helpers.audio.noise?.({ dur: 0.95, vol: 0.11, freq: 680, type: 'bandpass', q: 1.4 });
          helpers.audio.tone?.(523.25, { type: 'sine', dur: 0.34, vol: 0.15, at: 0.0, echo: true });
          helpers.audio.tone?.(659.25, { type: 'triangle', dur: 0.38, vol: 0.14, at: 0.09, echo: true });
          helpers.audio.tone?.(783.99, { type: 'sine', dur: 0.44, vol: 0.14, at: 0.18, echo: true });
          helpers.audio.tone?.(1046.5, { type: 'sine', dur: 0.58, vol: 0.13, at: 0.28, echo: true });
        }
        if (firstTime) {
          helpers.awardCrystals(6);
          helpers.showBanner(
            '<b>Grand Prismatic Geothermal Spring</b> — Extremophile microbes thriving at 70 °C — Earth’s blueprint for life on icy ocean worlds! <b>+6 ◆</b>',
            4.8
          );
        } else {
          helpers.showBanner(
            '<b>Biosphere Spectrometer</b> — 87 °C sapphire vent → yellow <i>Synechococcus</i> → ochre <i>Chloroflexi</i> → rust <i>Calothrix</i> thermal rings!',
            3.6
          );
        }
      }
    });

    // 2) Coastal Tidepool & Moon-Tide Observatory Pier (17, -2)
    const pierDeckY = Math.max(pierGroundY + 0.32, bayWaterY + 0.56);
    const pierItem = helpers.addInteractable({
      id: 'earth_tidepool_pier',
      label: 'Trigger High-Tide Wave',
      badge: 'Moon-Tide Observatory Pier',
      x: PIER_X,
      z: PIER_Z,
      y: pierDeckY,
      color: 0x55e2ff,
      ringRadius: 2.25,
      radius: 8.6,
      autoRadius: 3.6,
      badgeY: 4.9,
      cooldown: 7.5,
      onTrigger: ({ firstTime }) => {
        state.tideSurge = 1.0;
        // Seagull chorus chord + ocean tide swell
        if (helpers.audio) {
          helpers.audio.noise?.({ dur: 1.25, vol: 0.13, freq: 440, type: 'lowpass', q: 0.9 });
          helpers.audio.tone?.(1180, { type: 'sine', dur: 0.24, vol: 0.09, at: 0.04, slide: 860, echo: true });
          helpers.audio.tone?.(1340, { type: 'sine', dur: 0.26, vol: 0.08, at: 0.22, slide: 940, echo: true });
          helpers.audio.tone?.(392.0, { type: 'triangle', dur: 0.65, vol: 0.13, at: 0.08, echo: true });
          helpers.audio.tone?.(493.88, { type: 'sine', dur: 0.68, vol: 0.12, at: 0.14, echo: true });
          helpers.audio.tone?.(587.33, { type: 'sine', dur: 0.72, vol: 0.12, at: 0.20, echo: true });
        }
        if (firstTime) {
          helpers.awardCrystals(6);
          helpers.showBanner(
            '<b>Moon-Tide Observatory Pier</b> — Moon’s gravity pulls Earth’s oceans into 2 daily tidal bulges! <b>+6 ◆</b>',
            4.8
          );
        } else {
          helpers.showBanner(
            '<b>High-Tide Surge Active</b> — Tidal bulge rippling across Ocean Bay as intertidal anemones & starfish feed!',
            3.6
          );
        }
      }
    });

    // 3) Magnetic Field & Ozone Dome Projector (4, -20)
    const magItem = helpers.addInteractable({
      id: 'earth_magnetosphere_projector',
      label: 'Project Magnetosphere',
      badge: 'Magnetosphere Projector',
      x: MAG_X,
      z: MAG_Z,
      y: magGroundY,
      color: 0x52ff9b,
      ringRadius: 2.35,
      radius: 8.5,
      autoRadius: 3.55,
      badgeY: 4.75,
      cooldown: 8.0,
      onTrigger: ({ firstTime }) => {
        state.magWave = 1.0;
        // Ethereal emerald-violet geomagnetic chord sweep
        if (helpers.audio) {
          helpers.audio.tone?.(261.63, { type: 'sine', dur: 1.05, vol: 0.14, at: 0.0, slide: 329.63, echo: true });
          helpers.audio.tone?.(392.0, { type: 'triangle', dur: 0.95, vol: 0.12, at: 0.08, slide: 523.25, echo: true });
          helpers.audio.tone?.(659.25, { type: 'sine', dur: 0.85, vol: 0.11, at: 0.18, slide: 783.99, echo: true });
          helpers.audio.tone?.(987.77, { type: 'sine', dur: 0.9, vol: 0.09, at: 0.28, echo: true });
        }
        if (firstTime) {
          helpers.awardCrystals(6);
          helpers.showBanner(
            '<b>Magnetosphere & Ozone Dome</b> — Earth’s magnetic shield deflects solar wind particles & channels polar auroras! <b>+6 ◆</b>',
            4.8
          );
        } else {
          helpers.showBanner(
            '<b>Geomagnetic Field Wave</b> — Dipole field ribbons deflecting solar-wind plasma safely around Earth’s oxygen atmosphere!',
            3.6
          );
        }
      }
    });

    // Helper: strict spatial clearance for biosphere vegetation & rocks
    const isSpotFree = (x, z, padR = 6.2) => {
      if (!helpers.isClear(x, z, padR)) return false;
      const dbx = x - BAY_X, dbz = z - BAY_Z;
      const dBay = Math.hypot(dbx, dbz);
      if (dBay < BAY_R * _bayShapeMod(Math.atan2(dbz, dbx)) * 1.08) return false;
      if (Math.hypot(x - SPRING_X, z - SPRING_Z) < 7.8) return false;
      if (Math.hypot(x - TERRACE_X, z - TERRACE_Z) < 6.4) return false;
      if (Math.hypot(x - PIER_X, z - PIER_Z) < 6.8) return false;
      if (Math.hypot(x - MAG_X, z - MAG_Z) < 6.4) return false;
      if (Math.hypot(x - AURORA_X, z - AURORA_Z) < 13.5) return false;
      return true;
    };

    // ------------------------------------------------------------------------
    // B. LAYERED SUNLIT CUMULUS CLOUDS (y ~ 38–54, 1 InstancedMesh draw call)
    // ------------------------------------------------------------------------
    const cloudSpecs = [
      [-115, 44, -95, 1.25], [-42, 49, -125, 1.40], [45, 46, -118, 1.32], [118, 42, -88, 1.18],
      [-138, 40, -18, 1.15], [-68, 52, -42, 1.10],  [78, 50, -35, 1.22],  [145, 43, -12, 1.28],
      [-110, 45, 58, 1.20],  [-28, 53, 76, 1.12],   [54, 48, 68, 1.24],   [124, 41, 64, 1.16],
      [-76, 47, 132, 1.30],  [12, 43, 142, 1.22],   [92, 46, 128, 1.18],  [-12, 51, -162, 1.45]
    ];
    const puffLayout = [
      [0.0, 0.0, 0.0, 7.6, 3.3, 5.2],
      [-5.6, -0.5, 0.8, 5.4, 2.5, 4.3],
      [5.8, -0.4, -0.6, 5.8, 2.7, 4.4],
      [-1.8, 2.2, -0.4, 4.9, 3.1, 4.1],
      [2.6, 1.8, 0.7, 4.5, 2.8, 3.8],
      [0.4, -0.7, 3.2, 4.6, 2.1, 3.4]
    ];
    const cloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: {
        uLightDir: uLightRef,
        uFogColor: { value: new THREE.Color(fogColor) },
        uFogNear: { value: fogNear * 1.15 },
        uFogFar: { value: fogFar * 1.35 }
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        varying float vLocalY;
        void main() {
          vLocalY = position.y;
          mat4 im = instanceMatrix;
          vec4 wp = modelMatrix * im * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uFogColor;
        uniform float uFogNear, uFogFar;
        varying vec3 vN, vW;
        varying float vLocalY;
        void main() {
          vec3 N = normalize(vN);
          vec3 L = normalize(uLightDir);
          vec3 V = normalize(cameraPosition - vW);
          float sunWrap = clamp((dot(N, L) + 0.58) / 1.58, 0.0, 1.0);
          float topGrad = smoothstep(-0.75, 0.72, vLocalY * 0.7 + N.y * 0.45);
          float silver = pow(max(dot(-V, L), 0.0), 5.0) * (1.0 - abs(dot(N, V))) * 0.35;
          vec3 shadowCol = vec3(0.67, 0.81, 0.96);
          vec3 midCol = vec3(0.93, 0.97, 1.00);
          vec3 brightCol = vec3(1.00, 0.99, 0.96);
          vec3 col = mix(shadowCol, midCol, topGrad * 0.7 + sunWrap * 0.3);
          col = mix(col, brightCol, smoothstep(0.45, 0.95, sunWrap * 0.65 + topGrad * 0.35));
          col += vec3(1.0, 0.97, 0.90) * silver;
          float dist = length(cameraPosition - vW);
          float fogF = smoothstep(uFogNear, uFogFar, dist);
          col = mix(col, uFogColor, fogF * 0.78);
          float edgeSoft = smoothstep(0.05, 0.38, abs(dot(N, V)));
          gl_FragColor = vec4(col, mix(0.82, 0.96, edgeSoft) * (1.0 - fogF * 0.45));
        }
      `
    });
    const totalPuffs = cloudSpecs.length * puffLayout.length;
    const cloudInst = new THREE.InstancedMesh(helpers.GEO.sphere, cloudMat, totalPuffs);
    cloudInst.frustumCulled = false;
    let puffIdx = 0;
    for (let c = 0; c < cloudSpecs.length; c++) {
      const [cx, cy, cz, cs] = cloudSpecs[c];
      const yaw = (c * 1.13) % (Math.PI * 2);
      const speed = 0.72 + (c % 5) * 0.16;
      const phase = c * 0.91;
      const cCos = Math.cos(yaw), cSin = Math.sin(yaw);
      for (let p = 0; p < puffLayout.length; p++) {
        const [ox, oy, oz, sx, sy, sz] = puffLayout[p];
        const rx = (ox * cCos - oz * cSin) * cs;
        const rz = (ox * cSin + oz * cCos) * cs;
        state.clouds.push({
          idx: puffIdx,
          baseX: cx,
          baseY: cy,
          baseZ: cz,
          ox: rx,
          oy: oy * cs,
          oz: rz,
          sx: sx * cs,
          sy: sy * cs,
          sz: sz * cs,
          yaw,
          speed,
          phase: phase + p * 0.45
        });
        sc.pos.set(cx + rx, cy + oy * cs, cz + rz);
        sc.euler.set(0, yaw, 0);
        sc.quat.setFromEuler(sc.euler);
        sc.scl.set(sx * cs, sy * cs, sz * cs);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        cloudInst.setMatrixAt(puffIdx, sc.m4);
        puffIdx++;
      }
    }
    cloudInst.instanceMatrix.needsUpdate = true;
    state.cloudInst = cloudInst;
    group.add(cloudInst);

    // ------------------------------------------------------------------------
    // C. GRAND PRISMATIC GEOTHERMAL SPRING (-18, 2) + TRAVERTINE TERRACE (-16, -24)
    // ------------------------------------------------------------------------
    const makePrismaticMat = (pulseUniform) => new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: uTimeRef,
        uLightDir: uLightRef,
        uPulse: pulseUniform,
        uFogColor: { value: new THREE.Color(fogColor) },
        uFogNear: { value: fogNear },
        uFogFar: { value: fogFar }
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
        uniform float uTime, uPulse, uFogNear, uFogFar;
        uniform vec3 uLightDir, uFogColor;
        varying vec2 vUv;
        varying vec3 vW;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);

          // Organic scalloped thermophile ring boundary + fine silica runoff dendrites
          float warp = 0.042 * sin(ang * 5.0 + 0.6)
                     + 0.028 * cos(ang * 9.0 - 1.3)
                     + 0.016 * sin(ang * 17.0 + r * 7.0);
          float dendrite = 0.024 * sin(ang * 26.0 + sin(r * 14.0)) * smoothstep(0.58, 0.95, r);
          float rr = clamp(r + warp + dendrite, 0.0, 1.0);

          // Authentic Grand Prismatic thermal microbial color gradient:
          // 87C sapphire center -> 78C turquoise -> 72C yellow Synechococcus
          // -> 62C ochre Chloroflexi -> 52C rust Calothrix -> travertine sinter rim
          vec3 cSapphire = vec3(0.03, 0.24, 0.68);
          vec3 cCyan     = vec3(0.04, 0.74, 0.86);
          vec3 cEmerald  = vec3(0.16, 0.88, 0.64);
          vec3 cYellow   = vec3(0.98, 0.85, 0.24);
          vec3 cOchre    = vec3(0.92, 0.45, 0.12);
          vec3 cRust     = vec3(0.58, 0.22, 0.11);
          vec3 cSinter   = vec3(0.86, 0.82, 0.73);

          vec3 col = mix(cSapphire, cCyan, smoothstep(0.18, 0.44, rr));
          col = mix(col, cEmerald, smoothstep(0.42, 0.56, rr));
          col = mix(col, cYellow,  smoothstep(0.54, 0.68, rr));
          col = mix(col, cOchre,   smoothstep(0.67, 0.81, rr));
          col = mix(col, cRust,    smoothstep(0.80, 0.91, rr));
          col = mix(col, cSinter,  smoothstep(0.90, 0.985, rr));

          // Gentle thermal convection caustics & shimmering water surface glints
          float rip1 = sin(r * 22.0 - uTime * 2.4 + sin(ang * 4.0) * 1.6);
          float rip2 = cos(p.x * 16.0 + p.y * 14.0 + uTime * 1.9);
          float caustic = (rip1 * 0.5 + rip2 * 0.5) * 0.5 + 0.5;
          float waterMask = 1.0 - smoothstep(0.82, 0.97, rr);
          col += vec3(0.10, 0.24, 0.28) * caustic * waterMask * 0.42;

          // Sun specular sparkle across the steaming water surface
          vec3 N = normalize(vec3(rip1 * 0.055 * waterMask, 1.0, rip2 * 0.055 * waterMask));
          vec3 V = normalize(cameraPosition - vW);
          vec3 L = normalize(uLightDir);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 48.0) * waterMask;
          col += vec3(1.0, 0.98, 0.92) * spec * 0.68;

          // Interactive spectrometer thermal scan ring pulsing outward from center
          if (uPulse > 0.005) {
            float waveR = (1.0 - uPulse) * 1.15;
            float scanRing = exp(-pow((r - waveR) / 0.065, 2.0)) * uPulse;
            float coreGlow = exp(-r * r * 5.0) * uPulse * 0.55;
            col += vec3(0.32, 0.96, 1.0) * (scanRing * 1.15 + coreGlow);
          }

          float dist = length(cameraPosition - vW);
          col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist) * 0.8);
          float alpha = (1.0 - smoothstep(0.93, 1.0, r)) * 0.96;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    // Main Grand Prismatic Spring pool
    const springGroup = new THREE.Group();
    springGroup.position.set(SPRING_X, springWaterY, SPRING_Z);
    const springMat = makePrismaticMat(state.uSpringPulse);
    const springPool = new THREE.Mesh(geos.springDisc, springMat);
    springPool.position.y = 0.04;
    springPool.renderOrder = 2;
    springGroup.add(springPool);

    // Sculpted pale travertine sinter rim slabs framing the spring edge
    const travLightM = helpers.sciFiMat(0xdfd5c2, { roughness: 0.72, metalness: 0.04, rimColor: 0xffe4b5, rimStrength: 0.16 });
    const travOchreM = helpers.sciFiMat(0xc5864c, { roughness: 0.76, metalness: 0.05 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.12;
      // Leave clean opening on SE side (facing landing pad) for boardwalk deck
      if (Math.abs(a - 0.62) < 0.34) continue;
      const rr = 5.02 + (i % 3) * 0.24;
      const sx = Math.cos(a) * rr, sz = Math.sin(a) * rr;
      const scS = 0.72 + (i % 4) * 0.19;
      helpers.addPart(springGroup, helpers.GEO.dodeca, i % 3 === 0 ? travOchreM : travLightM, [sx, -0.02, sz], {
        scale: [scS * 1.45, scS * 0.32, scS * 1.05],
        rot: [0.06, -a + 0.4, 0.05]
      });
    }

    // National-Park Cedar Viewing Boardwalk & Optical Biosphere Spectrometer Post (SE rim)
    const woodDeckM = helpers.sciFiMat(0x886240, { roughness: 0.78, metalness: 0.04 });
    const woodDarkM = helpers.sciFiMat(0x5c4029, { roughness: 0.84, metalness: 0.04 });
    const brassM = helpers.sciFiMat(0xe5b95c, { roughness: 0.24, metalness: 0.84, env: 0.85 });
    const titaniumM = helpers.sciFiMat(0xdce7f5, { roughness: 0.26, metalness: 0.74, env: 0.85 });
    const deckG = new THREE.Group();
    const deckAng = 0.62;
    deckG.position.set(Math.cos(deckAng) * 5.75, 0.18, Math.sin(deckAng) * 5.75);
    deckG.rotation.y = Math.atan2(-Math.cos(deckAng), -Math.sin(deckAng));
    // Timber deck planks + support pilings + safety rail
    for (let i = 0; i < 6; i++) {
      helpers.addPart(deckG, geos.plankGeo, i % 2 ? woodDeckM : woodDarkM, [0, 0.14, -0.9 + i * 0.36], {
        scale: [3.2, 0.11, 0.31]
      });
    }
    for (const px of [-1.35, 1.35]) {
      for (const pz of [-0.75, 0.75]) {
        helpers.addPart(deckG, helpers.GEO.cyl, woodDarkM, [px, -0.22, pz], { scale: [0.11, 0.78, 0.11] });
      }
      helpers.addPart(deckG, helpers.GEO.cyl, woodDeckM, [px, 0.66, 0.85], { scale: [0.07, 1.05, 0.07] });
    }
    helpers.addPart(deckG, geos.plankGeo, woodDeckM, [0, 1.12, 0.85], { scale: [2.85, 0.08, 0.09] });
    // Optical Biosphere Spectrometer instrument aimed across the bacterial rings
    helpers.addPart(deckG, helpers.GEO.cyl, titaniumM, [0.95, 0.78, 0.65], { scale: [0.11, 1.25, 0.11] });
    helpers.addPart(deckG, helpers.GEO.box, brassM, [0.95, 1.48, 0.72], { scale: [0.46, 0.32, 0.56], rot: [0.22, 0, 0] });
    helpers.addPart(deckG, helpers.GEO.sphere, new THREE.MeshBasicMaterial({ color: 0x38f2ff }), [0.95, 1.44, 1.04], { scale: 0.11 });
    // Spectrometer laser scan cone illuminating the spring during activation
    const specScanMat = new THREE.MeshBasicMaterial({
      color: 0x3ef5ff,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const specScanCone = new THREE.Mesh(helpers.GEO.cone, specScanMat);
    specScanCone.position.set(0.95, 0.82, 2.75);
    specScanCone.rotation.x = -Math.PI * 0.42;
    specScanCone.scale.set(1.15, 3.8, 1.15);
    deckG.add(specScanCone);
    state.specScanCone = specScanCone;
    state.specScanMat = specScanMat;
    springGroup.add(deckG);
    group.add(springGroup);

    // Scenic Satellite Travertine Terrace Pool near (-16, -24)
    const terraceGroup = new THREE.Group();
    terraceGroup.position.set(TERRACE_X, terraceWaterY, TERRACE_Z);
    const terraceZeroPulse = { value: 0.0 };
    const terracePool = new THREE.Mesh(geos.terraceDisc, makePrismaticMat(terraceZeroPulse));
    terracePool.position.y = 0.03;
    terracePool.renderOrder = 2;
    terraceGroup.add(terracePool);
    // Stepped outer silica cascade shelf
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rr = 3.28 + (i % 2) * 0.32;
      helpers.addPart(terraceGroup, helpers.GEO.dodeca, i % 3 === 0 ? travOchreM : travLightM, [Math.cos(a) * rr, -0.02, Math.sin(a) * rr], {
        scale: [0.95, 0.24, 0.72],
        rot: [0.05, a, 0.04]
      });
    }
    group.add(terraceGroup);

    // Rising Warm Geothermal Steam Mist over BOTH pools (1 Points draw call, GPU-animated!)
    const steamTex = helpers.makeCanvasTex(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.5);
      g.addColorStop(0.0, 'rgba(255,255,255,0.72)');
      g.addColorStop(0.45, 'rgba(225,248,255,0.34)');
      g.addColorStop(1.0, 'rgba(200,240,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const nSteam = touch ? 48 : 76;
    const steamPos = new Float32Array(nSteam * 3);
    const steamSeed = new Float32Array(nSteam * 3);
    for (let i = 0; i < nSteam; i++) {
      const isMain = i < Math.floor(nSteam * 0.72);
      const cx = isMain ? SPRING_X : TERRACE_X;
      const cz = isMain ? SPRING_Z : TERRACE_Z;
      const cy = isMain ? springWaterY : terraceWaterY;
      const maxR = isMain ? 3.2 : 1.9;
      const a = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * maxR;
      steamPos[i * 3] = cx + Math.cos(a) * rad;
      steamPos[i * 3 + 1] = cy + 0.15;
      steamPos[i * 3 + 2] = cz + Math.sin(a) * rad;
      steamSeed[i * 3] = rng();           // phase 0..1
      steamSeed[i * 3 + 1] = 0.65 + rng() * 0.75; // speed / size variation
      steamSeed[i * 3 + 2] = isMain ? 1.0 : 0.4;  // pulse sensitivity
    }
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.Float32BufferAttribute(steamPos, 3));
    steamGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(steamSeed, 3));
    const steamUniforms = {
      uTime: uTimeRef,
      uPulse: state.uSpringPulse,
      uWindAmp: state.uWindAmp,
      uTex: { value: steamTex }
    };
    const steamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: steamUniforms,
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uPulse, uWindAmp;
        varying float vAlpha;
        varying float vPulseTint;
        void main() {
          float speed = (0.14 + aSeed.y * 0.08) * (1.0 + uPulse * 0.85 * aSeed.z);
          float life = fract(aSeed.x + uTime * speed * max(0.25, uWindAmp));
          float maxH = (4.2 + aSeed.y * 2.6) * (1.0 + uPulse * 1.15 * aSeed.z);
          vec3 p = position;
          p.y += life * maxH;
          float sway = sin(uTime * 0.9 + aSeed.x * 18.0 + life * 4.0) * (0.45 + life * 0.85) * uWindAmp;
          p.x += sway + life * 0.75 * uWindAmp;
          p.z += cos(uTime * 0.7 + aSeed.x * 14.0) * 0.35 * life * uWindAmp;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float sz = (1.6 + life * 2.8) * aSeed.y * (1.0 + uPulse * 0.45 * aSeed.z);
          gl_PointSize = clamp((sz * 220.0) / max(1.0, -mv.z), 6.0, 74.0);
          vAlpha = sin(life * 3.14159) * (0.34 + uPulse * 0.32 * aSeed.z);
          vPulseTint = uPulse * aSeed.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        varying float vAlpha;
        varying float vPulseTint;
        void main() {
          vec4 t = texture2D(uTex, gl_PointCoord);
          if (t.a < 0.02) discard;
          vec3 col = mix(vec3(0.95, 0.98, 1.0), vec3(0.68, 0.98, 1.0), vPulseTint * 0.55);
          gl_FragColor = vec4(col, t.a * vAlpha);
        }
      `
    });
    const steamPts = new THREE.Points(steamGeo, steamMat);
    steamPts.frustumCulled = false;
    steamPts.renderOrder = 4;
    state.steamUniforms = steamUniforms;
    group.add(steamPts);

    // ------------------------------------------------------------------------
    // D. OCEAN BAY SHORELINE SURF-FOAM, HIGH-TIDE SURGE & LIVING TIDEPOOLS
    // ------------------------------------------------------------------------
    // Build depth-aware surf-foam annulus so frothy surf hugs the exact sculpted coastline!
    const surfGeo = new THREE.RingGeometry(9.0, 21.38, 84, 10);
    surfGeo.rotateX(-Math.PI / 2);
    const spAttr = surfGeo.attributes.position;
    const surfDepths = new Float32Array(spAttr.count);
    for (let i = 0; i < spAttr.count; i++) {
      const wx = bayF.x + spAttr.getX(i);
      const wz = bayF.z + spAttr.getZ(i);
      surfDepths[i] = bayWaterY - helpers.getGroundY(wx, wz);
    }
    surfGeo.setAttribute('aDepth', new THREE.Float32BufferAttribute(surfDepths, 1));

    const surfUniforms = {
      uTime: uTimeRef,
      uSurge: state.uTideSurge,
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogNear: { value: fogNear },
      uFogFar: { value: fogFar }
    };
    const surfMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: surfUniforms,
      vertexShader: `
        attribute float aDepth;
        varying vec3 vW;
        varying vec2 vLocal;
        varying float vDepth;
        void main() {
          vLocal = position.xz;
          vDepth = aDepth;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime, uSurge, uFogNear, uFogFar;
        uniform vec3 uFogColor;
        varying vec3 vW;
        varying vec2 vLocal;
        varying float vDepth;
        void main() {
          float r = length(vLocal);
          float ang = atan(vLocal.y, vLocal.x);
          float edgeFadeIn = smoothstep(9.2, 13.0, r);
          float edgeFadeOut = 1.0 - smoothstep(20.6, 21.38, r);
          float organic = sin(ang * 7.0 + uTime * 0.45) * 0.42 + cos(ang * 13.0 - uTime * 0.35) * 0.24;
          float rr = r + organic;

          // Concentric shoreward lapping surf crests + exact coastal waterline foam
          float w1 = pow(max(0.0, sin(rr * 1.95 - uTime * 1.95)), 6.0);
          float w2 = pow(max(0.0, sin(rr * 2.85 - uTime * 2.65 + 1.4)), 8.0);
          float shallowBand = smoothstep(-0.18, 0.12, vDepth) * (1.0 - smoothstep(0.45, 1.45, vDepth));
          float shoreWave = (0.55 + 0.45 * sin(vDepth * 14.0 + uTime * 2.4 + sin(ang * 11.0))) * shallowBand;
          float outerFoam = smoothstep(18.8, 20.8, rr) * (0.55 + 0.45 * sin(ang * 19.0 + uTime * 2.2));
          float lacy = 0.65 + 0.35 * sin(ang * 31.0 + rr * 5.0 - uTime * 1.4);

          float surgeBoost = 1.0 + uSurge * 0.85;
          float foam = clamp((w1 * 0.48 + w2 * 0.36 + shoreWave * 0.82 + outerFoam * 0.52) * lacy * surgeBoost, 0.0, 1.0);
          float dryClip = smoothstep(-0.22, 0.04, vDepth);
          float alpha = foam * edgeFadeIn * edgeFadeOut * dryClip * (0.68 + uSurge * 0.25);
          if (alpha < 0.02) discard;

          vec3 col = mix(vec3(0.76, 0.96, 1.0), vec3(1.0, 1.0, 1.0), smoothstep(0.35, 0.88, foam));
          float dist = length(cameraPosition - vW);
          col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist) * 0.75);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const surfMesh = new THREE.Mesh(surfGeo, surfMat);
    surfMesh.position.set(bayF.x, bayWaterY + 0.05, bayF.z);
    surfMesh.renderOrder = 3;
    state.surfUniforms = surfUniforms;
    group.add(surfMesh);

    // High-Tide Surge Wave Disc (sweeps radiantly outward across Ocean Bay on Pier trigger)
    const surgeUniforms = {
      uTime: uTimeRef,
      uSurge: state.uTideSurge
    };
    const surgeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: surgeUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uSurge;
        varying vec2 vUv;
        void main() {
          if (uSurge < 0.01) discard;
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float prog = 1.0 - uSurge;
          float wA = exp(-pow((r - prog * 1.15) / 0.085, 2.0));
          float wB = exp(-pow((r - max(0.0, prog - 0.22) * 1.22) / 0.065, 2.0)) * 0.72;
          float shimmer = 0.75 + 0.25 * sin(ang * 14.0 + uTime * 5.0);
          float intensity = (wA + wB) * shimmer * uSurge * (1.0 - smoothstep(0.92, 1.0, r));
          if (intensity < 0.02) discard;
          vec3 col = mix(vec3(0.24, 0.85, 1.0), vec3(0.92, 1.0, 1.0), wA);
          gl_FragColor = vec4(col, clamp(intensity * 0.85, 0.0, 0.92));
        }
      `
    });
    const surgeMesh = new THREE.Mesh(geos.surgeDisc, surgeMat);
    surgeMesh.position.set(bayF.x, bayWaterY + 0.09, bayF.z);
    surgeMesh.visible = false;
    surgeMesh.renderOrder = 4;
    state.surgeUniforms = surgeUniforms;
    state.surgeMesh = surgeMesh;
    group.add(surgeMesh);

    // Helper: binary-search exact waterline radius along any bay azimuth so anemones,
    // starfish & kelp hug the real sculpted intertidal shoreline (never floating!)
    const findShoreRadius = (ang) => {
      let lo = 10.5, hi = 21.2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let k = 0; k < 7; k++) {
        const mid = (lo + hi) * 0.5;
        const gy = helpers.getGroundY(bayF.x + ca * mid, bayF.z + sa * mid);
        if (gy < bayWaterY) lo = mid;
        else hi = mid;
      }
      return (lo + hi) * 0.5;
    };

    // Living Intertidal Sea Anemones, 5-Armed Starfish & Swaying Coastal Kelp
    const nAnem = touch ? 28 : 40;
    const anemMat = helpers.rockInstancedMat(0xffffff, { fog: fogCfg });
    const anemInst = new THREE.InstancedMesh(geos.anemone, anemMat, nAnem);
    const anemPalette = [0x2be89b, 0xff6ba9, 0x38e4ff, 0xff9466, 0x45f2b0];
    for (let i = 0; i < nAnem; i++) {
      // Cluster ~45% richly along the Tidepool Pier shoreline view, rest around the bay perimeter
      const nearPier = i < Math.floor(nAnem * 0.45);
      const a = nearPier
        ? (2.61 + (rng() - 0.5) * 0.82)
        : ((i / nAnem) * Math.PI * 2 + rng() * 0.25);
      const shoreR = findShoreRadius(a);
      const rr = Math.min(21.2, Math.max(10.5, shoreR + (rng() - 0.55) * 1.45));
      const ax = bayF.x + Math.cos(a) * rr;
      const az = bayF.z + Math.sin(a) * rr;
      const ay = helpers.getGroundY(ax, az);
      const s = 0.44 + rng() * 0.42;
      sc.pos.set(ax, ay - 0.03, az);
      sc.euler.set((rng() - 0.5) * 0.18, rng() * Math.PI * 2, (rng() - 0.5) * 0.18);
      sc.quat.setFromEuler(sc.euler);
      sc.scl.set(s, s * (0.85 + rng() * 0.45), s);
      sc.m4.compose(sc.pos, sc.quat, sc.scl);
      anemInst.setMatrixAt(i, sc.m4);
      anemInst.setColorAt(i, sc.col.setHex(anemPalette[i % anemPalette.length]));
    }
    anemInst.instanceMatrix.needsUpdate = true;
    anemInst.instanceColor.needsUpdate = true;
    group.add(anemInst);

    const nStar = touch ? 24 : 34;
    const starMat = helpers.rockInstancedMat(0xffffff, { fog: fogCfg });
    const starInst = new THREE.InstancedMesh(geos.starfish, starMat, nStar);
    const starPalette = [0xff7d2e, 0xa855f7, 0xf43f5e, 0xffb732, 0xff5a36];
    for (let i = 0; i < nStar; i++) {
      const nearPier = i < Math.floor(nStar * 0.48);
      const a = nearPier
        ? (2.61 + (rng() - 0.5) * 0.78)
        : ((i / nStar) * Math.PI * 2 + rng() * 0.3);
      const shoreR = findShoreRadius(a);
      const rr = Math.min(21.8, Math.max(11.0, shoreR + (rng() - 0.25) * 1.45));
      const sx = bayF.x + Math.cos(a) * rr;
      const sz = bayF.z + Math.sin(a) * rr;
      const sy = helpers.getGroundY(sx, sz) + 0.025;
      const s = 0.48 + rng() * 0.44;
      sc.pos.set(sx, sy, sz);
      sc.euler.set((rng() - 0.5) * 0.20, rng() * Math.PI * 2, (rng() - 0.5) * 0.20);
      sc.quat.setFromEuler(sc.euler);
      sc.scl.set(s, s, s);
      sc.m4.compose(sc.pos, sc.quat, sc.scl);
      starInst.setMatrixAt(i, sc.m4);
      starInst.setColorAt(i, sc.col.setHex(starPalette[i % starPalette.length]));
    }
    starInst.instanceMatrix.needsUpdate = true;
    starInst.instanceColor.needsUpdate = true;
    group.add(starInst);

    // Swaying coastal kelp fronds along shallow water margin (1 InstancedMesh draw call)
    const nKelp = touch ? 30 : 44;
    const kelpMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: uTimeRef,
        uSurge: state.uTideSurge,
        uWindAmp: state.uWindAmp,
        uLightDir: uLightRef,
        uFogColor: { value: new THREE.Color(fogColor) },
        uFogNear: { value: fogNear },
        uFogFar: { value: fogFar }
      },
      vertexShader: `
        uniform float uTime, uSurge, uWindAmp;
        varying vec3 vN, vW, vC;
        varying float vH;
        void main() {
          vec3 p = position;
          vH = clamp(p.y / 1.55, 0.0, 1.0);
          mat4 im = instanceMatrix;
          vec3 instPos = im[3].xyz;
          float amp = (0.24 + uSurge * 0.36) * uWindAmp;
          float wave = sin(uTime * (2.2 + uSurge * 1.4) + instPos.x * 0.35 + instPos.z * 0.28 + vH * 2.6);
          p.x += wave * vH * vH * amp;
          p.z += cos(uTime * 1.7 + instPos.z * 0.3 + vH * 2.0) * vH * vH * amp * 0.65;
          vec4 wp = modelMatrix * im * vec4(p, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
          #ifdef USE_INSTANCING_COLOR
            vC = instanceColor;
          #else
            vC = vec3(0.24, 0.62, 0.38);
          #endif
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uLightDir, uFogColor;
        uniform float uFogNear, uFogFar;
        varying vec3 vN, vW, vC;
        varying float vH;
        void main() {
          vec3 N = normalize(vN);
          vec3 L = normalize(uLightDir);
          float lit = 0.52 + 0.58 * abs(dot(N, L));
          vec3 col = vC * lit * mix(0.72, 1.25, vH);
          float dist = length(cameraPosition - vW);
          col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist) * 0.8);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const kelpInst = new THREE.InstancedMesh(geos.kelpFrond, kelpMat, nKelp);
    const kelpCols = [0x2a8850, 0x3da65a, 0x62a842, 0x1f754d];
    for (let i = 0; i < nKelp; i++) {
      const nearPier = i < Math.floor(nKelp * 0.45);
      const a = nearPier
        ? (2.61 + (rng() - 0.5) * 0.92)
        : ((i / nKelp) * Math.PI * 2 + rng() * 0.22);
      const shoreR = findShoreRadius(a);
      const rr = Math.min(20.4, Math.max(9.5, shoreR - (1.0 + rng() * 2.6)));
      const kx = bayF.x + Math.cos(a) * rr;
      const kz = bayF.z + Math.sin(a) * rr;
      const ky = Math.min(helpers.getGroundY(kx, kz), bayWaterY - 0.45);
      const s = 0.75 + rng() * 0.52;
      sc.pos.set(kx, ky, kz);
      sc.euler.set(0, rng() * Math.PI * 2, 0);
      sc.quat.setFromEuler(sc.euler);
      sc.scl.set(s, s * (0.85 + rng() * 0.45), s);
      sc.m4.compose(sc.pos, sc.quat, sc.scl);
      kelpInst.setMatrixAt(i, sc.m4);
      kelpInst.setColorAt(i, sc.col.setHex(kelpCols[i % kelpCols.length]));
    }
    kelpInst.instanceMatrix.needsUpdate = true;
    kelpInst.instanceColor.needsUpdate = true;
    group.add(kelpInst);

    // ------------------------------------------------------------------------
    // E. COASTAL TIDEPOOL & MOON-TIDE OBSERVATORY PIER (17, -2)
    // ------------------------------------------------------------------------
    const pierG = new THREE.Group();
    pierG.position.set(PIER_X, pierDeckY, PIER_Z);
    const toBayYaw = Math.atan2(bayF.x - PIER_X, bayF.z - PIER_Z);
    pierG.rotation.y = toBayYaw; // local +Z points directly out into Ocean Bay

    const pilingH = Math.max(2.4, (pierDeckY - (bayWaterY - 1.5)));
    // Weathered wooden deck planks from landward abutment (z = -3.4) to bay overlook (z = +3.6)
    for (let i = 0; i < 16; i++) {
      const pz = -3.2 + i * 0.45;
      helpers.addPart(pierG, geos.plankGeo, i % 2 ? woodDeckM : woodDarkM, [0, 0, pz], {
        scale: [2.85, 0.13, 0.38]
      });
    }
    // Twin under-deck stringer beams
    for (const sx of [-1.05, 1.05]) {
      helpers.addPart(pierG, geos.plankGeo, woodDarkM, [sx, -0.14, 0.2], { scale: [0.18, 0.18, 7.2] });
    }
    // 8 sturdy submerged timber pilings + brass-capped harbor bollards
    const pilingZs = [-2.8, -0.7, 1.4, 3.4];
    for (const pz of pilingZs) {
      for (const sx of [-1.28, 1.28]) {
        helpers.addPart(pierG, helpers.GEO.cyl, woodDarkM, [sx, -pilingH * 0.5 + 0.42, pz], {
          scale: [0.14, pilingH + 0.84, 0.14]
        });
        helpers.addPart(pierG, helpers.GEO.cyl, brassM, [sx, 0.86, pz], { scale: [0.16, 0.08, 0.16] });
      }
    }
    // Side handrails along the jetty
    for (const sx of [-1.28, 1.28]) {
      helpers.addPart(pierG, geos.plankGeo, woodDeckM, [sx, 0.72, 0.3], { scale: [0.08, 0.08, 6.2] });
    }
    // Warm harbor bollard lantern on front-left piling
    helpers.addPart(pierG, helpers.GEO.sphere, new THREE.MeshBasicMaterial({ color: 0xffe48a }), [-1.28, 1.02, 3.4], { scale: 0.16 });

    // Graduated Tide-Gauge Staff dipping down into bay water + animated tidal float collar
    const staffLen = Math.max(2.6, pierDeckY - bayWaterY + 1.35);
    helpers.addPart(pierG, geos.plankGeo, titaniumM, [1.52, -staffLen * 0.5 + 1.15, 3.4], {
      scale: [0.11, staffLen, 0.06]
    });
    const tideFloatY = (bayWaterY - pierDeckY) + 0.14;
    const tideFloat = helpers.addPart(pierG, helpers.GEO.torus, new THREE.MeshBasicMaterial({ color: 0x55e8ff }), [1.52, tideFloatY, 3.4], {
      scale: [0.22, 0.22, 0.22],
      rot: [Math.PI * 0.5, 0, 0]
    });
    state.tideFloat = tideFloat;
    state.tideFloatBaseY = tideFloatY;

    // Moon-Tide Observatory Beacon Tower + miniature Lunar-Tidal Bulge Orrery on pier head
    helpers.addPart(pierG, helpers.GEO.cyl, titaniumM, [0.92, 1.55, 2.95], { scale: [0.14, 3.1, 0.14] });
    helpers.addPart(pierG, helpers.GEO.cyl, brassM, [0.92, 0.32, 2.95], { scale: [0.32, 0.55, 0.32] });
    const tideBeaconMat = new THREE.MeshBasicMaterial({ color: 0x55e2ff, transparent: true, opacity: 0.88 });
    helpers.addPart(pierG, helpers.GEO.sphere, tideBeaconMat, [0.92, 3.22, 2.95], { scale: 0.26 });
    state.tideBeaconMat = tideBeaconMat;

    // Rotating Moon-Tide miniature model (shows 2 opposing ocean tidal bulges tracking the Moon!)
    const tideMoonPivot = new THREE.Group();
    tideMoonPivot.position.set(0.92, 3.78, 2.95);
    // Elongated cyan ocean tidal bulge shell around mini Earth
    helpers.addPart(tideMoonPivot, helpers.GEO.sphere, new THREE.MeshBasicMaterial({
      color: 0x4de6ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false
    }), [0, 0, 0], { scale: [0.46, 0.24, 0.24] });
    helpers.addPart(tideMoonPivot, helpers.GEO.sphere, helpers.sciFiMat(0x2d8a68, { roughness: 0.45 }), [0, 0, 0], { scale: 0.20 });
    // Mini silver Moon pulling the tidal bulge along +X
    helpers.addPart(tideMoonPivot, helpers.GEO.torusThin, new THREE.MeshBasicMaterial({
      color: 0x99ecff, transparent: true, opacity: 0.45
    }), [0, 0, 0], { scale: 0.88, rot: [Math.PI * 0.5, 0, 0] });
    helpers.addPart(tideMoonPivot, helpers.GEO.sphere, helpers.sciFiMat(0xe6ecf5, { roughness: 0.6 }), [0.88, 0, 0], { scale: 0.11 });
    pierG.add(tideMoonPivot);
    state.tideMoonPivot = tideMoonPivot;
    group.add(pierG);

    // ------------------------------------------------------------------------
    // F. MAGNETIC FIELD & OZONE DOME PROJECTOR (4, -20) + OVERHEAD FIELD WAVE
    // ------------------------------------------------------------------------
    const magG = new THREE.Group();
    magG.position.set(MAG_X, magGroundY, MAG_Z);

    const slateM = helpers.sciFiMat(0x29354f, { roughness: 0.36, metalness: 0.68, env: 0.7 });
    const emGlowM = new THREE.MeshBasicMaterial({ color: 0x52ff9b, transparent: true, opacity: 0.86 });
    const vioGlowM = new THREE.MeshBasicMaterial({ color: 0xa86eff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });

    // Octagonal scientific dais + glowing flux ring
    const daisGeo = new THREE.CylinderGeometry(2.05, 2.48, 0.44, 8);
    const dais = new THREE.Mesh(daisGeo, slateM);
    dais.position.y = 0.22;
    magG.add(dais);
    helpers.addPart(magG, helpers.GEO.torusThin, emGlowM, [0, 0.46, 0], { scale: 1.95, rot: [Math.PI * 0.5, 0, 0] });

    // 3 angled copper-gold & titanium flux emitter pylons
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.35;
      const px = Math.cos(a) * 1.45, pz = Math.sin(a) * 1.45;
      const pylon = new THREE.Group();
      pylon.position.set(px, 0.44, pz);
      pylon.rotation.y = -a;
      helpers.addPart(pylon, helpers.GEO.box, titaniumM, [0, 0.85, 0], { scale: [0.24, 1.75, 0.32], rot: [0, 0, 0.22] });
      helpers.addPart(pylon, helpers.GEO.cyl, brassM, [-0.18, 1.58, 0], { scale: [0.11, 0.48, 0.11], rot: [0, 0, 0.35] });
      helpers.addPart(pylon, helpers.GEO.sphere, emGlowM, [-0.28, 1.82, 0], { scale: 0.12 });
      magG.add(pylon);
    }

    // Levitating miniature holographic Earth dipole core + nested field tori
    const magCoreGroup = new THREE.Group();
    magCoreGroup.position.set(0, 2.08, 0);
    helpers.addPart(magCoreGroup, helpers.GEO.sphere, helpers.sciFiMat(0x2890e8, {
      roughness: 0.28, metalness: 0.18, emissive: 0x16a878, emissiveIntensity: 0.45
    }), [0, 0, 0], { scale: 0.42 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      helpers.addPart(magCoreGroup, helpers.GEO.torusThin, i === 1 ? vioGlowM : emGlowM, [0, 0, 0], {
        scale: [0.92, 0.72, 0.92],
        rot: [0.18, a, 0.12]
      });
    }
    magG.add(magCoreGroup);
    state.magCoreGroup = magCoreGroup;

    // Vertical projection beam rising skyward toward the geomagnetic ribbon wave
    const magBeamMat = new THREE.MeshBasicMaterial({
      color: 0x52ff9b,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const magBeamGeo = new THREE.CylinderGeometry(3.2, 0.65, 13.5, 20, 1, true);
    const magBeam = new THREE.Mesh(magBeamGeo, magBeamMat);
    magBeam.position.y = 8.4;
    magG.add(magBeam);
    state.magBeamMat = magBeamMat;
    group.add(magG);

    // Overhead Translucent Emerald-Violet Geomagnetic Field-Ribbon Wave (arching above Projector -> Aurora Obs)
    const makeAuroraRibbonMat = (phaseOff) => {
      const uniforms = {
        uTime: uTimeRef,
        uMagWave: state.uMagWave,
        uPhase: { value: phaseOff }
      };
      state.auroraUniforms.push(uniforms);
      return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: `
          uniform float uTime, uMagWave, uPhase;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            float sweep = sin(uv.x * 7.5 - uTime * (1.2 + uMagWave * 2.4) + uPhase);
            p.z += sweep * (1.35 + uMagWave * 2.2) * sin(uv.x * 3.14159);
            p.y += cos(uv.x * 5.0 + uTime * 1.1 + uPhase) * (0.55 + uMagWave * 1.1);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime, uMagWave, uPhase;
          varying vec2 vUv;
          void main() {
            float edgeX = sin(vUv.x * 3.14159);
            float edgeY = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.58, 1.0, vUv.y));
            float curtain = 0.55 + 0.45 * sin(vUv.x * 26.0 - uTime * 2.6 + uPhase + sin(vUv.y * 5.0));
            float streaks = pow(0.5 + 0.5 * sin(vUv.x * 54.0 + uTime * 1.8 - uPhase), 2.5);
            // Active sweep wave traveling from one magnetic pole flank to the other
            float waveFront = 1.0;
            if (uMagWave > 0.02) {
              float pos = 1.0 - uMagWave;
              waveFront = 0.55 + 0.85 * exp(-pow((vUv.x - pos) / 0.28, 2.0));
            }
            // Authentic Earth aurora altitude spectrum: emerald oxygen bottom -> cyan -> violet nitrogen top
            vec3 cEmerald = vec3(0.22, 1.00, 0.62);
            vec3 cCyan    = vec3(0.22, 0.90, 1.00);
            vec3 cViolet  = vec3(0.68, 0.38, 1.00);
            vec3 col = mix(cEmerald, cCyan, smoothstep(0.15, 0.55, vUv.y));
            col = mix(col, cViolet, smoothstep(0.50, 0.92, vUv.y));

            float baseVis = 0.08 + uMagWave * 0.72;
            float alpha = edgeX * edgeY * (curtain * 0.65 + streaks * 0.45) * waveFront * baseVis;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col * (1.0 + streaks * 0.45), clamp(alpha, 0.0, 0.88));
          }
        `
      });
    };

    const ribbon1 = new THREE.Mesh(geos.auroraRibbon, makeAuroraRibbonMat(0.0));
    ribbon1.position.set(2.0, magGroundY + 13.8, -26.5);
    ribbon1.rotation.y = 0.22;
    ribbon1.renderOrder = 5;
    group.add(ribbon1);

    const ribbon2 = new THREE.Mesh(geos.auroraRibbon, makeAuroraRibbonMat(2.4));
    ribbon2.position.set(1.5, magGroundY + 16.2, -28.8);
    ribbon2.rotation.y = -0.18;
    ribbon2.scale.set(0.88, 0.86, 0.9);
    ribbon2.renderOrder = 5;
    group.add(ribbon2);

    // Translucent Ozone & Magnetosphere Protective Dome Canopy (glows brightly on trigger)
    const ozoneUniforms = {
      uTime: uTimeRef,
      uMagWave: state.uMagWave
    };
    const ozoneMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: ozoneUniforms,
      vertexShader: `
        varying vec3 vN, vW;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime, uMagWave;
        varying vec3 vN, vW;
        varying vec2 vUv;
        void main() {
          if (uMagWave < 0.015) discard;
          vec3 N = normalize(vN);
          vec3 V = normalize(cameraPosition - vW);
          float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);
          float meridians = pow(abs(sin(vUv.x * 3.14159 * 14.0 + uTime * 0.8)), 10.0);
          float latWave = pow(max(0.0, sin(vUv.y * 18.0 - uTime * 4.2)), 5.0);
          float rimFade = smoothstep(0.0, 0.16, 1.0 - vUv.y);
          vec3 col = mix(vec3(0.24, 0.95, 0.72), vec3(0.58, 0.42, 1.0), vUv.y);
          float a = (fresnel * 0.42 + meridians * 0.24 + latWave * 0.28) * rimFade * uMagWave * 0.62;
          if (a < 0.01) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 0.65));
        }
      `
    });
    const ozoneMesh = new THREE.Mesh(geos.ozoneDome, ozoneMat);
    ozoneMesh.position.set(MAG_X - 1.5, magGroundY + 3.2, MAG_Z - 5.5);
    ozoneMesh.renderOrder = 5;
    state.ozoneUniforms = ozoneUniforms;
    group.add(ozoneMesh);

    // Deflecting Solar-Wind Sparks arcing over the Magnetosphere Bow Shock (1 Points draw call)
    const nWind = touch ? 54 : 88;
    const swPos = new Float32Array(nWind * 3);
    const swSeed = new Float32Array(nWind * 3);
    for (let i = 0; i < nWind; i++) {
      swPos[i * 3] = MAG_X - 1.5;
      swPos[i * 3 + 1] = magGroundY + 14.0;
      swPos[i * 3 + 2] = MAG_Z - 5.5;
      swSeed[i * 3] = rng();
      swSeed[i * 3 + 1] = (rng() - 0.5) * 2.0; // azimuth spread
      swSeed[i * 3 + 2] = 0.6 + rng() * 0.8;   // speed/arc factor
    }
    const swGeo = new THREE.BufferGeometry();
    swGeo.setAttribute('position', new THREE.Float32BufferAttribute(swPos, 3));
    swGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(swSeed, 3));
    const solarWindUniforms = {
      uTime: uTimeRef,
      uMagWave: state.uMagWave
    };
    const swMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: solarWindUniforms,
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uMagWave;
        varying float vAlpha;
        varying float vDeflect;
        void main() {
          float s = fract(aSeed.x + uTime * (0.36 + aSeed.z * 0.18));
          // Particles descend from sunlit sky and deflect cleanly outward along the magnetic bow shock!
          float ang = aSeed.y * 2.5;
          float rOut = 2.0 + pow(s, 1.35) * 21.0;
          float archH = 12.5 * (1.0 - s * 0.72) + sin(s * 3.14159) * 3.8;
          vec3 p = position + vec3(cos(ang) * rOut, archH - 4.0, sin(ang) * rOut * 0.75);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = clamp((2.6 * aSeed.z * 110.0) / max(1.0, -mv.z), 3.0, 22.0);
          vAlpha = sin(s * 3.14159) * uMagWave;
          vDeflect = s;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vAlpha, vDeflect;
        void main() {
          if (vAlpha < 0.02) discard;
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          if (r2 > 0.25) discard;
          float glow = exp(-r2 * 16.0);
          vec3 col = mix(vec3(1.0, 0.86, 0.36), vec3(0.32, 1.0, 0.74), smoothstep(0.25, 0.85, vDeflect));
          gl_FragColor = vec4(col, glow * vAlpha);
        }
      `
    });
    const solarWindPts = new THREE.Points(swGeo, swMat);
    solarWindPts.frustumCulled = false;
    solarWindPts.visible = false;
    solarWindPts.renderOrder = 6;
    state.solarWindUniforms = solarWindUniforms;
    state.solarWindPts = solarWindPts;
    group.add(solarWindPts);

    // ------------------------------------------------------------------------
    // G. ALPINE CONIFER GROVES, WILDFLOWER MEADOWS & COASTAL GRANITE OUTCROPS
    // ------------------------------------------------------------------------
    // 1) Multi-tiered Evergreen Conifer Groves (trunks + wind-swaying 4-tiered spruce crowns)
    const groveCenters = [
      [-23, -10, 14], [-30, -34, 15], [-44, 6, 16], [-12, -46, 15],
      [16, -32, 13],  [32, 18, 16],   [-32, 22, 16], [48, 8, 15]
    ];
    const maxTrees = touch ? 74 : 112;
    const treePlacements = [];
    for (let attempt = 0; attempt < maxTrees * 5 && treePlacements.length < maxTrees; attempt++) {
      const gInfo = groveCenters[attempt % groveCenters.length];
      const ang = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * gInfo[2];
      const tx = gInfo[0] + Math.cos(ang) * rad;
      const tz = gInfo[1] + Math.sin(ang) * rad;
      if (!isSpotFree(tx, tz, 6.2)) continue;
      const ty = helpers.getGroundY(tx, tz);
      // Respect alpine snow line & sea level
      if (ty < 0.28 || ty > 11.4) continue;
      let tooClose = false;
      for (let j = 0; j < treePlacements.length; j++) {
        const dx = treePlacements[j][0] - tx, dz = treePlacements[j][2] - tz;
        if (dx * dx + dz * dz < 6.8) { tooClose = true; break; }
      }
      if (tooClose) continue;
      const scale = (3.4 + rng() * 3.8) * (1.0 - Math.max(0, (ty - 6.5) * 0.06));
      treePlacements.push([tx, ty, tz, scale, rng() * Math.PI * 2]);
    }

    if (treePlacements.length > 0) {
      const trunkMat = helpers.rockInstancedMat(0x63422b, { fog: fogCfg });
      const crownMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: uTimeRef,
          uWindAmp: state.uWindAmp,
          uLightDir: uLightRef,
          uSkyCol: uSkyRef,
          uGroundCol: uGroundRef,
          uFogColor: { value: new THREE.Color(fogColor) },
          uFogNear: { value: fogNear },
          uFogFar: { value: fogFar }
        },
        vertexShader: `
          uniform float uTime, uWindAmp;
          varying vec3 vN, vW, vC;
          varying float vH;
          void main() {
            vec3 p = position;
            vH = clamp(p.y, 0.0, 1.0);
            mat4 im = instanceMatrix;
            vec3 baseW = im[3].xyz;
            float gust = sin(uTime * 1.45 + baseW.x * 0.14 + baseW.z * 0.11)
                       + 0.45 * sin(uTime * 2.6 + baseW.x * 0.27);
            float bend = vH * vH * 0.055 * uWindAmp;
            p.x += gust * bend;
            p.z += gust * bend * 0.55;
            vec4 wp = modelMatrix * im * vec4(p, 1.0);
            vW = wp.xyz;
            vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
            #ifdef USE_INSTANCING_COLOR
              vC = instanceColor;
            #else
              vC = vec3(0.18, 0.48, 0.29);
            #endif
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uLightDir, uSkyCol, uGroundCol, uFogColor;
          uniform float uFogNear, uFogFar;
          varying vec3 vN, vW, vC;
          varying float vH;
          void main() {
            vec3 N = normalize(vN);
            vec3 L = normalize(uLightDir);
            float wrap = max((dot(N, L) + 0.45) / 1.45, 0.0);
            vec3 hemi = mix(uGroundCol * 0.65, uSkyCol * 0.72, N.y * 0.5 + 0.5);
            // Sunlit bright emerald bough tips + rich shaded conifer understory
            vec3 tipTint = mix(vec3(0.74, 0.84, 0.80), vec3(1.16, 1.22, 1.02), vH);
            vec3 col = vC * tipTint * (hemi * 0.62 + wrap * 1.02);
            float dist = length(cameraPosition - vW);
            col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist) * 0.85);
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const trunkInst = new THREE.InstancedMesh(geos.spruceTrunk, trunkMat, treePlacements.length);
      const crownInst = new THREE.InstancedMesh(geos.spruceCrown, crownMat, treePlacements.length);
      const evergreenPalette = [0x1f5f3a, 0x2a7644, 0x266a55, 0x348248, 0x1b5438];
      for (let i = 0; i < treePlacements.length; i++) {
        const [tx, ty, tz, s, yaw] = treePlacements[i];
        const wFac = 0.84 + (i % 5) * 0.075;
        sc.pos.set(tx, ty - 0.08, tz);
        sc.euler.set((rng() - 0.5) * 0.05, yaw, (rng() - 0.5) * 0.05);
        sc.quat.setFromEuler(sc.euler);
        sc.scl.set(s * wFac, s, s * wFac);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        trunkInst.setMatrixAt(i, sc.m4);
        crownInst.setMatrixAt(i, sc.m4);
        trunkInst.setColorAt(i, sc.col.setHex(i % 2 ? 0x6b472f : 0x573824));
        crownInst.setColorAt(i, sc.col.setHex(evergreenPalette[i % evergreenPalette.length]));
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.instanceColor.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceColor.needsUpdate = true;
      group.add(trunkInst, crownInst);
    }

    // 2) Sunlit Wildflower Meadow Drifts (wind-swaying blossom clusters, 1 InstancedMesh)
    const meadowPatches = [
      [-10, 0, 12], [-25, 11, 11], [-8, -14, 13], [10, -14, 10],
      [-18, -14, 11], [16, 10, 11], [-26, -24, 10]
    ];
    const maxFlowers = touch ? 120 : 185;
    const flowerPts = [];
    for (let attempt = 0; attempt < maxFlowers * 4 && flowerPts.length < maxFlowers; attempt++) {
      const mp = meadowPatches[attempt % meadowPatches.length];
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * mp[2];
      const fx = mp[0] + Math.cos(a) * r;
      const fz = mp[1] + Math.sin(a) * r;
      if (!isSpotFree(fx, fz, 5.2)) continue;
      const fy = helpers.getGroundY(fx, fz);
      if (fy < 0.15 || fy > 6.5) continue;
      flowerPts.push([fx, fy, fz, 0.72 + rng() * 0.65, rng() * Math.PI * 2]);
    }
    if (flowerPts.length > 0) {
      const wfMat = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: {
          uTime: uTimeRef,
          uWindAmp: state.uWindAmp,
          uLightDir: uLightRef,
          uFogColor: { value: new THREE.Color(fogColor) },
          uFogNear: { value: fogNear },
          uFogFar: { value: fogFar }
        },
        vertexShader: `
          uniform float uTime, uWindAmp;
          varying vec3 vW, vC;
          varying float vH;
          void main() {
            vec3 p = position;
            vH = clamp(p.y / 0.36, 0.0, 1.0);
            mat4 im = instanceMatrix;
            vec3 bw = im[3].xyz;
            float sway = sin(uTime * 2.2 + bw.x * 0.45 + bw.z * 0.38) * 0.085 * vH * uWindAmp;
            p.x += sway;
            p.z += sway * 0.6;
            vec4 wp = modelMatrix * im * vec4(p, 1.0);
            vW = wp.xyz;
            #ifdef USE_INSTANCING_COLOR
              vC = instanceColor;
            #else
              vC = vec3(1.0, 0.88, 0.35);
            #endif
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uFogColor;
          uniform float uFogNear, uFogFar;
          varying vec3 vW, vC;
          varying float vH;
          void main() {
            // Lush emerald stems at bottom transitioning into vivid sunlit flower petals on top!
            vec3 stem = vec3(0.28, 0.64, 0.28);
            vec3 col = mix(stem, vC * 1.15, smoothstep(0.42, 0.72, vH));
            float dist = length(cameraPosition - vW);
            col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist) * 0.85);
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const wfInst = new THREE.InstancedMesh(geos.wildflower, wfMat, flowerPts.length);
      const wfPalette = [0xffe156, 0xa882ff, 0xff7396, 0xfffef4, 0x6cd8ff, 0xffb347];
      for (let i = 0; i < flowerPts.length; i++) {
        const [fx, fy, fz, s, yaw] = flowerPts[i];
        sc.pos.set(fx, fy - 0.03, fz);
        sc.euler.set(0, yaw, 0);
        sc.quat.setFromEuler(sc.euler);
        sc.scl.set(s, s, s);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        wfInst.setMatrixAt(i, sc.m4);
        wfInst.setColorAt(i, sc.col.setHex(wfPalette[i % wfPalette.length]));
      }
      wfInst.instanceMatrix.needsUpdate = true;
      wfInst.instanceColor.needsUpdate = true;
      group.add(wfInst);
    }

    // 3) Weathered Coastal Granite Outcrops (1 InstancedMesh)
    const maxRocks = touch ? 34 : 52;
    const rockPts = [];
    for (let attempt = 0; attempt < maxRocks * 5 && rockPts.length < maxRocks; attempt++) {
      let rx, rz;
      if (attempt % 2 === 0) {
        // Coastal headland outcrops hugging the Ocean Bay outer rim
        const a = rng() * Math.PI * 2;
        const rr = BAY_R * _bayShapeMod(a) * (1.06 + rng() * 0.26);
        rx = BAY_X + Math.cos(a) * rr;
        rz = BAY_Z + Math.sin(a) * rr;
      } else {
        // Alpine foothill granite outcrops
        rx = (rng() - 0.5) * 145;
        rz = (rng() - 0.5) * 145;
      }
      if (!isSpotFree(rx, rz, 6.0)) continue;
      const ry = helpers.getGroundY(rx, rz);
      if (ry < -0.25) continue;
      rockPts.push([rx, ry, rz, 0.72 + Math.pow(rng(), 1.6) * 1.75]);
    }
    if (rockPts.length > 0) {
      const granMat = helpers.rockInstancedMat(0x7c8791, { fog: fogCfg });
      const granInst = new THREE.InstancedMesh(helpers.GEO.dodeca, granMat, rockPts.length);
      const granCols = [0x8c97a1, 0x738187, 0x6c8075, 0x9aa4ad];
      for (let i = 0; i < rockPts.length; i++) {
        const [rx, ry, rz, s] = rockPts[i];
        sc.pos.set(rx, ry + s * 0.22, rz);
        sc.euler.set(rng() * 0.8, rng() * Math.PI * 2, rng() * 0.8);
        sc.quat.setFromEuler(sc.euler);
        sc.scl.set(s * (1.2 + rng() * 0.45), s * (0.62 + rng() * 0.32), s * (0.95 + rng() * 0.4));
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        granInst.setMatrixAt(i, sc.m4);
        granInst.setColorAt(i, sc.col.setHex(granCols[i % granCols.length]));
      }
      granInst.instanceMatrix.needsUpdate = true;
      granInst.instanceColor.needsUpdate = true;
      group.add(granInst);
    }

    // ------------------------------------------------------------------------
    // H. ANIMATED WILDLIFE: FLAPPING COASTAL SEABIRDS, BUTTERFLIES & POLLEN
    // ------------------------------------------------------------------------
    // 1) Flock of 12 Graceful Coastal Seabirds with Articulated Flapping Wings (3 draw calls)
    const nBirds = touch ? 9 : 12;
    const birdBodyMat = helpers.rockInstancedMat(0xf8fbff, { fog: fogCfg });
    birdBodyMat.side = THREE.DoubleSide;
    const birdWingMat = helpers.rockInstancedMat(0xeef5ff, { fog: fogCfg });
    birdWingMat.side = THREE.DoubleSide;
    const birdBodyInst = new THREE.InstancedMesh(geos.birdBody, birdBodyMat, nBirds);
    const birdWingLInst = new THREE.InstancedMesh(geos.birdWingL, birdWingMat, nBirds);
    const birdWingRInst = new THREE.InstancedMesh(geos.birdWingR, birdWingMat, nBirds);
    birdBodyInst.frustumCulled = false;
    birdWingLInst.frustumCulled = false;
    birdWingRInst.frustumCulled = false;

    for (let i = 0; i < nBirds; i++) {
      state.birds.push({
        cx: bayF.x - 4 + (rng() - 0.5) * 20,
        cz: bayF.z + (rng() - 0.5) * 20,
        rx: 12 + rng() * 14,
        rz: 10 + rng() * 12,
        alt: 9.2 + rng() * 10.5,
        speed: (0.28 + rng() * 0.16) * (i % 2 ? 1 : -1),
        phase: rng() * Math.PI * 2,
        flapFreq: 5.2 + rng() * 1.8,
        flapPhase: rng() * Math.PI * 2,
        scale: 0.78 + rng() * 0.34
      });
    }
    state.birdBodyInst = birdBodyInst;
    state.birdWingLInst = birdWingLInst;
    state.birdWingRInst = birdWingRInst;
    group.add(birdBodyInst, birdWingLInst, birdWingRInst);

    // 2) Fluttering Sunlit Meadow Butterflies (2 InstancedMesh draw calls)
    const nButterflies = touch ? 12 : 18;
    const bfMat = helpers.rockInstancedMat(0xffffff, { fog: fogCfg });
    bfMat.side = THREE.DoubleSide;
    const bfWingLInst = new THREE.InstancedMesh(geos.bfWingL, bfMat, nButterflies);
    const bfWingRInst = new THREE.InstancedMesh(geos.bfWingR, bfMat, nButterflies);
    bfWingLInst.frustumCulled = false;
    bfWingRInst.frustumCulled = false;
    const bfPalette = [0xff8c26, 0xffe24d, 0x48dcff, 0xff7eb3, 0xffae34, 0xc99eff];
    const bfZones = [
      [SPRING_X + 6, SPRING_Z + 4], [-10, -2], [-22, 10], [-6, -14],
      [9, -11], [12, 5], [-16, -18]
    ];
    for (let i = 0; i < nButterflies; i++) {
      const zc = bfZones[i % bfZones.length];
      const cx = zc[0] + (rng() - 0.5) * 8;
      const cz = zc[1] + (rng() - 0.5) * 8;
      const gy = Math.max(0.2, helpers.getGroundY(cx, cz));
      state.butterflies.push({
        cx, cz,
        baseY: gy + 0.85 + rng() * 1.15,
        rad: 2.2 + rng() * 3.2,
        speed: 0.55 + rng() * 0.42,
        phase: rng() * Math.PI * 2,
        flapFreq: 13.5 + rng() * 4.5,
        scale: 0.78 + rng() * 0.42
      });
      const hex = bfPalette[i % bfPalette.length];
      bfWingLInst.setColorAt(i, sc.col.setHex(hex));
      bfWingRInst.setColorAt(i, sc.col.setHex(hex));
    }
    bfWingLInst.instanceColor.needsUpdate = true;
    bfWingRInst.instanceColor.needsUpdate = true;
    state.bfWingLInst = bfWingLInst;
    state.bfWingRInst = bfWingRInst;
    group.add(bfWingLInst, bfWingRInst);

    // 3) Drifting Golden Pollen & Sunlit Meadow Sparkle Motes (1 GPU-animated Points draw call)
    const nPollen = touch ? 85 : 135;
    const polPos = new Float32Array(nPollen * 3);
    const polSeed = new Float32Array(nPollen * 3);
    for (let i = 0; i < nPollen; i++) {
      const px = -8 + (rng() - 0.5) * 62;
      const pz = -8 + (rng() - 0.5) * 56;
      const py = Math.max(0.4, helpers.getGroundY(px, pz)) + 0.7 + rng() * 4.2;
      polPos[i * 3] = px;
      polPos[i * 3 + 1] = py;
      polPos[i * 3 + 2] = pz;
      polSeed[i * 3] = rng() * Math.PI * 2;
      polSeed[i * 3 + 1] = 0.6 + rng() * 0.9;
      polSeed[i * 3 + 2] = rng();
    }
    const polGeo = new THREE.BufferGeometry();
    polGeo.setAttribute('position', new THREE.Float32BufferAttribute(polPos, 3));
    polGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(polSeed, 3));
    const polMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: uTimeRef,
        uWindAmp: state.uWindAmp
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime, uWindAmp;
        varying float vTwinkle;
        void main() {
          float t = uTime * (0.45 + aSeed.y * 0.25) * max(0.2, uWindAmp);
          vec3 p = position;
          p.x += sin(t + aSeed.x) * 1.45;
          p.y += sin(t * 0.8 + aSeed.x * 1.7) * 0.55;
          p.z += cos(t * 0.9 + aSeed.x * 1.3) * 1.35;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float sz = (0.75 + aSeed.y * 0.55);
          gl_PointSize = clamp((sz * 82.0) / max(1.0, -mv.z), 2.5, 13.0);
          vTwinkle = 0.45 + 0.55 * sin(uTime * (2.2 + aSeed.z * 2.5) + aSeed.x * 3.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vTwinkle;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          if (r2 > 0.25) discard;
          float glow = exp(-r2 * 18.0);
          vec3 col = mix(vec3(1.0, 0.92, 0.54), vec3(0.88, 1.0, 0.78), vTwinkle * 0.45);
          gl_FragColor = vec4(col, glow * (0.35 + vTwinkle * 0.52));
        }
      `
    });
    const pollenPts = new THREE.Points(polGeo, polMat);
    pollenPts.frustumCulled = false;
    pollenPts.renderOrder = 4;
    group.add(pollenPts);

    return state;
  }

  // ==========================================================================
  // 4. PER-FRAME LIVING BIOSPHERE ANIMATION (ZERO PER-FRAME ALLOCATIONS)
  // ==========================================================================
  function update(dt, t, ctx) {
    const state = ctx?.state;
    if (!state) return;
    const sc = _getScratch();
    const d = Math.min(Math.max(dt || 0.016, 0.001), 0.08);
    const reduced = !!ctx.helpers?.isReducedMotion?.();
    const motionScale = reduced ? 0.22 : 1.0;

    state.time += d;
    state.uWindAmp.value = reduced ? 0.25 : 1.0;

    // Decay interactive effect pulses smoothly
    if (state.springPulse > 0) state.springPulse = Math.max(0, state.springPulse - d / 5.5);
    if (state.tideSurge > 0) state.tideSurge = Math.max(0, state.tideSurge - d / 6.2);
    if (state.magWave > 0) state.magWave = Math.max(0, state.magWave - d / 7.2);

    state.uSpringPulse.value = state.springPulse;
    state.uTideSurge.value = state.tideSurge;
    state.uMagWave.value = state.magWave;

    // 1) Drift layered sunlit cumulus clouds slowly across Earth's sky
    if (state.cloudInst && state.clouds.length) {
      const clouds = state.clouds;
      const wrapSpan = 380;
      const halfSpan = 190;
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const rawX = c.baseX + state.time * c.speed * motionScale;
        const wrappedX = ((((rawX + halfSpan) % wrapSpan) + wrapSpan) % wrapSpan) - halfSpan;
        const bob = Math.sin(t * 0.28 + c.phase) * 0.42 * motionScale;
        sc.pos.set(wrappedX + c.ox, c.baseY + c.oy + bob, c.baseZ + c.oz);
        sc.euler.set(0, c.yaw, 0);
        sc.quat.setFromEuler(sc.euler);
        sc.scl.set(c.sx, c.sy, c.sz);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        state.cloudInst.setMatrixAt(c.idx, sc.m4);
      }
      state.cloudInst.instanceMatrix.needsUpdate = true;
    }

    // 2) Grand Prismatic spectrometer beam response
    if (state.specScanMat && state.specScanCone) {
      const p = state.springPulse;
      state.specScanMat.opacity = 0.08 + p * 0.42;
      state.specScanCone.rotation.y = Math.sin(t * (1.2 + p * 3.5)) * (0.28 + p * 0.35);
    }

    // 3) Ocean Bay High-Tide Surge, Tide-Gauge Float & Moon-Tide Orrery
    if (state.surgeMesh) {
      state.surgeMesh.visible = state.tideSurge > 0.01;
    }
    if (state.tideFloat) {
      const bob = Math.sin(t * 2.3) * 0.08 * motionScale;
      state.tideFloat.position.y = state.tideFloatBaseY + bob + state.tideSurge * 0.72;
    }
    if (state.tideMoonPivot) {
      state.tideMoonPivot.rotation.y = t * (0.55 + state.tideSurge * 1.8) * motionScale;
    }
    if (state.tideBeaconMat) {
      state.tideBeaconMat.opacity = 0.68 + 0.28 * Math.sin(t * (2.6 + state.tideSurge * 5.0));
    }

    // 4) Magnetosphere Projector core spin, beam & deflecting solar-wind stream
    if (state.magCoreGroup) {
      state.magCoreGroup.rotation.y = t * (0.65 + state.magWave * 2.2) * motionScale;
      state.magCoreGroup.position.y = 2.08 + Math.sin(t * 1.9) * 0.10 * motionScale;
    }
    if (state.magBeamMat) {
      state.magBeamMat.opacity = 0.10 + state.magWave * 0.44;
    }
    if (state.solarWindPts) {
      state.solarWindPts.visible = state.magWave > 0.015;
    }

    // 5) Articulated Flapping Coastal Seabirds wheeling over Ocean Bay
    if (state.birdBodyInst && state.birds.length) {
      const birds = state.birds;
      const surgeExcite = state.tideSurge;
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        const ang = b.phase + t * b.speed * (1.0 + surgeExcite * 0.25) * motionScale;
        const rShrink = 1.0 - surgeExcite * 0.14;
        const bx = b.cx + Math.cos(ang) * b.rx * rShrink;
        const bz = b.cz + Math.sin(ang) * b.rz * rShrink;
        const by = b.alt + Math.sin(ang * 2.0 + b.phase) * 1.45 - surgeExcite * 1.4;

        // Tangent velocity along elliptical orbit for natural heading & banking
        const vx = -Math.sin(ang) * b.rx * b.speed;
        const vz = Math.cos(ang) * b.rz * b.speed;
        const yaw = Math.atan2(vx, vz);
        const bank = (b.speed > 0 ? -0.26 : 0.26) - surgeExcite * 0.12 * Math.sign(b.speed);

        // Realistic flap-flap-glide cycle (3 energetic beats then serene thermal glide!)
        const glideCycle = Math.sin(t * 0.85 + b.flapPhase);
        const flapEnvelope = glideCycle > -0.18 || surgeExcite > 0.2 ? 1.0 : 0.12;
        const flapAngle = Math.sin(t * b.flapFreq * (1.0 + surgeExcite * 0.35) + b.flapPhase) * 0.56 * flapEnvelope * motionScale;
        const bodyHeave = -Math.sin(t * b.flapFreq + b.flapPhase) * 0.09 * flapEnvelope * motionScale;

        sc.pos.set(bx, by + bodyHeave, bz);
        sc.scl.setScalar(b.scale);

        // Bird body
        sc.euler.set(0.04, yaw, bank);
        sc.quat.setFromEuler(sc.euler);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        state.birdBodyInst.setMatrixAt(i, sc.m4);

        // Left wing (rolls opposite to right wing for symmetric flapping!)
        sc.euler.set(0.04, yaw, bank - flapAngle);
        sc.quat.setFromEuler(sc.euler);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        state.birdWingLInst.setMatrixAt(i, sc.m4);

        // Right wing
        sc.euler.set(0.04, yaw, bank + flapAngle);
        sc.quat.setFromEuler(sc.euler);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        state.birdWingRInst.setMatrixAt(i, sc.m4);
      }
      state.birdBodyInst.instanceMatrix.needsUpdate = true;
      state.birdWingLInst.instanceMatrix.needsUpdate = true;
      state.birdWingRInst.instanceMatrix.needsUpdate = true;
    }

    // 6) Fluttering Sunlit Meadow Butterflies (figure-eight paths + rapid wingbeats)
    if (state.bfWingLInst && state.butterflies.length) {
      const bfs = state.butterflies;
      for (let i = 0; i < bfs.length; i++) {
        const bf = bfs[i];
        const u = bf.phase + t * bf.speed * motionScale;
        const px = bf.cx + Math.sin(u) * bf.rad;
        const pz = bf.cz + Math.sin(u * 2.0) * bf.rad * 0.55;
        const py = bf.baseY + Math.sin(u * 3.1 + bf.phase) * 0.42;
        const vx = Math.cos(u) * bf.rad;
        const vz = Math.cos(u * 2.0) * bf.rad * 1.1;
        const yaw = Math.atan2(vx, vz);
        const flutter = (0.18 + 0.72 * Math.abs(Math.sin(t * bf.flapFreq * motionScale + bf.phase))) * (reduced ? 0.35 : 1.0);

        sc.pos.set(px, py, pz);
        sc.scl.setScalar(bf.scale);

        sc.euler.set(0.16, yaw, -flutter);
        sc.quat.setFromEuler(sc.euler);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        state.bfWingLInst.setMatrixAt(i, sc.m4);

        sc.euler.set(0.16, yaw, flutter);
        sc.quat.setFromEuler(sc.euler);
        sc.m4.compose(sc.pos, sc.quat, sc.scl);
        state.bfWingRInst.setMatrixAt(i, sc.m4);
      }
      state.bfWingLInst.instanceMatrix.needsUpdate = true;
      state.bfWingRInst.instanceMatrix.needsUpdate = true;
    }
  }

  registerPlanetModule('earth', {
    heightOffset,
    onEnterSky,
    build,
    update
  });
})();
