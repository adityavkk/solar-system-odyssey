// ============================================================================
// 20-v6-surface-outpost.js — v6.0 Modular Planetary Surface Outpost Builder
//   4 persistent iconic modules built from shared GEO primitives + sciFiMat:
//     • hab        (25 ◆) — Geodesic Hab Dome + warm lit interior + red beacon
//     • solar      (15 ◆) — Dual-wing Sun-tracking Photovoltaic Solar Array
//     • greenhouse (30 ◆) — Arched Bio Dome with lush emerald hydroponics
//     • dish       (20 ◆) — Deep-Space Parabolic Dish on truss tower + cyan beacon
//   Persists per-world in SAVE.outposts[bodyId] = [{ kind, x, z, yaw }, ...].
//   Attached inside surface.worldGroup so surface.exit() leaves dGeo: 0, dTex: 0!
// ============================================================================

const OUTPOST_GEO_DOME = markShared(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52));
const OUTPOST_GEO_ARCH = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true, -Math.PI * 0.5, Math.PI);
  g.rotateX(-Math.PI / 2); // open-ended vault arches upward (+Y), length spans along Z
  return markShared(g);
})();
const OUTPOST_GEO_DISH = markShared(new THREE.LatheGeometry([
  new THREE.Vector2(0.01, 0.00),
  new THREE.Vector2(0.32, 0.05),
  new THREE.Vector2(0.68, 0.18),
  new THREE.Vector2(0.95, 0.38),
  new THREE.Vector2(1.05, 0.48),
  new THREE.Vector2(0.99, 0.50),
  new THREE.Vector2(0.64, 0.21),
  new THREE.Vector2(0.01, 0.04)
], 24));

const OUTPOST_MODULES = [
  {
    kind: 'hab', name: 'Hab Dome', short: 'Hab Dome', icon: '⌂', cost: 25, radius: 2.35, accent: 0xffb84d,
    perk: 'Base Pin',
    benefit: 'Persistent planetary base · Pins base on Star Chart (1st dome FREE)'
  },
  {
    kind: 'solar', name: 'Solar Array', short: 'Solar', icon: '☀', cost: 15, radius: 1.55, accent: 0x60a5fa,
    perk: '+5◆ / 45s',
    benefit: 'Generates +5 ◆ research crystals every 45s (up to +40 ◆ per claim)'
  },
  {
    kind: 'greenhouse', name: 'Bio Greenhouse', short: 'Bio Dome', icon: '🌿', cost: 30, radius: 2.25, accent: 0x4ade80,
    perk: '+10◆ Botany',
    benefit: 'Unlocks world space-agriculture note & +10 ◆ botany discovery bonus'
  },
  {
    kind: 'dish', name: 'Comms Dish', short: 'Comms Dish', icon: '📡', cost: 20, radius: 1.65, accent: 0x38f2ff,
    perk: '+25% Radar',
    benefit: 'Boosts landmark & space D-Scan sensor reach (+25% each, up to 2.0×)'
  }
];

const OUTPOST_BOTANY_NOTES = {
  mars: 'Martian botany: washed perchlorate-free regolith + LED hydroponics grow dwarf wheat, lettuce & potatoes in 0.38g!',
  moon: 'Lunar botany: Artemis-style aeroponic towers recycle 98% of water inside shielded regolith domes during 14-day lunar nights.',
  europa: 'Europan botany: full-spectrum grow-LEDs replace faint 3.7% sunlight, turning melted glacial water into closed-loop algae & greens.',
  titan: 'Titan botany: heated pressurized vaults use water-ice cobbles melted into nutrient mist beneath nitrogen-rich domes.',
  venus: 'Venusian botany: UV-filtered sulfuric-proof canopies harvest abundant solar flux for rapid spirulina & cherry tomato yields.',
  mercury: 'Mercurian botany: reflective sunshades tame 7× Earth sunlight while thermal radiators keep leafy crops at a steady 22 °C.',
  ceres: 'Ceres botany: briny subsurface water ice purified through reverse osmosis feeds ultra-compact micro-greens in 0.03g.',
  pluto: 'Pluto botany: nuclear-warmed red/blue LED chambers turn thawed water-ice bedrock into fresh spinach 40 AU from the Sun!',
  earth: 'Earth field botany: closed-loop orbital agriculture testbed perfecting zero-waste hydroponics for deep-space crews.',
  enceladus: 'Enceladus botany: plume-harvested mineral water rich in silica and salts fuels thriving hydroponic herb beds.',
  triton: 'Triton botany: insulated geothermal-style cryo-domes nurture frost-hardy kelp and dwarf greens at the edge of Neptune.',
  io: 'Ionian botany: radiation-hardened basalt shielding protects fast-cycling hydroponic radish & soy crops near Jupiter.',
  ganymede: 'Ganymede botany: intrinsic magnetic shielding helps protect seed genetics inside deep-space orbital greenhouses.',
  callisto: 'Callisto botany: low-radiation outer Jovian haven — ideal for long-term seed vaults and fresh crew salad bars!'
};

const OUTPOST_MOD_MAP = Object.fromEntries(OUTPOST_MODULES.map(m => [m.kind, m]));

const SurfaceOutpost = {
  MAX_PER_WORLD: 8,
  PLACE_DIST: 8.5,
  SOLAR_INTERVAL_SEC: 45,
  SOLAR_STEP_CRYSTALS: 5,
  SOLAR_CLAIM_CAP: 40,
  BOTANY_BONUS: 10,
  MODULES: OUTPOST_MODULES,

  selected: 'hab',
  barOpen: false,
  _surface: null,
  _bodyId: null,
  _group: null,
  _entries: [],     // [{ rec, root, anim, popT }]
  _preview: null,   // { grp, ring, disc, ringMat, discMat }
  _barEl: null,
  _statusMsg: '',
  _statusT: 0,
  _lastUpdateT: -1,
  _yieldCheckT: 0,

  totalPlacedOutposts() {
    if (typeof SAVE === 'undefined' || !SAVE || !SAVE.outposts) return 0;
    let total = 0;
    for (const arr of Object.values(SAVE.outposts)) {
      if (Array.isArray(arr)) total += arr.length;
    }
    return total;
  },

  countByKind(kind) {
    if (typeof SAVE === 'undefined' || !SAVE || !SAVE.outposts) return 0;
    let total = 0;
    for (const arr of Object.values(SAVE.outposts)) {
      if (!Array.isArray(arr)) continue;
      for (const rec of arr) if (rec && rec.kind === kind) total++;
    }
    return total;
  },

  hasOutpostOn(bodyId) {
    return !!(typeof SAVE !== 'undefined' && SAVE?.outposts?.[bodyId]?.length > 0);
  },

  getModuleCost(kind) {
    const mod = OUTPOST_MOD_MAP[kind];
    if (!mod) return 0;
    // F14: First Hab Dome is completely FREE (0 ◆) so new players never go broke placing their 1st base!
    if (kind === 'hab' && this.totalPlacedOutposts() === 0) return 0;
    return mod.cost;
  },

  sensorBoost() {
    const dishes = this.countByKind('dish');
    return Math.min(2.0, 1 + 0.25 * dishes);
  },

  pendingSolarYield() {
    if (typeof SAVE === 'undefined' || !SAVE) return 0;
    const solarCount = this.countByKind('solar');
    if (solarCount <= 0) return 0;
    if (!SAVE.outpostYieldAt) {
      SAVE.outpostYieldAt = Date.now();
      return 0;
    }
    const elapsedSec = Math.max(0, (Date.now() - SAVE.outpostYieldAt) / 1000);
    const ticks = Math.floor(elapsedSec / this.SOLAR_INTERVAL_SEC);
    if (ticks <= 0) return 0;
    const cap = (typeof window !== 'undefined' && window.RPGProgression?.tuning?.().outpostSolarCap) || this.SOLAR_CLAIM_CAP;
    return Math.min(cap, ticks * this.SOLAR_STEP_CRYSTALS * Math.min(solarCount, 4));
  },

  claimSolarYield(quiet = false) {
    const amt = this.pendingSolarYield();
    if (amt <= 0 || typeof SAVE === 'undefined' || !SAVE) return 0;
    SAVE.crystals = (SAVE.crystals || 0) + amt;
    SAVE.outpostYieldAt = Date.now();
    if (typeof persistSave === 'function') persistSave();
    if (typeof updateHudReadouts === 'function') updateHudReadouts();
    audio?.crystal?.(true);
    if (!quiet && typeof showBanner === 'function') {
      showBanner(`☀ <b>Solar Outpost Yield</b> · Collected <b>+${amt} ◆</b> research crystals!`, 3.0);
    } else if (this.barOpen) {
      this._flashStatus(`☀ Solar Array generated +${amt} ◆!`);
    }
    if (this.barOpen) this._renderBar();
    return amt;
  },

  _heightOf(surface, x, z) {
    if (!surface) return 0;
    if (typeof surface.heightAt === 'function') return surface.heightAt(x, z);
    if (typeof surface.getHeight === 'function') return surface.getHeight(x, z);
    return 0;
  },

  _listFor(bodyId) {
    if (typeof SAVE === 'undefined' || !SAVE) return [];
    SAVE.outposts = SAVE.outposts || {};
    if (!Array.isArray(SAVE.outposts[bodyId])) SAVE.outposts[bodyId] = [];
    return SAVE.outposts[bodyId];
  },

  _addStrut(parent, mat, pA, pB, r = 0.042) {
    const a = new THREE.Vector3(pA[0], pA[1], pA[2]);
    const b = new THREE.Vector3(pB[0], pB[1], pB[2]);
    const diff = b.clone().sub(a);
    const len = diff.length();
    if (len < 0.001) return null;
    const m = new THREE.Mesh(GEO.cyl, mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
    m.scale.set(r, len, r);
    parent.add(m);
    return m;
  },

  _makeBeacon(parent, pos, colorHex, phase = 0, radius = 0.11) {
    const bulbMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const bulb = addPart(parent, GEO.sphereLo, bulbMat, pos, { scale: radius });
    const haloMat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.48,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const halo = addPart(parent, GEO.sphereLo, haloMat, pos, { scale: radius * 2.6 });
    return { bulb, halo, haloMat, baseScale: radius * 2.6, phase };
  },

  _buildModuleMesh(kind, seedPhase = 0) {
    const root = new THREE.Group();
    const anim = { kind, beacons: [], solarHead: null, dishYaw: null, dishPitch: null, growGlow: null, phase: seedPhase };

    const ceramicM = sciFiMat(0xeef4fc, { roughness: 0.24, metalness: 0.30, rimColor: 0x9edbff, rimStrength: 0.34, env: 0.45 });
    const hullSoftM = sciFiMat(0xc5d2e3, { roughness: 0.34, metalness: 0.42, rimStrength: 0.22, env: 0.32 });
    const darkBaseM = sciFiMat(0x273245, { roughness: 0.44, metalness: 0.72, rimColor: 0x6ea8d8, rimStrength: 0.24, env: 0.38 });
    const steelM = sciFiMat(0x7d8fa8, { roughness: 0.26, metalness: 0.82, env: 0.65 });
    const goldTrimM = sciFiMat(0xf4c44e, { roughness: 0.22, metalness: 0.86, emissive: 0x6b4506, emissiveIntensity: 0.24, env: 0.75 });

    if (kind === 'hab') {
      // 1) Grounded circular foundation plinth (extends -0.45m below y=0 for clean hillside seating)
      addPart(root, GEO.cyl, darkBaseM, [0, -0.10, 0], { scale: [2.36, 0.70, 2.36] });
      addPart(root, GEO.cyl, hullSoftM, [0, 0.26, 0], { scale: [2.22, 0.16, 2.22] });
      addPart(root, GEO.torusThin, ceramicM, [0, 0.35, 0], { scale: 2.18, rot: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(root, GEO.box, steelM, [Math.cos(a) * 2.24, 0.08, Math.sin(a) * 2.24], {
          scale: [0.34, 0.42, 0.26], rot: [0, -a, 0]
        });
      }

      // 2) Warm amber-lit pressurized interior core & habitat windows
      const warmCoreM = sciFiMat(0xffc978, {
        roughness: 0.3, metalness: 0.08, emissive: 0xff9f38, emissiveIntensity: 0.92,
        rimColor: 0xffe4a8, rimStrength: 0.45
      });
      const deckFloorM = sciFiMat(0x475569, { roughness: 0.55, metalness: 0.35 });
      addPart(root, GEO.cyl, deckFloorM, [0, 0.40, 0], { scale: [1.96, 0.12, 1.96] });
      addPart(root, GEO.cyl, warmCoreM, [0, 0.96, 0], { scale: [0.76, 1.05, 0.76] });
      addPart(root, GEO.cyl, hullSoftM, [0, 1.48, 0], { scale: [0.84, 0.12, 0.84] });
      const winGlowM = new THREE.MeshBasicMaterial({ color: 0xffd584 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        addPart(root, GEO.box, winGlowM, [Math.cos(a) * 0.79, 0.98, Math.sin(a) * 0.79], {
          scale: [0.06, 0.42, 0.32], rot: [0, -a, 0]
        });
      }
      // Interior console desks around core
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.8;
        addPart(root, GEO.box, darkBaseM, [Math.cos(a) * 1.32, 0.62, Math.sin(a) * 1.32], {
          scale: [0.46, 0.34, 0.28], rot: [0, -a + Math.PI / 2, 0]
        });
      }

      // 3) Translucent pressurized geodesic dome + meridian ribs
      const domeGlassM = sciFiMat(0xbbe8ff, {
        roughness: 0.09, metalness: 0.22, opacity: 0.38, transparent: true,
        side: THREE.DoubleSide, rimColor: 0x8ef2ff, rimStrength: 0.85, env: 0.72
      });
      addPart(root, OUTPOST_GEO_DOME, domeGlassM, [0, 0.34, 0], { scale: [2.12, 2.02, 2.12] });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI;
        const rib = addPart(root, OUTPOST_GEO_ARCH, ceramicM, [0, 0.34, 0], {
          scale: [2.15, 2.05, 0.08], rot: [0, a, 0]
        });
        rib.renderOrder = 1;
      }
      addPart(root, GEO.torusThin, steelM, [0, 1.35, 0], { scale: 1.84, rot: [Math.PI / 2, 0, 0] });
      addPart(root, GEO.cyl, ceramicM, [0, 2.34, 0], { scale: [0.34, 0.12, 0.34] });

      // 4) Metallic forward airlock vestibule (+Z) + emerald status bar
      const airlock = new THREE.Group();
      airlock.position.set(0, 0.84, 2.08);
      addPart(airlock, GEO.box, ceramicM, [0, 0.04, 0], { scale: [1.14, 1.18, 1.16] });
      addPart(airlock, GEO.box, darkBaseM, [0, 0.02, 0.54], { scale: [0.84, 0.98, 0.14] });
      addPart(airlock, GEO.box, steelM, [0, 0.02, 0.59], { scale: [0.64, 0.82, 0.06] });
      addPart(airlock, GEO.box, new THREE.MeshBasicMaterial({ color: 0x34f5a4 }), [0, 0.56, 0.60], { scale: [0.46, 0.06, 0.05] });
      addPart(airlock, GEO.box, darkBaseM, [0, -0.62, 0.68], { scale: [0.96, 0.22, 0.44] });
      root.add(airlock);

      // 5) Roof telemetry mast + blinking red roof beacon
      addPart(root, GEO.cyl, steelM, [0, 2.68, 0], { scale: [0.05, 0.68, 0.05] });
      anim.beacons.push(this._makeBeacon(root, [0, 3.06, 0], 0xff3b4e, seedPhase, 0.12));

    } else if (kind === 'solar') {
      // 1) Heavy grounded base pad + safety ring + power status LED
      addPart(root, GEO.cyl, darkBaseM, [0, -0.14, 0], { scale: [1.18, 0.68, 1.18] });
      addPart(root, GEO.cyl, hullSoftM, [0, 0.24, 0], { scale: [0.86, 0.16, 0.86] });
      addPart(root, GEO.torusThin, goldTrimM, [0, 0.24, 0], { scale: 1.06, rot: [Math.PI / 2, 0, 0] });
      addPart(root, GEO.box, darkBaseM, [0.42, 0.48, 0.42], { scale: [0.40, 0.46, 0.32] });
      anim.beacons.push(this._makeBeacon(root, [0.42, 0.64, 0.59], 0x38f2a4, seedPhase, 0.055));

      // 2) Sleek white ceramic mast
      addPart(root, GEO.cyl, ceramicM, [0, 1.48, 0], { scale: [0.16, 2.48, 0.16] });
      addPart(root, GEO.cyl, steelM, [0, 2.66, 0], { scale: [0.24, 0.24, 0.24] });

      // 3) Motorized sun-tracking dual photovoltaic wing head
      const head = new THREE.Group();
      head.position.set(0, 2.78, 0);
      addPart(head, GEO.box, darkBaseM, [0, 0, 0], { scale: [0.52, 0.32, 0.44] });
      addPart(head, GEO.cyl, steelM, [0, 0, 0], { scale: [0.08, 4.85, 0.08], rot: [0, 0, Math.PI / 2] });

      const pvCellM = sciFiMat(0x1646b2, {
        roughness: 0.12, metalness: 0.88, emissive: 0x0b2c78, emissiveIntensity: 0.46,
        rimColor: 0x6ee7ff, rimStrength: 0.58, env: 0.92
      });
      const pvBackM = sciFiMat(0x2e3b52, { roughness: 0.42, metalness: 0.65 });

      const wingPivot = new THREE.Group();
      wingPivot.rotation.x = -0.38; // angled cleanly toward sky/sun
      for (const s of [-1, 1]) {
        const wx = s * 1.44;
        // Aluminum frame + metallic-blue photovoltaic sheet + rear backing + golden busbars
        addPart(wingPivot, GEO.box, ceramicM, [wx, 0, 0], { scale: [2.16, 0.06, 1.42] });
        addPart(wingPivot, GEO.box, pvCellM, [wx, 0.025, 0], { scale: [2.04, 0.036, 1.30] });
        addPart(wingPivot, GEO.box, pvBackM, [wx, -0.024, 0], { scale: [1.96, 0.026, 1.24] });
        // Crisp photovoltaic busbar dividers
        addPart(wingPivot, GEO.box, goldTrimM, [wx, 0.048, 0], { scale: [2.04, 0.012, 0.045] });
        for (const dx of [-0.66, 0, 0.66]) {
          addPart(wingPivot, GEO.box, steelM, [wx + dx, 0.046, 0], { scale: [0.03, 0.012, 1.30] });
        }
      }
      head.add(wingPivot);
      root.add(head);
      anim.solarHead = head;
      anim.solarWings = wingPivot;

    } else if (kind === 'greenhouse') {
      // 1) Grounded rectangular foundation deck & twin ceramic end bulkheads
      addPart(root, GEO.box, darkBaseM, [0, -0.14, 0], { scale: [3.26, 0.64, 4.34] });
      addPart(root, GEO.box, hullSoftM, [0, 0.22, 0], { scale: [3.10, 0.14, 4.18] });
      for (const sz of [-1.92, 1.92]) {
        // Stepped armored end-cap bulkheads fitted flush inside the elliptical vault curve
        addPart(root, GEO.box, ceramicM, [0, 0.54, sz], { scale: [2.72, 0.52, 0.20] });
        addPart(root, GEO.box, ceramicM, [0, 1.06, sz], { scale: [2.20, 0.56, 0.20] });
        addPart(root, GEO.box, hullSoftM, [0, 1.56, sz], { scale: [1.40, 0.44, 0.20] });
      }
      // Front service airlock door
      addPart(root, GEO.box, darkBaseM, [0, 0.82, 2.12], { scale: [0.92, 1.04, 0.18] });
      addPart(root, GEO.box, steelM, [0, 0.82, 2.20], { scale: [0.72, 0.86, 0.06] });
      addPart(root, GEO.box, new THREE.MeshBasicMaterial({ color: 0x4ade80 }), [0, 1.38, 2.18], { scale: [0.52, 0.06, 0.05] });

      // 2) Twin elevated hydroponic planter troughs + lush emerald plant rows!
      const soilM = sciFiMat(0x3a281d, { roughness: 0.9, metalness: 0.02 });
      const leafEmerald = sciFiMat(0x22c55e, { roughness: 0.52, metalness: 0.05, emissive: 0x15803d, emissiveIntensity: 0.42, rimColor: 0x86efac, rimStrength: 0.45 });
      const leafLime = sciFiMat(0x4ade80, { roughness: 0.46, metalness: 0.05, emissive: 0x16a34a, emissiveIntensity: 0.48, rimColor: 0xd9f99d, rimStrength: 0.50 });
      const leafDeep = sciFiMat(0x15803d, { roughness: 0.58, metalness: 0.04, emissive: 0x14532d, emissiveIntensity: 0.34 });

      for (const sx of [-0.76, 0.76]) {
        addPart(root, GEO.box, ceramicM, [sx, 0.48, 0], { scale: [0.88, 0.38, 3.36] });
        addPart(root, GEO.box, soilM, [sx, 0.67, 0], { scale: [0.76, 0.06, 3.22] });
        for (let r = 0; r < 6; r++) {
          const rz = -1.32 + r * 0.52;
          const mA = r % 2 === 0 ? leafEmerald : leafLime;
          const mB = r % 2 === 0 ? leafDeep : leafEmerald;
          addPart(root, GEO.sphereLo, mA, [sx - 0.14, 0.92, rz], { scale: [0.28, 0.30, 0.26] });
          addPart(root, GEO.octa, mB, [sx + 0.14, 0.96, rz + 0.08], { scale: [0.24, 0.32, 0.24], rot: [0.2, r * 0.9, 0.15] });
          addPart(root, GEO.sphereLo, leafLime, [sx, 1.08, rz - 0.04], { scale: [0.20, 0.22, 0.20] });
        }
      }

      // 3) Warm purple-white overhead hydroponic grow-light strip
      const growStripMat = new THREE.MeshBasicMaterial({ color: 0xf4d0ff });
      addPart(root, GEO.box, growStripMat, [0, 1.82, 0], { scale: [0.36, 0.07, 3.34] });
      const growHaloMat = new THREE.MeshBasicMaterial({
        color: 0xd980ff, transparent: true, opacity: 0.26,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });
      const growHalo = addPart(root, GEO.box, growHaloMat, [0, 1.62, 0], { scale: [1.55, 0.44, 3.30] });
      anim.growGlow = { mesh: growHalo, mat: growHaloMat, phase: seedPhase };

      // 4) Arched translucent capsule greenhouse shell + 4 sleek white hoop ribs
      const bioGlassM = sciFiMat(0xd6f6ff, {
        roughness: 0.08, metalness: 0.14, opacity: 0.34, transparent: true,
        side: THREE.DoubleSide, rimColor: 0xbef6ff, rimStrength: 0.72, env: 0.65
      });
      addPart(root, OUTPOST_GEO_ARCH, bioGlassM, [0, 0.28, 0], { scale: [1.46, 1.78, 3.82] });
      for (const rz of [-1.52, -0.52, 0.52, 1.52]) {
        addPart(root, OUTPOST_GEO_ARCH, ceramicM, [0, 0.28, rz], { scale: [1.50, 1.82, 0.09] });
      }

    } else if (kind === 'dish') {
      // 1) Grounded base pad + telemetry equipment rack
      addPart(root, GEO.cyl, darkBaseM, [0, -0.14, 0], { scale: [1.46, 0.68, 1.46] });
      addPart(root, GEO.cyl, hullSoftM, [0, 0.24, 0], { scale: [1.26, 0.14, 1.26] });
      addPart(root, GEO.box, darkBaseM, [0.58, 0.58, 0.58], { scale: [0.52, 0.60, 0.36], rot: [0, 0.78, 0] });
      addPart(root, GEO.box, new THREE.MeshBasicMaterial({ color: 0x38f2ff }), [0.72, 0.72, 0.72], { scale: [0.30, 0.06, 0.04], rot: [0, 0.78, 0] });

      // 2) Crisp 4-leg open truss tower using shared GEO.cyl struts
      const botR = 0.88, topR = 0.38, hMid = 1.48, hTop = 2.68;
      const bPts = [], mPts = [], tPts = [];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const c = Math.cos(a), s = Math.sin(a);
        bPts.push([c * botR, 0.26, s * botR]);
        mPts.push([c * lerp(botR, topR, 0.5), hMid, s * lerp(botR, topR, 0.5)]);
        tPts.push([c * topR, hTop, s * topR]);
      }
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        this._addStrut(root, ceramicM, bPts[i], tPts[i], 0.065);
        this._addStrut(root, steelM, mPts[i], mPts[j], 0.042);
        this._addStrut(root, steelM, tPts[i], tPts[j], 0.045);
        // X-bracing diagonals on lower & upper truss bays
        this._addStrut(root, steelM, bPts[i], mPts[j], 0.032);
        this._addStrut(root, steelM, mPts[i], tPts[j], 0.030);
      }
      addPart(root, GEO.cyl, darkBaseM, [0, hTop + 0.12, 0], { scale: [0.46, 0.24, 0.46] });

      // 3) Azimuth swivel turret + sweeping parabolic white high-gain antenna dish
      const dishYaw = new THREE.Group();
      dishYaw.position.set(0, hTop + 0.34, 0);
      addPart(dishYaw, GEO.cyl, steelM, [0, 0.14, 0], { scale: [0.28, 0.32, 0.28] });

      const dishPitch = new THREE.Group();
      dishPitch.position.set(0, 0.34, 0);
      dishPitch.rotation.x = 0.62; // tilted skyward toward deep space
      // Parabolic dish bowl + structural backing hub
      addPart(dishPitch, OUTPOST_GEO_DISH, ceramicM, [0, 0, 0], { scale: [1.58, 1.48, 1.58] });
      addPart(dishPitch, GEO.torusThin, steelM, [0, 0.72, 0], { scale: 1.62, rot: [Math.PI / 2, 0, 0] });
      addPart(dishPitch, GEO.cyl, darkBaseM, [0, -0.10, 0], { scale: [0.44, 0.26, 0.44] });
      // Tripod feed-horn struts + central receiver sub-reflector + cyan telemetry beacon
      const feedY = 1.24;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        this._addStrut(dishPitch, steelM, [Math.cos(a) * 1.12, 0.32, Math.sin(a) * 1.12], [0, feedY, 0], 0.032);
      }
      addPart(dishPitch, GEO.cone, steelM, [0, feedY - 0.10, 0], { scale: [0.18, 0.26, 0.18], rot: [Math.PI, 0, 0] });
      anim.beacons.push(this._makeBeacon(dishPitch, [0, feedY + 0.12, 0], 0x38f2ff, seedPhase, 0.11));

      dishYaw.add(dishPitch);
      root.add(dishYaw);
      anim.dishYaw = dishYaw;
      anim.dishPitch = dishPitch;
    }

    return { root, anim };
  },

  _ensurePreview(surface) {
    if (!this._group) return null;
    if (this._preview && this._preview.grp.parent === this._group) return this._preview;
    const grp = new THREE.Group();
    grp.visible = false;
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x6ee7ff, transparent: true, opacity: 0.86,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const discMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.18,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const ring = addPart(grp, GEO.torusThin, ringMat, [0, 0.06, 0], { scale: 2.1, rot: [Math.PI / 2, 0, 0] });
    const disc = addPart(grp, GEO.disc, discMat, [0, 0.04, 0], { scale: 2.0, rot: [-Math.PI / 2, 0, 0] });
    addPart(grp, GEO.disc, ringMat, [0, 0.08, 0], { scale: 0.22, rot: [-Math.PI / 2, 0, 0] });
    this._group.add(grp);
    this._preview = { grp, ring, disc, ringMat, discMat };
    return this._preview;
  },

  _spawnEntry(surface, rec, popIn = false) {
    if (!this._group || !rec) return null;
    const seedPhase = (this._entries.length * 1.37) + (rec.x * 0.13);
    const { root, anim } = this._buildModuleMesh(rec.kind, seedPhase);
    const y = this._heightOf(surface, rec.x, rec.z);
    root.position.set(rec.x, y, rec.z);
    root.rotation.y = rec.yaw || 0;
    if (popIn) root.scale.setScalar(0.08);
    this._group.add(root);
    const entry = { rec, root, anim, popT: popIn ? 0 : 1 };
    this._entries.push(entry);
    return entry;
  },

  syncForSurface(surface) {
    if (!surface || !surface.worldGroup || !surface.bodyId) return;
    // Idempotent: if already synced to the same worldGroup & bodyId, clean and resync without leaks
    if (this._group && this._group.parent === surface.worldGroup) {
      surface.worldGroup.remove(this._group);
      disposeTree(this._group);
    }
    this._surface = surface;
    this._bodyId = surface.bodyId;
    this._entries = [];
    this._preview = null;
    this._lastUpdateT = -1;

    const grp = new THREE.Group();
    grp.name = 'v6_surface_outpost';
    surface.worldGroup.add(grp);
    this._group = grp;

    const saved = this._listFor(surface.bodyId);
    for (const rec of saved) {
      if (OUTPOST_MOD_MAP[rec.kind]) this._spawnEntry(surface, rec, false);
    }
    this._ensurePreview(surface);
    // Cleanly credit any passive Solar Array yield accumulated since last visit (capped at +40 ◆)
    if (this.countByKind('solar') > 0) {
      if (!SAVE.outpostYieldAt) SAVE.outpostYieldAt = Date.now();
      else this.claimSolarYield(false);
    }
    if (this.barOpen) this._renderBar();
  },

  onSurfaceExit() {
    this.hideBar();
    // surface.exit() disposes surface.worldGroup cleanly; clear references to avoid stale pointers
    this._group = null;
    this._preview = null;
    this._entries = [];
    this._surface = null;
    this._bodyId = null;
    this._lastUpdateT = -1;
  },

  _isSpotBlocked(surface, x, z, modR) {
    const feats = surface?.spec?.features;
    if (Array.isArray(feats)) {
      for (let i = 0; i < feats.length; i++) {
        const f = feats[i];
        if (!f || typeof f.x !== 'number' || typeof f.z !== 'number') continue;
        const d = Math.hypot(x - f.x, z - f.z);
        if (f.kind === 'lake') {
          const ang = Math.atan2(z - f.z, x - f.x);
          const rMod = typeof surface._lakeShapeMod === 'function' ? surface._lakeShapeMod(f, ang) : 1.0;
          const clearR = (f.r || 12) * rMod + modR + 1.2;
          if (d < clearR) return true;
        } else {
          const clearR = Math.max(f.ringR || 4.5, 4.0) + modR;
          if (d < clearR) return true;
        }
      }
    }
    if (surface?.shipPos && Math.hypot(x - surface.shipPos.x, z - surface.shipPos.z) < 4.8 + modR) return true;
    if (surface?.basePos && Math.hypot(x - surface.basePos.x, z - surface.basePos.z) < 4.8 + modR) return true;
    for (let i = 0; i < this._entries.length; i++) {
      const rec = this._entries[i]?.rec;
      if (!rec) continue;
      const otherR = OUTPOST_MOD_MAP[rec.kind]?.radius || 2.0;
      if (Math.hypot(x - rec.x, z - rec.z) < otherR + modR + 0.8) return true;
    }
    return false;
  },

  _getPlacementSpot(surface) {
    const px = surface?.pos?.x || 0;
    const pz = surface?.pos?.z || 0;
    // Place cleanly 8.5 m ahead along camera facing (or astronaut yaw fallback) so the dome
    // materializes in front of the astronaut instead of encapsulating them!
    const dirYaw = typeof surface?.camYaw === 'number'
      ? (surface.camYaw + Math.PI)
      : (surface?.yaw ?? Math.PI);
    const mod = OUTPOST_MOD_MAP[this.selected] || OUTPOST_MODULES[0];
    const modR = mod.radius || 2.35;
    const isCloud = surface?.spec?.mode === 'clouddeck';
    const checkDeck = (x, z) => !isCloud || typeof surface?._onDeck !== 'function' || surface._onDeck(x, z);

    const offsets = [0, 0.35, -0.35, 0.72, -0.72, 1.15, -1.15, 1.65, -1.65, Math.PI];
    const dists = isCloud ? [this.PLACE_DIST, 6.2] : [this.PLACE_DIST, 11.0];
    const minFromPlayer = Math.max(5.2, modR + 2.6);

    let best = null;
    for (let di = 0; di < dists.length && !best; di++) {
      const dist = dists[di];
      for (let oi = 0; oi < offsets.length; oi++) {
        const a = dirYaw + offsets[oi];
        const cx = clamp(px + Math.sin(a) * dist, -112, 112);
        const cz = clamp(pz + Math.cos(a) * dist, -112, 112);
        if (Math.hypot(cx - px, cz - pz) < minFromPlayer) continue;
        if (!checkDeck(cx, cz)) continue;
        if (this._isSpotBlocked(surface, cx, cz, modR)) continue;
        best = { x: cx, z: cz, onDeck: true };
        break;
      }
    }

    if (!best) {
      let cx = clamp(px + Math.sin(dirYaw) * this.PLACE_DIST, -112, 112);
      let cz = clamp(pz + Math.cos(dirYaw) * this.PLACE_DIST, -112, 112);
      // If clamped at world edge too close to astronaut, push cleanly inward
      if (Math.hypot(cx - px, cz - pz) < minFromPlayer) {
        cx = clamp(px - Math.sin(dirYaw) * this.PLACE_DIST, -112, 112);
        cz = clamp(pz - Math.cos(dirYaw) * this.PLACE_DIST, -112, 112);
      }
      // Push radially outside any lake if needed
      const feats = surface?.spec?.features;
      if (Array.isArray(feats)) {
        for (let i = 0; i < feats.length; i++) {
          const f = feats[i];
          if (!f || f.kind !== 'lake') continue;
          const dx = cx - f.x, dz = cz - f.z;
          const d = Math.hypot(dx, dz);
          const ang = d > 1e-4 ? Math.atan2(dz, dx) : 0;
          const rMod = typeof surface._lakeShapeMod === 'function' ? surface._lakeShapeMod(f, ang) : 1.0;
          const clearR = (f.r || 12) * rMod + modR + 1.2;
          if (d < clearR) {
            const ux = d > 1e-4 ? dx / d : Math.sin(dirYaw);
            const uz = d > 1e-4 ? dz / d : Math.cos(dirYaw);
            cx = clamp(f.x + ux * clearR, -112, 112);
            cz = clamp(f.z + uz * clearR, -112, 112);
          }
        }
      }
      best = { x: cx, z: cz, onDeck: checkDeck(cx, cz) };
    }

    const y = this._heightOf(surface, best.x, best.z);
    const faceYaw = Math.atan2(px - best.x, pz - best.z);
    return { x: best.x, y, z: best.z, yaw: faceYaw, onDeck: best.onDeck };
  },

  selectModule(kind) {
    if (!OUTPOST_MOD_MAP[kind]) return;
    this.selected = kind;
    audio?.tick?.();
    this._renderBar();
  },

  placeSelected(surface = this._surface) {
    if (!surface || !surface.active || !surface.bodyId) return false;
    if (!this._group || this._group.parent !== surface.worldGroup) this.syncForSurface(surface);

    const mod = OUTPOST_MOD_MAP[this.selected] || OUTPOST_MODULES[0];
    const list = this._listFor(surface.bodyId);
    if (list.length >= this.MAX_PER_WORLD) {
      this._flashStatus(`Outpost full (${this.MAX_PER_WORLD}/${this.MAX_PER_WORLD}) · Undo Last to replace`);
      audio?.boop?.();
      return false;
    }

    const spot = this._getPlacementSpot(surface);
    if (!spot.onDeck) {
      this._flashStatus('Step onto the observation deck to build here!');
      audio?.boop?.();
      return false;
    }

    const cost = this.getModuleCost(mod.kind);
    const bal = (typeof SAVE !== 'undefined' && SAVE) ? (SAVE.crystals || 0) : 0;
    if (bal < cost) {
      this._flashStatus(`Need ${cost} ◆ (have ${bal} ◆) — drill cores or collect samples!`);
      audio?.boop?.();
      return false;
    }

    const wasFreeFirstBase = cost === 0 && mod.kind === 'hab';
    SAVE.crystals = bal - cost;
    const rec = {
      kind: mod.kind,
      x: Math.round(spot.x * 100) / 100,
      z: Math.round(spot.z * 100) / 100,
      yaw: Math.round(spot.yaw * 1000) / 1000,
      costPaid: cost
    };
    list.push(rec);

    // Module-specific purposeful gameplay rewards & state!
    let statusExtra = '';
    if (mod.kind === 'solar') {
      if (!SAVE.outpostYieldAt) SAVE.outpostYieldAt = Date.now();
      statusExtra = ' · +5 ◆ every 45s!';
    } else if (mod.kind === 'dish') {
      statusExtra = ` · Sensor reach ${this.sensorBoost().toFixed(2)}×!`;
    } else if (mod.kind === 'hab') {
      statusExtra = wasFreeFirstBase ? ' · FREE 1st Base pinned on Star Chart!' : ' · Base pinned on Star Chart!';
    } else if (mod.kind === 'greenhouse') {
      SAVE.outpostBotany = SAVE.outpostBotany || {};
      const isNewBotany = !SAVE.outpostBotany[surface.bodyId];
      if (isNewBotany) {
        SAVE.outpostBotany[surface.bodyId] = true;
        SAVE.crystals = (SAVE.crystals || 0) + this.BOTANY_BONUS;
      }
      const note = OUTPOST_BOTANY_NOTES[surface.bodyId]
        || `Deep-space botany: pressurized hydroponic trays recycle water & air to grow fresh greens on ${surface.bodyId}!`;
      statusExtra = isNewBotany ? ` · +${this.BOTANY_BONUS} ◆ Botany Discovery!` : ' · Hydroponics online!';
      if (typeof showBanner === 'function') {
        showBanner(`🌿 <b>${isNewBotany ? `+${this.BOTANY_BONUS} ◆ Botany Discovery` : 'Bio Greenhouse Online'}</b> · ${note}`, 4.6);
      }
    }

    if (typeof persistSave === 'function') persistSave();
    if (typeof updateHudReadouts === 'function') updateHudReadouts();

    this._spawnEntry(surface, rec, true);

    // Emit CosmicJournal discovery record on placement
    const worldMeta = typeof getBodyMeta === 'function' ? getBodyMeta(surface.bodyId) : null;
    const wName = worldMeta?.name || (surface.bodyId.charAt(0).toUpperCase() + surface.bodyId.slice(1));
    window.CosmicJournal?.record?.({
      kind: 'outpost',
      id: `${surface.bodyId}:${mod.kind}:${list.length}`,
      title: `${mod.name} · ${wName}`,
      subtitle: cost === 0 ? 'First persistent surface base (Free)' : `Outpost module ${list.length}/${this.MAX_PER_WORLD} on ${wName}`,
      worldId: surface.bodyId,
      ts: Date.now()
    });

    // Celebratory particle burst + ascending chime!
    const fxPos = new THREE.Vector3(rec.x, spot.y + 1.1, rec.z);
    surface.fx?.burst(fxPos, {
      count: 34, speed: 6.2, size: 0.42, life: 0.92,
      colors: [mod.accent, 0x6ee7ff, 0xffffff, 0xffd166]
    });
    audio?.tone?.(523.25, { type: 'sine', dur: 0.14, vol: 0.12, slide: 659.25, echo: true });
    audio?.tone?.(783.99, { type: 'sine', dur: 0.22, vol: 0.11, at: 0.09, slide: 1046.5, echo: true });

    this._flashStatus(`Built ${mod.name}! (${list.length}/${this.MAX_PER_WORLD})${statusExtra}`);
    this._renderBar();
    return true;
  },

  undoLast(surface = this._surface) {
    if (!surface || !surface.active || !surface.bodyId) return false;
    const list = this._listFor(surface.bodyId);
    if (!list.length) {
      this._flashStatus('No modules to undo on this world.');
      audio?.boop?.();
      return false;
    }
    const popped = list.pop();
    const mod = OUTPOST_MOD_MAP[popped.kind];
    const refund = typeof popped.costPaid === 'number' ? popped.costPaid : (mod ? mod.cost : 0);
    if (typeof SAVE !== 'undefined' && SAVE) {
      SAVE.crystals = (SAVE.crystals || 0) + refund;
      if (this.countByKind('solar') === 0) SAVE.outpostYieldAt = 0;
    }
    if (typeof persistSave === 'function') persistSave();
    if (typeof updateHudReadouts === 'function') updateHudReadouts();

    const ent = this._entries.pop();
    if (ent && ent.root) {
      const p = ent.root.position.clone().add(new THREE.Vector3(0, 0.9, 0));
      if (this._group) this._group.remove(ent.root);
      disposeTree(ent.root);
      surface.fx?.burst(p, { count: 16, speed: 4.2, size: 0.30, life: 0.55, colors: [0x6ee7ff, 0xffd166, 0xffffff] });
    }
    audio?.tone?.(620, { type: 'sine', dur: 0.16, vol: 0.10, slide: 420 });
    this._flashStatus(refund > 0 ? `Removed ${mod?.name || 'module'} · Refunded +${refund} ◆` : `Removed ${mod?.name || 'module'} (Free 1st Base restored)`);
    this._renderBar();
    return true;
  },

  _flashStatus(msg) {
    this._statusMsg = msg;
    this._statusT = 2.6;
    const el = this._barEl?.querySelector('.v6ob-note');
    if (el) el.textContent = msg;
  },

  update(dt, t, surface = this._surface) {
    if (!surface || !surface.active || !this._group) return;
    if (this._lastUpdateT === t) return; // idempotent if called from multiple hooks in same frame
    this._lastUpdateT = t;

    if (this._statusT > 0) {
      this._statusT = Math.max(0, this._statusT - dt);
      if (this._statusT === 0) {
        this._statusMsg = '';
        const el = this._barEl?.querySelector('.v6ob-note');
        if (el) el.textContent = this._defaultHint();
      }
    }

    // Periodic passive Solar Array research-crystal trickle while exploring!
    this._yieldCheckT = (this._yieldCheckT || 0) + dt;
    if (this._yieldCheckT >= 2.0) {
      this._yieldCheckT = 0;
      if (this.pendingSolarYield() >= this.SOLAR_STEP_CRYSTALS) {
        this.claimSolarYield(true);
      }
    }

    // Sun direction for solar array tracking
    const sunDir = surface.sunDir || GLOBAL_LIGHT_DIR.value;
    const sunAz = Math.atan2(sunDir.x, sunDir.z);
    const sunEl = Math.asin(clamp(sunDir.y, -0.5, 0.98));

    for (const ent of this._entries) {
      // Snappy spring-scale pop-in when freshly built
      if (ent.popT < 1) {
        ent.popT = Math.min(1, ent.popT + dt / 0.34);
        const u = ent.popT;
        const sc = u < 1 ? (1 - Math.pow(1 - u, 3)) * (1 + Math.sin(u * Math.PI) * 0.14) : 1;
        ent.root.scale.setScalar(Math.max(0.05, sc));
      }
      const a = ent.anim;
      // 1) Solar Array slowly tracks the Sun!
      if (a.solarHead) {
        const localAz = sunAz - ent.root.rotation.y;
        let dAz = localAz - a.solarHead.rotation.y;
        while (dAz > Math.PI) dAz -= Math.PI * 2;
        while (dAz < -Math.PI) dAz += Math.PI * 2;
        a.solarHead.rotation.y += dAz * clamp(dt * 1.4, 0, 1);
        if (a.solarWings) {
          const targetTilt = clamp(-(Math.PI * 0.5 - Math.max(0.22, sunEl)), -1.15, -0.18);
          a.solarWings.rotation.x = damp(a.solarWings.rotation.x, targetTilt, 1.6, dt);
        }
      }
      // 2) Deep-Space Dish slowly sweeps across the sky!
      if (a.dishYaw) {
        a.dishYaw.rotation.y = Math.sin(t * 0.32 + a.phase) * 1.15;
      }
      if (a.dishPitch) {
        a.dishPitch.rotation.x = 0.58 + Math.sin(t * 0.52 + a.phase * 1.7) * 0.22;
      }
      // 3) Beacons pulse crisply (Hab Dome red roof strobe, Deep-Space Dish cyan telemetry)
      for (const b of a.beacons) {
        const cyc = (t * 1.35 + b.phase) % 1;
        const flash = cyc < 0.22 ? Math.sin((cyc / 0.22) * Math.PI) : 0.15;
        b.halo.scale.setScalar(b.baseScale * (0.65 + flash * 0.72));
        b.haloMat.opacity = 0.18 + flash * 0.56;
      }
      // 4) Bio Dome grow-light gentle warmth pulse
      if (a.growGlow) {
        const isDusk = surface.skyTimeMode === 'dusk' || surface.skyTimeMode === 'sunset';
        const nightBoost = surface.skyTimeMode === 'night' ? 1.55 : isDusk ? 1.25 : 1.0;
        a.growGlow.mat.opacity = (0.20 + 0.06 * Math.sin(t * 2.1 + a.growGlow.phase)) * nightBoost;
      }
    }

    // Update ground placement preview hologram when Outpost bar is open
    const pv = this._preview;
    if (pv) {
      const showPv = this.barOpen && !surface.drone?.active && surface.toolMode === 5;
      pv.grp.visible = showPv;
      if (showPv) {
        const spot = this._getPlacementSpot(surface);
        const mod = OUTPOST_MOD_MAP[this.selected] || OUTPOST_MODULES[0];
        pv.grp.position.set(spot.x, spot.y + 0.06, spot.z);
        const pulse = 1 + Math.sin(t * 4.5) * 0.05;
        pv.ring.scale.setScalar(mod.radius * pulse);
        pv.disc.scale.setScalar(mod.radius * 0.94);
        const colHex = spot.onDeck ? mod.accent : 0xff5252;
        pv.ringMat.color.setHex(colHex);
        pv.discMat.color.setHex(colHex);
        pv.ringMat.opacity = 0.62 + Math.sin(t * 4.5) * 0.24;
      }
    }
  },

  _defaultHint() {
    const mod = OUTPOST_MOD_MAP[this.selected] || OUTPOST_MODULES[0];
    const freeTag = mod.kind === 'hab' && this.totalPlacedOutposts() === 0 ? 'FREE 1st Base · ' : '';
    return `${freeTag}${mod.benefit}`;
  },

  _ensureBarDom() {
    if (typeof document === 'undefined') return null;
    if (!document.getElementById('v6-outpost-style')) {
      const st = document.createElement('style');
      st.id = 'v6-outpost-style';
      st.textContent = `
        #v6-outpost-bar {
          position: fixed; left: 14px; bottom: calc(64px + var(--safe-b, 0px)); z-index: 19;
          width: min(504px, calc(100vw - 28px));
          background: rgba(5, 12, 28, 0.90); backdrop-filter: blur(12px);
          border: 1px solid rgba(110, 231, 255, 0.42); border-radius: 12px;
          padding: 9px 11px; color: #eef6ff;
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.62);
          display: flex; flex-direction: column; gap: 7px;
          font-family: Fredoka, system-ui, sans-serif;
        }
        body.touch-ui #v6-outpost-bar {
          left: 50%; transform: translateX(-50%);
          bottom: calc(78px + var(--safe-b, 0px));
        }
        #v6-outpost-bar.hidden { display: none !important; }
        .v6ob-top { display: flex; align-items: center; gap: 7px; font-size: 12px; }
        .v6ob-top b { color: #eef8ff; letter-spacing: 0.01em; }
        .v6ob-pill {
          font-family: var(--font-mono, ui-monospace, monospace); font-size: 10px; font-weight: 700;
          padding: 2px 7px; border-radius: 99px;
          background: rgba(110, 231, 255, 0.14); border: 1px solid rgba(110, 231, 255, 0.34); color: #8beeff;
        }
        .v6ob-crys {
          margin-left: auto; font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10.5px; font-weight: 700; color: #ffd166;
        }
        .v6ob-x {
          background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.18);
          color: #cfe4f8; border-radius: 6px; width: 22px; height: 22px;
          cursor: pointer; font-size: 11px; line-height: 1; padding: 0;
        }
        .v6ob-mods { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; }
        .v6ob-mod {
          display: flex; flex-direction: column; align-items: center; gap: 2px;
          padding: 6px 4px; border-radius: 8px; cursor: pointer;
          background: rgba(16, 30, 56, 0.78); border: 1px solid rgba(135, 185, 235, 0.24);
          color: #cde2f7; font-size: 10.5px; font-weight: 600; transition: border-color 0.15s, background 0.15s;
        }
        .v6ob-mod.on { border-color: #6ee7ff; background: rgba(24, 68, 118, 0.92); color: #fff; box-shadow: 0 0 12px rgba(110, 231, 255, 0.28); }
        .v6ob-mod i { font-style: normal; font-size: 14px; line-height: 1; }
        .v6ob-perk {
          display: block; font-size: 9px; font-weight: 600; line-height: 1.15;
          color: #8beeff; letter-spacing: 0.01em; white-space: nowrap;
        }
        .v6ob-mod[data-kind="hab"] .v6ob-perk { color: #ffd98a; }
        .v6ob-mod[data-kind="solar"] .v6ob-perk { color: #93c5fd; }
        .v6ob-mod[data-kind="greenhouse"] .v6ob-perk { color: #86efac; }
        .v6ob-mod[data-kind="dish"] .v6ob-perk { color: #7ef6ff; }
        .v6ob-mod em { font-style: normal; font-family: var(--font-mono, ui-monospace, monospace); font-size: 9.5px; color: #ffd166; }
        .v6ob-mod em.free { color: #4ade80; font-weight: 700; }
        body.touch-ui .v6ob-mod, body.touch-ui .v6ob-place, body.touch-ui .v6ob-undo { min-height: 44px; }
        body.touch-ui .v6ob-x { min-width: 44px; min-height: 44px; width: 44px; height: 44px; font-size: 14px; }
        .v6ob-boost {
          font-family: var(--font-mono, ui-monospace, monospace); font-size: 9.5px; font-weight: 700;
          padding: 2px 6px; border-radius: 99px;
          background: rgba(56, 242, 255, 0.14); border: 1px solid rgba(56, 242, 255, 0.36); color: #7ef6ff;
        }
        .v6ob-act { display: flex; align-items: center; gap: 6px; }
        .v6ob-place {
          flex: 1; padding: 7px 11px; border-radius: 8px; cursor: pointer;
          background: linear-gradient(135deg, rgba(24, 128, 178, 0.92), rgba(30, 168, 148, 0.92));
          border: 1px solid rgba(126, 246, 255, 0.7); color: #fff;
          font-size: 11.5px; font-weight: 700; letter-spacing: 0.01em;
        }
        .v6ob-place.dim, .v6ob-place:disabled { opacity: 0.48; filter: grayscale(0.35); }
        .v6ob-undo {
          padding: 7px 10px; border-radius: 8px; cursor: pointer;
          background: rgba(255, 209, 102, 0.12); border: 1px solid rgba(255, 209, 102, 0.38);
          color: #ffe299; font-size: 11px; font-weight: 600; white-space: nowrap;
        }
        .v6ob-undo:disabled { opacity: 0.36; cursor: not-allowed; }
        .v6ob-note { font-size: 10px; color: #9fc5e8; line-height: 1.25; }
        @media (max-width: 680px) {
          #v6-outpost-bar { left: 10px; right: 10px; width: auto; bottom: calc(122px + var(--safe-b, 0px)); padding: 7px 9px; }
          .v6ob-mods { gap: 4px; }
          .v6ob-mod { padding: 5px 3px; font-size: 9.5px; }
        }
      `;
      document.head.appendChild(st);
    }
    if (!this._barEl) {
      this._barEl = document.createElement('div');
      this._barEl.id = 'v6-outpost-bar';
      this._barEl.className = 'hidden';
      this._barEl.setAttribute('role', 'region');
      this._barEl.setAttribute('aria-label', 'Surface Outpost Builder');
      this._barEl.addEventListener('pointerdown', e => e.stopPropagation());
      document.body.appendChild(this._barEl);
    }
    return this._barEl;
  },

  _renderBar() {
    const el = this._ensureBarDom();
    if (!el || !this.barOpen) return;
    const bodyId = this._surface?.bodyId || this._bodyId || 'mars';
    const list = this._listFor(bodyId);
    const count = list.length;
    const bal = (typeof SAVE !== 'undefined' && SAVE) ? (SAVE.crystals || 0) : 0;
    const mod = OUTPOST_MOD_MAP[this.selected] || OUTPOST_MODULES[0];
    const modCost = this.getModuleCost(mod.kind);
    const isFreeFirstHab = mod.kind === 'hab' && modCost === 0;
    const lastRec = list[list.length - 1];
    const lastCost = lastRec ? (typeof lastRec.costPaid === 'number' ? lastRec.costPaid : (OUTPOST_MOD_MAP[lastRec.kind]?.cost || 0)) : 0;
    const canPlace = count < this.MAX_PER_WORLD && bal >= modCost;
    const boost = this.sensorBoost();

    el.innerHTML = `
      <div class="v6ob-top">
        <b>⌂ Outpost Builder</b>
        <span class="v6ob-pill">${count}/${this.MAX_PER_WORLD}</span>
        ${boost > 1 ? `<span class="v6ob-boost" title="Comms Dish sensor reach boost">📡 ${boost.toFixed(2)}×</span>` : ''}
        <span class="v6ob-crys">◆ ${bal}</span>
        <button type="button" class="v6ob-x" id="v6ob-close" aria-label="Close Outpost Builder">✕</button>
      </div>
      <div class="v6ob-mods">
        ${OUTPOST_MODULES.map(m => {
          const c = this.getModuleCost(m.kind);
          const isFree = c === 0 && m.kind === 'hab';
          const perkTxt = isFree ? 'Free 1st Base' : m.perk;
          return `
          <button type="button" class="v6ob-mod ${this.selected === m.kind ? 'on' : ''}" data-kind="${m.kind}" title="${m.benefit}">
            <i>${m.icon}</i><span>${m.short}</span><small class="v6ob-perk">${perkTxt}</small><em class="${isFree ? 'free' : ''}">${isFree ? 'FREE' : `${c} ◆`}</em>
          </button>`;
        }).join('')}
      </div>
      <div class="v6ob-act">
        <button type="button" class="v6ob-place ${canPlace ? '' : 'dim'}" id="v6ob-place" title="${mod.benefit}">
          ${count >= this.MAX_PER_WORLD ? 'Outpost Full (8/8)' : isFreeFirstHab ? `Place ${mod.name} (FREE · 1st Base)` : `Place ${mod.name} Here (${modCost} ◆)`}
        </button>
        <button type="button" class="v6ob-undo" id="v6ob-undo" ${count > 0 ? '' : 'disabled'}>
          ↩ Undo Last${lastCost ? ` (+${lastCost} ◆)` : ''}
        </button>
      </div>
      <div class="v6ob-note">${this._statusT > 0 && this._statusMsg ? this._statusMsg : this._defaultHint()}</div>
    `;

    el.querySelectorAll('.v6ob-mod').forEach(btn => {
      btn.onclick = e => { e.stopPropagation(); this.selectModule(btn.dataset.kind); };
    });
    const placeBtn = el.querySelector('#v6ob-place');
    if (placeBtn) placeBtn.onclick = e => { e.stopPropagation(); this.placeSelected(this._surface); };
    const undoBtn = el.querySelector('#v6ob-undo');
    if (undoBtn) undoBtn.onclick = e => { e.stopPropagation(); this.undoLast(this._surface); };
    const closeBtn = el.querySelector('#v6ob-close');
    if (closeBtn) closeBtn.onclick = e => {
      e.stopPropagation();
      if (this._surface && this._surface.toolMode === 5) this._surface.setEvaTool?.(1);
      else this.hideBar();
    };
  },

  showBar(surface = this._surface) {
    if (surface) this._surface = surface;
    if (this._surface && (!this._group || this._group.parent !== this._surface.worldGroup)) {
      this.syncForSurface(this._surface);
    }
    this.barOpen = true;
    const el = this._ensureBarDom();
    if (el) el.classList.remove('hidden');
    this._renderBar();
  },

  hideBar() {
    this.barOpen = false;
    if (this._barEl) this._barEl.classList.add('hidden');
    if (this._preview?.grp) this._preview.grp.visible = false;
  }
};

// Expose outpost sensor reach multiplier (1 + 0.25 * dishCount, capped at 2.0×) for surface & space D-Scan
if (typeof window !== 'undefined') {
  window.__outpostSensorBoost = () => SurfaceOutpost.sensorBoost();
  window.__hasOutpostOn = bodyId => SurfaceOutpost.hasOutpostOn(bodyId);
}
