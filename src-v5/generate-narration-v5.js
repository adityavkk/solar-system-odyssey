#!/usr/bin/env node
/**
 * Complete v5.5 multi-cast Kokoro-82M v1.0 voiceover generator.
 * Preserves ALL existing legacy clips in narration-audio/manifest.json (so v1-v4
 * stay 100% intact) and adds studio-quality slimmed 24 kbps AAC (.m4a) voiceover
 * for every spoken line across v5.5:
 *   - ship_ai   (bf_emma)    : Starship AI / Autopilot / Telemetry / Captain Greeting
 *   - capcom    (am_michael) : Mission Control / Planetary Touchdown Briefings
 *   - science   (af_heart)   : Field Science Officer / 120 3D Surface Landmarks
 *   - codex     (bm_george)  : Documentary Narrator / Worlds, Signatures, Photos, Galaxy, Stargazing
 *   - mentor    (af_bella)   : Academy Mentor / Every Trivia Question & Explanation + Ops Cards
 *   - hangar    (am_fenrir)  : Chief Engineer / Starship, Suit & Gear Upgrades
 *
 * Flags:
 *   --dry-run       Print extracted line counts without synthesizing
 *   --kbps=24       AAC bitrate (default 24 kbps mono @ 24 kHz, slimmed MP4 atoms)
 *   --workers=6     Concurrent afconvert encoding threads
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const SRC_V5 = __dirname;
const ROOT = path.resolve(SRC_V5, '..');
const OUT_DIR = path.join(ROOT, 'narration-audio');
const MANIFEST_PATH = path.join(OUT_DIR, 'manifest.json');
const KOKORO_DIR = path.join(ROOT, '.kokoro-tts');

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run');
const kbpsArg = args.find(a => a.startsWith('--kbps='));
const KBPS = kbpsArg ? Number(kbpsArg.split('=')[1]) : 24;
const workersArg = args.find(a => a.startsWith('--workers='));
const WORKERS = workersArg ? Number(workersArg.split('=')[1]) : 6;

const ROLE_CAST = {
  ship_ai: { voice: 'bf_emma',    lang: 'en-gb', speed: 1.04 },
  capcom:  { voice: 'am_michael', lang: 'en-us', speed: 1.00 },
  science: { voice: 'af_heart',   lang: 'en-us', speed: 1.00 },
  codex:   { voice: 'bm_george',  lang: 'en-gb', speed: 1.00 },
  mentor:  { voice: 'af_bella',   lang: 'en-us', speed: 1.02 },
  hangar:  { voice: 'am_fenrir',  lang: 'en-us', speed: 1.02 }
};

function norm(s) {
  return String(s || '').trim().replace(/\s+/g, ' ');
}

function looseKey(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[—–]/g, ' ')
    .replace(/\bkm\/s\b/gi, 'kilometers per second')
    .replace(/\bm\/s[²2]\b/gi, 'meters per second squared')
    .replace(/\bkm\/h\b/gi, 'kilometers per hour')
    .replace(/\b(\d+)\s*°\s*C\b/g, '$1 degrees Celsius')
    .replace(/\b(\d+(?:\.\d+)?)\s*AU\b/g, '$1 astronomical units')
    .replace(/[^a-zA-Z0-9']+/g, ' ')
    .trim()
    .toLowerCase();
}

function cleanSpeech(raw) {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#?\w+;/g, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}◆◇◈◉◎●○▸▾◂⌖↻✓✕]/gu, ' ')
    .replace(/\bkm\/s\b/gi, 'kilometers per second')
    .replace(/\bm\/s[²2]\b/gi, 'meters per second squared')
    .replace(/\bkm\/h\b/gi, 'kilometers per hour')
    .replace(/\b(\d+)\s*°\s*C\b/g, '$1 degrees Celsius')
    .replace(/\b(\d+(?:\.\d+)?)\s*AU\b/g, '$1 astronomical units')
    .replace(/[·•◆★▸→←]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstSentence(s) {
  const t = String(s || '').trim();
  const m = t.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return m ? m[0].trim() : t;
}

function evalDataFiles(files, exportNames) {
  const ctx = {
    console, Math, Date, Map, Set, Object, Array, Number, String, Boolean, RegExp, JSON,
    STATIC_PHOTOS: {},
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => null, toDataURL: () => '' }) },
    window: {},
    EveHud: function() {}
  };
  ctx.EveHud.prototype = {};
  ctx.THREE = {
    Vector3: class { constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;} },
    Color: class { constructor(c=0){this.c=c;} }
  };
  vm.createContext(ctx);
  for (const f of files) {
    const p = path.join(SRC_V5, f);
    if (!fs.existsSync(p)) continue;
    try {
      vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f });
    } catch (err) {
      console.warn(`[warn] eval ${f}: ${err.message}`);
    }
  }
  const out = {};
  for (const name of exportNames) {
    try { out[name] = vm.runInContext(`typeof ${name} !== 'undefined' ? ${name} : undefined`, ctx); }
    catch { out[name] = undefined; }
  }
  return out;
}

function collectV5Lines(legacyManifestFiles) {
  // Map looseKey -> existing relPath for instant reuse of ALL 267 existing Kokoro clips!
  const looseToRel = new Map();
  for (const [k, rel] of Object.entries(legacyManifestFiles)) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).size > 500) {
      const lk = looseKey(k);
      if (lk && !looseToRel.has(lk)) looseToRel.set(lk, rel);
    }
  }

  const wanted = new Map(); // looseKey -> { key, spoken, role }
  const roleStats = {};
  const add = (key, role, spoken = null) => {
    const k = norm(key);
    const sp = cleanSpeech(spoken || key);
    if (!k || !sp || sp.length < 2) return;
    const lk = looseKey(k);
    if (!lk) return;
    if (looseToRel.has(lk)) return; // Already covered by an existing v1 clip! (loose lookup hits it too)
    if (wanted.has(lk)) return;
    wanted.set(lk, { key: k, spoken: sp, role });
    roleStats[role] = (roleStats[role] || 0) + 1;
  };

  // Load pure data modules safely
  const d = evalDataFiles(
    [
      '01-data.js',
      '01c-world-photos.js',
      '04d-gear.js',
      '10-eve-signatures.js',
      '10f-eve-hud-flight.js',
      '11b-v5-learning-data.js',
      '13b-v5-constellations.js',
      '16b-v5-stargaze-data.js'
    ],
    [
      'SOLAR_BODIES', 'WORLD_MISSIONS', 'COSMIC_FRIENDS', 'CATALOG',
      'WORLD_PHOTOS', 'GEAR_CATALOG',
      'COSMIC_SIGNATURES', 'SIG_QUICK_TRIVIA',
      'ESTIMATION_PROMPTS', 'SCALE_DUELS', 'EARTH_PINPOINTS',
      'SPECTRAL_SIGNALS', 'GOLDEN_RECORD_CLIPS', 'MISSION_DILEMMAS', 'DESCENT_MICRO_BANK',
      'CONSTELLATIONS', 'EXOPLANET_SYSTEMS', 'EXOPLANET_TRIVIA', 'DEEP_SKY_WONDERS',
      'STARGAZE_TARGETS', 'STARGAZE_CONSTELLATIONS', 'STARGAZE_NARRATION', 'STARGAZE_ISS_MEDIA'
    ]
  );

  // Extract EXO_QUICK_TRIVIA from 05e-challenge.js cleanly
  const s05e = fs.readFileSync(path.join(SRC_V5, '05e-challenge.js'), 'utf8');
  const eqMatch = s05e.match(/const EXO_QUICK_TRIVIA = (\{[\s\S]*?\n\});/);
  let EXO_QUICK_TRIVIA = {};
  if (eqMatch) {
    try { EXO_QUICK_TRIVIA = vm.runInNewContext('(' + eqMatch[1] + ')'); } catch {}
  }

  // 1. Ship AI & Hangar basics
  add('All starship telemetry nominal. Preparing for interplanetary transit across the Solar System.', 'ship_ai');
  add('Welcome aboard, Captain.', 'ship_ai');
  add('Explore surface landmarks or complete challenges to unlock this prestige upgrade!', 'hangar');
  if (d.CATALOG) {
    for (const cat of Object.values(d.CATALOG)) {
      const items = Array.isArray(cat) ? cat : (cat && Array.isArray(cat.items) ? cat.items : []);
      for (const it of items) if (it && it.name) add(it.name, 'hangar');
    }
  }
  if (Array.isArray(d.GEAR_CATALOG)) {
    for (const g of d.GEAR_CATALOG) {
      if (g && g.name) {
        add(g.name, 'hangar');
        add(`${g.name} installed.`, 'hangar');
      }
    }
  }

  // 2. All Solar System bodies + moons (autopilot, touchdown, codex facts, Grand Tour facts)
  const bodyById = new Map();
  const walkBody = (b) => {
    if (!b || !b.name) return;
    bodyById.set(b.id, b);
    add(`Autopilot engaged. Setting course for ${b.name}.`, 'ship_ai');
    add(`Touchdown on ${b.name}. Explore uncharted signals to unlock discoveries!`, 'capcom');
    if (b.landmark) {
      add(`Touchdown on ${b.name}. Explore ${b.landmark}!`, 'capcom');
    }
    if (b.fact) {
      add(`${b.name} ${b.fact}`, 'codex', `${b.name}. ${b.fact}`);
      add(b.fact, 'codex'); // CockpitRide Grand Tour reads info.fact directly
    }
    if (Array.isArray(b.moons)) for (const m of b.moons) walkBody(m);
  };
  for (const b of (d.SOLAR_BODIES || [])) walkBody(b);

  // 3. Space Log / Codex entries
  for (const e of (d.COSMIC_FRIENDS || [])) {
    const label = e.worldName || e.word;
    if (label && e.fact) add(`${label} ${e.fact}`, 'codex', `${label}. ${e.fact}`);
  }

  // 4. World Photo Telescope Capture captions
  if (d.WORLD_PHOTOS) {
    for (const [id, p] of Object.entries(d.WORLD_PHOTOS)) {
      if (!p || !p.note) continue;
      const meta = bodyById.get(id);
      const name = meta ? meta.name : id;
      const cap = String(p.note).split(/[.!?](\s|$)/)[0].trim();
      if (cap) add(`${name}. ${cap}.`, 'codex');
    }
  }

  // 5. All WORLD_MISSIONS trivia / reading / math questions + explanations
  for (const m of (d.WORLD_MISSIONS || [])) {
    if (!m.challenges) continue;
    for (const group of Object.values(m.challenges)) {
      const arr = Array.isArray(group) ? group : [group];
      for (const q of arr) {
        if (!q) continue;
        if (q.q) add(q.q, 'mentor');
        if (q.explain) add(q.explain, 'mentor');
      }
    }
  }

  // 6. All 3D Surface Landmarks from 06-surface-specs.js (full + first-sentence quick card!)
  const surfSrc = fs.readFileSync(path.join(SRC_V5, '06-surface-specs.js'), 'utf8');
  const unesc = s => String(s || '').replace(/\\(['"\\])/g, '$1');
  const lmRe = /name:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')[^}]*?fact:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')/gs;
  for (const m of surfSrc.matchAll(lmRe)) {
    const name = unesc(m[1] ?? m[2]);
    const fact = unesc(m[3] ?? m[4]);
    if (!name || !fact) continue;
    add(`${name} ${fact}`, 'science', `${name}. ${fact}`);
    const fs1 = firstSentence(fact);
    if (fs1 && looseKey(fs1) !== looseKey(fact)) {
      add(`${name}. ${fs1}`, 'science');
    }
  }

  // 7. All Cosmic Signatures (summaries + CockpitRide + SIG_QUICK_TRIVIA)
  for (const s of (d.COSMIC_SIGNATURES || [])) {
    if (!s || !s.name) continue;
    if (s.summary) {
      add(`${s.name}. ${s.summary}`, 'codex');
      add(s.summary, 'codex');
    }
  }
  if (d.SIG_QUICK_TRIVIA) {
    for (const q of Object.values(d.SIG_QUICK_TRIVIA)) {
      if (!q) continue;
      if (q.q) add(q.q, 'mentor');
      if (q.explain) add(q.explain, 'mentor');
    }
  }

  // 8. Cross-Disciplinary Learning Ops Cards & Descent Micro-Bank (11b)
  for (const it of (d.ESTIMATION_PROMPTS || [])) { if (it.q) add(it.q, 'mentor'); }
  for (const it of (d.SCALE_DUELS || [])) { if (it.prompt) add(it.prompt, 'mentor'); }
  for (const it of (d.EARTH_PINPOINTS || [])) { if (it.name) add(`Find ${it.name}. ${it.clue || ''}`, 'mentor'); }
  for (const it of (d.SPECTRAL_SIGNALS || [])) { if (it.prompt) add(it.prompt, 'mentor'); }
  for (const it of (d.GOLDEN_RECORD_CLIPS || [])) { if (it.prompt) add(it.prompt, 'mentor'); }
  for (const it of (d.MISSION_DILEMMAS || [])) { if (it.title) add(`${it.title}. ${it.situation || ''}`, 'mentor'); }
  for (const it of (d.DESCENT_MICRO_BANK || [])) {
    if (it.q) add(it.q, 'mentor');
    if (it.explain) add(it.explain, 'mentor');
  }

  // 9. Galaxy Explorer: Milky Way, 3D Constellations, 10 Exoplanet Systems, 6 Deep-Sky Wonders
  add('The Milky Way galaxy spans over 100,000 light-years. Our Solar System sits 26,670 light-years out on the Orion Spur.', 'codex');
  for (const c of (d.CONSTELLATIONS || [])) {
    if (c.name && c.lore) {
      for (const v of Object.values(c.lore)) {
        if (typeof v === 'string') add(`${c.name}. ${v}`, 'codex');
        else if (v && v.story) add(`${c.name}. ${v.story}`, 'codex');
      }
    }
    if (c.name && c.summary) add(`${c.name}. ${c.summary}`, 'codex');
  }
  for (const sys of (d.EXOPLANET_SYSTEMS || [])) {
    if (sys.name && sys.summary) add(`${sys.name}. ${sys.summary}`, 'codex');
    if (Array.isArray(sys.facts) && sys.facts[0]) add(sys.facts[0], 'codex');
    for (const p of (sys.planets || [])) {
      if (p.fact) {
        add(p.fact, 'codex');
        if (p.name) add(`${p.name}. ${p.fact}`, 'codex');
      }
    }
  }
  const addTriviaDict = (dict) => {
    if (!dict) return;
    for (const arr of Object.values(dict)) {
      const list = Array.isArray(arr) ? arr : [arr];
      for (const q of list) {
        if (!q) continue;
        if (q.q) add(q.q, 'mentor');
        if (q.explain) add(q.explain, 'mentor');
      }
    }
  };
  addTriviaDict(d.EXOPLANET_TRIVIA);
  addTriviaDict(EXO_QUICK_TRIVIA);
  for (const w of (d.DEEP_SKY_WONDERS || [])) {
    if (w.name && w.summary) add(`${w.name}. ${w.summary}`, 'codex');
  }

  // 10. Earth Stargazing Observatory & 4 Minigames (16b)
  for (const tg of (d.STARGAZE_TARGETS || [])) {
    if (tg.fact) {
      add(tg.fact, 'codex');
      if (tg.name) add(`${tg.name}. ${tg.fact}`, 'codex');
    }
    if (tg.clue) add(tg.clue, 'capcom');
    if (tg.trivia) {
      if (tg.trivia.q) add(tg.trivia.q, 'mentor');
      if (tg.trivia.explain) add(tg.trivia.explain, 'mentor');
    }
  }
  if (d.STARGAZE_ISS_MEDIA) {
    const im = d.STARGAZE_ISS_MEDIA;
    if (im.fact) add(im.fact, 'codex');
    if (im.trivia) {
      if (im.trivia.q) add(im.trivia.q, 'mentor');
      if (im.trivia.explain) add(im.trivia.explain, 'mentor');
    }
  }
  for (const c of (d.STARGAZE_CONSTELLATIONS || [])) {
    if (c.story) add(c.story, 'codex');
  }
  if (d.STARGAZE_NARRATION) {
    const walkNarr = (v) => {
      if (typeof v === 'string') add(v, 'capcom');
      else if (Array.isArray(v)) v.forEach(walkNarr);
      else if (v && typeof v === 'object') Object.values(v).forEach(walkNarr);
    };
    walkNarr(d.STARGAZE_NARRATION);
  }

  // 11. Landable Exoplanets touchdown & landmarks (06-surface-specs.js EXOPLANET_SURFACE_META)
  const exoMetaMatch = surfSrc.match(/const EXOPLANET_SURFACE_META = (\{[\s\S]*?\n\});/);
  if (exoMetaMatch) {
    try {
      const exoMeta = vm.runInNewContext('(' + exoMetaMatch[1] + ')');
      for (const em of Object.values(exoMeta || {})) {
        if (!em || !em.name) continue;
        add(`Autopilot engaged. Setting course for ${em.name}.`, 'ship_ai');
        add(`Touchdown on ${em.name}. Explore uncharted signals to unlock discoveries!`, 'capcom');
        if (em.landmark) add(`Touchdown on ${em.name}. Explore ${em.landmark}!`, 'capcom');
      }
    } catch (err) {
      console.warn('[warn] EXOPLANET_SURFACE_META parse:', err.message);
    }
  }

  // 12. Aerospace Hangar 5-Pillar Upgrades Marks I–IV (04c-hangar-codex.js & 04e-progression.js)
  const hangarRomans = ['I', 'II', 'III', 'IV'];
  const pillarNames = new Set([
    'Starship Propulsion', 'Hover-Rover Rig', 'EVA Exo-Suit', 'Science Array', 'Companion Drone'
  ]);
  for (const fn of ['04c-hangar-codex.js', '04e-progression.js']) {
    const p = path.join(SRC_V5, fn);
    if (!fs.existsSync(p)) continue;
    const src = fs.readFileSync(p, 'utf8');
    for (const m of src.matchAll(/id:\s*'(?:ship|rover|suit|science|drone)',\s*name:\s*'([^']+)'/g)) {
      pillarNames.add(m[1]);
    }
  }
  for (const pn of pillarNames) {
    for (const r of hangarRomans) add(`${pn} Mark ${r} installed.`, 'hangar');
  }

  // 13. All 7 Witness Points Documentary Narrations (37-v14-witness-points.js)
  const wpPath = path.join(SRC_V5, '37-v14-witness-points.js');
  if (fs.existsSync(wpPath)) {
    const wpSrc = fs.readFileSync(wpPath, 'utf8');
    for (const m of wpSrc.matchAll(/narration:\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g)) {
      const line = unesc(m[1] ?? m[2]);
      if (line) add(line, 'codex');
    }
  }

  // 14. All 8 Planetarium Guided Tour Narrations (36-v12-profiles-tour.js)
  const tourPath = path.join(SRC_V5, '36-v12-profiles-tour.js');
  if (fs.existsSync(tourPath)) {
    const tourSrc = fs.readFileSync(tourPath, 'utf8');
    for (const m of tourSrc.matchAll(/narration:\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g)) {
      const line = unesc(m[1] ?? m[2]);
      if (line) add(line, 'codex');
    }
  }

  // 15. Comets (Halley's Comet & Comet 67P) autopilot, touchdown, landmarks & facts
  const COMET_METAS = [
    {
      id: 'comet', name: "Halley's Comet", landmark: 'Anti-Sunward Ion & Dust Tails',
      fact: 'Halley’s Comet is a cosmic snowball whose shimmering tails ALWAYS point directly away from the Sun, pushed by solar wind!'
    },
    {
      id: 'comet_67p', name: 'Comet 67P', landmark: 'Active Outgassing Cryo-Jets'
    }
  ];
  for (const cm of COMET_METAS) {
    bodyById.set(cm.id, cm);
    add(`Autopilot engaged. Setting course for ${cm.name}.`, 'ship_ai');
    add(`Touchdown on ${cm.name}. Explore uncharted signals to unlock discoveries!`, 'capcom');
    add(`Touchdown on ${cm.name}. Explore ${cm.landmark}!`, 'capcom');
    if (cm.fact) {
      add(`${cm.name} ${cm.fact}`, 'codex', `${cm.name}. ${cm.fact}`);
      add(cm.fact, 'codex');
    }
  }
  const evPath = path.join(SRC_V5, '35-v12-cosmic-events.js');
  if (fs.existsSync(evPath)) {
    const evSrc = fs.readFileSync(evPath, 'utf8');
    const cSpecM0 = evSrc.match(/const COMET_SURFACE_SPEC = (\{[\s\S]*?\n  \});/);
    if (cSpecM0) {
      try {
        const cSpecs0 = vm.runInNewContext('(' + cSpecM0[1] + ')') || {};
        for (const spec of Object.values(cSpecs0)) {
          for (const ft of (spec?.features || [])) {
            if (!ft?.name || !ft?.fact) continue;
            add(`${ft.name} ${ft.fact}`, 'science', `${ft.name}. ${ft.fact}`);
            const fs1 = firstSentence(ft.fact);
            if (fs1 && looseKey(fs1) !== looseKey(ft.fact)) add(`${ft.name}. ${fs1}`, 'science');
          }
        }
      } catch (err) {
        console.warn('[warn] COMET_SURFACE_SPEC landmark parse:', err.message);
      }
    }
  }

  // 16. ALL Reachable NASA Media Archive Read-Aloud Dossiers via the ACTUAL runtime NasaMediaArchive builders!
  //     Covers CATALOG, getForSignature(sigId) for every signature, getForWorld(bodyId) for every body/moon/dwarf/comet/exo,
  //     getForLandmark(bodyId, featId, featName) for every landmark, and getForInteractable(bodyId, actId)!
  const nasaPath = path.join(SRC_V5, '28-v9-nasa-media-archive.js');
  if (fs.existsSync(nasaPath)) {
    try {
      const nasaCtx = {
        console, Math, Date, Map, Set, Object, Array, Number, String, Boolean, RegExp, JSON,
        encodeURIComponent, decodeURIComponent,
        STATIC_PHOTOS: {},
        document: {
          createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }),
          getElementById: () => null,
          querySelector: () => null,
          querySelectorAll: () => [],
          addEventListener() {},
          head: { appendChild() {} },
          body: { appendChild() {}, classList: { add() {}, remove() {}, toggle() {} } }
        },
        addEventListener() {},
        removeEventListener() {},
        setTimeout, clearTimeout,
        window: {},
        EveHud: function () {}
      };
      nasaCtx.EveHud.prototype = {};
      nasaCtx.window = nasaCtx;
      nasaCtx.THREE = {
        Vector3: class { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } },
        Color: class { constructor(c = 0) { this.c = c; } }
      };
      vm.createContext(nasaCtx);
      for (const f of ['01-data.js', '01c-world-photos.js', '06-surface-specs.js', '10-eve-signatures.js', '28-v9-nasa-media-archive.js']) {
        const fp = path.join(SRC_V5, f);
        if (fs.existsSync(fp)) vm.runInContext(fs.readFileSync(fp, 'utf8'), nasaCtx, { filename: f });
      }
      // Provide exact runtime getBodyMeta (matching 05-game.js) so _buildDynamicWorldEntry produces identical titles & hooks!
      nasaCtx.getBodyMeta = (bid) => {
        if (bodyById.has(bid)) return bodyById.get(bid);
        const exoMap = nasaCtx.EXOPLANET_SURFACE_META || {};
        if (exoMap[bid]) return exoMap[bid];
        return null;
      };
      const api = nasaCtx.NasaMediaArchive;
      if (api) {
        const addNasaEntry = (cur) => {
          if (!cur || !cur.title) return;
          const line = `${cur.title}. ${cur.historyHook || ''} ${cur.caption || ''}`.trim();
          if (line) add(line, 'codex');
        };
        for (const cur of (api.getAll?.() || [])) addNasaEntry(cur);
        for (const s of (d.COSMIC_SIGNATURES || [])) {
          if (s?.id) addNasaEntry(api.getForSignature?.(s.id));
        }
        // Every body, moon, dwarf planet, comet & exoplanet
        const allBodyIds = new Set([...bodyById.keys(), ...Object.keys(d.WORLD_PHOTOS || {}), ...Object.keys(nasaCtx.EXOPLANET_SURFACE_META || {}), 'comet', 'comet_67p']);
        for (const bid of allBodyIds) {
          addNasaEntry(api.getForWorld?.(bid));
        }
        // Every surface landmark & interactable across SURFACE_SPECS (read lexical const via vm.runInContext!)
        const specs = vm.runInContext('typeof SURFACE_SPECS !== "undefined" ? SURFACE_SPECS : {}', nasaCtx) || {};
        for (const [bid, spec] of Object.entries(specs)) {
          for (const ft of (spec?.features || [])) {
            if (ft && (ft.id || ft.name)) addNasaEntry(api.getForLandmark?.(bid, ft.id || '', ft.name || ''));
          }
          for (const act of (spec?.interactables || [])) {
            if (act?.id) addNasaEntry(api.getForInteractable?.(bid, act.id));
          }
        }
        // Also check COMET_SURFACE_SPEC features for comet_67p / comet landmark dossiers
        if (fs.existsSync(evPath)) {
          const evSrc2 = fs.readFileSync(evPath, 'utf8');
          const cSpecM = evSrc2.match(/const COMET_SURFACE_SPEC = (\{[\s\S]*?\n  \});/);
          if (cSpecM) {
            try {
              const cSpecs = vm.runInNewContext('(' + cSpecM[1] + ')') || {};
              for (const [bid, spec] of Object.entries(cSpecs)) {
                for (const ft of (spec?.features || [])) {
                  if (ft && (ft.id || ft.name)) addNasaEntry(api.getForLandmark?.(bid, ft.id || '', ft.name || ''));
                }
              }
            } catch {}
          }
        }
        // Also extract every explicit INTERACTABLE_TO_CATALOG key directly
        const nasaSrc = fs.readFileSync(nasaPath, 'utf8');
        const actMatch = nasaSrc.match(/const INTERACTABLE_TO_CATALOG = (\{[\s\S]*?\n  \});/);
        if (actMatch) {
          const actObj = vm.runInNewContext('(' + actMatch[1] + ')') || {};
          for (const actId of Object.keys(actObj)) addNasaEntry(api.getForInteractable?.('', actId));
        }
      }
    } catch (err) {
      console.warn('[warn] NasaMediaArchive runtime eval:', err.message);
    }
  }

  return { wanted: [...wanted.values()], roleStats };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const existing = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
    : { engine: 'kokoro-v1.0', voice: 'multi-cast (6 voices)', files: {} };
  const manifestFiles = { ...(existing.files || {}) };
  const legacyCount = Object.keys(manifestFiles).length;

  const { wanted, roleStats } = collectV5Lines(manifestFiles);
  console.log(`Legacy preserved clips: ${legacyCount}`);
  console.log(`New unique v5.5 spoken lines to ensure: ${wanted.length}`);
  for (const [r, n] of Object.entries(roleStats).sort((a,b) => b[1]-a[1])) {
    console.log(`  - ${r.padEnd(8)} (${ROLE_CAST[r].voice}): ${n}`);
  }
  const estMb = (wanted.length * 10.5) / 1024;
  console.log(`Estimated new disk size @ ${KBPS} kbps slimmed AAC: ~${estMb.toFixed(1)} MB (total ~${(legacyCount*0.056 + estMb).toFixed(1)} MB)`);

  if (DRY) return;

  const jobs = [];
  for (const { key, spoken, role } of wanted) {
    const cast = ROLE_CAST[role];
    const hash = crypto
      .createHash('sha1')
      .update(`${cast.voice}:${cast.lang}:${cast.speed}:${spoken}`)
      .digest('hex')
      .slice(0, 12);
    const rel = `narration-audio/${hash}.m4a`;
    const abs = path.join(ROOT, rel);
    manifestFiles[key] = rel;
    jobs.push([spoken, abs, cast.voice, cast.lang, cast.speed]);
  }

  const jobsPath = path.join(KOKORO_DIR, 'jobs-v55.json');
  fs.writeFileSync(jobsPath, JSON.stringify(jobs));

  const pyBin = path.join(KOKORO_DIR, 'venv', 'bin', 'python');
  const scriptPath = path.join(KOKORO_DIR, 'batch_tts.py');
  const modelPath = path.join(KOKORO_DIR, 'models', 'kokoro-v1.0.onnx');
  const voicesPath = path.join(KOKORO_DIR, 'models', 'voices-v1.0.bin');

  execFileSync(pyBin, [scriptPath, jobsPath, modelPath, voicesPath, String(WORKERS), String(KBPS)], { stdio: 'inherit' });
  try { fs.unlinkSync(jobsPath); } catch {}

  // Drop any manifest entry whose file failed to generate
  let verifiedFiles = {};
  let missing = 0;
  for (const [k, rel] of Object.entries(manifestFiles)) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).size > 500) verifiedFiles[k] = rel;
    else missing++;
  }
  const uniqueDisk = new Set(Object.values(verifiedFiles)).size;
  const out = {
    engine: 'kokoro-v1.0',
    voice: 'multi-cast (6 voices)',
    cast: Object.fromEntries(Object.entries(ROLE_CAST).map(([r, v]) => [r, v.voice])),
    count: Object.keys(verifiedFiles).length,
    uniqueFiles: uniqueDisk,
    files: verifiedFiles
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(out, null, 2));
  console.log(`Wrote narration-audio/manifest.json: ${out.count} keys -> ${uniqueDisk} unique .m4a files (missing: ${missing}).`);
}

main();
