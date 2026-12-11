// Build Solar System Odyssey v5 into ONE self-contained HTML file.
//
//   node src-v5/build.js                  -> CosmicSpellExplorer-v5.html
//                                            (narration from sibling narration-audio/ if present,
//                                             device voice otherwise)
//   node src-v5/build.js --embed-audio    -> CosmicSpellExplorer-v5-portable.html
//        [--embed-audio=20] [--codec=aach]   (all 267 clips re-encoded with afconvert and inlined)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');

const srcDir = __dirname;
const rootDir = path.resolve(srcDir, '..');
const vendorDir = path.join(rootDir, 'vendor');
const cacheRoot = path.join(rootDir, '.cache');

const args = process.argv.slice(2);
const embedArg = args.find(a => a === '--embed-audio' || a.startsWith('--embed-audio='));
const EMBED = !!embedArg;
const KBPS = embedArg && embedArg.includes('=') ? Number(embedArg.split('=')[1]) : 24;
const CODEC = (args.find(a => a.startsWith('--codec=')) || '--codec=aac').split('=')[1];
const outHtmlPath = path.join(rootDir, EMBED ? 'CosmicSpellExplorer-v5-portable.html' : 'CosmicSpellExplorer-v5.html');

const JS_FILES = [
  '01-data.js',
  '01b-platform.js',
  '01c-world-photos.js',
  '02-materials-textures.js',
  '02c-planet-shaders.js',
  '02d-planet-materials.js',
  '03b-space-fx.js',
  '02b-models.js',
  '02f-astronaut-v5.js',
  '02e-models-props.js',
  '03-solar-world.js',
  '03c-comet-radar.js',
  '04-audio-save.js',
  '04b-narration.js',
  '04c-hangar-codex.js',
  '04d-gear.js',
  '04e-progression.js',
  '07-postfx.js',
  '06-surface-specs.js',
  '06b-surface-world.js',
  '06c-surface-builders.js',
  '06f-surface-vista.js',
  '06g-surface-camera.js',
  '06d-rover.js',
  '06e-surface-toys.js',
  ...(fs.existsSync(path.join(srcDir, 'planets'))
    ? fs.readdirSync(path.join(srcDir, 'planets')).filter(f => f.endsWith('.js')).sort().map(f => path.join('planets', f))
    : []),
  '06h-survey-route.js',
  '14-v5-surface-tools.js',
  '20-v6-surface-outpost.js',
  '25-v7-first-light.js',
  '08-touch-controls.js',
  '09-space-gameplay.js',
  '10a-eve-units.js',
  '10-eve-signatures.js',
  '10d-eve-sig-models.js',
  '10e-eve-sig-scanner.js',
  '10b-eve-warp-tactical.js',
  '10g-eve-orbit-tactical.js',
  '10c-eve-hud.js',
  '10f-eve-hud-flight.js',
  '22-v7-hud-focus.js',
  '11-v5-camera-flight.js',
  '11b-v5-learning-data.js',
  '11c-v5-learning-ui.js',
  '12-v5-spaceports.js',
  '12b-v5-rocket-sim.js',
  '12c-v5-station.js',
  '13b-v5-constellations.js',
  '13-v5-galaxy.js',
  '13c-v5-solar-extras.js',
  '23-v7-camera-director.js',
  '18-v6-living-cosmos.js',
  '19-v6-physics-sandbox.js',
  '15-v5-cockpit-ride.js',
  '16b-v5-stargaze-data.js',
  '16-v5-stargaze.js',
  '17-v6-interstellar.js',
  '21-v6-photo-studio.js',
  '27-v7-journal.js',
  '28-v9-nasa-media-archive.js',
  '29-v9-rumor-mystery-web.js',
  '30-v9-surface-expedition.js',
  '31-v9-cosmic-history-lab.js',
  '32-v10-engine-config.js',
  '33-v11-discovery-fog.js',
  '34-v11-object-tracking.js',
  '35-v12-cosmic-events.js',
  '36-v12-profiles-tour.js',
  '05b-hud-ui.js',
  '05k-ops-puzzles.js',
  '05e-challenge.js',
  '05f-progress.js',
  '05g-photo-ui.js',
  '05-game.js',
  '05l-game-flow.js',
  '05d-flight.js',
  '05m-flight-roam.js',
  '05h-space-events.js',
  '05i-missions.js',
  '05j-v3-hooks.js',
  '05c-input-boot.js'
];

const threeObjExpr = `{
  Scene: Ws, Group: Et, Object3D: ze, Mesh: Gt, InstancedMesh: es, Points: ia, Sprite: Ii,
  PerspectiveCamera: $e, OrthographicCamera: Ko, WebGLRenderer: Gs, WebGLRenderTarget: li,
  DirectionalLight: Zs, HemisphereLight: $s, Fog: ta,
  MeshBasicMaterial: Pe, MeshToonMaterial: en, ShaderMaterial: yn, PointsMaterial: Ur, SpriteMaterial: hi,
  BufferGeometry: Ae, BufferAttribute: tn, InstancedBufferAttribute: na, Float32BufferAttribute: Yt,
  BoxGeometry: Pn, SphereGeometry: Ze, CylinderGeometry: on, ConeGeometry: Dn,
  TorusGeometry: Le, RingGeometry: fa, CircleGeometry: qs, PlaneGeometry: Vs,
  CapsuleGeometry: Pi, OctahedronGeometry: ua, DodecahedronGeometry: ca, ExtrudeGeometry: ha, LatheGeometry: Gc,
  Texture: hn, CanvasTexture: Ln, DataTexture: ts,
  Vector2: rt, Vector3: A, Vector4: Ie, Plane: ii, Color: Ft, Euler: In, Quaternion: un,
  Matrix4: he, Matrix3: jt, Box3: Cn, Sphere: Ci, CatmullRomCurve3: Xs, Shape: Fr, EllipseCurve: Nr,
  Clock: ma, Raycaster: Hr,
  FrontSide: Ai, BackSide: Te, DoubleSide: Xe, NormalBlending: Ei, AdditiveBlending: oi,
  SRGBColorSpace: Ge, NearestFilter: qe, LinearFilter: Wn, RGBAFormat: rn,
  RepeatWrapping: Gl, ClampToEdgeWrapping: Ki, MathUtils: Li
}`;

const kb = n => (n / 1024).toFixed(0) + ' KB';
const mb = n => (n / 1048576).toFixed(2) + ' MB';
const normKey = t => String(t || '').trim().replace(/\s+/g, ' ');

// ---------------------------------------------------------------------------
// MP4 slimming: afconvert writes a ~2.6 KB `free` atom and a 250 B `udta`
// atom per clip. Drop both and shift the stco chunk offsets so the file stays
// valid. Saves ~2.9 KB x 267 clips (~0.77 MB before base64).
// ---------------------------------------------------------------------------
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'dinf', 'edts']);
const DROP_TOP = new Set(['free', 'skip', 'udta', 'wide']);

function parseAtoms(buf, start, end) {
  const out = [];
  let p = start;
  while (p + 8 <= end) {
    let size = buf.readUInt32BE(p);
    const type = buf.toString('latin1', p + 4, p + 8);
    let hdr = 8;
    if (size === 1) { size = Number(buf.readBigUInt64BE(p + 8)); hdr = 16; }
    else if (size === 0) size = end - p;
    if (size < hdr || p + size > end) throw new Error('bad atom ' + type);
    out.push({ type, start: p, size, hdr });
    p += size;
  }
  return out;
}

function rebuildAtom(buf, atom) {
  if (!CONTAINERS.has(atom.type)) return buf.subarray(atom.start, atom.start + atom.size);
  const kids = parseAtoms(buf, atom.start + atom.hdr, atom.start + atom.size)
    .filter(c => c.type !== 'udta' && c.type !== 'free')
    .map(c => rebuildAtom(buf, c));
  const body = Buffer.concat(kids);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8, 0);
  head.write(atom.type, 4, 'latin1');
  return Buffer.concat([head, body]);
}

function patchChunkOffsets(moov, delta) {
  const walk = (start, end) => {
    for (const a of parseAtoms(moov, start, end)) {
      if (CONTAINERS.has(a.type)) walk(a.start + a.hdr, a.start + a.size);
      else if (a.type === 'stco' || a.type === 'co64') {
        const n = moov.readUInt32BE(a.start + 12);
        for (let i = 0; i < n; i++) {
          if (a.type === 'stco') {
            const o = a.start + 16 + i * 4;
            moov.writeUInt32BE(moov.readUInt32BE(o) - delta, o);
          } else {
            const o = a.start + 16 + i * 8;
            moov.writeBigUInt64BE(moov.readBigUInt64BE(o) - BigInt(delta), o);
          }
        }
      }
    }
  };
  walk(8, moov.length);
}

function slimMp4(buf) {
  const top = parseAtoms(buf, 0, buf.length);
  const mdat = top.find(a => a.type === 'mdat');
  if (!mdat || !top.some(a => a.type === 'moov')) return buf;
  const parts = [];
  let newMdatStart = 0, moovBuf = null;
  for (const a of top) {
    if (DROP_TOP.has(a.type)) continue;
    let piece = a.type === 'moov' ? rebuildAtom(buf, a) : buf.subarray(a.start, a.start + a.size);
    if (a.type === 'moov') { piece = Buffer.from(piece); moovBuf = piece; }
    if (a.type === 'mdat') newMdatStart = parts.reduce((s, b) => s + b.length, 0);
    parts.push(piece);
  }
  const delta = mdat.start - newMdatStart;
  if (delta) patchChunkOffsets(moovBuf, delta);
  return Buffer.concat(parts);
}

// ---------------------------------------------------------------------------
// Narration
// ---------------------------------------------------------------------------
function run(cmd, argv) {
  return new Promise((res, rej) => execFile(cmd, argv, (err, so, se) => err ? rej(new Error(se || err.message)) : res(so)));
}

async function encodeClips(files) {
  const dir = path.join(cacheRoot, `narration-${CODEC}-${KBPS}`);
  fs.mkdirSync(dir, { recursive: true });
  let haveAfconvert = true;
  try { await run('afconvert', ['-h']); } catch (e) { haveAfconvert = !/ENOENT/.test(e.message); }
  if (!haveAfconvert) console.warn('afconvert not found: embedding original clips without re-encoding.');

  const urls = [...new Set(Object.values(files))];
  const data = {};
  let rawBytes = 0, srcBytes = 0, i = 0, failed = 0;
  const worker = async () => {
    while (i < urls.length) {
      const url = urls[i++];
      const src = path.join(rootDir, url);
      if (!fs.existsSync(src)) { failed++; continue; }
      srcBytes += fs.statSync(src).size;
      let bytes;
      const rawBuf = fs.readFileSync(src);
      const slimRaw = slimMp4(rawBuf);
      // Clips already pre-encoded & slimmed at target 24 kbps (no free/udta atoms) skip generational re-encode
      if (KBPS === 24 && CODEC === 'aac' && slimRaw.length === rawBuf.length) {
        bytes = rawBuf;
      } else if (haveAfconvert) {
        const out = path.join(dir, path.basename(url));
        if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(src).mtimeMs) {
          await run('afconvert', ['-f', 'm4af', '-d', `${CODEC}@24000`, '-b', String(KBPS * 1000), '-s', '0', src, out]);
        }
        bytes = slimMp4(fs.readFileSync(out));
      } else {
        bytes = slimRaw;
      }
      rawBytes += bytes.length;
      data[url] = bytes.toString('base64');
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, os.cpus().length || 4) }, worker));
  return { data, rawBytes, srcBytes, count: urls.length - failed, failed };
}

async function narrationCode() {
  const manifestPath = path.join(rootDir, 'narration-audio', 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.log('No narration-audio/manifest.json: narration will use the device voice.');
    return { code: 'const STATIC_NARRATION_MAP = null;\nconst STATIC_NARRATION_DATA = null;\n', stats: null };
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const files = {};
  for (const [k, v] of Object.entries(manifest.files || {})) files[normKey(k)] = v;
  let code = `const STATIC_NARRATION_META = ${JSON.stringify({ engine: manifest.engine, voice: manifest.voice, count: manifest.count })};\n`;
  code += `const STATIC_NARRATION_MAP = ${JSON.stringify(files)};\n`;
  if (!EMBED) {
    console.log(`Narration manifest: ${manifest.engine}, ${manifest.count} clips (loaded from sibling narration-audio/ at runtime).`);
    return { code: code + 'const STATIC_NARRATION_DATA = null;\n', stats: null };
  }
  const t0 = Date.now();
  const enc = await encodeClips(files);
  console.log(`Embedded ${enc.count} clips (${CODEC.toUpperCase()} ${KBPS} kbps CBR, slimmed): ${mb(enc.srcBytes)} source -> ${mb(enc.rawBytes)} (${((Date.now() - t0) / 1000).toFixed(1)} s)` + (enc.failed ? `, ${enc.failed} missing` : ''));
  code += `const STATIC_NARRATION_DATA = ${JSON.stringify(enc.data)};\n`;
  return { code, stats: enc };
}

// ---------------------------------------------------------------------------
// Real photographs: every real-images/optimized/<bodyId>.jpg is inlined as
// base64 so both builds work fully offline from one file.
// ---------------------------------------------------------------------------
function photoCode() {
  const dir = path.join(rootDir, 'real-images', 'optimized');
  const data = {};
  let bytes = 0;
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.jpg')).sort()) {
      const buf = fs.readFileSync(path.join(dir, f));
      bytes += buf.length;
      data[path.basename(f, '.jpg')] = buf.toString('base64');
    }
  }
  const n = Object.keys(data).length;
  console.log(`Embedded ${n} real photos: ${kb(bytes)} (${kb(Math.ceil(bytes / 3) * 4)} base64).`);

  // Inline 2K NASA Blue Marble & Black Marble Earth textures for authentic real-continent rendering offline
  let earthTexCode = '';
  const texDir = path.join(rootDir, 'sky-media', 'textures');
  const dayPath = path.join(texDir, 'earth_day.jpg');
  const nightPath = path.join(texDir, 'earth_night.jpg');
  if (fs.existsSync(dayPath) && fs.existsSync(nightPath)) {
    const dayBuf = fs.readFileSync(dayPath);
    const nightBuf = fs.readFileSync(nightPath);
    earthTexCode =
      `window.EARTH_TEX_DAY = ${JSON.stringify('data:image/jpeg;base64,' + dayBuf.toString('base64'))};\n` +
      `window.EARTH_TEX_NIGHT = ${JSON.stringify('data:image/jpeg;base64,' + nightBuf.toString('base64'))};\n`;
    console.log(`Embedded NASA Earth 2K maps (Blue + Black Marble): ${kb(dayBuf.length + nightBuf.length)}.`);
  }
  return { code: `const STATIC_PHOTOS = ${JSON.stringify(data)};\n${earthTexCode}`, n, bytes };
}

async function main() {
  const fontCss = fs.readFileSync(path.join(vendorDir, 'fredoka-font.css'), 'utf8');
  const threePart = fs.readFileSync(path.join(vendorDir, 'three-r170-part.js'), 'utf8');
  const css = ['styles.css', 'styles-v2.css', 'styles-v3.css', 'styles-v4.css', 'styles-v4-hud.css', 'styles-v4-ops.css', 'styles-v5.css', 'styles-v11-hangar.css'].map(f => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n');
  const template = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');

  const modules = JS_FILES.map(f => fs.readFileSync(path.join(srcDir, f), 'utf8'));
  // Per-module syntax check gives a useful file name on error.
  JS_FILES.forEach((f, i) => {
    try { new Function('THREE', modules[i]); }
    catch (e) { throw new Error(`${f}: ${e.message}`); }
  });

  const narr = await narrationCode();
  const photos = photoCode();
  narr.code = photos.code + narr.code;
  const gameCode = modules.join('\n\n');
  new Function('THREE', narr.code + gameCode);
  console.log(`Syntax check passed for ${JS_FILES.length} modules (${kb(gameCode.length)} game code).`);

  // Boot waits (max 1.2 s) for the embedded Fredoka font so canvas-drawn labels
  // never fall back to a system font, and shows a message if WebGL is missing.
  const boot = `
(async function(THREE){
  try { await Promise.race([document.fonts && document.fonts.load('600 24px Fredoka'), new Promise(r => setTimeout(r, 1200))]); } catch (e) {}
  try { const c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) throw 0; }
  catch (e) { document.getElementById('loading').classList.add('hidden'); document.getElementById('fatal').classList.remove('hidden'); return; }
${narr.code}
${gameCode}
})(${threeObjExpr});`;
  const fullScript = threePart + '\n' + boot + '\n})();';
  new Function(fullScript);

  const html = template
    .replace('{{FONT_CSS}}', () => fontCss)
    .replace('{{CSS}}', () => css)
    .replace('{{SCRIPT}}', () => fullScript);
  fs.writeFileSync(outHtmlPath, html, 'utf8');
  if (!EMBED) {
    // Also emit index.html at repo root so PWA start_url ("./index.html") & static HTTP servers work directly
    fs.writeFileSync(path.join(rootDir, 'index.html'), html, 'utf8');
  }

  const audioB64 = narr.stats ? Object.values(narr.stats.data).reduce((s, v) => s + v.length, 0) : 0;
  console.log(`Wrote ${path.basename(outHtmlPath)}${EMBED ? '' : ' + index.html'}: ${mb(Buffer.byteLength(html))}`);
  console.log(`  three.js ${kb(threePart.length)} · font ${kb(fontCss.length)} · css ${kb(css.length)} · game ${kb(gameCode.length)}` +
    (audioB64 ? ` · narration ${mb(audioB64)} base64` : ''));
}

main().catch(e => { console.error('BUILD FAILED:', e.message); process.exit(1); });
