// ============================================================================
// 10e-eve-sig-scanner.js — D-Scan wave + SignatureSystem manager
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

// --- Directional Scanner (D-Scan) expanding holographic wave + Signature Manager ---
class SignatureSystem {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.items = []; // { def, group, worldPos, discovered, scanned }
    this.pulse = { active: false, t: 0, dur: 2.75, origin: new THREE.Vector3() };
    this.cooldown = 0;
    this.scanState = null; // { item, t, dur }
    this._tmp = new THREE.Vector3();

    this._buildPulseMesh();
    this._buildSignatures();
  }

  _buildPulseMesh() {
    // Sleek expanding equatorial interferometry ring + faint spherical dome
    this.pulseGroup = new THREE.Group();
    this.pulseGroup.visible = false;

    const ringGeo = new THREE.PlaneGeometry(2, 2);
    ringGeo.rotateX(-Math.PI / 2);
    this.pulseDiscMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uProg: { value: 0 }, uTime: GLOBAL_TIME },
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vP; uniform float uProg, uTime;
        void main() {
          float r = length(vP);
          if (r > 1.0) discard;
          float ang = atan(vP.y, vP.x);
          float lead = smoothstep(0.91, 0.992, r) * (1.0 - smoothstep(0.992, 1.0, r));
          float trail = smoothstep(0.62, 0.99, r) * 0.26;
          float ticks = smoothstep(0.92, 0.98, abs(cos(ang * 24.0))) * smoothstep(0.84, 0.99, r) * 0.45;
          float innerRing = smoothstep(0.018, 0.0, abs(r - 0.74)) * 0.28;
          float fade = (1.0 - smoothstep(0.55, 1.0, uProg)) * smoothstep(0.0, 0.05, uProg);
          float a = (lead * 1.45 + trail + ticks + innerRing) * fade;
          vec3 col = mix(vec3(0.28, 0.78, 1.0), vec3(0.82, 0.98, 1.0), lead);
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 1.0));
        }`
    });
    this.pulseDisc = new THREE.Mesh(ringGeo, this.pulseDiscMat);
    this.pulseGroup.add(this.pulseDisc);

    this.pulseDomeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uProg: { value: 0 } },
      vertexShader: `
        varying vec3 vN; varying vec3 vW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        varying vec3 vN; varying vec3 vW; uniform float uProg;
        void main() {
          vec3 V = normalize(cameraPosition - vW);
          float fres = pow(1.0 - abs(dot(normalize(vN), V)), 2.8);
          float fade = (1.0 - smoothstep(0.45, 1.0, uProg)) * smoothstep(0.0, 0.06, uProg);
          float bands = 0.65 + 0.35 * smoothstep(0.6, 1.0, abs(sin(vW.y * 0.28 - uProg * 26.0)));
          float a = (fres * 0.85 + 0.05) * bands * fade;
          gl_FragColor = vec4(vec3(0.38, 0.86, 1.0) * a, a);
        }`
    });
    this.pulseDome = new THREE.Mesh(GEO.sphereHi, this.pulseDomeMat);
    this.pulseGroup.add(this.pulseDome);
    this.scene.add(this.pulseGroup);
  }

  _buildSignatures() {
    // Master scale multipliers matched to SPACE_SHIP_SCALE = 0.40 & expanded planetary radii.
    // enceladus_plume is scaled directly inside buildEnceladusPlumeFX(encR) so its vents stay locked to south pole.
    const SIG_SCALE_MUL = {
      jwst: 0.48,
      parker: 0.52,
      halley_core: 1.0,
      occator: 0.38,
      psyche: 0.85,
      enceladus_plume: 1.0,
      voyager1: 0.27,
      voyager2: 0.27,
      hubble: 0.36,
      iss_gateway: 0.39,
      bennu: 0.80,
      juno: 0.32,
      cassini: 0.36,
      new_horizons: 0.44,
      arrokoth: 0.88,
      oumuamua: 0.75,
      iss: 0.39,
      bepicolombo: 0.28,
      akatsuki: 0.34,
      rosetta: 0.72,
      lucy: 0.40,
      europa_clipper: 0.26,
      dragonfly_cruise: 0.52,
      borisov: 0.85,
      dart_dimorphos: 0.78,
      hayabusa2_ryugu: 0.82,
      chandra: 0.30,
      dawn_vesta: 0.25,
      pioneer10: 0.30,
      apophis: 0.72,
      lro_apollo: 0.31,
      juice: 0.28
    };
    const encRec = this.world.bodies.get('enceladus');
    for (const def of COSMIC_SIGNATURES) {
      const group = new THREE.Group();
      let model = null;
      if (def.id === 'jwst') model = buildJWSTModel();
      else if (def.id === 'parker') model = buildParkerModel();
      else if (def.id === 'voyager1') { model = buildVoyagerModel(0xffe082); model.scale.multiplyScalar(1.7); }
      else if (def.id === 'voyager2') { model = buildVoyagerModel(0x76f0c8); model.scale.multiplyScalar(1.7); }
      else if (def.id === 'occator') model = buildDawnRelayModel();
      else if (def.id === 'psyche') model = buildPsycheModel();
      else if (def.id === 'enceladus_plume') model = buildEnceladusPlumeFX(encRec ? encRec.radius : 2.17);
      else if (def.id === 'halley_core') {
        model = new THREE.Group();
        const r = addPart(model, GEO.torusThin, holoRingMat(0x6ee7ff), [0, 0, 0], { scale: 2.0, rot: [Math.PI / 2, 0, 0] });
        r.material.uniforms.uAlpha.value = 0.28;
        model.userData.anim = t => { r.rotation.z = t * 0.4; };
      }
      else if (def.id === 'hubble') { model = buildHubbleModel(); model.scale.multiplyScalar(1.12); }
      else if (def.id === 'iss_gateway') { model = buildGatewayModel(); model.scale.multiplyScalar(1.08); }
      else if (def.id === 'bennu') { model = buildBennuModel(); model.scale.multiplyScalar(1.08); }
      else if (def.id === 'juno') { model = buildJunoModel(); model.scale.multiplyScalar(1.10); }
      else if (def.id === 'cassini') { model = buildCassiniModel(); model.scale.multiplyScalar(1.16); }
      else if (def.id === 'new_horizons') { model = buildNewHorizonsModel(); model.scale.multiplyScalar(1.16); }
      else if (def.id === 'arrokoth') { model = buildArrokothModel(); model.scale.multiplyScalar(1.15); }
      else if (def.id === 'oumuamua') { model = buildOumuamuaModel(); model.scale.multiplyScalar(1.15); }
      else if (def.id === 'iss') { model = buildISSModel(); model.scale.multiplyScalar(1.08); }
      else if (def.id === 'bepicolombo') { model = buildBepiColomboModel(); model.scale.multiplyScalar(1.12); }
      else if (def.id === 'akatsuki') { model = buildAkatsukiModel(); model.scale.multiplyScalar(1.16); }
      else if (def.id === 'rosetta') { model = buildRosetta67PModel(); model.scale.multiplyScalar(1.12); }
      else if (def.id === 'lucy') { model = buildLucyModel(); model.scale.multiplyScalar(1.10); }
      else if (def.id === 'europa_clipper') { model = buildEuropaClipperModel(); model.scale.multiplyScalar(1.06); }
      else if (def.id === 'dragonfly_cruise') { model = buildDaphnisModel(); model.scale.multiplyScalar(1.08); }
      else if (def.id === 'borisov') { model = buildBorisovModel(); model.scale.multiplyScalar(1.18); }
      else if (def.id === 'dart_dimorphos') { model = buildDartModel(); model.scale.multiplyScalar(1.08); }
      else if (def.id === 'hayabusa2_ryugu') { model = buildHayabusa2Model(); model.scale.multiplyScalar(1.08); }
      else if (def.id === 'chandra') { model = buildChandraModel(); model.scale.multiplyScalar(1.12); }
      else if (def.id === 'dawn_vesta') { model = buildDawnModel(); model.scale.multiplyScalar(1.06); }
      else if (def.id === 'pioneer10') { model = buildPioneer10Model(); model.scale.multiplyScalar(1.16); }
      else if (def.id === 'apophis') { model = buildApophisModel(); model.scale.multiplyScalar(1.10); }
      else if (def.id === 'lro_apollo') { model = buildLROModel(); model.scale.multiplyScalar(1.06); }
      else if (def.id === 'juice') { model = buildJuiceModel(); model.scale.multiplyScalar(1.04); }
      if (model) {
        const mul = SIG_SCALE_MUL[def.id];
        if (mul !== undefined && mul !== 1.0) model.scale.multiplyScalar(mul);
        model.userData.sigId = def.id;
        group.add(model);
      }
      this.scene.add(group);

      const startAngles = {
        parker: 0.55,
        psyche: -0.92,
        hubble: 1.92 + Math.PI, // opposite Earth's Orbital Station (initial 1.92)
        iss_gateway: 1.1,
        bennu: 0.22,
        juno: 0.85,
        cassini: 2.65,
        new_horizons: 1.18,
        arrokoth: -1.32,
        oumuamua: 2.38,
        iss: 1.92 + (2 * Math.PI) / 3, // 120° offset from Earth's Orbital Station (initial 1.92)
        bepicolombo: 0.72,
        akatsuki: -1.15,
        rosetta: 1.48,
        lucy: 0,
        europa_clipper: -0.65,
        dragonfly_cruise: 1.45,
        borisov: 0.92,
        dart_dimorphos: -2.12,
        hayabusa2_ryugu: -0.98,
        chandra: 1.92 - Math.PI * 0.72,
        dawn_vesta: 0.58,
        pioneer10: -1.36,
        apophis: -1.65,
        lro_apollo: 1.1 + Math.PI, // co-phased 180° opposite Lunar Gateway (initial 1.1)
        juice: -1.24
      };
      const rec = {
        id: def.id,
        def,
        group,
        model,
        worldPos: new THREE.Vector3(),
        angle: startAngles[def.id] !== undefined ? startAngles[def.id] : 0,
        justPinged: 0
      };
      this.items.push(rec);
    }
    this.update(0, 0, false);
  }

  isDiscovered(id) { return !!(SAVE.discoveredSigs && SAVE.discoveredSigs[id]); }
  isScanned(id) { return !!(SAVE.scannedSigs && SAVE.scannedSigs[id]); }
  discoveredCount() { return this.items.filter(it => this.isDiscovered(it.id)).length; }
  scannedCount() { return this.items.filter(it => this.isScanned(it.id)).length; }
  get(id) { return this.items.find(it => it.id === id) || null; }

  update(dt, t, freezeOrbits = false) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    // Update signature positions anchored to authentic Solar System regions
    const sun = this.world.bodies.get('sun');
    const mercury = this.world.bodies.get('mercury');
    const venus = this.world.bodies.get('venus');
    const earth = this.world.bodies.get('earth');
    const moon = this.world.bodies.get('moon');
    const mars = this.world.bodies.get('mars');
    const vesta = this.world.bodies.get('vesta');
    const ceres = this.world.bodies.get('ceres');
    const jupiter = this.world.bodies.get('jupiter');
    const europa = this.world.bodies.get('europa');
    const ganymede = this.world.bodies.get('ganymede');
    const saturn = this.world.bodies.get('saturn');
    const enceladus = this.world.bodies.get('enceladus');
    const comet = this.world.bodies.get('comet');

    for (const it of this.items) {
      if (it.justPinged > 0) it.justPinged = Math.max(0, it.justPinged - dt);
      const a = it.def.anchor;
      if (a === 'earth_l2' && earth) {
        // Strictly aligned outward from Sun through Earth beyond the Moon's 63 u orbit (Sun-Earth L2!)
        const dir = this._tmp.copy(earth.worldPos).normalize();
        const moonDist = (moon && typeof moon.dist === 'number') ? moon.dist : 63;
        it.worldPos.copy(earth.worldPos).addScaledVector(dir, moonDist + 24);
        it.worldPos.y = earth.worldPos.y + 1.8;
        it.group.position.copy(it.worldPos);
        // Sunshield faces the Sun (0,0,0) while gold mirror faces deep space!
        it.group.lookAt(dir.clone().multiplyScalar(5000));
        it.group.rotateX(Math.PI * 0.14);
      } else if (a === 'earth_hubble' && earth) {
        // Co-orbits 180° opposite Earth Orbital Station (dt * 0.16) at generous clearance
        if (!freezeOrbits) it.angle += dt * 0.16;
        const r = (earth.radius || 12.07) + 16.0;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          earth.worldPos.x + c * r,
          earth.worldPos.y + 5.8,
          earth.worldPos.z + s * r
        );
        it.group.position.copy(it.worldPos);
        // Aim glowing optical aperture outward & slightly upward into deep space
        it.group.lookAt(it.worldPos.x + c * 12, it.worldPos.y + 5.5, it.worldPos.z + s * 12);
      } else if (a === 'earth_iss' && earth) {
        // Co-orbits 120° from Orbital Station (dt * 0.16) below Hubble so Earth LEO stays cleanly separated
        if (!freezeOrbits) it.angle += dt * 0.16;
        const r = (earth.radius || 12.07) + 10.5;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          earth.worldPos.x + c * r,
          earth.worldPos.y - 3.0,
          earth.worldPos.z + s * r
        );
        it.group.position.copy(it.worldPos);
        it.group.lookAt(it.worldPos.x - s * 12, it.worldPos.y, it.worldPos.z + c * 12);
      } else if (a === 'earth_chandra' && earth) {
        // High elliptical inclined Earth orbit — well clear of ISS, Hubble, Orbital Station, JWST & Moon
        if (!freezeOrbits) it.angle += dt * 0.095;
        const baseR = (earth.radius || 12.07) + 24.0;
        const rx = baseR * 1.12, rz = baseR * 0.94;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          earth.worldPos.x + c * rx + baseR * 0.08,
          earth.worldPos.y + 13.0,
          earth.worldPos.z + s * rz
        );
        it.group.position.copy(it.worldPos);
        // Aim gleaming open HRMA grazing-incidence mirror mouth outward into deep space
        it.group.lookAt(it.worldPos.x + c * 14, it.worldPos.y + 4.8, it.worldPos.z + s * 14);
      } else if (a === 'mercury_bepi' && mercury) {
        // High inclined polar orbit around Mercury with white MOSIF sunshield turned sunward
        if (!freezeOrbits) it.angle += dt * 0.21;
        const r = (mercury.radius || 6.87) + 7.2;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          mercury.worldPos.x + c * r,
          mercury.worldPos.y + s * r * 0.94,
          mercury.worldPos.z + s * r * 0.34
        );
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0);
      } else if (a === 'venus_akatsuki' && venus) {
        // Equatorial elliptical flyby orbit skimming above Venus's cloud decks
        if (!freezeOrbits) it.angle += dt * 0.13;
        const baseR = (venus.radius || 11.71) + 8.5;
        const rx = baseR * 1.14, rz = baseR * 0.96;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          venus.worldPos.x + c * rx + baseR * 0.12,
          venus.worldPos.y + s * 0.55,
          venus.worldPos.z + s * rz
        );
        it.group.position.copy(it.worldPos);
        it.group.lookAt(venus.worldPos.x, venus.worldPos.y, venus.worldPos.z);
        it.group.rotateY(Math.PI * 0.5);
      } else if (a === 'moon_gateway' && moon) {
        // Inclined near-rectilinear lunar polar halo orbit (NRHO) clear of the Moon
        if (!freezeOrbits) it.angle += dt * 0.19;
        const r = (moon.radius || 5.66) + 5.8;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          moon.worldPos.x + c * r,
          moon.worldPos.y + s * r * 0.62 + 0.9,
          moon.worldPos.z + s * r * 0.78
        );
        it.group.position.copy(it.worldPos);
        // Orient forward I-HAB along halo tangent so xenon ion plumes trail cleanly aft
        it.group.lookAt(
          it.worldPos.x - s * r,
          it.worldPos.y + c * r * 0.62,
          it.worldPos.z + c * r * 0.78
        );
      } else if (a === 'moon_lro' && moon) {
        // Close polar orbit around Moon co-phased 180° opposite Lunar Gateway (zero collision risk)
        if (!freezeOrbits) it.angle += dt * 0.19;
        const r = (moon.radius || 5.66) + 4.4;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          moon.worldPos.x + c * r,
          moon.worldPos.y + s * r * 0.94 - 0.5,
          moon.worldPos.z + s * r * 0.34
        );
        it.group.position.copy(it.worldPos);
        it.group.lookAt(moon.worldPos); // Nadir LROC cameras & sweeping LOLA laser aimed at Moon!
      } else if (a === 'inner_bennu') {
        if (!freezeOrbits) it.angle += dt * 0.011;
        const r = 84 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, 3.5 + Math.sin(it.angle * 2.0) * 2.2, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'earth_dart') {
        // Inner near-Earth heliocentric cruise well clear of Bennu (84) & Earth (74)
        if (!freezeOrbits) it.angle += dt * 0.010;
        const r = 90 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, 7.5, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // Sunlit boulder/dust ejecta plume trails anti-sunward (-Z)!
      } else if (a === 'earth_apophis') {
        // Near-Earth 2029 approach arc gliding between Venus (52) and Earth (74)
        if (!freezeOrbits) it.angle += dt * 0.0135;
        const r = 63 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, -6.0, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'mars_ryugu') {
        // Mars-crossing asteroid belt inner edge cleanly below Mars's orbital plane
        if (!freezeOrbits) it.angle += dt * 0.0088;
        const r = 105 * ORBIT_SCALE;
        const baseY = mars ? mars.worldPos.y : 0;
        it.worldPos.set(Math.cos(it.angle) * r, baseY - 8.0, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'sun_corona') {
        if (!freezeOrbits) it.angle += dt * 0.08;
        const sunR = (sun && sun.radius) ? sun.radius : 138;
        const r = sunR + 34;
        it.worldPos.set(Math.cos(it.angle) * r, Math.sin(it.angle * 1.5) * 16.0, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // TPS carbon heat shield ALWAYS faces the Sun!
      } else if (a === 'comet' && comet) {
        it.worldPos.copy(comet.worldPos);
        it.group.position.copy(it.worldPos);
      } else if (a === 'ceres' && ceres) {
        const ca = t * 0.14 + 2.1;
        const r = (ceres.radius || 2.84) + 4.8;
        it.worldPos.set(ceres.worldPos.x + Math.cos(ca) * r, ceres.worldPos.y + 1.8, ceres.worldPos.z + Math.sin(ca) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'vesta_dawn' && vesta) {
        // Active ion-drive mapping orbit around giant protoplanet 4 Vesta
        if (!freezeOrbits) it.angle += dt * 0.16;
        const r = (vesta.radius || 2.21) + 5.2;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          vesta.worldPos.x + c * r,
          vesta.worldPos.y + 2.4,
          vesta.worldPos.z + s * r
        );
        it.group.position.copy(it.worldPos);
        // Triple aft blue xenon ion plumes (-Z) trail gracefully along orbital tangent
        it.group.lookAt(it.worldPos.x - s * 12, it.worldPos.y, it.worldPos.z + c * 12);
      } else if (a === 'belt_psyche') {
        if (!freezeOrbits) it.angle += dt * 0.0055;
        const r = 126 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, 4.0, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'belt_rosetta') {
        // Outer Main Belt bilobed Comet 67P escorted by Rosetta
        if (!freezeOrbits) it.angle += dt * 0.0048;
        const r = 145 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, 7.0, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'jupiter_trojan_lucy' && jupiter) {
        // Locked inside Jupiter's leading L4 Greek Trojan Asteroid Camp (+60°)
        const l4Ang = (typeof jupiter.angle === 'number' ? jupiter.angle : 0) + Math.PI / 3;
        it.angle = l4Ang;
        const r = jupiter.orbitR || (172 * ORBIT_SCALE);
        it.worldPos.set(Math.cos(l4Ang) * r, 4.0, Math.sin(l4Ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // Twin circular Ultraflex solar fans angled sunward
      } else if (a === 'europa_clipper_orb' && europa) {
        // Close ice-radar flyby orbit neatly beside Europa
        if (!freezeOrbits) it.angle += dt * 0.24;
        const r = (europa.radius || 5.33) + 6.0;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          europa.worldPos.x + c * r,
          europa.worldPos.y + 1.8 + Math.sin(it.angle * 1.5) * 0.65,
          europa.worldPos.z + s * r
        );
        it.group.position.copy(it.worldPos);
        it.group.lookAt(europa.worldPos); // REASON nadir deck & pulsing radar aimed at Europa!
      } else if (a === 'ganymede_juice' && ganymede) {
        // Dedicated icy-moon survey orbit around Ganymede showcasing giant cross-shaped solar wings
        if (!freezeOrbits) it.angle += dt * 0.17;
        const r = (ganymede.radius || 7.19) + 6.8;
        const c = Math.cos(it.angle), s = Math.sin(it.angle);
        it.worldPos.set(
          ganymede.worldPos.x + c * r,
          ganymede.worldPos.y + 2.8,
          ganymede.worldPos.z + s * r
        );
        it.group.position.copy(it.worldPos);
        it.group.lookAt(ganymede.worldPos); // RIME ice-penetrating radar & nadir deck aimed at Ganymede!
      } else if (a === 'jupiter_juno' && jupiter) {
        // High-inclination polar pass well above Jupiter's equatorial moons (26.7 u clear of Io!)
        if (!freezeOrbits) it.angle += dt * 0.11;
        const r = (jupiter.radius || 50.53) + 20.0;
        it.worldPos.set(
          jupiter.worldPos.x + Math.cos(it.angle) * r,
          jupiter.worldPos.y + 28.0 + Math.sin(it.angle) * 1.4,
          jupiter.worldPos.z + Math.sin(it.angle) * r
        );
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0);
        it.group.rotateX(Math.PI * 0.28);
      } else if (a === 'saturn_cassini' && saturn) {
        // Cleanly outside Saturn's outer ring & lifted above equatorial moon plane
        if (!freezeOrbits) it.angle += dt * 0.085;
        const ringOuter = (saturn.def && saturn.def.rings && saturn.def.rings.outer) || 106;
        const r = ringOuter + 11.0;
        it.worldPos.set(
          saturn.worldPos.x + Math.cos(it.angle) * r,
          saturn.worldPos.y + 16.0,
          saturn.worldPos.z + Math.sin(it.angle) * r
        );
        it.group.position.copy(it.worldPos);
        it.group.rotation.set(0.24, it.angle + 0.85, -0.16);
      } else if (a === 'saturn_daphnis' && saturn) {
        // Shepherd moon skimming inside Saturn's outer A-ring Keeler Gap (~103.3 u) tilted by Saturn's obliquity
        if (!freezeOrbits) it.angle -= dt * 0.12;
        const rIn = (saturn.def && saturn.def.rings && saturn.def.rings.inner) || 56.1;
        const rOut = (saturn.def && saturn.def.rings && saturn.def.rings.outer) || 106.0;
        const r = rIn + (rOut - rIn) * 0.945;
        const lx = Math.cos(it.angle) * r;
        const ly = 0.4;
        const lz = Math.sin(it.angle) * r;
        const tiltRad = THREE.MathUtils.degToRad((saturn.def && saturn.def.tilt) || 0);
        const ct = Math.cos(tiltRad), st = Math.sin(tiltRad);
        it.worldPos.set(
          saturn.worldPos.x + lx * ct - ly * st,
          saturn.worldPos.y + lx * st + ly * ct,
          saturn.worldPos.z + lz
        );
        it.group.position.copy(it.worldPos);
        it.group.rotation.set(0, Math.PI / 2 - it.angle, tiltRad, 'ZXY');
      } else if (a === 'enceladus' && enceladus) {
        it.worldPos.copy(enceladus.worldPos);
        it.group.position.copy(it.worldPos);
      } else if (a === 'kuiper_nh') {
        if (!freezeOrbits) it.angle += dt * 0.0018;
        const r = 404 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, 12.0, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0);
        it.group.rotateX(Math.PI * 0.34);
      } else if (a === 'kuiper_arrokoth') {
        if (!freezeOrbits) it.angle += dt * 0.0014;
        const r = 438 * ORBIT_SCALE;
        it.worldPos.set(Math.cos(it.angle) * r, -8.0, Math.sin(it.angle) * r);
        it.group.position.copy(it.worldPos);
      } else if (a === 'outer_oumuamua') {
        // Outbound interstellar visitor diving obliquely well above the ecliptic (y = +22)
        const r = 538 * ORBIT_SCALE;
        const ang = it.angle;
        it.worldPos.set(Math.cos(ang) * r, 22, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.rotation.set(0.38, ang + 0.65, -0.44);
      } else if (a === 'outer_borisov') {
        // Outbound interstellar comet plunging below the ecliptic beyond Sedna (516 * ORBIT_SCALE)
        const r = 558 * ORBIT_SCALE;
        const ang = it.angle;
        it.worldPos.set(Math.cos(ang) * r, -26, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // Coma faces Sun so sweeping CO/cyanide tail streams anti-sunward!
      } else if (a === 'outer_pioneer10') {
        // Deep heliosphere opposite hemisphere from Borisov (558) and between Borisov & Voyagers (590/608)
        const r = 572 * ORBIT_SCALE;
        const ang = it.angle;
        it.worldPos.set(Math.cos(ang) * r, 28, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // Classic white parabolic dish pointed faithfully back toward Earth/Sun!
      } else if (a === 'outer_v1') {
        // Outer heliosphere north-northeast trajectory beyond Borisov (558) and inside Planet Nine (636)
        const r = 608 * ORBIT_SCALE;
        const ang = -0.48;
        it.worldPos.set(Math.cos(ang) * r, 26, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0); // High-gain dish pointed faithfully back toward Earth/Sun!
      } else if (a === 'outer_v2') {
        // Outer heliosphere southern Grand Tour trajectory beyond Pioneer 10 (572)
        const r = 590 * ORBIT_SCALE;
        const ang = -2.18;
        it.worldPos.set(Math.cos(ang) * r, -20, Math.sin(ang) * r);
        it.group.position.copy(it.worldPos);
        it.group.lookAt(0, 0, 0);
      }
      // EVE rule: a signature stays invisible until D-Scan resolves it, so the
      // sky is never cluttered with props the pilot hasn't earned yet.
      it.group.visible = this.isDiscovered(it.id);
      if (it.group.visible && it.model?.userData?.anim) it.model.userData.anim(t);
    }

    // Expanding 3D holographic D-Scan radar wave scaled for expanded ORBIT_SCALE = 11.0 system
    if (this.pulse.active) {
      this.pulse.t += dt;
      const u = clamp(this.pulse.t / this.pulse.dur, 0, 1);
      const orbitScale = (typeof ORBIT_SCALE === 'number' && ORBIT_SCALE > 0) ? ORBIT_SCALE : 11.0;
      const maxPulseR = Math.max(350, 145 * orbitScale);
      const radius = 4.0 + Math.pow(u, 1.48) * maxPulseR;
      this.pulseGroup.position.copy(this.pulse.origin);
      this.pulseDisc.scale.setScalar(radius);
      this.pulseDome.scale.setScalar(radius);
      this.pulseDiscMat.uniforms.uProg.value = u;
      this.pulseDomeMat.uniforms.uProg.value = u;
      if (u >= 1) {
        this.pulse.active = false;
        this.pulseGroup.visible = false;
      }
    }
  }

  // Trigger Directional Scanner pulse from shipPos. Returns newly discovered items!
  triggerDScan(shipPos) {
    if (this.cooldown > 0) return { ready: false, newly: [], allPinged: [] };
    const cdMul = (typeof window !== 'undefined' && window.RPGProgression?.tuning?.().dscanCdMul) || 1;
    this.cooldown = Math.max(0.8, 2.4 * cdMul);
    this.pulse.active = true;
    this.pulse.t = 0;
    this.pulse.origin.copy(shipPos);
    this.pulseGroup.position.copy(shipPos);
    this.pulseGroup.visible = true;

    SAVE.discoveredSigs = SAVE.discoveredSigs || {};
    const newly = [];
    const unresolved = this.items
      .filter(it => !this.isDiscovered(it.id))
      .map(it => ({ it, d: it.worldPos.distanceTo(shipPos) }))
      .sort((a, b) => a.d - b.d);

    // Detect everything within expanded D-Scan sweep AND lock deep-space
    // triangulation bearings on at least the closest 8 unresolved signatures so
    // ~3–4 pulses reveal all 32 signatures cleanly across ORBIT_SCALE = 11.0.
    const orbitScale = (typeof ORBIT_SCALE === 'number' && ORBIT_SCALE > 0) ? ORBIT_SCALE : 11.0;
    const sweepR = Math.max(420, 160 * orbitScale);
    let lockedCount = 0;
    for (const entry of unresolved) {
      if (entry.d <= sweepR || lockedCount < 8) {
        SAVE.discoveredSigs[entry.it.id] = Date.now();
        entry.it.justPinged = 4.5;
        newly.push(entry.it);
        lockedCount++;
      }
    }
    // Also refresh visual ping ring on already-discovered nearby signatures
    const allPinged = [];
    for (const it of this.items) {
      if (this.isDiscovered(it.id)) {
        it.justPinged = Math.max(it.justPinged, 2.8);
        allPinged.push(it);
      }
    }
    if (newly.length) persistSave();
    return { ready: true, newly, allPinged };
  }

  findInScanRange(shipPos, preferId = null) {
    if (preferId) {
      const p = this.get(preferId);
      if (p && shipPos.distanceTo(p.worldPos) <= p.def.scanRange) return p;
    }
    let best = null, bestD = Infinity;
    for (const it of this.items) {
      const d = shipPos.distanceTo(it.worldPos);
      if (d <= it.def.scanRange && d < bestD) { bestD = d; best = it; }
    }
    return best;
  }

  beginScan(item) {
    if (!item || this.scanState) return false;
    this.scanState = { item, t: 0, dur: 1.15 * gearTuning().scopeHold };
    return true;
  }

  cancelScan() { this.scanState = null; }

  updateScan(dt, shipPos) {
    if (!this.scanState) return null;
    const { item, dur } = this.scanState;
    if (shipPos.distanceTo(item.worldPos) > item.def.scanRange * 1.45) {
      this.scanState = null;
      return { event: 'lost', item };
    }
    this.scanState.t += dt;
    if (this.scanState.t >= dur) {
      this.scanState = null;
      SAVE.discoveredSigs = SAVE.discoveredSigs || {};
      SAVE.scannedSigs = SAVE.scannedSigs || {};
      SAVE.discoveredSigs[item.id] = SAVE.discoveredSigs[item.id] || Date.now();
      const isNew = !SAVE.scannedSigs[item.id];
      if (isNew) {
        SAVE.scannedSigs[item.id] = Date.now();
        persistSave();
      }
      return { event: 'done', item, isNew };
    }
    return { event: 'progress', item, progress: clamp(this.scanState.t / dur, 0, 1) };
  }
}
