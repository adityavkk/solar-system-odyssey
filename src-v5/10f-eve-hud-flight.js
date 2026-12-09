// ============================================================================
// 10f-eve-hud-flight.js — EveHud mixin: semicircular ship HUD + hairline target brackets
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

Object.assign(EveHud.prototype, {
  updateShipHud() {
    // 1. Velocity readout
    const inWarp = warpDrive.stage === 'warp' || (warpDrive.stage === 'decel' && warpDrive.auPerSec > 0.08);
    const inInterstellar = G.pos.length() > (typeof SOLAR_RADIUS !== 'undefined' ? SOLAR_RADIUS : 7420);
    const fastDeep = !inWarp && Math.abs(G.speed) > 360;
    const velNum = inWarp
      ? warpDrive.auPerSec.toFixed(1)
      : fastDeep
        ? (Math.abs(G.speed) / (typeof AU_UNITS !== 'undefined' ? AU_UNITS : 814)).toFixed(2)
        : String(Math.round(Math.abs(G.speed) * 1.4));
    const velUnit = (inWarp || fastDeep) ? 'AU/s' : 'km/s';
    setText($('ship-vel-val'), velNum);
    setText($('ship-vel-unit'), velUnit);

    let modeLbl = 'STANDBY';
    if (warpDrive.stage === 'align') modeLbl = 'ALIGNING';
    else if (warpDrive.stage === 'spool') modeLbl = 'SPOOLING';
    else if (warpDrive.stage === 'warp') modeLbl = 'WARP';
    else if (warpDrive.stage === 'decel') modeLbl = 'DECEL';
    else if (G.inTail) modeLbl = 'TAIL SURF';
    else if (G.boostT > 0) modeLbl = 'OVERDRIVE';
    else if (orbitPilot.active) modeLbl = 'ORBIT';
    else if (G.targetPos) modeLbl = 'APPROACH';
    else if (inInterstellar) modeLbl = 'INTERSTELLAR';
    else if (Math.abs(G.speed) > 2) modeLbl = G.speedMode === 'fast' ? 'MAX THRUST' : 'CRUISE';
    const modeEl = $('ship-mode-lbl');
    setText(modeEl, modeLbl);
    if (modeEl) modeEl.className = 'sh-mode' + (warpDrive.active ? ' warp' : orbitPilot.active ? ' orbit' : G.boostT > 0 ? ' boost' : '');

    // 2. Capacitor 16-segment arc
    const cap = clamp(G.capacitor ?? 1, 0, 1);
    const lit = Math.round(cap * this._capSegs.length);
    const low = cap < 0.28;
    for (let i = 0; i < this._capSegs.length; i++) {
      const p = this._capSegs[i];
      const on = i < lit;
      p.classList.toggle('on', on);
      p.classList.toggle('low', on && low);
      p.classList.toggle('surge', on && (warpDrive.active || G.boostT > 0));
    }

    // 3. Outer Warp Spool / Speed arc (stroke-dasharray path length = 264)
    const outerArc = $('hud-outer-arc');
    if (outerArc) {
      const speedDenom = inInterstellar ? (G.speedMode === 'fast' ? 1650 : 850) : (G.speedMode === 'fast' ? 135 : 74);
      const frac = warpDrive.active
        ? clamp(warpDrive.spoolFrac, 0, 1)
        : clamp(Math.abs(G.speed) / speedDenom, 0, 1) * 0.72;
      outerArc.style.strokeDashoffset = String((264 * (1 - frac)).toFixed(1));
      outerArc.classList.toggle('warp', warpDrive.active);
    }

    // 4. Module circular buttons active/cooldown state
    const setRing = (id, frac) => {
      const r = $(id)?.querySelector('.mod-ring');
      if (r) r.style.strokeDashoffset = String((125.6 * (1 - clamp(frac, 0, 1))).toFixed(1));
    };
    const mw = $('mod-warp');
    mw?.classList.toggle('on', warpDrive.active);
    setRing('mod-warp', warpDrive.active ? warpDrive.spoolFrac : 0);

    const mo = $('mod-orbit');
    mo?.classList.toggle('on', orbitPilot.active);
    setRing('mod-orbit', orbitPilot.active ? 1 : 0);

    const mab = $('mod-ab');
    const abCool = G.boostCD > 0 && G.boostT <= 0;
    mab?.classList.toggle('on', G.boostT > 0);
    mab?.classList.toggle('cool', abCool);
    const gt = gearTuning();
    setRing('mod-ab', G.boostT > 0 ? G.boostT / gt.boostDur : abCool ? 1 - G.boostCD / gt.boostCD : 0);

    const md = $('mod-dscan');
    const dsActive = signatures.pulse.active;
    const dsCool = signatures.cooldown > 0;
    md?.classList.toggle('on', dsActive);
    md?.classList.toggle('cool', dsCool && !dsActive);
    setRing('mod-dscan', dsCool ? 1 - signatures.cooldown / 2.4 : 0);

    const nearSig = signatures.findInScanRange(G.pos, this.selected?.kind === 'sig' ? this.selected.id : null);
    const scopeReady = !!(G.scopeShown || nearSig);
    const ms = $('mod-scope');
    ms?.classList.toggle('ready', scopeReady);
    ms?.classList.toggle('on', scope.state === 'framing' || !!signatures.scanState);
    if (ms) setText(ms.querySelector('.ml'), nearSig && !signatures.isScanned(nearSig.id) ? 'SCAN' : 'PHOTO');
    setRing('mod-scope', scope.state === 'framing' ? scope.progress : signatures.scanState ? signatures.scanState.t / signatures.scanState.dur : 0);

    const ml = $('mod-land');
    const selRec = this.selected?.kind === 'world' ? world.bodies.get(this.selected.id) : null;
    const landReady = !!G.landCandidate || (!!selRec && (typeof landRangeFor === 'function' ? this._distToWorld(this.selected.id) < landRangeFor(selRec) : this._distToWorld(this.selected.id) < 28));
    const isSigOnly = this.selected?.kind === 'sig' && !signatures.get(this.selected.id)?.def.linkedBody && !G.landCandidate;
    ml?.classList.toggle('ready', landReady || (isSigOnly && !!nearSig));
    ml?.classList.toggle('dim', isSigOnly && !nearSig);
    if (ml) setText(ml.querySelector('.ml'), isSigOnly ? 'SCAN' : 'LAND');
  },

  _distToWorld(id) {
    const rec = world.bodies.get(id);
    return rec ? Math.max(0, G.pos.distanceTo(rec.worldPos) - rec.radius) : Infinity;
  },

  // Minimal diegetic hairline brackets — active target + up to 5 nearby / freshly pinged POIs
  updateBrackets(camera) {
    const showSpace = G.state === 'run' && G.phase === 'roam' && !G.starChartOpen && !G.challengeOpen && !LB.open && scope.state === 'idle' && warpDrive.stage !== 'warp' && warpDrive.stage !== 'spool';
    if (!showSpace) {
      for (const b of this._brackets) if (b.vis) { b.el.classList.add('hidden'); b.vis = false; }
      for (const tl of this._tacLabels) if (tl.vis) { tl.el.classList.add('hidden'); tl.vis = false; }
      for (const nl of this._neighborLabels || []) if (nl.vis) { nl.el.classList.add('hidden'); nl.vis = false; }
      return;
    }
    const w = window.innerWidth, h = window.innerHeight;
    const rightLimit = this.collapsed ? w - 18 : w - 284;
    const candidates = [];

    // 1. Always include selected target first
    if (this.selected) {
      const wp = this.getSelectedWorldPos(new THREE.Vector3());
      if (wp) {
        const isSig = this.selected.kind === 'sig';
        const sig = isSig ? signatures.get(this.selected.id) : null;
        const rec = !isSig ? world.bodies.get(this.selected.id) : null;
        const d = rec ? Math.max(0, G.pos.distanceTo(wp) - rec.radius) : G.pos.distanceTo(wp);
        candidates.push({
          kind: this.selected.kind,
          id: this.selected.id,
          pos: wp,
          radius: rec ? rec.radius : 0,
          name: isSig ? (sig?.def.shortName || '') : getBodyMeta(this.selected.id).name,
          dist: d,
          selected: true,
          pinged: isSig && sig?.justPinged > 0,
          col: isSig ? ('#' + (sig?.def.color || 0x6ee7ff).toString(16).padStart(6, '0')) : '#6ee7ff',
          done: isSig ? signatures.isScanned(this.selected.id) : worldProgress(this.selected.id).complete
        });
      }
    }

    // 2. Include freshly D-Scan-pinged signatures & nearby POIs (capped quietly at 5 extras!)
    const extras = [];
    for (const it of signatures.items) {
      if (!signatures.isDiscovered(it.id)) continue;
      if (this.selected?.kind === 'sig' && this.selected.id === it.id) continue;
      const d = G.pos.distanceTo(it.worldPos);
      if (it.justPinged > 0 || d < 340 || tacticalOverlay.enabled) {
        extras.push({
          kind: 'sig', id: it.id, pos: it.worldPos, name: it.def.shortName, dist: d,
          selected: false, pinged: it.justPinged > 0,
          col: '#' + it.def.color.toString(16).padStart(6, '0'),
          done: signatures.isScanned(it.id),
          prio: it.justPinged > 0 ? d * 0.2 : d
        });
      }
    }
    const worldRange = tacticalOverlay.enabled ? 680 : 300;
    for (const m of WORLD_MISSIONS) {
      if (this.selected?.kind === 'world' && this.selected.id === m.bodyId) continue;
      const rec = world.bodies.get(m.bodyId);
      if (!rec) continue;
      const d = Math.max(0, G.pos.distanceTo(rec.worldPos) - rec.radius);
      if (d < worldRange) {
        extras.push({
          kind: 'world', id: m.bodyId, pos: rec.worldPos, radius: rec.radius, name: getBodyMeta(m.bodyId).name, dist: d,
          selected: false, pinged: false, col: '#9cc8e8',
          done: worldProgress(m.bodyId).complete, prio: d + 40
        });
      }
    }
    extras.sort((a, b) => a.prio - b.prio);
    const maxExtra = tacticalOverlay.enabled ? 7 : 4;
    for (let i = 0; i < Math.min(maxExtra, extras.length); i++) candidates.push(extras[i]);

    let slot = 0;
    for (const c of candidates) {
      if (slot >= this._brackets.length) break;
      const v = this._v.copy(c.pos).project(camera);
      if (v.z > 1 || v.z < -1) continue;
      const px = (v.x * 0.5 + 0.5) * w;
      const py = (-v.y * 0.5 + 0.5) * h;
      if (px < 24 || px > rightLimit || py < 56 || py > h - 108) continue;
      // Avoid parking a tiny icon right on top of the active selected reticle when zoomed into a planet
      const b = this._brackets[slot++];
      b.el.dataset.kind = c.kind;
      b.el.dataset.id = c.id;
      b.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      b.el.style.setProperty('--bc', c.done && !c.selected ? '#4ce3a0' : c.col);
      b.el.className = 'tb-item' +
        (c.selected ? ' sel' : '') +
        (c.kind === 'sig' ? ' sig' : '') +
        (c.pinged ? ' ping' : '') +
        (tacticalOverlay.enabled ? ' tac' : '') +
        (c.selected && warpDrive.active ? ' warp' : '') +
        (c.selected && orbitPilot.active ? ' orbit' : '');
      const showLbl = c.selected || c.pinged || (tacticalOverlay.enabled && c.dist < 420);
      setText(b.nameEl, showLbl ? c.name : '');
      setText(b.distEl, showLbl ? fmtSpaceGap(G.pos, c.pos, c.radius || 0) : '');
      b.vis = true;
    }
    for (let i = slot; i < this._brackets.length; i++) {
      const b = this._brackets[i];
      if (b.vis) { b.el.classList.add('hidden'); b.vis = false; }
    }

    // Tactical overlay concentric range labels (only when O toggle is ON)
    if (tacticalOverlay.enabled) {
      const rightDir = Math.cos(G.camAz || 0);
      const fwdDir = -Math.sin(G.camAz || 0);
      for (const tl of this._tacLabels) {
        const v = this._v.set(G.pos.x + rightDir * tl.r, G.pos.y - 0.15, G.pos.z + fwdDir * tl.r).project(camera);
        const ok = v.z > -1 && v.z < 1;
        const px = (v.x * 0.5 + 0.5) * w;
        const py = (-v.y * 0.5 + 0.5) * h;
        if (ok && px > 40 && px < rightLimit - 40 && py > 62 && py < h - 110) {
          tl.el.style.transform = `translate3d(${px.toFixed(0)}px, ${py.toFixed(0)}px, 0)`;
          if (!tl.vis) { tl.el.classList.remove('hidden'); tl.vis = true; }
        } else if (tl.vis) {
          tl.el.classList.add('hidden'); tl.vis = false;
        }
      }
    } else {
      for (const tl of this._tacLabels) if (tl.vis) { tl.el.classList.add('hidden'); tl.vis = false; }
    }

    // Distant Neighboring Star Systems & Sol Oort Cloud labels (visible ONLY once outside Sol's Oort Cloud!)
    const nLabels = this._neighborLabels || [];
    const camR = G.pos.length();
    if (camR > 7200 && world?.neighborSystems?.length) {
      const pois = [
        { text: '☀ SOL SYSTEM · OORT CLOUD', neighborId: '', pos: { x: 0, y: 7400, z: 0 }, tint: '#ffe8a8' },
        ...world.neighborSystems.map(ns => ({
          text: `★ ${ns.name} · ${ns.distLabel} ▸`,
          neighborId: ns.id,
          pos: { x: ns.pos.x, y: ns.pos.y + ns.oortR * 0.55, z: ns.pos.z },
          tint: '#' + (ns.color || 0xcfeaff).toString(16).padStart(6, '0')
        }))
      ];
      let nSlot = 0;
      for (const poi of pois) {
        if (nSlot >= nLabels.length) break;
        const v = this._v.set(poi.pos.x, poi.pos.y, poi.pos.z).project(camera);
        if (v.z <= -1 || v.z >= 1) continue;
        const px = (v.x * 0.5 + 0.5) * w;
        const py = (-v.y * 0.5 + 0.5) * h;
        if (px < 48 || px > rightLimit - 48 || py < 62 || py > h - 110) continue;
        const nl = nLabels[nSlot++];
        nl.el.style.transform = `translate3d(${px.toFixed(0)}px, ${py.toFixed(0)}px, 0) translate(-50%, -50%)`;
        nl.el.style.color = poi.tint;
        nl.el.dataset.neighborId = poi.neighborId || '';
        nl.el.style.pointerEvents = poi.neighborId ? 'auto' : 'none';
        nl.el.style.cursor = poi.neighborId ? 'pointer' : 'default';
        nl.el.title = poi.neighborId ? `Click to Interstellar Jump to ${poi.text.replace(' ▸', '')}` : '';
        setText(nl.el, poi.text);
        if (!nl.vis) { nl.el.classList.remove('hidden'); nl.vis = true; }
      }
      for (let i = nSlot; i < nLabels.length; i++) {
        if (nLabels[i].vis) { nLabels[i].el.classList.add('hidden'); nLabels[i].vis = false; }
      }
    } else {
      for (const nl of nLabels) if (nl.vis) { nl.el.classList.add('hidden'); nl.vis = false; }
    }
  },
});

// --- Signature Telemetry Dossier Card (#sig-card) --------------------------
const SIG_QUICK_TRIVIA = {
  hubble: { q: 'Why does the Hubble Space Telescope take sharper photos than most ground telescopes?', choices: ['It orbits above Earth’s blurring atmosphere', 'It is closer to Mars', 'It uses X-ray vision only', 'It is wider than a stadium'], answer: 0, explain: 'Orbiting 535 km up puts Hubble above clouds and atmospheric turbulence!' },
  iss_gateway: { q: 'Where will the Artemis Lunar Gateway space station orbit?', choices: ['Around the Moon', 'Inside Venus’s clouds', 'On Saturn’s rings', 'Between Mercury and the Sun'], answer: 0, explain: 'Lunar Gateway orbits the Moon in a halo orbit as a staging base for Artemis astronauts!' },
  bennu: { q: 'What did NASA’s OSIRIS-REx spacecraft deliver back to Earth from asteroid Bennu in 2023?', choices: ['121 grams of ancient asteroid dust & rock', 'A piece of solid gold', 'Liquid ocean water', 'A frozen comet tail'], answer: 0, explain: 'OSIRIS-REx returned over 121 grams of carbon-rich rubble from 4.5-billion-year-old Bennu!' },
  juno: { q: 'How does NASA’s Juno spacecraft generate power so far from the Sun at Jupiter?', choices: ['Three giant Y-shaped solar array wings', 'Wind turbines', 'Burning rocket fuel nonstop', 'Reflecting Earthlight'], answer: 0, explain: 'Juno’s three huge solar blades make it the farthest solar-powered planetary orbiter!' },
  cassini: { q: 'How did the Cassini mission end at Saturn in September 2017?', choices: ['It dove into Saturn to protect icy moons', 'It landed back in Florida', 'It crashed into the Moon', 'It flew into the Sun'], answer: 0, explain: 'NASA plunged Cassini into Saturn so it could never accidentally contaminate Titan or Enceladus!' },
  new_horizons: { q: 'Which famous icy dwarf planet did New Horizons fly past up close in July 2015?', choices: ['Pluto', 'Ceres', 'Mercury', 'Eris'], answer: 0, explain: 'New Horizons sped past Pluto in 2015, revealing its bright heart-shaped nitrogen glacier!' },
  arrokoth: { q: 'What distinctive shape does the ancient Kuiper Belt object Arrokoth have?', choices: ['A reddish double-lobed snowman', 'A perfect metallic cube', 'A hollow golden ring', 'A flat pyramid'], answer: 0, explain: 'Arrokoth is a contact binary formed when two icy bodies gently fused 4.5 billion years ago!' },
  oumuamua: { q: 'What made 1I/ʻOumuamua historic when discovered in 2017?', choices: ['First known object visiting from another star', 'Largest planet in our Solar System', 'Brightest moon of Mars', 'Closest asteroid to Earth’s surface'], answer: 0, explain: 'ʻOumuamua ("scout" in Hawaiian) raced through our Solar System on an unbound interstellar path!' },
  jwst: { q: 'What kind of light is the James Webb Space Telescope built to observe?', choices: ['Infrared heat light', 'Sound waves', 'Gamma rays only', 'Submarine sonar'], answer: 0, explain: 'JWST captures stretched infrared light from the universe’s earliest galaxies and exoplanet air!' },
  parker: { q: 'What keeps Parker Solar Probe’s instruments cool inside the Sun’s corona?', choices: ['An 11.4-cm carbon-composite heat shield', 'Giant blocks of ice', 'Rotating fans', 'A thick lead parachute'], answer: 0, explain: 'Its white ceramic-coated carbon heat shield faces 1,370 °C while keeping electronics near room temperature!' },
  psyche: { q: 'Why are scientists so excited to visit asteroid 16 Psyche?', choices: ['It may be the exposed metal core of a protoplanet', 'It has sandy tropical beaches', 'It glows bright green', 'It orbits Earth every day'], answer: 0, explain: '16 Psyche is rich in iron and nickel, offering a rare window into planetary cores!' },
  voyager1: { q: 'What famous message-in-a-bottle is bolted to the side of Voyager 1 and 2?', choices: ['The Golden Record with Earth’s sounds & music', 'A wooden sailboat', 'A map of the ocean floor only', 'A silver telescope'], answer: 0, explain: 'The Golden Record holds greetings in 55 languages, whale songs, music, and 116 photos of Earth!' },
  voyager2: { q: 'Which planets did Voyager 2 uniquely visit on its Grand Tour?', choices: ['All four giant planets', 'Only Mercury and Venus', 'Only Mars and Pluto', 'The Sun and Earth'], answer: 0, explain: 'Voyager 2 is the only spacecraft ever to visit Jupiter, Saturn, Uranus, AND Neptune!' },
  iss: { q: 'About how many sunrises do astronauts on the International Space Station see every Earth day?', choices: ['16 sunrises', '1 sunrise', '4 sunrises', '60 sunrises'], answer: 0, explain: 'Orbiting at 27,600 km/h, the ISS circles Earth once every 90 minutes — 16 times a day!' },
  bepicolombo: { q: 'Which two space agencies teamed up to send BepiColombo to Mercury?', choices: ['ESA and JAXA (Europe & Japan)', 'NASA and SpaceX only', 'Australia and Brazil', 'Canada and Norway'], answer: 0, explain: 'BepiColombo carries two orbiters built jointly by Europe (ESA) and Japan (JAXA)!' },
  akatsuki: { q: 'What mysterious weather feature on Venus did Japan’s Akatsuki orbiter study?', choices: ['Super-rotating sulfuric acid clouds', 'Falling snowstorms', 'Liquid water hurricanes', 'Icebergs in blue oceans'], answer: 0, explain: 'Venus’s upper clouds whip around the planet in just 4 days — 60× faster than the ground spins!' },
  rosetta: { q: 'What everyday object is bilobed Comet 67P famously compared to?', choices: ['A rubber duck', 'A flat pancake', 'A tall skyscraper', 'A bicycle wheel'], answer: 0, explain: 'Comet 67P formed when two icy bodies gently collided, giving it a classic rubber-duck shape!' },
  lucy: { q: 'Which mysterious swarms of ancient asteroids is NASA’s Lucy spacecraft visiting?', choices: ['Jupiter’s Trojan asteroids', 'Saturn’s inner icy rings', 'Martian sand dunes', 'Earth’s ocean trenches'], answer: 0, explain: 'Lucy surveys fossil asteroids trapped 60° ahead of and behind Jupiter’s orbit!' },
  europa_clipper: { q: 'Why does Europa Clipper carry giant radar antennas past Jupiter’s moon Europa?', choices: ['To peer through the ice crust into a hidden ocean', 'To play radio songs to Jupiter', 'To lasso passing comets', 'To warm up the Moon'], answer: 0, explain: 'Europa’s ice shell hides a deep salty ocean with twice as much water as all of Earth’s oceans!' },
  dragonfly_cruise: { q: 'What happens to Saturn’s A-ring edges when tiny shepherd moon Daphnis passes through the Keeler Gap?', choices: ['Its gravity pulls graceful scalloped waves', 'The rings melt into rain', 'The rings vanish completely', 'The gap turns bright red'], answer: 0, explain: 'Only 8 km wide, Daphnis raises vertical and horizontal wave ripples along both gap edges!' },
  borisov: { q: 'What made comet 2I/Borisov extraordinary when spotted in August 2019?', choices: ['First confirmed interstellar comet from another star', 'Closest comet to the Sun’s core', 'Largest planet beyond Neptune', 'A fragment of Earth’s Moon'], answer: 0, explain: '2I/Borisov passed through our Solar System packed with carbon-monoxide ice from an alien star system!' },
  dart_dimorphos: { q: 'What did NASA’s 2022 DART spacecraft prove by intentionally slamming into moonlet Dimorphos?', choices: ['We can nudge an asteroid’s orbit to defend Earth', 'Asteroids are made of hollow glass', 'Dimorphos stopped orbiting the Sun', 'Rockets can melt an entire planet'], answer: 0, explain: 'DART shortened Dimorphos’s orbit around Didymos by 33 minutes, proving kinetic planetary defense works!' },
  hayabusa2_ryugu: { q: 'What unusual shape does asteroid 162173 Ryugu share with a spinning toy?', choices: ['A spinning diamond top', 'A long flat banana', 'A hollow metal ring', 'A smooth glass marble'], answer: 0, explain: 'Ryugu’s fast rotation piled loose rubble around its equator, giving it a classic spinning-top shape!' },
  chandra: { q: 'What kind of extreme cosmic objects does the Chandra X-Ray Observatory excel at studying?', choices: ['Black holes, supernovas, and super-hot gas', 'Rain clouds on Earth', 'Quiet cold pebbles on the Moon', 'Sand dunes on Mars'], answer: 0, explain: 'Chandra uses ultra-smooth nested mirrors to focus high-energy X-rays from black holes and exploded stars!' },
  dawn_vesta: { q: 'Which two giant Main Belt worlds did NASA’s ion-powered Dawn spacecraft uniquely orbit?', choices: ['Vesta and Ceres', 'Pluto and Eris', 'Phobos and Deimos', 'Io and Europa'], answer: 0, explain: 'Dawn’s gentle blue xenon ion engines let it become the first probe to orbit two worlds beyond Earth!' },
  pioneer10: { q: 'What historic golden artifact is bolted to Pioneer 10 as a greeting to deep space?', choices: ['An anodized gold plaque showing humans and Earth’s location', 'A tiny solid-gold bicycle', 'A stack of paper newspapers', 'A glass snow globe'], answer: 0, explain: 'Designed by Carl Sagan and Frank Drake, the Pioneer Plaque maps our Sun using 14 cosmic pulsars!' },
  apophis: { q: 'How close will asteroid 99942 Apophis safely fly past Earth on April 13, 2029?', choices: ['Closer than our geostationary TV satellites', 'Farther than Jupiter', 'Inside the Sun’s corona', 'Landing softly in the ocean'], answer: 0, explain: 'Apophis will safely skim about 32,000 km above Earth — close enough to see with the naked eye!' },
  lro_apollo: { q: 'What historic human traces has the Lunar Reconnaissance Orbiter photographed from above the Moon?', choices: ['Apollo landers, rover tracks, and astronaut boot trails', 'Ancient lunar skyscrapers', 'Ocean ships in lunar seas', 'Active green forests'], answer: 0, explain: 'Flying as low as 20 to 50 km up, LRO’s cameras clearly spot Apollo descent stages and rover tracks!' },
  juice: { q: 'Which giant Jovian moon will ESA’s cross-winged JUICE spacecraft become the first to orbit?', choices: ['Ganymede', 'Titan', 'Triton', 'Charon'], answer: 0, explain: 'Ganymede is the largest moon in the Solar System and the only moon with its own magnetic field!' }
};

function showSignatureCard(item, isNew) {
  const d = item.def;
  const el = $('sig-card');
  if (!el) return;
  const firstLore = (d.lore && d.lore[0]) ? `<p class="sg-body" style="opacity:.82;font-size:11.5px;margin-top:4px">${esc(d.lore[0])}</p>` : '';
  el.innerHTML = `
    <div class="sg-head">
      <span class="sg-code" style="color:#${d.color.toString(16).padStart(6, '0')}">${sigTypeGlyph(d)} ${esc(d.code)} · ${esc(d.sigClass)}</span>
      <span class="sg-status">${isNew ? 'NEW' : 'LOGGED'}</span>
      <button class="dc-close" id="btn-sg-close" aria-label="Close">✕</button>
    </div>
    <div class="sg-title">${esc(d.name)}</div>
    <div class="sg-sub">${esc(d.kind)} · ${esc(d.au)}</div>
    <p class="sg-body">${esc(d.summary)}</p>
    ${firstLore}
    ${isNew ? `<div class="dc-reward">+${d.rewardCrystals} ◆ · +${d.rewardStars} ★</div>` : ''}
    <div style="margin-top:8px;display:flex;gap:6px">
      <button type="button" class="ap-btn" id="btn-sg-read" aria-label="Listen to dossier" style="padding:0 11px">🔊 Listen</button>
      <button type="button" class="ap-btn land" id="btn-sg-trivia" style="flex:1">❓ Quick Trivia (+15 ◆)</button>
    </div>
  `;
  $('btn-sg-close').onclick = e => { e.stopPropagation(); hideSignatureCard(); };
  $('btn-sg-read').onclick = e => {
    e.stopPropagation();
    if (typeof speech !== 'undefined') speech.say(`${d.name}. ${d.summary}`, { pitch: 1.06 });
  };
  if (isNew && typeof speech !== 'undefined' && !speech.muted) {
    speech.say(`${d.name}. ${d.summary}`, { pitch: 1.06 });
  }
  $('btn-sg-trivia').onclick = e => {
    e.stopPropagation();
    hideSignatureCard();
    if (typeof window.__openQuickTrivia === 'function') {
      window.__openQuickTrivia({
        bodyId: d.linkedBody || 'earth',
        worldName: d.shortName || d.name,
        title: d.name,
        fact: d.summary,
        customQ: SIG_QUICK_TRIVIA[d.id] || null
      });
    }
  };
  show('sig-card', true);
  G.sigCardT = 15;
  layoutLeftStack();
}

function hideSignatureCard() {
  G.sigCardT = 0;
  show('sig-card', false);
}
