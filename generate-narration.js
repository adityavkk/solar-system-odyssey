#!/usr/bin/env node
/**
 * One-shot static narration pre-generator using isolated local Kokoro-82M (.kokoro-tts/).
 * Assigns distinct Kokoro voices by narrative role:
 *   - ship_ai   (bf_emma)    : Starship AI / Autopilot / Telemetry / Captain Greeting
 *   - capcom    (am_michael) : Mission Control / Planetary Touchdown Briefings
 *   - science   (af_heart)   : Field Science Officer / 3D Surface Landmark Scans
 *   - codex     (bm_george)  : Cosmos Documentary Narrator / Space Log World Facts
 *   - mentor    (af_bella)   : Academy Quiz Mentor / Trivia, Reading & Math Explanations
 *   - hangar    (am_fenrir)  : Chief Engineer / Starship & Suit Upgrades
 *
 * Pass --voice <voice_id> to override all roles with a single voice.
 * Pass --prune (default: on) to clean unreferenced .m4a files from narration-audio/.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = __dirname;
const SRC_DIR = path.join(ROOT, 'src');
const OUT_DIR = path.join(ROOT, 'narration-audio');
const KOKORO_DIR = path.join(ROOT, '.kokoro-tts');

const args = process.argv.slice(2);
const voiceIdx = args.indexOf('--voice');
const SINGLE_VOICE = voiceIdx >= 0 && args[voiceIdx + 1] ? args[voiceIdx + 1] : null;
const NO_PRUNE = args.includes('--no-prune');

const ROLE_CAST = {
  ship_ai: { voice: 'bf_emma',    lang: 'en-gb', speed: 1.04, label: 'Starship AI (Navigation & Telemetry)' },
  capcom:  { voice: 'am_michael', lang: 'en-us', speed: 1.00, label: 'Mission Control (Touchdown Briefings)' },
  science: { voice: 'af_heart',   lang: 'en-us', speed: 1.00, label: 'Field Science Officer (3D Landmark Scans)' },
  codex:   { voice: 'bm_george',  lang: 'en-gb', speed: 1.00, label: 'Astronomy Narrator (Space Log Facts)' },
  mentor:  { voice: 'af_bella',   lang: 'en-us', speed: 1.02, label: 'Academy Mentor (Quiz Explanations)' },
  hangar:  { voice: 'am_fenrir',  lang: 'en-us', speed: 1.02, label: 'Chief Engineer (Hangar Upgrades)' }
};

function getCast(role) {
  if (SINGLE_VOICE) {
    return {
      voice: SINGLE_VOICE,
      lang: SINGLE_VOICE.startsWith('b') ? 'en-gb' : 'en-us',
      speed: 1.0,
      role
    };
  }
  return { ...ROLE_CAST[role], role };
}

function norm(str) {
  return String(str || '').trim().replace(/\s+/g, ' ');
}

function collectAllSpokenLines() {
  const dataSrc = fs.readFileSync(path.join(SRC_DIR, '01-data.js'), 'utf8');
  const surfSrc = fs.readFileSync(path.join(SRC_DIR, '06-surface-worlds.js'), 'utf8');
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(
    dataSrc + '\n;this.__d = { SOLAR_BODIES, WORLD_MISSIONS, COSMIC_FRIENDS, CATALOG };',
    ctx
  );
  const { SOLAR_BODIES, WORLD_MISSIONS, COSMIC_FRIENDS, CATALOG } = ctx.__d;

  const entries = new Map(); // normalized lookupKey -> { spoken, role }
  const add = (key, role, spoken = null) => {
    const k = norm(key);
    const sp = norm(spoken || key);
    if (k && !entries.has(k)) entries.set(k, { spoken: sp, role });
  };

  // 1. Starship AI / Flight Computer
  add('All starship telemetry nominal. Preparing for interplanetary transit across the Solar System.', 'ship_ai');
  add('Welcome aboard, Captain.', 'ship_ai');

  // 2. Hangar Quartermaster / Chief Engineer
  add('Explore surface landmarks or complete challenges to unlock this prestige upgrade!', 'hangar');
  for (const cat of Object.values(CATALOG)) {
    const items = Array.isArray(cat) ? cat : (cat && Array.isArray(cat.items) ? cat.items : []);
    for (const it of items) {
      if (it && it.name) add(it.name, 'hangar');
    }
  }

  // 3. All Solar System bodies & moons
  const addBody = (b) => {
    if (!b || !b.name) return;
    add(`Autopilot engaged. Setting course for ${b.name}.`, 'ship_ai');
    if (b.landmark) {
      add(`Touchdown on ${b.name}. Explore ${b.landmark} and scan the surface features!`, 'capcom');
    }
    if (b.fact) add(`${b.name} ${b.fact}`, 'codex', `${b.name}. ${b.fact}`);
  };
  for (const b of SOLAR_BODIES) {
    addBody(b);
    if (Array.isArray(b.moons)) {
      for (const m of b.moons) addBody(m);
    }
  }

  // 4. Space Log / Codex entries
  for (const entry of COSMIC_FRIENDS) {
    const label = entry.worldName || entry.word;
    if (label && entry.fact) add(`${label} ${entry.fact}`, 'codex', `${label}. ${entry.fact}`);
  }

  // 5. Trivia / Reading / Math challenge explanations
  for (const m of WORLD_MISSIONS) {
    if (!m.challenges) continue;
    for (const group of Object.values(m.challenges)) {
      const arr = Array.isArray(group) ? group : [group];
      for (const q of arr) {
        if (q && q.explain) add(`Correct. ${q.explain}`, 'mentor');
      }
    }
  }

  // 6. All 54 3D surface landmarks
  const unesc = s => (s || '').replace(/\\(['"])/g, '$1');
  const lmRe = /name:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')[^}]*?fact:\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')/gs;
  for (const m of surfSrc.matchAll(lmRe)) {
    const name = unesc(m[1] ?? m[2]);
    const fact = unesc(m[3] ?? m[4]);
    add(`${name} ${fact}`, 'science', `${name}. ${fact}`);
  }

  return [...entries.entries()];
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const pairs = collectAllSpokenLines();

  const roleCounts = {};
  const manifest = {};
  const keepFiles = new Set(['manifest.json']);
  const jobs = [];

  for (const [key, { spoken, role }] of pairs) {
    const cast = getCast(role);
    roleCounts[role] = (roleCounts[role] || 0) + 1;
    const hash = crypto
      .createHash('sha1')
      .update(`${cast.voice}:${cast.lang}:${cast.speed}:${spoken}`)
      .digest('hex')
      .slice(0, 12);
    const filename = `${hash}.m4a`;
    const relPath = `narration-audio/${filename}`;
    const absPath = path.join(ROOT, relPath);
    keepFiles.add(filename);
    manifest[key] = relPath;
    jobs.push([spoken, absPath, cast.voice, cast.lang, cast.speed]);
  }

  console.log(`Extracted ${pairs.length} unique spoken lines across ${Object.keys(roleCounts).length} voice roles:`);
  for (const [role, count] of Object.entries(roleCounts)) {
    const c = getCast(role);
    console.log(`  - ${role.padEnd(8)} (${c.voice}, ${c.lang}): ${count} lines`);
  }

  const jobsPath = path.join(KOKORO_DIR, 'jobs.json');
  fs.writeFileSync(jobsPath, JSON.stringify(jobs));

  const pyBin = path.join(KOKORO_DIR, 'venv', 'bin', 'python');
  const scriptPath = path.join(KOKORO_DIR, 'batch_tts.py');
  const modelPath = path.join(KOKORO_DIR, 'models', 'kokoro-v1.0.onnx');
  const voicesPath = path.join(KOKORO_DIR, 'models', 'voices-v1.0.bin');

  execFileSync(pyBin, [scriptPath, jobsPath, modelPath, voicesPath, '4'], { stdio: 'inherit' });
  fs.unlinkSync(jobsPath);

  // Prune old unreferenced .m4a files so disk usage stays minimal
  if (!NO_PRUNE) {
    let pruned = 0;
    for (const f of fs.readdirSync(OUT_DIR)) {
      if (f.endsWith('.m4a') && !keepFiles.has(f)) {
        fs.unlinkSync(path.join(OUT_DIR, f));
        pruned++;
      }
    }
    if (pruned > 0) console.log(`Pruned ${pruned} unused legacy audio files.`);
  }

  const manifestOut = {
    engine: 'kokoro-v1.0',
    voice: SINGLE_VOICE || 'multi-cast (6 voices)',
    cast: SINGLE_VOICE ? { all: SINGLE_VOICE } : Object.fromEntries(
      Object.entries(ROLE_CAST).map(([r, v]) => [r, v.voice])
    ),
    count: pairs.length,
    files: manifest
  };
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifestOut, null, 2));
  console.log(`Wrote narration-audio/manifest.json (${pairs.length} entries).`);
}

main();
