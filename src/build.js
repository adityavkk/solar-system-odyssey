const fs = require('fs');
const path = require('path');

const srcDir = __dirname;
const rootDir = path.resolve(srcDir, '..');
const vendorDir = path.join(rootDir, 'vendor');
const outHtmlPath = path.join(rootDir, 'CosmicSpellExplorer.html');

const fontCss = fs.readFileSync(path.join(vendorDir, 'fredoka-font.css'), 'utf8');
const threePart = fs.readFileSync(path.join(vendorDir, 'three-r170-part.js'), 'utf8');

const threeObjExpr = `{
  Scene: Ws, Group: Et, Object3D: ze, Mesh: Gt, InstancedMesh: es, Points: ia, Sprite: Ii,
  PerspectiveCamera: $e, OrthographicCamera: Ko, WebGLRenderer: Gs, WebGLRenderTarget: li,
  DirectionalLight: Zs, HemisphereLight: $s, Fog: ta,
  MeshBasicMaterial: Pe, MeshToonMaterial: en, ShaderMaterial: yn, PointsMaterial: Ur, SpriteMaterial: hi,
  BufferGeometry: Ae, BufferAttribute: tn, Float32BufferAttribute: Yt,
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

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const jsFiles = [
  '01-data.js',
  '02-textures-and-models.js',
  '03-solar-world.js',
  '04-audio-speech-ui.js',
  '07-postfx.js',
  '06-surface-worlds.js',
  '05-game.js'
];
const manifestPath = path.join(path.dirname(outHtmlPath), 'narration-audio', 'manifest.json');
let staticNarrationCode = 'const STATIC_NARRATION_MAP = null;\n';
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  staticNarrationCode = `const STATIC_NARRATION_META = ${JSON.stringify({ engine: manifest.engine, voice: manifest.voice, count: manifest.count })};\nconst STATIC_NARRATION_MAP = ${JSON.stringify(manifest.files || {})};\n`;
  console.log('Embedded static narration manifest:', manifest.engine, manifest.voice, '(' + (manifest.count || 0) + ' clips)');
}
const gameCode = staticNarrationCode + '\n' + jsFiles.map(f => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n\n');

new Function('THREE', gameCode);
console.log('Syntax check passed for all', jsFiles.length, 'game modules!');

const fullScript = threePart + '\n(function(THREE){\n' + gameCode + '\n})(' + threeObjExpr + ');\n})();';
new Function(fullScript);
console.log('Full script syntax check passed! Total script bytes:', fullScript.length);

const finalHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="theme-color" content="#040714" />
<title>Solar Odyssey — Open-World Solar System Explorer</title>
<style>${fontCss}\n${css}</style>
</head>
<body>
<div id="game"></div>
<div id="entry-flash"></div>

<!-- Top Telemetry HUD -->
<div id="hud" class="hidden">
  <div class="hud-left">
    <div class="pill" id="crystals-pill"><span class="crystal-icon"></span><b id="crystal-count">0</b></div>
    <div class="pill" id="world-count">0 / 18 Worlds</div>
    <button class="pill-btn chart-btn" id="btn-starchart" title="Open Solar System Star Chart (M)">Star Chart</button>
    <button class="pill-btn" id="hud-diff-btn" title="Switch difficulty rank">Star Pilot</button>
  </div>
  <div class="hud-right">
    <button class="round-btn" id="btn-mute" title="Toggle Audio" aria-label="Toggle Audio">🔊</button>
    <button class="round-btn" id="btn-home" title="Return to Title" aria-label="Return Home">⌂</button>
  </div>
</div>

<!-- Space Mode: Solar Orrery Radar -->
<div id="radar-wrap" class="hidden" title="Click to open Star Chart">
  <canvas id="radar-canvas" width="160" height="160"></canvas>
  <span class="radar-tag">Orrery Radar</span>
</div>

<!-- Space Mode: Proximity Telemetry & 1-Click Quick-Jump Bar -->
<div id="telemetry" class="hidden"></div>
<div id="quick-nav" class="hidden">
  <div id="quick-nav-list"></div>
</div>

<!-- Space Mode: Flight Action Controls -->
<div id="controls" class="hidden">
  <div class="c-side">
    <button class="c-btn find" id="c-find" title="Autopilot to next unexplored world (Tab)">
      <span class="arrow">▲</span><span class="left">18</span>
    </button>
    <button class="c-btn" id="c-speed" title="Cruise / Max Thrust (R)">MAX</button>
  </div>
  <div class="c-side">
    <button class="c-btn" id="c-warp" title="Warp &amp; Land at Next World (E)">WARP</button>
    <button class="c-btn alt" id="c-alt" title="High-Orbit Flight (F / Space)">ALT</button>
    <button class="c-btn" id="c-boost" title="Afterburner Boost (Shift)">BOOST</button>
  </div>
</div>

<!-- Surface Open-World Mode: Planet Landmark Checklist & Actions -->
<div id="surface-hud" class="hidden">
  <div class="sh-title" id="surf-world-name">Mars</div>
  <div class="sh-meta" id="surf-world-meta"></div>
  <div class="sh-section">Walkable 3D Landmarks (Click to Autowalk)</div>
  <div id="surf-landmarks"></div>
  <div class="sh-actions">
    <button class="sh-btn primary" id="btn-surf-challenges">Trivia · Reading · Math</button>
    <button class="sh-btn" id="btn-surf-facts">World Data</button>
    <button class="sh-btn" id="btn-surf-next">Next World ▸</button>
    <button class="sh-btn launch" id="btn-surf-launch" style="grid-column:span 2">Launch to Solar System</button>
  </div>
</div>

<!-- Surface Mode: Touch Jump / Jetpack & Controls Hint -->
<div id="surface-controls" class="hidden">
  <span class="sc-hint">WASD / Arrows Move · Space Jump · Shift Jetpack · Drag to Orbit · E Scan</span>
  <button class="c-btn" id="sc-jump" title="Jump (Space)">JUMP</button>
  <button class="c-btn" id="sc-jet" title="Hold for Jetpack (Shift)">JET</button>
</div>

<!-- Surface Mode: Context Action Prompt & Field Discovery Card -->
<div id="surf-prompt" class="hidden"></div>
<div id="discovery-card" class="hidden"></div>

<!-- Live Autopilot Supercruise Pill -->
<div id="autopilot-hud" class="hidden">
  <span id="ap-label">AUTOPILOT</span>
  <button class="ap-btn land" id="btn-ap-land">Land Now</button>
  <button class="ap-btn" id="btn-ap-cancel">Cancel</button>
</div>

<!-- General Notification Banner -->
<div id="banner" class="banner hidden"></div>

<!-- Full Star Chart Modal -->
<div id="starchart" class="screen hidden">
  <div class="sc-wrap">
    <div class="sc-head">
      <h2>Solar System Star Chart</h2>
      <button class="round-btn" id="btn-sc-close" aria-label="Close">✕</button>
    </div>
    <div class="sc-body" id="starchart-body"></div>
  </div>
</div>

<!-- Trivia / Reading Comprehension / Math & Fact Sheet Modal -->
<div id="challenge-modal" class="hidden">
  <div class="cm-card">
    <div class="cm-head">
      <div>
        <h2 id="cm-title">World Missions</h2>
        <div class="cm-sub" id="cm-sub"></div>
      </div>
      <button class="round-btn" id="btn-cm-close" aria-label="Close">✕</button>
    </div>
    <div class="cm-tabs">
      <button class="cm-tab on" data-tab="quiz">Trivia · Reading · Math</button>
      <button class="cm-tab" data-tab="facts">Planetary Data Sheet</button>
    </div>
    <div id="cm-pane-quiz"><div id="cm-quiz-body"></div></div>
    <div id="cm-pane-facts" class="hidden"><div id="cm-facts-body"></div></div>
  </div>
</div>

<!-- Title Screen -->
<div id="title" class="screen">
  <div class="home-stats">
    <div class="pill"><span>★</span><b id="stat-stars">0</b></div>
    <div class="pill"><span class="crystal-icon"></span><b id="stat-crystals">25</b></div>
    <div class="pill"><b id="stat-friends">0 / 18</b></div>
  </div>
  <div class="title-card">
    <h1><span class="c1">Solar</span> <span class="c2">System</span> <span class="c3">Odyssey</span></h1>
    <p class="tag" id="tag">Fly across the Solar System and land inside all 18 worlds to walk their 3D landmarks.</p>
    <div class="powers-row" id="powers-row"></div>
    <div class="home-row">
      <button id="btn-hangar" class="side-btn"><span class="si">⚙</span><span>Hangar</span></button>
      <button id="btn-play" class="big-btn">Launch Mission</button>
      <button id="btn-codex" class="side-btn"><span class="si">✦</span><span>Space Log</span></button>
    </div>
    <details class="grownups">
      <summary>Controls &amp; Voice Narration</summary>
      <div class="set-label">Spaceflight: WASD/Arrows · Shift Boost · F Altitude · E Warp · M Star Chart</div>
      <div class="set-label">On Planet Surfaces: WASD Walk · Space Gravity Jump · Shift Jetpack · Drag Orbit · E Scan</div>
      <div class="set-label">Voice: Pre-generated Kokoro Neural Audio (offline · zero RAM/API cost)</div>
      <div class="diff"><button id="btn-mute-home" type="button">Sound: On</button></div>
      <div class="el-box">
        <div class="el-row">
          <label><input type="checkbox" id="el-enable" /> <b>Optional ElevenLabs Fallback</b> (for uncached lines via <code>elevenlabs-proxy.js</code>)</label>
        </div>
        <div class="el-row">
          <select id="el-voice" title="ElevenLabs Voice"></select>
          <select id="el-model" title="ElevenLabs Model">
            <option value="eleven_flash_v2_5">Flash v2.5 (Low Latency)</option>
            <option value="eleven_multilingual_v2">Multilingual v2 (Cinematic)</option>
          </select>
        </div>
        <div class="el-row">
          <input type="text" id="el-proxy" placeholder="http://localhost:3847/api/tts" />
          <button id="btn-el-test" type="button" class="ap-btn land">Test Voice</button>
        </div>
      </div>
    </details>
  </div>
</div>

<!-- Difficulty Picker -->
<div id="diffpick" class="screen hidden">
  <div class="title-card">
    <h2>Select Explorer Rank</h2>
    <div class="diffpick-row" id="diff">
      <button data-diff="easy">
        <span class="dp-i">I</span>
        <b>Space Cadet</b>
        <small>Accessible trivia &amp; space math</small>
      </button>
      <button data-diff="medium" class="dp-default">
        <span class="dp-i">II</span>
        <b>Star Pilot</b>
        <small>Field reading logs, trivia &amp; math</small>
      </button>
      <button data-diff="hard">
        <span class="dp-i">III</span>
        <b>Commander</b>
        <small>Deep planetary science &amp; orbital math</small>
      </button>
    </div>
  </div>
</div>

<!-- Hangar Customization Panel -->
<div id="hangar" class="panel hidden">
  <h2 class="hangar-title">Starship &amp; Suit Hangar</h2>
  <div class="hangar-name-row">
    <span class="name-label">Captain</span>
    <input class="hangar-name-input" type="text" maxlength="14" placeholder="Enter callsign" autocomplete="off" autocapitalize="words" spellcheck="false" />
  </div>
  <div class="hangar-tabs"></div>
  <div class="hangar-items"></div>
  <button class="hangar-done big-btn">Confirm Loadout</button>
</div>

<!-- Cosmic Space Log -->
<div id="codex" class="screen codex hidden">
  <div class="codex-wrap">
    <div class="codex-head">
      <h2>Cosmic Space Log</h2>
      <span class="pill codex-count">0 / 18</span>
      <button class="round-btn codex-close" aria-label="Close">✕</button>
    </div>
    <div class="codex-sub">Select any world to inspect its planetary telemetry and science brief.</div>
    <div class="codex-fact hidden"></div>
    <div class="codex-grid"></div>
  </div>
</div>

<div id="loading" class="screen"><div class="spinner"></div></div>
<script>${fullScript}</script>
</body>
</html>
`;

fs.writeFileSync(outHtmlPath, finalHtml, 'utf8');
console.log('Wrote standalone HTML:', outHtmlPath, '(' + Math.round(finalHtml.length / 1024) + ' KB)');
