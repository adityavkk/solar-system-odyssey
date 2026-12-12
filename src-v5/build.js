// Build Odyssey v14 into ONE self-contained HTML file.
//
//   node src-v5/build.js                  -> CosmicSpellExplorer-v5.html + index.html
//                                            (minified JS & CSS; narration from sibling narration-audio/)
//   node src-v5/build.js --no-minify      -> unminified build for debugging
//   node src-v5/build.js --embed-audio    -> CosmicSpellExplorer-v5-portable.html
//        [--embed-audio=20] [--codec=aach]   (all clips re-encoded with afconvert and inlined)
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
const NO_MINIFY = args.includes('--no-minify');
const KBPS = embedArg && embedArg.includes('=') ? Number(embedArg.split('=')[1]) : 24;
const CODEC = (args.find(a => a.startsWith('--codec=')) || '--codec=aac').split('=')[1];
const outHtmlPath = path.join(rootDir, EMBED ? 'CosmicSpellExplorer-v5-portable.html' : 'CosmicSpellExplorer-v5.html');

const JS_FILES = [
  '00-clock.js',
  '00b-true-sky-catalog.js',
  '00c-true-sky-renderer.js',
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
  '37-v14-witness-points.js',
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

// Pending Wave 1 v14 modules that may not exist yet during isolated branch tests.
// Once all tracks are integrated, all four exist and are always included in exact order.
const OPTIONAL_V14_FILES = new Set([
  '00-clock.js',
  '00b-true-sky-catalog.js',
  '00c-true-sky-renderer.js',
  '37-v14-witness-points.js'
]);

// ---------------------------------------------------------------------------
// Zero-dependency spec-safe JS & CSS minifiers (Odyssey v14.0)
// ---------------------------------------------------------------------------
const _JS_REGEX_PRE_KW = new Set([
  'return', 'throw', 'case', 'delete', 'void', 'typeof',
  'yield', 'await', 'in', 'instanceof', 'of', 'new',
  'else', 'do', 'export', 'default', 'debugger'
]);
const _JS_CTRL_PAREN_KW = new Set(['if', 'while', 'for', 'with']);
const _JS_DROP_NL_AFTER_PUNCT = new Set([
  ';', '{', '(', '[', ',', ':', '?', '&&', '||', '??',
  '=', '+=', '-=', '*=', '/=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>=', '>>>=', '&&=', '||=', '??=',
  '===', '!==', '==', '!=', '<=', '>=', '<', '>', '+', '-', '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>',
  '=>', '.', '?.', '...', '!', '~'
]);
const _JS_DROP_NL_AFTER_KW = new Set(['else', 'do', 'try', 'finally']);
const _JS_DROP_NL_BEFORE_PUNCT = new Set(['}', ')', ']', ';', ',', '.', '?.']);
const _JS_DROP_NL_AFTER_RBRACE_KW = new Set(['else', 'catch', 'finally']);
const _JS_MERGE_PAIRS = new Set([
  '==', '!=', '<=', '>=', '&&', '||', '??', '=>', '++', '--', '<<', '>>', '**',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '?.', '..', '//', '/*', '<!', '</', '->'
]);
const _JS_PUNCT4 = new Set(['>>>=']);
const _JS_PUNCT3 = new Set(['===', '!==', '>>>', '<<=', '>>=', '**=', '&&=', '||=', '??=', '...']);
const _JS_PUNCT2 = new Set([
  '==', '!=', '<=', '>=', '&&', '||', '??', '=>', '++', '--', '<<', '>>', '**',
  '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^='
]);

function _isJsIdentStart(c) {
  const x = c.charCodeAt(0);
  return (x >= 65 && x <= 90) || (x >= 97 && x <= 122) || x === 95 || x === 36 || x > 127;
}
function _isJsIdentPart(c) {
  const x = c.charCodeAt(0);
  return (x >= 65 && x <= 90) || (x >= 97 && x <= 122) || (x >= 48 && x <= 57) || x === 95 || x === 36 || x > 127;
}
function _isAsciiDigit(c) {
  const x = c.charCodeAt(0);
  return x >= 48 && x <= 57;
}
function _isAsciiHex(c) {
  const x = c.charCodeAt(0);
  return (x >= 48 && x <= 57) || (x >= 65 && x <= 70) || (x >= 97 && x <= 102);
}

function _jsNeedsSpace(prevKind, prevText, nextKind, nextText, hadSpace) {
  if (prevKind === 'NONE') return false;
  const pWord = prevKind === 'IDENT' || prevKind === 'NUM';
  const nWord = nextKind === 'IDENT' || nextKind === 'NUM';
  if (pWord && nWord) return true;
  // Preserve `1 .toString()` on decimal integer literals so `.` does not attach as decimal point
  if (prevKind === 'NUM' && nextText[0] === '.' && !prevText.includes('.') && !/[eE]/.test(prevText) && !/^0[xXbBoO]/.test(prevText)) return true;
  if (prevKind === 'IDENT' && nextKind === 'REGEX') return true;
  if (prevText.endsWith('+') && nextText[0] === '+') return true;
  if (prevText.endsWith('-') && nextText[0] === '-') return true;
  if ((prevText.endsWith('/') || prevKind === 'REGEX') && (nextText[0] === '/' || nextText[0] === '*')) return true;
  if (prevText.endsWith('<') && (nextText[0] === '!' || nextText[0] === '/')) return true;
  if (prevText === '--' && nextText[0] === '>') return true;
  if (prevText === '?' && nextText[0] === '.') return true;
  if (hadSpace && prevKind === 'PUNCT' && nextKind === 'PUNCT') {
    const pair = prevText[prevText.length - 1] + nextText[0];
    if (_JS_MERGE_PAIRS.has(pair)) return true;
  }
  return false;
}

// Safely trims indentation & GLSL // comments inside multiline shader / HTML / CSS
// template literal chunks while ALWAYS preserving newlines (so GLSL #define / #ifdef
// directives remain intact and zero shaders can break).
function _trimCodeTemplateChunk(chunk, endsWithExpr, isWholeStatic) {
  if (!chunk.includes('\n')) return chunk;
  const isGlsl = /\b(gl_Position|gl_FragColor|void\s+main|uniform\s+|varying\s+|attribute\s+|vec[234]\s+\w+|mat[234]\s+\w+|float\s+\w+\s*\(|sampler2D)\b|#(ifdef|ifndef|endif|define|else|elif)\b/.test(chunk) && !/<[a-zA-Z]/.test(chunk);
  // Pure static CSS-in-JS template literals (e.g. style.textContent = `...`) can safely use minifyCSS
  if (
    isWholeStatic && !isGlsl && !endsWithExpr &&
    !/<[a-zA-Z\/]/.test(chunk) &&
    !/\b(return|vec[234]|mat[234]|float\s+\w|function\s|const\s+|let\s+)\b/.test(chunk) &&
    /(?:^|[\s}])(?:[.#@][a-zA-Z_-][\w-]*)[^{;]*\{[^{}]*(?:^|[{;\s])[a-z-]+\s*:[^;{}]+;/m.test(chunk)
  ) {
    const inner = chunk.slice(1, -1);
    return '`' + minifyCSS(inner) + '`';
  }
  const isHtmlOrCss = !isGlsl && (/<[a-zA-Z\/]|<\/(div|span|button|svg|table|section|p|h[1-6])>|[.#][\w-]+\s*\{/.test(chunk));
  if (!isGlsl && !isHtmlOrCss) return chunk;

  const lines = chunk.split('\n');
  const out = [];
  for (let k = 0; k < lines.length; k++) {
    let line = lines[k];
    const isFirst = k === 0;
    const isLast = k === lines.length - 1;
    if (!isFirst) line = line.replace(/^[ \t]+/, '');
    // Strip GLSL // comments on interior lines (never on a line ending with `${`, never inside URLs)
    if (isGlsl && !(isLast && endsWithExpr)) {
      const cIdx = line.indexOf('//');
      if (cIdx !== -1 && (cIdx === 0 || line[cIdx - 1] !== ':')) {
        // Keep closing backtick if this is the final line
        const keepTick = isLast && line.endsWith('`');
        line = line.slice(0, cIdx).replace(/[ \t]+$/, '') + (keepTick ? '`' : '');
      }
    }
    if (!isLast) line = line.replace(/[ \t]+$/, '');
    if (!isFirst && !isLast && line === '') continue;
    out.push(line);
  }
  return out.join('\n');
}

function minifyJS(src) {
  const len = src.length;
  const out = [];
  let i = 0;
  // Skip optional Unix shebang at start of file
  if (src[0] === '#' && src[1] === '!') {
    while (i < len && src[i] !== '\n' && src[i] !== '\r') i++;
  }

  let prevKind = 'NONE';
  let prevText = '';
  let prevWasProp = false;
  let prevWasDot = false;
  let prevKwForParen = false;
  let prevWasFor = false;
  let regexAllowed = true;
  const parenStack = [];
  const tplStack = [];
  let pendingSpace = false;
  let pendingNewline = false;

  function emit(kind, text) {
    if (prevKind !== 'NONE') {
      if (pendingNewline) {
        const dropAfter = (prevKind === 'PUNCT' && _JS_DROP_NL_AFTER_PUNCT.has(prevText))
          || (prevKind === 'IDENT' && !prevWasProp && _JS_DROP_NL_AFTER_KW.has(prevText));
        const dropBefore = (kind === 'PUNCT' && _JS_DROP_NL_BEFORE_PUNCT.has(text))
          || (prevKind === 'PUNCT' && prevText === '}' && kind === 'IDENT' && _JS_DROP_NL_AFTER_RBRACE_KW.has(text));
        if (dropAfter || dropBefore) {
          if (_jsNeedsSpace(prevKind, prevText, kind, text, true)) out.push(' ');
        } else {
          out.push('\n');
        }
      } else if (_jsNeedsSpace(prevKind, prevText, kind, text, pendingSpace)) {
        out.push(' ');
      }
    }
    out.push(text);
    pendingSpace = false;
    pendingNewline = false;
  }

  function scanTemplateChunk(isStart) {
    const start = i;
    if (isStart) i++; // consume opening backtick
    while (i < len) {
      const ch = src[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === '`') {
        i++;
        const chunk = _trimCodeTemplateChunk(src.slice(start, i), false, isStart);
        if (isStart) emit('TPL_END', chunk);
        else out.push(chunk);
        prevKind = 'TPL_END';
        prevText = '`';
        prevWasProp = false;
        prevWasDot = false;
        prevKwForParen = false;
        prevWasFor = false;
        regexAllowed = false;
        pendingSpace = false;
        pendingNewline = false;
        return;
      }
      if (ch === '$' && src[i + 1] === '{') {
        i += 2;
        const chunk = _trimCodeTemplateChunk(src.slice(start, i), true);
        if (isStart) emit('PUNCT', chunk);
        else out.push(chunk);
        tplStack.push(0);
        prevKind = 'NONE';
        prevText = '';
        prevWasProp = false;
        prevWasDot = false;
        prevKwForParen = false;
        prevWasFor = false;
        regexAllowed = true;
        pendingSpace = false;
        pendingNewline = false;
        return;
      }
      i++;
    }
    out.push(src.slice(start, i));
  }

  while (i < len) {
    const ch = src[i];

    // Horizontal whitespace
    if (ch === ' ' || ch === '\t' || ch === '\v' || ch === '\f' || ch === '\uFEFF') {
      pendingSpace = true;
      i++;
      continue;
    }
    // Line terminators
    if (ch === '\n' || ch === '\r' || ch === '\u2028' || ch === '\u2029') {
      pendingNewline = true;
      i++;
      if (ch === '\r' && src[i] === '\n') i++;
      continue;
    }

    // Single-line comment (leave line terminator for ASI handling)
    if (ch === '/' && src[i + 1] === '/') {
      i += 2;
      while (i < len && src[i] !== '\n' && src[i] !== '\r' && src[i] !== '\u2028' && src[i] !== '\u2029') i++;
      continue;
    }
    // Multi-line comment (counts as LineTerminator per ECMAScript spec if it contains one)
    if (ch === '/' && src[i + 1] === '*') {
      i += 2;
      let hasNl = false;
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) {
        const c = src[i];
        if (c === '\n' || c === '\r' || c === '\u2028' || c === '\u2029') hasNl = true;
        i++;
      }
      if (i < len) i += 2;
      if (hasNl) pendingNewline = true;
      else pendingSpace = true;
      continue;
    }

    // String literals ('...' and "...")
    if (ch === '\'' || ch === '"') {
      const start = i++;
      while (i < len) {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === ch) { i++; break; }
        i++;
      }
      const tok = src.slice(start, i);
      emit('STR', tok);
      prevKind = 'STR'; prevText = tok; prevWasProp = false; prevWasDot = false;
      prevKwForParen = false; prevWasFor = false; regexAllowed = false;
      continue;
    }

    // Template literals (`...${...}...`)
    if (ch === '`') {
      scanTemplateChunk(true);
      continue;
    }

    // Regex literals (/.../[flags]) when lexer context permits a regex
    if (ch === '/' && regexAllowed) {
      const start = i++;
      let inClass = false;
      while (i < len) {
        const c = src[i];
        if (c === '\\') { i += 2; continue; }
        if (c === '[') { inClass = true; i++; continue; }
        if (c === ']') { inClass = false; i++; continue; }
        if (c === '/' && !inClass) { i++; break; }
        if (c === '\n' || c === '\r') break;
        i++;
      }
      while (i < len && _isJsIdentPart(src[i])) i++;
      const tok = src.slice(start, i);
      emit('REGEX', tok);
      prevKind = 'REGEX'; prevText = tok; prevWasProp = false; prevWasDot = false;
      prevKwForParen = false; prevWasFor = false; regexAllowed = false;
      continue;
    }

    // Numeric literals (decimal, hex, binary, octal, bigint, scientific, leading-dot)
    if (_isAsciiDigit(ch) || (ch === '.' && i + 1 < len && _isAsciiDigit(src[i + 1]))) {
      const start = i;
      if (ch === '0' && i + 1 < len && (src[i + 1] === 'x' || src[i + 1] === 'X' || src[i + 1] === 'b' || src[i + 1] === 'B' || src[i + 1] === 'o' || src[i + 1] === 'O')) {
        i += 2;
        while (i < len && (_isAsciiHex(src[i]) || src[i] === '_')) i++;
        if (src[i] === 'n') i++;
      } else {
        while (i < len && (_isAsciiDigit(src[i]) || src[i] === '_')) i++;
        if (src[i] === '.' && !(src[i + 1] === '.' && src[i + 2] === '.')) {
          i++;
          while (i < len && (_isAsciiDigit(src[i]) || src[i] === '_')) i++;
        }
        if (src[i] === 'e' || src[i] === 'E') {
          i++;
          if (src[i] === '+' || src[i] === '-') i++;
          while (i < len && (_isAsciiDigit(src[i]) || src[i] === '_')) i++;
        }
        if (src[i] === 'n') i++;
      }
      const tok = src.slice(start, i);
      emit('NUM', tok);
      prevKind = 'NUM'; prevText = tok; prevWasProp = false; prevWasDot = false;
      prevKwForParen = false; prevWasFor = false; regexAllowed = false;
      continue;
    }

    // Identifiers, keywords & private class identifiers (#field)
    if (_isJsIdentStart(ch) || (ch === '#' && i + 1 < len && _isJsIdentStart(src[i + 1]))) {
      const start = i++;
      while (i < len && _isJsIdentPart(src[i])) i++;
      const tok = src.slice(start, i);
      emit('IDENT', tok);
      const isProp = prevWasDot;
      prevKwForParen = !isProp && (_JS_CTRL_PAREN_KW.has(tok) || (prevWasFor && tok === 'await'));
      prevWasFor = !isProp && tok === 'for';
      regexAllowed = !isProp && _JS_REGEX_PRE_KW.has(tok);
      prevKind = 'IDENT'; prevText = tok; prevWasProp = isProp; prevWasDot = false;
      continue;
    }

    // Matching '}' closes an active template literal `${ ... }` expression
    if (ch === '}' && tplStack.length > 0) {
      if (tplStack[tplStack.length - 1] === 0) {
        tplStack.pop();
        scanTemplateChunk(false);
        continue;
      }
      tplStack[tplStack.length - 1]--;
    }
    if (ch === '{' && tplStack.length > 0) {
      tplStack[tplStack.length - 1]++;
    }

    // Punctuators (longest-match, preserving `? .5` ternary vs `?.` optional chaining)
    let tok = ch;
    const s4 = src.slice(i, i + 4);
    const s3 = src.slice(i, i + 3);
    const s2 = src.slice(i, i + 2);
    if (_JS_PUNCT4.has(s4)) tok = s4;
    else if (_JS_PUNCT3.has(s3)) tok = s3;
    else if (s2 === '?.' && !(i + 2 < len && _isAsciiDigit(src[i + 2]))) tok = '?.';
    else if (_JS_PUNCT2.has(s2)) tok = s2;
    i += tok.length;

    emit('PUNCT', tok);
    if (tok === '(') {
      parenStack.push(prevKwForParen);
      regexAllowed = true;
    } else if (tok === ')') {
      regexAllowed = parenStack.length ? parenStack.pop() : false;
    } else if (tok === ']' || tok === '++' || tok === '--') {
      regexAllowed = false;
    } else {
      regexAllowed = true;
    }
    prevKind = 'PUNCT';
    prevText = tok;
    prevWasProp = false;
    prevWasDot = (tok === '.' || tok === '?.');
    prevKwForParen = false;
    prevWasFor = false;
  }

  return out.join('');
}

function minifyCSS(css) {
  const len = css.length;
  const out = [];
  let i = 0;
  let pendingSpace = false;
  let prev = '';
  const NO_SPACE_AFTER = new Set(['{', '}', ';', ',', ':', '(', '!']);
  const NO_SPACE_BEFORE = new Set(['{', '}', ';', ',', ')', '!']);

  while (i < len) {
    const ch = css[i];
    // Strip /* ... */ comments
    if (ch === '/' && css[i + 1] === '*') {
      i += 2;
      while (i < len && !(css[i] === '*' && css[i + 1] === '/')) i++;
      if (i < len) i += 2;
      pendingSpace = true;
      continue;
    }
    // Preserve quoted strings verbatim
    if (ch === '\'' || ch === '"') {
      if (pendingSpace && prev && !NO_SPACE_AFTER.has(prev)) out.push(' ');
      pendingSpace = false;
      const start = i++;
      while (i < len) {
        if (css[i] === '\\') { i += 2; continue; }
        if (css[i] === ch) { i++; break; }
        i++;
      }
      out.push(css.slice(start, i));
      prev = ch;
      continue;
    }
    // Collapse whitespace
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f') {
      pendingSpace = true;
      i++;
      continue;
    }
    // Opening paren: preserve space after @media / and / or / not / only / supports / layer
    if (ch === '(') {
      if (pendingSpace && prev && !NO_SPACE_AFTER.has(prev)) {
        const tail = out.length ? out[out.length - 1] : '';
        if (!/[a-zA-Z0-9_-]/.test(prev) || /(?:^|\b|@)(media|and|or|not|only|when|supports|layer|container)$/i.test(tail)) {
          out.push(' ');
        }
      }
      pendingSpace = false;
      out.push('(');
      prev = '(';
      i++;
      continue;
    }
    if (ch === ')') {
      pendingSpace = false;
      out.push(')');
      prev = ')';
      i++;
      continue;
    }
    if (NO_SPACE_BEFORE.has(ch)) {
      pendingSpace = false;
      if (ch === '}' && out.length && out[out.length - 1] === ';') out.pop();
      out.push(ch);
      prev = ch;
      i++;
      continue;
    }
    // Preserve space before ':' (descendant pseudo-selectors like `div :hover`), trim after ':'
    if (ch === ':') {
      if (pendingSpace && prev && !NO_SPACE_AFTER.has(prev)) out.push(' ');
      pendingSpace = false;
      out.push(':');
      prev = ':';
      i++;
      continue;
    }
    if (pendingSpace && prev && !NO_SPACE_AFTER.has(prev)) out.push(' ');
    pendingSpace = false;
    const start = i;
    if (/[a-zA-Z0-9_@-]/.test(ch)) {
      while (i < len && /[a-zA-Z0-9_@-]/.test(css[i])) i++;
      const tok = css.slice(start, i);
      out.push(tok);
      prev = tok[tok.length - 1];
    } else {
      out.push(ch);
      prev = ch;
      i++;
    }
  }
  return out.join('').trim();
}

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
  const fontCssRaw = fs.readFileSync(path.join(vendorDir, 'fredoka-font.css'), 'utf8');
  const threePart = fs.readFileSync(path.join(vendorDir, 'three-r170-part.js'), 'utf8');
  const cssRaw = ['styles.css', 'styles-v2.css', 'styles-v3.css', 'styles-v4.css', 'styles-v4-hud.css', 'styles-v4-ops.css', 'styles-v5.css', 'styles-v11-hangar.css'].map(f => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n');
  const css = NO_MINIFY ? cssRaw : minifyCSS(cssRaw);
  const fontCss = NO_MINIFY ? fontCssRaw : minifyCSS(fontCssRaw);
  const template = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');

  const activeJsFiles = JS_FILES.filter(f => {
    const p = path.join(srcDir, f);
    if (fs.existsSync(p)) return true;
    if (OPTIONAL_V14_FILES.has(f)) {
      console.warn(`Skipping pending v14 module (not yet present): ${f}`);
      return false;
    }
    throw new Error(`Missing required module: ${f}`);
  });

  const rawModules = activeJsFiles.map(f => fs.readFileSync(path.join(srcDir, f), 'utf8'));
  // Per-module syntax check on source gives a useful file name on error.
  activeJsFiles.forEach((f, i) => {
    try { new Function('THREE', rawModules[i]); }
    catch (e) { throw new Error(`${f}: ${e.message}`); }
  });

  const rawGameBytes = rawModules.reduce((s, m) => s + m.length, 0);
  const modules = NO_MINIFY ? rawModules : activeJsFiles.map((f, i) => {
    const min = minifyJS(rawModules[i]);
    try { new Function('THREE', min); }
    catch (e) { throw new Error(`${f} (minified): ${e.message}`); }
    return min;
  });

  const narr = await narrationCode();
  const photos = photoCode();
  narr.code = photos.code + narr.code;
  const gameCode = modules.join(NO_MINIFY ? '\n\n' : '\n');
  new Function('THREE', narr.code + gameCode);
  if (NO_MINIFY) {
    console.log(`Syntax check passed for ${activeJsFiles.length} modules (${kb(gameCode.length)} unminified game code).`);
  } else {
    const jsSaved = rawGameBytes - gameCode.length;
    const cssSaved = cssRaw.length - css.length;
    console.log(`Syntax check passed for ${activeJsFiles.length} modules: JS ${mb(rawGameBytes)} -> ${mb(gameCode.length)} (saved ${mb(jsSaved)}), CSS ${kb(cssRaw.length)} -> ${kb(css.length)} (saved ${kb(cssSaved)}).`);
  }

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

if (require.main === module) {
  main().catch(e => { console.error('BUILD FAILED:', e.message); process.exit(1); });
}
module.exports = { minifyJS, minifyCSS, JS_FILES };
