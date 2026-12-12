// ============================================================================
// 16-v5-stargaze.js — Earth Night-Sky Stargazing Observatory & 4 Minigames
//
// Dedicated THREE.Scene looking UP from a serene silhouetted hillside meadow:
//   - Custom GLSL Night Sky Dome (sunset twilight West glow, Bortle 1..9
//     light-pollution dome, tilted Milky Way dust band + Great Rift core)
//   - 2,600 spectral-tinted twinkling stars (scintillation + Bortle culling)
//   - 3-layer animated Northern Aurora Borealis plasma curtain
//   - 360° silhouetted mountain ridges, 42 tapered-Cylinder pine trees
//     (ZERO ConeGeometry!), glowing white Astronomical Observatory Dome with
//     slit & peeking telescope, cozy hillside campfire/lantern + fireflies
//   - 18 real floating circular-feathered NASA photographs directly in the sky
//     dome (swelling in scale & clarity as you aim or zoom 1x / 8x / 40x!),
//     plus inline live autoplaying NASA <video> eyepiece viewer with smooth
//     Ken-Burns fallback when offline, Fullscreen lightbox, Kokoro voiceover,
//     and Quick Trivia (+15 crystals).
//   - 4 Interactive Minigames:
//       1. 'free'           — Free Sky Discovery (0/18 catalog + jump pills)
//       2. 'hunt'           — Telescope Scavenger Hunt (clue + compass radar)
//       3. 'constellations' — 8 Connect-the-Stars constellations (Lydian harp)
//       4. 'meteors'        — 60s Perseid Meteor Shower & Live ISS Pass Watch
//
// Zero import/export, zero ConeGeometry, zero THREE.Line/LineSegments/TubeGeometry.
// Uses ONLY THREE.* constructors listed in src-v5/build.js threeObjExpr.
// Public singleton: StargazeMode (also window.StargazeMode).
// ============================================================================

const _SG_DEG = Math.PI / 180;
const _SG_RAD = 180 / Math.PI;
const _SG_UP = new THREE.Vector3(0, 1, 0);
const _SG_ZOOM_LEVELS = [
  { label: '1×', name: 'Naked Eye', fov: 68, dragSens: 0.175, keySpeed: 54 },
  { label: '8×', name: 'Binoculars', fov: 28, dragSens: 0.072, keySpeed: 24 },
  { label: '40×', name: 'Telescope', fov: 10, dragSens: 0.026, keySpeed: 9.5 }
];
const _SG_CARDINALS = [
  [0, 'N', true], [45, 'NE', false], [90, 'E', true], [135, 'SE', false],
  [180, 'S', true], [225, 'SW', false], [270, 'W', true], [315, 'NW', false]
];
const _SG_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const _SG_MONTH_CUMDAYS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const _SG_SEASONS = [
  { id: 'winter', label: '❄ Winter', short: '❄ Win', month: 1, day: 15, hero: 'orion', desc: 'Orion, Taurus & Pleiades high in the South' },
  { id: 'spring', label: '🌸 Spring', short: '🌸 Spr', month: 4, day: 15, hero: 'leo', desc: 'Leo, Big Dipper & Whirlpool Galaxy soaring overhead' },
  { id: 'summer', label: '☀ Summer', short: '☀ Sum', month: 7, day: 15, hero: 'scorpius', desc: 'Scorpius, Milky Way Core & Cygnus blazing across the South' },
  { id: 'autumn', label: '🍂 Autumn', short: '🍂 Aut', month: 10, day: 15, hero: 'cassiopeia', desc: 'Andromeda Galaxy, Cassiopeia & Cygnus crowning the sky' }
];

function _sgSeasonForMonth(month) {
  const m = ((Math.round(month) - 1) % 12 + 12) % 12 + 1;
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  if (m <= 8) return 'summer';
  return 'autumn';
}

function _sgMonthDayToDayOfYear(month, day = 15) {
  const m = _sgClamp(Math.round(month) || 1, 1, 12);
  const d = _sgClamp(Math.round(day) || 15, 1, 31);
  return _SG_MONTH_CUMDAYS[m - 1] + d;
}

// Local Sidereal Time (hours 0..24) from true IAU GMST (via ODYSSEY_CLOCK.gmstRad when available)
// + observer longitude for a given calendar year/month/day and local mean solar hour (default 22:00).
function _sgComputeSkyUtcMs(month, day = 15, localHour = 22.0, yearOpt = null, lonDeg = 0) {
  const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
  const fallbackYear = (clk && typeof clk.utcMs === 'number')
    ? new Date(clk.utcMs).getUTCFullYear()
    : new Date().getUTCFullYear();
  const year = (typeof yearOpt === 'number' && Number.isFinite(yearOpt)) ? Math.round(yearOpt) : fallbackYear;
  const m = _sgClamp(Math.round(month) || 1, 1, 12);
  const d = _sgClamp(Math.round(day) || 15, 1, 31);
  const utcHours = localHour - (Number(lonDeg) || 0) / 15.0;
  return Date.UTC(year, m - 1, d, 0, 0, 0) + utcHours * 3600000;
}

function _sgComputeLstHours(month, day = 15, localHour = 22.0, yearOpt = null, lonDeg = 0) {
  const utcMs = _sgComputeSkyUtcMs(month, day, localHour, yearOpt, lonDeg);
  const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
  const jd = (clk && typeof clk.utcMsToJd === 'function')
    ? clk.utcMsToJd(utcMs)
    : (utcMs / 86400000.0 + 2440587.5);
  let gmstHours;
  if (clk && typeof clk.gmstRad === 'function') {
    gmstHours = (clk.gmstRad(jd) * (12.0 / Math.PI));
  } else {
    const d = jd - 2451545.0;
    const gmstDeg = 280.46061837 + 360.98564736629 * d;
    gmstHours = gmstDeg / 15.0;
  }
  const lst = (gmstHours + (Number(lonDeg) || 0) / 15.0) % 24.0;
  return lst < 0 ? lst + 24.0 : lst;
}

// Exact Equatorial J2000 (RA hours, Dec deg) -> Horizontal (Az deg 0=N/90=E/180=S/270=W, El deg -90..+90)
function _sgRaDecToAzEl(raHours, decDeg, latDeg, lstHours) {
  const H = (lstHours - raHours) * 15.0 * _SG_DEG;
  const dec = decDeg * _SG_DEG;
  const lat = latDeg * _SG_DEG;
  const sinDec = Math.sin(dec), cosDec = Math.cos(dec);
  const sinLat = Math.sin(lat), cosLat = Math.cos(lat);
  const sinH = Math.sin(H), cosH = Math.cos(H);
  const sinEl = sinLat * sinDec + cosLat * cosDec * cosH;
  const el = Math.asin(_sgClamp(sinEl, -1, 1)) * _SG_RAD;
  const az = _sgWrapAz(Math.atan2(-cosDec * sinH, sinDec * cosLat - cosDec * sinLat * cosH) * _SG_RAD);
  return { az, el };
}

// Pure right-handed rotation matrix from J2000 Equatorial unit vector -> Horizontal (East=+X, Up=+Y, South=+Z)
function _sgBuildCelestialMatrix(latDeg, lstHours, outMat4) {
  const lat = latDeg * _SG_DEG;
  const lst = lstHours * 15.0 * _SG_DEG;
  const sL = Math.sin(lst), cL = Math.cos(lst);
  const sP = Math.sin(lat), cP = Math.cos(lat);
  const m = outMat4 || new THREE.Matrix4();
  return m.set(
    -sL,      cL,      0,   0,
    cP * cL,  cP * sL, sP,  0,
    sP * cL,  sP * sL, -cP, 0,
    0,        0,       0,   1
  );
}

function _sgReadLivingCosmosDate() {
  const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
  if (clk && typeof clk.utcMs === 'number' && Number.isFinite(clk.utcMs)) {
    const dt = new Date(clk.utcMs);
    if (!Number.isNaN(dt.getTime())) {
      return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate(), source: 'odyssey_clock' };
    }
  }
  const lc = (typeof window !== 'undefined' && window.LivingCosmos)
    || (typeof LivingCosmos !== 'undefined' ? LivingCosmos : null);
  if (lc && lc.isRealDate && typeof lc.currentDateStr === 'string' && lc.currentDateStr !== 'LIVE') {
    const m = lc.currentDateStr.trim().match(/^(-?\d{1,5})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
      const year = parseInt(m[1], 10) || new Date().getUTCFullYear();
      const month = _sgClamp(parseInt(m[2], 10) || 1, 1, 12);
      const day = _sgClamp(parseInt(m[3], 10) || 15, 1, 31);
      return { year, month, day, source: 'ephemeris' };
    }
  }
  const now = new Date();
  return { year: now.getUTCFullYear(), month: now.getMonth() + 1, day: now.getDate(), source: 'clock' };
}

function _sgEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function _sgClamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function _sgWrapAz(deg) {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function _sgDeltaAz(fromDeg, toDeg) {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

function _sgAzElToVec3(azDeg, elDeg, r, out) {
  const az = azDeg * _SG_DEG;
  const el = elDeg * _SG_DEG;
  const ce = Math.cos(el);
  const v = out || new THREE.Vector3();
  return v.set(r * ce * Math.sin(az), r * Math.sin(el), -r * ce * Math.cos(az));
}

function _sgAngSepDeg(az1, el1, az2, el2) {
  const a1 = az1 * _SG_DEG, e1 = el1 * _SG_DEG;
  const a2 = az2 * _SG_DEG, e2 = el2 * _SG_DEG;
  const d = Math.sin(e1) * Math.sin(e2) + Math.cos(e1) * Math.cos(e2) * Math.cos(a1 - a2);
  return Math.acos(_sgClamp(d, -1, 1)) * _SG_RAD;
}

function _sgCompassLabel(azDeg) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(_sgWrapAz(azDeg) / 22.5) % 16];
}

function _sgDistPtSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-4) return Math.hypot(px - x1, py - y1);
  const t = _sgClamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function _sgRng(seed) {
  if (typeof makeRng === 'function') return makeRng(seed);
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function _sgStaticPhotoUrl(key) {
  if (!key) return null;
  const bag = (typeof STATIC_PHOTOS !== 'undefined' && STATIC_PHOTOS)
    || (typeof PHOTO_DATA !== 'undefined' && PHOTO_DATA)
    || null;
  if (!bag || !bag[key]) return null;
  const raw = bag[key];
  return raw.startsWith('data:') ? raw : ('data:image/jpeg;base64,' + raw);
}

function _sgEnsureSave() {
  if (typeof SAVE === 'undefined' || !SAVE) return null;
  if (!SAVE.skyDiscovered || typeof SAVE.skyDiscovered !== 'object') SAVE.skyDiscovered = {};
  if (!SAVE.skyConstellations || typeof SAVE.skyConstellations !== 'object') SAVE.skyConstellations = {};
  if (typeof SAVE.skyHighScore !== 'number' || !isFinite(SAVE.skyHighScore)) SAVE.skyHighScore = 0;
  return SAVE;
}

function _sgAwardCrystals(n) {
  if (!n || n <= 0) return;
  try {
    if (typeof addCrystals === 'function') { addCrystals(n); return; }
  } catch {}
  const sv = _sgEnsureSave();
  if (sv) {
    sv.crystals = (sv.crystals || 0) + n;
    try { if (typeof persistSave === 'function') persistSave(); } catch {}
    try { if (typeof updateHudReadouts === 'function') updateHudReadouts(); } catch {}
  }
}

function _sgSpeak(text) {
  if (!text) return;
  try {
    if (typeof audio !== 'undefined' && audio && typeof audio.unlock === 'function') audio.unlock();
    if (typeof speech !== 'undefined' && speech && typeof speech.say === 'function') {
      speech.say(text, { pitch: 1.06 });
    }
  } catch {}
}

function _sgStopSpeech() {
  try {
    if (typeof speech !== 'undefined' && speech && typeof speech.stop === 'function') speech.stop();
  } catch {}
}

// Bespoke high-craft procedural 2D canvas portrait for each target (instant
// zero-latency WebGL texture AND graceful offline/missing-file fallback!).
function _sgPaintProceduralPortrait(target, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const cx = size * 0.5, cy = size * 0.5, r = size * 0.48;
  const id = target.id || 'nebula';
  const baseCol = target.color || '#7dd3fc';
  let seed = 1337;
  for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  const rng = _sgRng(seed);

  // Deep velvety space backdrop
  const bg = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.56);
  bg.addColorStop(0, '#0d1832');
  bg.addColorStop(0.65, '#050a18');
  bg.addColorStop(1, '#02040b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle background stars
  for (let i = 0; i < 65; i++) {
    const sx = rng() * size, sy = rng() * size;
    const sr = 0.5 + Math.pow(rng(), 2.8) * 1.9;
    ctx.fillStyle = `rgba(225,240,255,${(0.25 + rng() * 0.7).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save();
  if (id === 'solar_eclipse') {
    // Sweeping pearlescent solar corona streamers
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const len = r * (0.62 + rng() * 0.36) * (0.75 + 0.42 * Math.abs(Math.cos(ang - 0.25)));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      const sg = ctx.createLinearGradient(r * 0.32, 0, len, 0);
      sg.addColorStop(0, 'rgba(255,246,214,0.58)');
      sg.addColorStop(0.35, 'rgba(186,226,255,0.22)');
      sg.addColorStop(1, 'rgba(120,170,255,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(r * 0.30, -size * 0.032);
      ctx.quadraticCurveTo(len * 0.65, (rng() - 0.5) * size * 0.06, len, 0);
      ctx.quadraticCurveTo(len * 0.65, (rng() - 0.5) * size * 0.06, r * 0.30, size * 0.032);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const halo = ctx.createRadialGradient(cx, cy, r * 0.34, cx, cy, r * 0.92);
    halo.addColorStop(0, 'rgba(255,250,232,0.96)');
    halo.addColorStop(0.14, 'rgba(255,198,125,0.68)');
    halo.addColorStop(0.42, 'rgba(147,197,253,0.26)');
    halo.addColorStop(1, 'rgba(10,20,45,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2); ctx.fill();
    // Ruby chromosphere rim + prominences
    ctx.strokeStyle = 'rgba(255,95,126,0.85)';
    ctx.lineWidth = size * 0.012;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.365, 0, Math.PI * 2); ctx.stroke();
    // Pitch-black lunar disc
    ctx.fillStyle = '#03050a';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.355, 0, Math.PI * 2); ctx.fill();
    // Dazzling Diamond Ring flare on upper-left limb
    const dx = cx - r * 0.27, dy = cy - r * 0.24;
    const df = ctx.createRadialGradient(dx, dy, 1, dx, dy, r * 0.34);
    df.addColorStop(0, 'rgba(255,255,255,1)');
    df.addColorStop(0.18, 'rgba(255,235,175,0.92)');
    df.addColorStop(0.5, 'rgba(251,191,36,0.28)');
    df.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = df;
    ctx.beginPath(); ctx.arc(dx, dy, r * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,252,240,0.85)';
    ctx.lineWidth = size * 0.009;
    ctx.beginPath();
    ctx.moveTo(dx - r * 0.22, dy); ctx.lineTo(dx + r * 0.22, dy);
    ctx.moveTo(dx, dy - r * 0.22); ctx.lineTo(dx, dy + r * 0.22);
    ctx.stroke();
  } else if (id === 'saturn_rings') {
    ctx.translate(cx, cy);
    ctx.rotate(-0.36);
    // Back half rings
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = ['rgba(253,230,138,0.55)', 'rgba(234,198,132,0.75)', 'rgba(120,100,72,0.25)', 'rgba(246,222,168,0.65)'][k];
      ctx.lineWidth = size * [0.025, 0.038, 0.012, 0.028][k];
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (0.56 + k * 0.11), r * (0.17 + k * 0.032), 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    const sg = ctx.createLinearGradient(0, -r * 0.36, 0, r * 0.36);
    sg.addColorStop(0, '#c9a96e'); sg.addColorStop(0.32, '#f5dfa8');
    sg.addColorStop(0.58, '#e2be7b'); sg.addColorStop(1, '#7a5d34');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2); ctx.fill();
    // Front half rings
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = ['rgba(253,230,138,0.72)', 'rgba(248,221,158,0.9)', 'rgba(85,68,48,0.35)', 'rgba(255,239,192,0.78)'][k];
      ctx.lineWidth = size * [0.025, 0.038, 0.012, 0.028][k];
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (0.56 + k * 0.11), r * (0.17 + k * 0.032), 0, 0, Math.PI);
      ctx.stroke();
    }
  } else if (id === 'jupiter_grs') {
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.56, 0, Math.PI * 2); ctx.clip();
    const bands = ['#c8a88a', '#f2e0c7', '#b86e44', '#f7ead6', '#a85838', '#e6cdb0', '#96775c', '#5b4b3e'];
    bands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(cx - r * 0.6, cy - r * 0.56 + i * (r * 1.12 / bands.length), r * 1.2, r * 1.15 / bands.length);
    });
    ctx.fillStyle = '#cf4d30';
    ctx.beginPath(); ctx.ellipse(cx + r * 0.14, cy + r * 0.16, r * 0.16, r * 0.095, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,228,196,0.7)'; ctx.lineWidth = size * 0.012; ctx.stroke();
    const sh = ctx.createRadialGradient(cx - r * 0.16, cy - r * 0.14, r * 0.1, cx, cy, r * 0.6);
    sh.addColorStop(0, 'rgba(255,255,255,0.12)'); sh.addColorStop(0.75, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(2,5,12,0.78)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, size, size);
  } else if (id === 'mars_globe' || id === 'lunar_eclipse') {
    const isMoon = id === 'lunar_eclipse';
    const mg = ctx.createRadialGradient(cx - r * 0.18, cy - r * 0.18, r * 0.08, cx, cy, r * 0.58);
    mg.addColorStop(0, isMoon ? '#f59e72' : '#f4a261');
    mg.addColorStop(0.55, isMoon ? '#b83227' : '#c4512c');
    mg.addColorStop(1, isMoon ? '#380909' : '#4a180c');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? '#2b0d09' : '#ffd8b0';
      ctx.beginPath();
      ctx.ellipse(cx + (rng() - 0.5) * r * 0.65, cy + (rng() - 0.5) * r * 0.65, r * (0.06 + rng() * 0.14), r * (0.04 + rng() * 0.1), rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!isMoon) {
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.49, r * 0.18, r * 0.06, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'ring_nebula' || id === 'helix_nebula') {
    const outer = ctx.createRadialGradient(cx, cy, r * 0.16, cx, cy, r * 0.72);
    outer.addColorStop(0, 'rgba(56,189,248,0.28)');
    outer.addColorStop(0.35, 'rgba(45,212,191,0.85)');
    outer.addColorStop(0.58, 'rgba(251,191,36,0.72)');
    outer.addColorStop(0.76, 'rgba(244,63,94,0.68)');
    outer.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = outer;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.72, r * 0.58, id === 'ring_nebula' ? -0.4 : 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.018, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'aurora_borealis' || id === 'iss_pass') {
    for (let k = 0; k < 22; k++) {
      const x = (k / 21) * size;
      const wave = Math.sin(k * 0.55) * size * 0.12;
      const ag = ctx.createLinearGradient(x, cy + wave + r * 0.35, x, cy + wave - r * 0.65);
      ag.addColorStop(0, 'rgba(16,185,129,0)');
      ag.addColorStop(0.28, 'rgba(52,211,153,0.72)');
      ag.addColorStop(0.6, 'rgba(56,189,248,0.45)');
      ag.addColorStop(0.85, 'rgba(168,85,247,0.38)');
      ag.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = ag;
      ctx.fillRect(x - size * 0.03, cy + wave - r * 0.65, size * 0.065, r * 1.0);
    }
  } else if (id === 'andromeda' || id === 'whirlpool_galaxy' || id === 'sombrero_galaxy' || id === 'milky_way_core') {
    ctx.translate(cx, cy);
    const tilt = id === 'sombrero_galaxy' ? 0.22 : (id === 'andromeda' ? 0.38 : 0.85);
    ctx.rotate(id === 'sombrero_galaxy' ? -0.18 : (id === 'andromeda' ? -0.52 : 0.2));
    for (let arm = 0; arm < 2; arm++) {
      for (let i = 0; i < 42; i++) {
        const t = i / 42;
        const a = arm * Math.PI + t * Math.PI * (id === 'whirlpool_galaxy' ? 3.2 : 2.1);
        const rad = t * r * 0.78;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad * tilt;
        const g = ctx.createRadialGradient(px, py, 0, px, py, size * (0.04 + (1 - t) * 0.07));
        g.addColorStop(0, i % 3 === 0 ? 'rgba(254,243,199,0.28)' : 'rgba(165,180,252,0.24)');
        g.addColorStop(1, 'rgba(15,23,42,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, size * 0.1, 0, Math.PI * 2); ctx.fill();
      }
    }
    const core = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.45);
    core.addColorStop(0, 'rgba(255,252,235,0.98)');
    core.addColorStop(0.32, 'rgba(253,230,138,0.62)');
    core.addColorStop(1, 'rgba(120,145,220,0)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.55, r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
    if (id === 'sombrero_galaxy') {
      ctx.fillStyle = 'rgba(14,10,10,0.82)';
      ctx.beginPath(); ctx.ellipse(0, r * 0.04, r * 0.78, r * 0.055, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === 'pleiades') {
    const pts = [[-0.24, -0.1], [-0.06, -0.2], [0.12, -0.05], [-0.14, 0.14], [0.04, 0.18], [0.24, 0.12], [0.02, -0.02]];
    pts.forEach(([ox, oy], i) => {
      const px = cx + ox * r, py = cy + oy * r;
      const g = ctx.createRadialGradient(px, py, 1, px, py, r * 0.36);
      g.addColorStop(0, 'rgba(255,255,255,0.98)');
      g.addColorStop(0.22, 'rgba(125,211,252,0.72)');
      g.addColorStop(0.65, 'rgba(56,189,248,0.18)');
      g.addColorStop(1, 'rgba(12,24,48,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, r * 0.36, 0, Math.PI * 2); ctx.fill();
      if (i < 4) {
        ctx.strokeStyle = 'rgba(224,242,254,0.65)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(px - 14, py); ctx.lineTo(px + 14, py); ctx.moveTo(px, py - 14); ctx.lineTo(px, py + 14); ctx.stroke();
      }
    });
  } else {
    // Rich multi-cloud emission nebula (Orion, Horsehead, Pillars, Carina, Crab)
    const palette = [baseCol, '#38bdf8', '#fde68a', '#c084fc'];
    for (let i = 0; i < 18; i++) {
      const ox = (rng() - 0.5) * r * 0.95;
      const oy = (rng() - 0.5) * r * 0.95;
      const sr = r * (0.24 + rng() * 0.42);
      const col = palette[i % palette.length];
      ctx.globalAlpha = 0.24 + rng() * 0.22;
      const ng = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, sr);
      ng.addColorStop(0, col);
      ng.addColorStop(1, 'rgba(4,8,22,0)');
      ctx.fillStyle = ng;
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 0.9;
    const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 0.34);
    core.addColorStop(0, 'rgba(255,250,240,0.92)');
    core.addColorStop(0.5, baseCol + '66');
    core.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  return c;
}

// ============================================================================
// StargazeController — Full 3D Observatory Scene, HUD & 4 Interactive Minigames
// ============================================================================
class StargazeController {
  constructor() {
    this.active = false;
    this.returnTo = 'roam';
    this.subMode = 'free';
    this.onExit = null;

    this.scene = null;
    this.camera = null;
    this._root = null;
    this._textures = new Set();
    this._sessionId = 0;
    this._time = 0;

    // Camera spherical view (initial opening frame: dramatic Orion + M42 + Milky Way + Jupiter/Saturn + pines below!)
    this.az = 192;
    this.el = 36;
    this.velAz = 0;
    this.velEl = 0;
    this.zoomIdx = 0;
    this.curFov = _SG_ZOOM_LEVELS[0].fov;
    this._panAnim = null;

    // Observatory visual toggles & real seasonal celestial sphere state (default 35°N, 22:00 local)
    this.bortle = 2.2; // 1 = Dark Sky Reserve, 9 = City Skyglow
    this.constLinesOn = true;
    this.skyPhotosOn = true;
    this.latDeg = 35;
    this.lonDeg = 0;
    this.localHour = 22.0;
    this.seasonYear = new Date().getUTCFullYear();
    this.seasonMonth = 1;
    this.seasonDay = 15;
    this._prevTrueSkyStar = null;

    // Scene handles (populated in enter(), nulled in exit())
    this._skyMat = null;
    this._starMat = null;
    this._starPts = null;
    this._auroraMats = [];
    this._fireflyMat = null;
    this._campfireHaloMat = null;
    this._obsBeaconMat = null;
    this._targetNodes = [];   // [{ data, group, cardMesh, cardMat, haloMat, dir, curOpacity, curScale, texCanvas, tex }]
    this._constNodes = [];    // [{ data, starMeshes, edgeMeshes, labelDir }]
    this._meteors = [];       // active shooting star meshes
    this._meteorTimer = 2.5;
    this._iss = null;         // { active, group, mat, startAz, startEl, endAz, endEl, peakEl, t, dur, az, el, charge, captured }
    this._issCooldown = 14;

    // Gameplay states
    this.focusedTarget = null;
    this.openCardData = null;
    this._cardViewMode = 'video'; // 'video' | 'photo' | 'altVideo'
    this._cardVideoFailed = false;
    this._lightboxOpen = false;
    this._inlineTrivia = null;

    // Sky Hunt state
    this._huntQueue = [];
    this._huntTarget = null;
    this._huntCharge = 0;
    this._huntStreak = 0;
    this._huntCapturedCount = 0;
    this._huntPingTimer = 0;

    // Constellations connect-the-stars state
    this._activeConstId = 'orion';
    this._constStep = 0;
    this._constVisited = new Set();
    this._constJustDone = false;

    // Meteor & ISS Watch state
    this._mwRunning = false;
    this._mwTimeLeft = 60;
    this._mwScore = 0;
    this._mwCaught = 0;
    this._mwBolides = 0;
    this._mwStreak = 0;
    this._mwFinished = false;
    this._mwHoldingIss = false;

    // DOM & input state
    this._hud = null;
    this._stage = null;
    this._toastTimer = 0;
    this._pointers = new Map();
    this._drag = null;
    this._pinchDist0 = 0;
    this._wheelLock = 0;
    this._keys = new Set();
    this._fallbackUrls = new Map();
    this._bound = null;

    // Reusable scratch vectors (avoid per-frame allocations)
    this._tmpV1 = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
    this._tmpV3 = new THREE.Vector3();
    this._tmpV4 = new THREE.Vector3();
    this._tmpV5 = new THREE.Vector3();
    this._tmpV6 = new THREE.Vector3();
    this._tmpM4 = new THREE.Matrix4();
    this._tmpSize = new THREE.Vector2();
    this._camPos = new THREE.Vector3(0, 1.75, 0);

    // Persistent pooled marker elements (prevents per-frame innerHTML teardown so taps never drop!)
    this._labelEls = new Map();
    this._constLblEls = new Map();
    this._starNodeEls = [];
    this._lastCompKey = '';
  }

  // --------------------------------------------------------------------------
  // Lifecycle: enter() / exit()
  // --------------------------------------------------------------------------
  enter({ returnTo = 'roam', mode = 'free', onExit = null } = {}) {
    if (this.active) {
      this.returnTo = returnTo || this.returnTo;
      if (onExit !== undefined) this.onExit = onExit;
      if (mode) this.setSubMode(mode);
      return;
    }
    _sgEnsureSave();
    this._sessionId++;
    this.active = true;
    this.returnTo = returnTo || 'roam';
    this.onExit = typeof onExit === 'function' ? onExit : null;
    this._time = 0;

    // Sync seasonal sky from ODYSSEY_CLOCK / LivingCosmos date (default 35°N, inferred timezone longitude, 22:00 local)
    const dInfo = _sgReadLivingCosmosDate();
    this.latDeg = 35;
    this.lonDeg = _sgClamp(-(new Date().getTimezoneOffset() / 60) * 15, -180, 180);
    this.localHour = 22.0;
    this.seasonYear = dInfo.year || new Date().getUTCFullYear();
    this.seasonMonth = dInfo.month;
    this.seasonDay = dInfo.day;

    // Stargaze looks out from Earth (Sol System); temporarily reset TRUE_SKY observer to Sol and restore on exit
    if (typeof window !== 'undefined' && window.TRUE_SKY) {
      this._prevTrueSkyStar = window.TRUE_SKY.getObserverParsec?.().starId || 'sol';
      if (this._prevTrueSkyStar !== 'sol') window.TRUE_SKY.resetObserverToSol?.();
    }

    // Reset view to dramatic south seasonal showcase vista
    this.az = 185;
    this.el = 38;
    this.velAz = 0;
    this.velEl = 0;
    this.zoomIdx = 0;
    this.curFov = _SG_ZOOM_LEVELS[0].fov;
    this._panAnim = null;
    this.focusedTarget = null;
    this.openCardData = null;
    this._lightboxOpen = false;
    this._inlineTrivia = null;
    this._keys.clear();
    this._pointers.clear();
    this._drag = null;
    this._mwHoldingIss = false;

    this._buildScene();
    this._applySeasonalSky({ snapHero: true });
    this._injectStyles();
    this._buildHud();
    this._wireInput();
    this.setSubMode(mode || 'free', true);
    this._syncSeasonUi();
    this._syncCompass();
    this._syncControlsUi();
    this._updateCamera(0.016);
    try { if (typeof audio !== 'undefined' && audio && audio.unlock) audio.unlock(); } catch {}
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    this._sessionId++;
    this._stopActiveVideo();
    _sgStopSpeech();
    this._unwireInput();
    this._clearToast();

    this._labelEls.clear();
    this._constLblEls.clear();
    this._starNodeEls = [];
    this._lastCompKey = '';

    if (this._hud) {
      this._hud.classList.add('hidden');
      this._hud.innerHTML = '';
      try { this._hud.remove(); } catch {}
      this._hud = null;
      this._stage = null;
    }

    this._disposeScene();
    if (this._prevTrueSkyStar && this._prevTrueSkyStar !== 'sol' && typeof window !== 'undefined' && window.TRUE_SKY) {
      window.TRUE_SKY.setObserverStar?.(this._prevTrueSkyStar);
    }
    this._prevTrueSkyStar = null;
    this.openCardData = null;
    this.focusedTarget = null;
    this._lightboxOpen = false;
    this._inlineTrivia = null;
    this._keys.clear();
    this._pointers.clear();
    this._drag = null;

    const cb = this.onExit;
    this.onExit = null;
    if (typeof cb === 'function') {
      try { cb({ returnTo: this.returnTo }); } catch {}
    }
  }

  resize(w, h) {
    if (!this.camera || !w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // --------------------------------------------------------------------------
  // GPU Disposal — Zero Leaks
  // --------------------------------------------------------------------------
  _trackTex(tex) {
    if (tex) this._textures.add(tex);
    return tex;
  }

  _disposeScene() {
    if (this.scene) {
      try {
        if (typeof disposeTree === 'function') disposeTree(this.scene);
      } catch {}
      // Thorough fallback sweep respecting SHARED_GPU so shared TRUE_SKY buffers are NEVER destroyed!
      const isShared = (obj) => !!(obj && typeof SHARED_GPU !== 'undefined' && SHARED_GPU.has(obj));
      this.scene.traverse(obj => {
        if (obj.geometry && !isShared(obj.geometry) && typeof obj.geometry.dispose === 'function') {
          try { obj.geometry.dispose(); } catch {}
        }
        const mats = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
        for (const m of mats) {
          if (!m || isShared(m)) continue;
          if (m.map && !isShared(m.map) && typeof m.map.dispose === 'function') { try { m.map.dispose(); } catch {} }
          if (m.uniforms) {
            for (const k of Object.keys(m.uniforms)) {
              const val = m.uniforms[k] && m.uniforms[k].value;
              if (val && !isShared(val) && typeof val.dispose === 'function') { try { val.dispose(); } catch {} }
            }
          }
          if (typeof m.dispose === 'function') { try { m.dispose(); } catch {} }
        }
      });
      this.scene.clear();
    }
    for (const tex of this._textures) {
      try { if (tex && typeof tex.dispose === 'function') tex.dispose(); } catch {}
    }
    this._textures.clear();
    this.scene = null;
    this.camera = null;
    this._root = null;
    this._skyMat = null;
    this._starMat = null;
    this._starPts = null;
    this._auroraMats = [];
    this._fireflyMat = null;
    this._campfireHaloMat = null;
    this._obsBeaconMat = null;
    this._targetNodes = [];
    this._constNodes = [];
    this._meteors = [];
    this._iss = null;
  }

  // --------------------------------------------------------------------------
  // 3D Scene Builders (ZERO ConeGeometry, ZERO Line/LineSegments/TubeGeometry)
  // --------------------------------------------------------------------------
  _buildScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040918);

    const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    // Far plane 900 comfortably encloses unified TRUE_SKY stars at radius 460
    this.camera = new THREE.PerspectiveCamera(this.curFov, w / h, 0.2, 900);
    this.camera.position.copy(this._camPos);

    this._root = new THREE.Group();
    this.scene.add(this._root);

    // Gentle moonlit lighting for the observatory dome & meadow silhouettes
    const hemi = new THREE.HemisphereLight(0x88b8ff, 0x0b1626, 0.72);
    this.scene.add(hemi);
    const moonL = new THREE.DirectionalLight(0xcbe2ff, 1.05);
    moonL.position.set(45, 58, 22);
    this.scene.add(moonL);

    this._buildSkyDome();
    this._buildStarfield();
    this._buildAuroraCurtains();
    this._buildHorizonMeadow();
    this._buildObservatoryDome();
    this._buildCampfireAndTripod();
    this._buildFireflies();
    this._buildConstellations();
    this._buildSkyTargetCards();
    this._buildIssRig();
  }

  _buildSkyDome() {
    const geo = new THREE.SphereGeometry(180, 48, 32);
    const westDir = _sgAzElToVec3(278, 3, 1);
    const galCore = _sgAzElToVec3(158, 27, 1);
    // Plane normal tilted diagonally across S-SE -> Carina -> Cygnus -> Cassiopeia -> near Orion
    const galNormal = new THREE.Vector3(-0.62, 0.42, 0.66).normalize();

    this._skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uBortle: { value: this.bortle },
        uWestDir: { value: westDir },
        uGalCore: { value: galCore },
        uGalNormal: { value: galNormal }
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBortle;
        uniform vec3 uWestDir;
        uniform vec3 uGalCore;
        uniform vec3 uGalNormal;
        varying vec3 vDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float vnoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }
        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.52;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.13 + vec3(1.7, -2.3, 0.9);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          float darkFactor = clamp(1.0 - (uBortle - 1.0) / 8.0, 0.0, 1.0);
          float cityFactor = 1.0 - darkFactor;

          // Rich night sky elevation gradient
          vec3 zenithCol = mix(vec3(0.065, 0.095, 0.19), vec3(0.012, 0.028, 0.088), darkFactor);
          vec3 midCol    = mix(vec3(0.125, 0.145, 0.24), vec3(0.028, 0.068, 0.168), darkFactor);
          vec3 horizCol  = mix(vec3(0.32, 0.22, 0.16), vec3(0.055, 0.115, 0.225), darkFactor);
          vec3 col = mix(horizCol, midCol, smoothstep(0.0, 0.26, h));
          col = mix(col, zenithCol, smoothstep(0.18, 0.78, h));

          // Subtle natural emerald-teal airglow band under dark rural skies
          float airglow = exp(-pow(max(0.0, (h - 0.08) * 11.0), 2.0)) * darkFactor * 0.065;
          col += vec3(0.08, 0.36, 0.30) * airglow;

          // Bortle light-pollution sodium-amber dome along horizon
          float pollBand = pow(max(0.0, 1.0 - h * 2.4), 2.6) * cityFactor;
          float pollWave = 0.85 + 0.15 * sin(atan(d.x, -d.z) * 3.0 + 1.2);
          col += vec3(0.46, 0.26, 0.12) * pollBand * pollWave * 0.78;
          col += vec3(0.07, 0.08, 0.13) * cityFactor * (1.0 - h * 0.45) * 0.55;

          // Warm amber-coral-violet twilight glow low in the West (around solar eclipse!)
          float westDot = max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uWestDir.x, 0.0, uWestDir.z))));
          float twiAz = pow(max(0.0, westDot), 4.2);
          float twiLow = exp(-h * 7.8);
          float twiMid = exp(-pow(max(0.0, (h - 0.14) * 5.2), 2.0));
          col += vec3(0.68, 0.30, 0.13) * twiAz * twiLow * 0.62;
          col += vec3(0.28, 0.13, 0.34) * pow(max(0.0, westDot), 2.4) * twiMid * 0.36;

          // Subtle northern aurora sky scatter reflection
          float northDot = max(0.0, -d.z / max(0.001, length(d.xz)));
          float aurScatter = pow(max(0.0, northDot), 3.6) * exp(-pow(max(0.0, (h - 0.24) * 3.6), 2.0));
          col += vec3(0.03, 0.20, 0.15) * aurScatter * (0.45 + 0.55 * darkFactor);

          // Tilted procedural Milky Way dust band + Great Rift + Galactic Core bulge
          float planeDist = abs(dot(d, uGalNormal));
          float band = exp(-pow(max(0.0, planeDist * 4.4), 1.85));
          float coreProx = max(0.0, dot(d, uGalCore));
          float coreBulge = pow(max(0.0, coreProx), 3.6);
          float n1 = fbm(d * 6.5 + vec3(0.0, 0.0, 0.02 * sin(uTime * 0.04)));
          float n2 = fbm(d * 14.0 + vec3(4.1, -1.7, 2.3));
          float rift = smoothstep(0.36, 0.68, n2) * exp(-pow(max(0.0, planeDist * 11.5), 2.0));
          float mwVis = pow(max(0.0, darkFactor), 1.25) * smoothstep(0.02, 0.20, h);
          float mwGlow = band * (0.35 + 0.95 * n1) * (1.0 - 0.58 * rift);
          vec3 mwCool = vec3(0.20, 0.29, 0.52) * mwGlow * 0.68;
          vec3 mwWarm = vec3(0.58, 0.44, 0.30) * coreBulge * (0.55 + 0.65 * n1) * (1.0 - 0.42 * rift) * 0.72;
          vec3 mwDust = vec3(0.36, 0.22, 0.48) * band * smoothstep(0.42, 0.78, n1) * 0.26;
          col += (mwCool + mwWarm + mwDust) * mwVis;

          // Subtle ground mask below horizon
          col = mix(vec3(0.015, 0.028, 0.055), col, smoothstep(-0.04, 0.02, d.y));

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const dome = new THREE.Mesh(geo, this._skyMat);
    dome.renderOrder = -10;
    this._root.add(dome);
  }

  _buildStarfield() {
    // Unified One True Sky: shared GPU HYG v4.1 catalog (~8,927 real stars!) transformed live
    // into local horizontal Alt/Az via TRUE_SKY.buildHorizontalMatrix(latDeg, lstHours).
    if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.createSharedStarPoints === 'function') {
      const pts = window.TRUE_SKY.createSharedStarPoints({
        radius: 460,
        scene: 'stargaze',
        sizeScale: 1.08,
        bortle: this.bortle
      });
      if (pts) {
        pts.frustumCulled = false;
        pts.matrixAutoUpdate = false;
        pts.renderOrder = -9;
        this._starMat = pts.material;
        this._starPts = pts;
        this._root.add(pts);
        return;
      }
    }

    // Fallback only when TRUE_SKY catalog is not loaded
    const count = 2600;
    const rng = _sgRng(2026055);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    const mag = new Float32Array(count);

    const spectral = [
      [0.64, 0.80, 1.00], // O/B blue
      [0.82, 0.91, 1.00], // B/A blue-white
      [0.98, 0.98, 1.00], // A/F pure white
      [1.00, 0.96, 0.86], // F/G warm cream
      [1.00, 0.87, 0.66], // K gold-apricot
      [1.00, 0.71, 0.56]  // M coral-orange
    ];
    // Real North Galactic Pole in J2000 Equatorial coordinates (RA = 12.857h, Dec = +27.128 deg)
    const ngpRa = 12.857 * 15 * _SG_DEG, ngpDec = 27.128 * _SG_DEG;
    const galNormal = new THREE.Vector3(
      Math.cos(ngpDec) * Math.cos(ngpRa),
      Math.cos(ngpDec) * Math.sin(ngpRa),
      Math.sin(ngpDec)
    ).normalize();
    const gU = new THREE.Vector3(1, 0, 0).cross(galNormal).normalize();
    const gV = galNormal.clone().cross(gU).normalize();
    const tmp = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      // Whole-sphere J2000 equatorial stars (38% clustered along real Milky Way plane, 62% isotropic)
      // Rotated live into horizontal Alt/Az by _sgBuildCelestialMatrix(latDeg, lstHours)!
      if (i < count * 0.38) {
        const ang = rng() * Math.PI * 2;
        const spread = (rng() + rng() + rng() - 1.5) * 0.25;
        tmp.copy(gU).multiplyScalar(Math.cos(ang)).addScaledVector(gV, Math.sin(ang)).addScaledVector(galNormal, spread).normalize();
      } else {
        const u = rng() * 2 - 1;
        const a = rng() * Math.PI * 2;
        const sr = Math.sqrt(Math.max(0, 1 - u * u));
        tmp.set(sr * Math.cos(a), sr * Math.sin(a), u);
      }
      const dist = 160 + rng() * 11;
      pos[i * 3] = tmp.x * dist;
      pos[i * 3 + 1] = tmp.y * dist;
      pos[i * 3 + 2] = tmp.z * dist;

      // Brightness distribution: few dazzling jewels, lots of crisp fine pinpoints
      const br = Math.pow(rng(), 2.95);
      mag[i] = br; // 0 = faintest (needs Bortle 1), 1 = brightest (visible even in Bortle 9)
      size[i] = 1.8 + br * 6.4;
      phase[i] = rng() * 62.83;

      const sp = spectral[Math.floor(Math.pow(rng(), 0.85) * spectral.length)];
      const lum = 0.42 + br * 0.58;
      col[i * 3] = sp[0] * lum;
      col[i * 3 + 1] = sp[1] * lum;
      col[i * 3 + 2] = sp[2] * lum;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
    geo.setAttribute('aMag', new THREE.Float32BufferAttribute(mag, 1));

    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 2) : 1;
    this._starMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uBortle: { value: this.bortle },
        uPixelRatio: { value: dpr },
        uZoomBoost: { value: 1.0 }
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        attribute float aMag;
        uniform float uTime;
        uniform float uBortle;
        uniform float uPixelRatio;
        uniform float uZoomBoost;
        varying vec3 vCol;
        varying float vAlpha;
        varying float vBright;

        void main() {
          vec3 dir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
          // Atmospheric scintillation is strongest low near the horizon!
          float lowBoost = 1.0 + 1.8 * pow(max(0.0, 1.0 - dir.y * 2.4), 2.0);
          float speed = 1.7 + mod(aPhase, 2.8) * 0.9;
          float tw = 0.72 + 0.28 * sin(uTime * speed + aPhase) * cos(uTime * speed * 0.63 + aPhase * 1.7);
          tw = mix(1.0, tw, clamp(0.45 * lowBoost, 0.25, 1.0));

          // Bortle brightness culling (high Bortle hides faint stars; zooming recovers faint stars!)
          float poll = clamp((uBortle - 1.0) / 8.0, 0.0, 1.0);
          float threshold = poll * 0.56 / max(1.0, uZoomBoost * 0.85);
          float vis = smoothstep(threshold - 0.08, threshold + 0.14, aMag);
          float horizFade = smoothstep(0.02, 0.14, dir.y);

          vCol = aColor * (0.9 + 0.18 * sin(uTime * 3.1 + aPhase * 2.3) * (1.0 - max(0.0, dir.y)));
          vAlpha = vis * horizFade * tw * (0.55 + 0.45 * aMag);
          vBright = aMag;

          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = horizFade > 0.005 ? clamp(aSize * uPixelRatio * (0.85 + 0.35 * tw) * (0.9 + 0.25 * uZoomBoost), 1.0, 22.0) : 0.0;
        }
      `,
      fragmentShader: `
        varying vec3 vCol;
        varying float vAlpha;
        varying float vBright;
        void main() {
          if (vAlpha < 0.005) discard;
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          if (d > 0.5) discard;
          float core = exp(-d * d * 42.0);
          float halo = exp(-d * 6.5) * 0.48;
          // Subtle 4-point diffraction sparkle on the brightest stars
          float crossGlow = (exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 6.0) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 6.0)) * smoothstep(0.45, 0.95, vBright) * 0.42;
          float intensity = core + halo + crossGlow;
          vec3 c = mix(vCol, vec3(1.0), core * 0.65);
          gl_FragColor = vec4(c * intensity, vAlpha * clamp(intensity, 0.0, 1.0));
        }
      `
    });

    const pts = new THREE.Points(geo, this._starMat);
    pts.frustumCulled = false;
    pts.matrixAutoUpdate = false;
    this._root.add(pts);
    this._starPts = pts;
  }

  _buildAuroraCurtains() {
    this._auroraMats = [];
    const configs = [
      { az0: -32, az1: 42, el0: 14, el1: 44, r: 144, phase: 0.0, amp: 4.5, alpha: 0.56 },
      { az0: -18, az1: 50, el0: 18, el1: 49, r: 138, phase: 2.1, amp: 5.5, alpha: 0.42 },
      { az0: -40, az1: 24, el0: 15, el1: 39, r: 149, phase: 4.3, amp: 3.8, alpha: 0.34 }
    ];
    for (const cfg of configs) {
      const segX = 48, segY = 12;
      const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      const tmp = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        const az = cfg.az0 + (cfg.az1 - cfg.az0) * u;
        const wiggle = Math.sin(u * Math.PI * 3.0 + cfg.phase) * cfg.amp;
        const el = cfg.el0 + (cfg.el1 - cfg.el0) * v;
        _sgAzElToVec3(az, el, cfg.r + wiggle, tmp);
        pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      geo.computeVertexNormals();
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: cfg.phase },
          uAlpha: { value: cfg.alpha },
          uBortle: { value: this.bortle }
        },
        vertexShader: `
          uniform float uTime;
          uniform float uPhase;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            float sway = sin(uv.x * 11.0 + uTime * 0.52 + uPhase) * 2.8 + cos(uv.x * 19.0 - uTime * 0.34 + uPhase) * 1.4;
            p.x += sway * (0.4 + uv.y * 0.6);
            p.z += cos(uv.x * 8.0 + uTime * 0.4 + uPhase) * 2.1;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uPhase;
          uniform float uAlpha;
          uniform float uBortle;
          varying vec2 vUv;
          void main() {
            float edgeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
            float baseFade = smoothstep(0.0, 0.16, vUv.y);
            float topFade = pow(max(0.0, 1.0 - vUv.y), 1.65);

            // Shimmering vertical plasma rays
            float rays = 0.5
              + 0.25 * sin(vUv.x * 38.0 + uTime * 1.15 + uPhase)
              + 0.18 * sin(vUv.x * 74.0 - uTime * 1.6 + vUv.y * 2.2)
              + 0.14 * cos(vUv.x * 122.0 + uTime * 0.85 + uPhase * 2.0);
            rays = pow(max(0.0, rays), 1.45);
            float wave = 0.65 + 0.35 * sin(vUv.x * 9.0 - uTime * 0.6 + uPhase);

            // Classic oxygen green base -> cyan middle -> high-altitude nitrogen violet/magenta!
            vec3 cGreen = vec3(0.10, 0.96, 0.62);
            vec3 cCyan  = vec3(0.18, 0.84, 1.00);
            vec3 cViolet = vec3(0.68, 0.32, 0.98);
            vec3 col = mix(cGreen, cCyan, smoothstep(0.15, 0.52, vUv.y));
            col = mix(col, cViolet, smoothstep(0.48, 0.92, vUv.y));

            float darkBoost = mix(0.48, 1.15, clamp(1.0 - (uBortle - 1.0) / 8.0, 0.0, 1.0));
            float a = edgeX * baseFade * topFade * rays * wave * uAlpha * darkBoost;
            gl_FragColor = vec4(col * a, a);
          }
        `
      });
      this._auroraMats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this._root.add(mesh);
    }
  }

  _buildHorizonMeadow() {
    // 1. Moonlit curved hillside meadow disc
    const gGeo = new THREE.CircleGeometry(122, 64);
    gGeo.rotateX(-Math.PI / 2);
    const gPos = gGeo.attributes.position;
    for (let i = 0; i < gPos.count; i++) {
      const x = gPos.getX(i), z = gPos.getZ(i);
      const dist = Math.hypot(x, z);
      const ang = Math.atan2(x, -z);
      // Slight gentle bowl rising toward distant hill rims, keeping center flat around y = 0
      const hill = _sgSmoothstep(14, 95, dist) * (2.6 + 1.8 * Math.sin(ang * 3.0 + 0.6) + 1.1 * Math.cos(ang * 5.0 - 0.9));
      gPos.setY(i, hill - 0.1);
    }
    gGeo.computeVertexNormals();
    const campPos = _sgAzElToVec3(178, 0, 23);
    const gMat = new THREE.ShaderMaterial({
      uniforms: {
        uCampPos: { value: new THREE.Vector2(campPos.x, campPos.z) }
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vWorld = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec2 uCampPos;
        varying vec3 vWorld;
        void main() {
          float dist = length(vWorld.xz);
          float pat = 0.5 + 0.5 * sin(vWorld.x * 0.42) * cos(vWorld.z * 0.37);
          vec3 nearCol = vec3(0.032, 0.068, 0.088);
          vec3 farCol  = vec3(0.016, 0.036, 0.064);
          vec3 col = mix(nearCol, farCol, smoothstep(8.0, 90.0, dist));
          col += vec3(0.008, 0.018, 0.018) * pat * (1.0 - smoothstep(10.0, 60.0, dist));
          // Subtle warm campfire bounce across the southern meadow
          float cd = length(vWorld.xz - uCampPos);
          col += vec3(0.42, 0.19, 0.05) * exp(-cd * cd * 0.015);
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this._root.add(new THREE.Mesh(gGeo, gMat));

    // 2. Two undulating silhouetted mountain ridge rings (open CylinderGeometry — zero ConeGeometry!)
    const makeRidge = (radius, baseY, amp, freqA, freqB, phase, colHex, opacity) => {
      const segs = 112;
      const geo = new THREE.CylinderGeometry(radius, radius + 3, 18, segs, 1, true);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y > 0) {
          const x = pos.getX(i), z = pos.getZ(i);
          const a = Math.atan2(x, -z);
          const ridge =
            Math.sin(a * freqA + phase) * 0.42 +
            Math.cos(a * freqB - phase * 1.3) * 0.28 +
            Math.sin(a * (freqA + freqB + 2) + 0.8) * 0.16 +
            Math.cos(a * 17.0 + phase * 2.1) * 0.08;
          // Gentle scenic dip near West solar eclipse (az ~ 278°) so eclipse glows high above ridge
          const azDeg = _sgWrapAz(a * _SG_RAD);
          const wDip = Math.abs(_sgDeltaAz(azDeg, 278)) < 22 ? 0.65 : 1.0;
          pos.setY(i, baseY + Math.max(1.2, (0.52 + ridge) * amp) * wDip);
        } else {
          pos.setY(i, -4);
        }
      }
      geo.computeVertexNormals();
      const mat = new THREE.MeshBasicMaterial({
        color: colHex,
        side: THREE.BackSide,
        transparent: opacity < 1,
        opacity
      });
      this._root.add(new THREE.Mesh(geo, mat));
    };
    makeRidge(112, 3.0, 15.5, 4, 7, 0.5, 0x0b162b, 0.96);  // distant atmospheric mountain range (~el 6..9.5°)
    makeRidge(80, 1.5, 9.2, 5, 9, 2.2, 0x060e1c, 1.0);    // nearer dark pine hills (~el 4..7°)

    // 3. 42 dark silhouetted layered pine trees (stacked tapered CylinderGeometry frustums — ZERO ConeGeometry!)
    const rng = _sgRng(42077);
    const trunkMat = new THREE.MeshBasicMaterial({ color: 0x050912 });
    const leafMatDark = new THREE.MeshBasicMaterial({ color: 0x050d17 });
    const leafMatMid = new THREE.MeshBasicMaterial({ color: 0x081523 });
    const treeGroup = new THREE.Group();

    const clearings = [
      { az: 192, half: 7.5 },  // subtle scenic opening under Orion Nebula (flanked tightly by pines!)
      { az: 42,  half: 8.5 },  // Observatory Dome hill
      { az: 8,   half: 8.0 },  // Northern Aurora vista
      { az: 278, half: 8.0 }   // Western Solar Eclipse vista
    ];

    let placed = 0;
    let attempts = 0;
    const pinnedAz = [181.5, 202.5, 168.0, 214.0]; // scenic guardian pines framing the opening Orion vista
    while (placed < 42 && attempts < 260) {
      attempts++;
      const az = placed < pinnedAz.length
        ? pinnedAz[placed]
        : _sgWrapAz(((placed - pinnedAz.length) / (42 - pinnedAz.length)) * 360 + (rng() - 0.5) * 14 + (attempts > 46 ? rng() * 360 : 0));
      let blocked = false;
      if (placed >= pinnedAz.length) {
        for (const cl of clearings) {
          if (Math.abs(_sgDeltaAz(az, cl.az)) < cl.half) { blocked = true; break; }
        }
      }
      if (blocked) continue;

      const dist = placed < 2 ? (32 + placed * 3) : (34 + rng() * 28);
      // Height tuned so silhouettes reach el ~ 9.5..15.2° (clearly framing bottom edge of initial el=36° view!)
      const h = dist * (placed < 2 ? 0.235 : (0.17 + rng() * 0.095));
      const baseR = h * (0.20 + rng() * 0.06);
      const radAz = az * _SG_DEG;
      const tx = Math.sin(radAz) * dist;
      const tz = -Math.cos(radAz) * dist;
      const groundY = _sgSmoothstep(14, 95, dist) * (2.6 + 1.8 * Math.sin(radAz * 3.0 + 0.6) + 1.1 * Math.cos(radAz * 5.0 - 0.9)) - 0.3;

      const tNode = new THREE.Group();
      tNode.position.set(tx, groundY, tz);
      tNode.rotation.y = rng() * Math.PI * 2;

      const trunkH = h * 0.24;
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(baseR * 0.14, baseR * 0.22, trunkH, 5),
        trunkMat
      );
      trunk.position.y = trunkH * 0.5;
      tNode.add(trunk);

      const tiers = rng() > 0.35 ? 4 : 3;
      const lMat = (placed % 2 === 0) ? leafMatDark : leafMatMid;
      for (let k = 0; k < tiers; k++) {
        const f = k / tiers;
        const tierH = h * (0.31 - f * 0.045);
        const rBot = baseR * (1.0 - f * 0.24);
        const rTop = (k === tiers - 1) ? Math.max(0.06, baseR * 0.05) : rBot * 0.22;
        const tier = new THREE.Mesh(
          new THREE.CylinderGeometry(rTop, rBot, tierH, 7),
          lMat
        );
        tier.position.y = trunkH * 0.8 + k * (h * 0.20) + tierH * 0.45;
        tier.rotation.y = k * 0.45;
        tNode.add(tier);
      }
      treeGroup.add(tNode);
      placed++;
    }
    this._root.add(treeGroup);
  }

  _buildObservatoryDome() {
    // Cozy glowing white Astronomical Observatory Dome on the northeast hill (az ~ 42°)
    const az = 42, dist = 42;
    const rad = az * _SG_DEG;
    const ox = Math.sin(rad) * dist;
    const oz = -Math.cos(rad) * dist;
    const oy = _sgSmoothstep(14, 95, dist) * (2.6 + 1.8 * Math.sin(rad * 3.0 + 0.6) + 1.1 * Math.cos(rad * 5.0 - 0.9)) - 0.2;

    const g = new THREE.Group();
    g.position.set(ox, oy, oz);
    // Face slit slightly toward high sky & slightly angled toward observer
    g.rotation.y = -rad + 0.52;

    const wallMat = new THREE.MeshToonMaterial({ color: 0xbcd0e8 });
    const domeMat = new THREE.MeshToonMaterial({ color: 0xdeecfc });
    const trimMat = new THREE.MeshBasicMaterial({ color: 0x1b2c44 });
    const warmMat = new THREE.MeshBasicMaterial({ color: 0xffc66d });

    // Raised grassy-stone hill plinth
    const hillPad = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 10.5, 2.6, 16), new THREE.MeshBasicMaterial({ color: 0x091322 }));
    hillPad.position.y = 1.1;
    g.add(hillPad);

    // Cylindrical white concrete drum
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.25, 4.4, 24), wallMat);
    drum.position.y = 4.4;
    g.add(drum);

    // Dark catwalk gallery ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.28, 0.16, 8, 28), trimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 6.55;
    g.add(ring);

    // Hemispherical white observatory dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4.05, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat);
    dome.position.y = 6.55;
    g.add(dome);

    // Recessed warm amber interior slit glow running up the dome face
    const slitGlow = new THREE.Mesh(new THREE.BoxGeometry(1.18, 4.15, 2.4), warmMat);
    slitGlow.position.set(0, 8.3, 2.75);
    slitGlow.rotation.x = -0.35;
    g.add(slitGlow);

    // Twin dark shutter cheeks flanking the open slit
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.35, 2.55), trimMat);
      cheek.position.set(side * 0.72, 8.35, 2.78);
      cheek.rotation.x = -0.35;
      g.add(cheek);
    }

    // Sleek brass-slate refractor telescope barrel peeking up out of the dome slit!
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 4.6, 12), new THREE.MeshBasicMaterial({ color: 0x162438 }));
    tube.position.set(0, 9.65, 3.6);
    tube.rotation.x = 0.68;
    g.add(tube);

    // Warm lit rectangular doorway window & side porthole
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.45), warmMat);
    win.position.set(1.85, 3.8, 3.8);
    win.rotation.y = 0.45;
    g.add(win);
    const sideWin = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), warmMat);
    sideWin.position.set(-2.1, 4.8, 3.62);
    sideWin.rotation.y = -0.52;
    g.add(sideWin);

    // Soft additive warm halo emanating from open observatory slit
    const haloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5);
          float a = exp(-d * d * 12.0) * 0.42;
          gl_FragColor = vec4(vec3(1.0, 0.74, 0.36) * a, a);
        }
      `
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), haloMat);
    halo.position.set(0, 8.2, 3.9);
    halo.lookAt(this._camPos);
    g.add(halo);

    // Pulsing subtle red aviation beacon atop dome
    this._obsBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.9 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), this._obsBeaconMat);
    beacon.position.set(0, 10.78, 0);
    g.add(beacon);

    this._root.add(g);
  }

  _buildCampfireAndTripod() {
    // Cozy warm lantern/campfire glow on the southern hillside (az ~ 178°)
    const campRad = 178 * _SG_DEG, campDist = 23;
    const cx = Math.sin(campRad) * campDist;
    const cz = -Math.cos(campRad) * campDist;
    const cy = _sgSmoothstep(14, 95, campDist) * (2.6 + 1.8 * Math.sin(campRad * 3.0 + 0.6) + 1.1 * Math.cos(campRad * 5.0 - 0.9)) + 0.95;

    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    // Low grassy knoll pad supporting the lantern post & campfire
    const knoll = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.4, 1.3, 12), new THREE.MeshBasicMaterial({ color: 0x060f1a }));
    knoll.position.y = -0.55;
    cg.add(knoll);
    // Wooden lantern post + tiny glowing glass lantern box
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 2.75, 6), new THREE.MeshBasicMaterial({ color: 0x0a101b }));
    post.position.y = 1.35;
    cg.add(post);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd080 }));
    bulb.position.y = 2.82;
    cg.add(bulb);
    // Low stone campfire ring at base
    const embers = new THREE.Mesh(new THREE.CircleGeometry(0.65, 10), new THREE.MeshBasicMaterial({ color: 0xff7b29 }));
    embers.rotation.x = -Math.PI / 2;
    embers.position.set(1.5, 0.08, 0.2);
    cg.add(embers);

    this._campfireHaloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uPulse: { value: 1.0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uPulse;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5);
          float a = exp(-d * d * 15.0) * 0.58 * uPulse;
          gl_FragColor = vec4(vec3(1.0, 0.62, 0.22) * a, a);
        }
      `
    });
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), this._campfireHaloMat);
    ch.position.set(0.5, 1.9, 0);
    ch.lookAt(this._camPos);
    cg.add(ch);
    this._root.add(cg);

    // Subtle silhouetted backyard stargazer tripod telescope near az ~ 203°
    const tRad = 203 * _SG_DEG, tDist = 18;
    const tg = new THREE.Group();
    tg.position.set(Math.sin(tRad) * tDist, 0.2, -Math.cos(tRad) * tDist);
    tg.rotation.y = 0.4;
    const silMat = new THREE.MeshBasicMaterial({ color: 0x060d18 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 2.3, 5), silMat);
      leg.position.set(Math.cos(a) * 0.45, 1.05, Math.sin(a) * 0.45);
      leg.rotation.set(Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34);
      tg.add(leg);
    }
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 2.1, 10), silMat);
    scope.position.set(0, 2.3, 0);
    scope.rotation.x = 0.85;
    tg.add(scope);
    this._root.add(tg);
  }

  _buildFireflies() {
    const n = 42;
    const rng = _sgRng(9091);
    const pos = new Float32Array(n * 3);
    const ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = 10 + rng() * 24;
      pos[i * 3] = Math.sin(a) * d;
      pos[i * 3 + 1] = 0.7 + rng() * 3.8;
      pos[i * 3 + 2] = -Math.cos(a) * d;
      ph[i] = rng() * 62.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? Math.min(window.devicePixelRatio, 2) : 1;
    this._fireflyMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPr: { value: dpr } },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        uniform float uPr;
        varying float vGlow;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.45 + aPhase) * 0.8;
          p.y += sin(uTime * 0.72 + aPhase * 1.4) * 0.45;
          p.z += cos(uTime * 0.38 + aPhase * 0.9) * 0.8;
          vGlow = pow(max(0.0, 0.5 + 0.5 * sin(uTime * 1.45 + aPhase * 2.1)), 3.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (4.0 + vGlow * 5.0) * uPr;
        }
      `,
      fragmentShader: `
        varying float vGlow;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = exp(-d * d * 24.0) * vGlow * 0.85;
          gl_FragColor = vec4(vec3(0.96, 0.92, 0.42) * a, a);
        }
      `
    });
    const pts = new THREE.Points(geo, this._fireflyMat);
    pts.frustumCulled = false;
    this._root.add(pts);
  }

  _buildConstellations() {
    this._constNodes = [];
    const list = (typeof STARGAZE_CONSTELLATIONS !== 'undefined' && STARGAZE_CONSTELLATIONS) || [];
    const R = 140;

    for (const c of list) {
      const cGroup = new THREE.Group();
      const baseCol = new THREE.Color(c.color || '#7dd3fc');
      const starPos = c.stars.map(s => _sgAzElToVec3(s.az, s.el, R));

      // Glowing beam edges via unit-height CylinderGeometry scaled dynamically by live Alt/Az separation!
      const edgeMeshes = [];
      for (const [ai, bi] of c.edges) {
        const pA = starPos[ai], pB = starPos[bi];
        const diff = pB.clone().sub(pA);
        const len = Math.max(0.01, diff.length());
        const beamGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.0, 6, 1, true);
        const beamMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uColor: { value: baseCol.clone() },
            uOpacity: { value: 0.22 },
            uTime: { value: 0 }
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform vec3 uColor;
            uniform float uOpacity;
            uniform float uTime;
            varying vec2 vUv;
            void main() {
              float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
              float pulse = 0.86 + 0.14 * sin(vUv.y * 12.0 - uTime * 2.4);
              float a = endFade * pulse * uOpacity;
              gl_FragColor = vec4(uColor * a, a);
            }
          `
        });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.copy(pA).add(pB).multiplyScalar(0.5);
        beam.scale.set(1, len, 1);
        beam.quaternion.setFromUnitVectors(_SG_UP, diff.normalize());
        beam.frustumCulled = false;
        cGroup.add(beam);
        edgeMeshes.push({ mesh: beam, mat: beamMat, a: ai, b: bi, aboveHorizon: true });
      }

      // Luminous spectral constellation star billboards
      const starMeshes = [];
      c.stars.forEach((s, idx) => {
        const sCol = new THREE.Color(s.col || '#ffffff');
        const sz = _sgClamp(5.8 - s.mag * 0.72, 2.8, 6.2);
        const sGeo = new THREE.PlaneGeometry(sz, sz);
        const sMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uColor: { value: sCol },
            uBoost: { value: 1.0 },
            uTime: { value: 0 },
            uPhase: { value: idx * 1.9 + s.az * 0.1 }
          },
          vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `
            uniform vec3 uColor;
            uniform float uBoost;
            uniform float uTime;
            uniform float uPhase;
            varying vec2 vUv;
            void main() {
              vec2 p = vUv - 0.5;
              float d = length(p);
              if (d > 0.5) discard;
              float tw = 0.88 + 0.12 * sin(uTime * 2.7 + uPhase);
              float core = exp(-d * d * 55.0);
              float halo = exp(-d * 7.8) * 0.58;
              float spikes = (exp(-abs(p.x) * 32.0) * exp(-abs(p.y) * 5.4) + exp(-abs(p.y) * 32.0) * exp(-abs(p.x) * 5.4)) * 0.55;
              float i = (core + halo + spikes) * uBoost * tw;
              vec3 c = mix(uColor, vec3(1.0), core * 0.78);
              gl_FragColor = vec4(c * i, clamp(i, 0.0, 1.0));
            }
          `
        });
        const sm = new THREE.Mesh(sGeo, sMat);
        sm.position.copy(starPos[idx]);
        sm.lookAt(this._camPos);
        sm.frustumCulled = false;
        cGroup.add(sm);
        starMeshes.push({ mesh: sm, mat: sMat, star: s, worldPos: starPos[idx].clone(), az: s.az, el: s.el, aboveHorizon: true, idx });
      });

      this._root.add(cGroup);
      this._constNodes.push({
        data: c,
        group: cGroup,
        starMeshes,
        edgeMeshes,
        baseCol,
        centerAz: c.centerAz,
        centerEl: c.centerEl,
        aboveHorizon: true,
        centerPos: _sgAzElToVec3(c.centerAz, c.centerEl, R)
      });
    }
  }

  _buildSkyTargetCards() {
    this._targetNodes = [];
    const targets = (typeof STARGAZE_TARGETS !== 'undefined' && STARGAZE_TARGETS) || [];
    const R = 126;
    const sid = this._sessionId;

    for (const t of targets) {
      const group = new THREE.Group();
      const pos = _sgAzElToVec3(t.az, t.el, R);
      group.position.copy(pos);
      group.lookAt(this._camPos);

      // Immediate zero-latency procedural portrait texture (always clean, untainted, circular-ready)
      const canvas = _sgPaintProceduralPortrait(t, 256);
      const tex = this._trackTex(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;

      // Angular chord size on dome r = 126
      const worldSize = Math.max(8.5, 2 * R * Math.tan((t.sizeDeg * 0.5) * _SG_DEG) * 0.92);
      const col = new THREE.Color(t.color || '#7dd3fc');

      // Soft radial-feathered real NASA photograph billboard (ZERO square borders!)
      const cardMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uMap: { value: tex },
          uTint: { value: col },
          uOpacity: { value: 0.42 },
          uRimGlow: { value: 0.35 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform vec3 uTint;
          uniform float uOpacity;
          uniform float uRimGlow;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5;
            float d = length(p);
            if (d > 0.5) discard;
            // Smooth circular feather: crisp interior photo melting seamlessly into night sky!
            float mask = smoothstep(0.50, 0.24, d);
            vec3 img = texture2D(uMap, vUv).rgb;
            // Subtle luminous color boost so deep-sky wonders glow vividly against midnight sky
            float lum = dot(img, vec3(0.299, 0.587, 0.114));
            float darkCut = smoothstep(0.01, 0.16, lum + 0.08);
            float rim = exp(-pow(max(0.0, (d - 0.31) * 9.5), 2.0)) * uRimGlow;
            vec3 c = img * 1.16 + uTint * rim * 0.55;
            float alpha = clamp(mask * mix(0.68, 1.0, darkCut) * uOpacity + rim * uOpacity * 0.45, 0.0, 0.98);
            gl_FragColor = vec4(c, alpha);
          }
        `
      });
      const cardMesh = new THREE.Mesh(new THREE.PlaneGeometry(worldSize, worldSize), cardMat);
      cardMesh.frustumCulled = false;
      group.add(cardMesh);

      // Additive starlight discovery halo (visible even when Sky Photos toggle is off!)
      const haloMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: col },
          uAlpha: { value: 0.52 },
          uTime: { value: 0 },
          uPhase: { value: t.az * 0.13 }
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uAlpha;
          uniform float uTime;
          uniform float uPhase;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5;
            float d = length(p);
            if (d > 0.5) discard;
            float pulse = 0.85 + 0.15 * sin(uTime * 2.2 + uPhase);
            float soft = exp(-d * 6.2) * 0.52;
            float core = exp(-d * d * 95.0) * 0.85;
            float ring = exp(-pow(max(0.0, (d - 0.36) * 26.0), 2.0)) * 0.38;
            float a = (soft + core + ring) * uAlpha * pulse;
            vec3 c = mix(uColor, vec3(1.0), core * 0.6);
            gl_FragColor = vec4(c * a, clamp(a, 0.0, 1.0));
          }
        `
      });
      const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(worldSize * 1.18, worldSize * 1.18), haloMat);
      haloMesh.position.z = -0.15;
      haloMesh.frustumCulled = false;
      group.add(haloMesh);

      this._root.add(group);
      const node = {
        data: t,
        group,
        cardMesh,
        cardMat,
        haloMesh,
        haloMat,
        liveAz: t.az,
        liveEl: t.el,
        aboveHorizon: true,
        worldPos: pos.clone(),
        curOpacity: 0.42,
        curScale: 1.0,
        canvas,
        tex,
        realPhotoLoaded: false
      };
      this._targetNodes.push(node);

      // Asynchronously upgrade texture to the REAL public-domain NASA photograph (center-cropped square!)
      this._upgradeTargetTexture(node, sid);
    }
  }

  _upgradeTargetTexture(node, sid) {
    if (typeof Image === 'undefined') return;
    const drawCroppedIfSafe = (img) => {
      if (!this.active || this._sessionId !== sid || !node.canvas || !node.tex) return false;
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      if (!iw || !ih) return false;
      try {
        // Test canvas taint on a tiny 2x2 canvas first so file:// CORS never breaks WebGL texImage2D!
        const test = document.createElement('canvas');
        test.width = test.height = 2;
        const tctx = test.getContext('2d');
        tctx.drawImage(img, 0, 0, 2, 2);
        tctx.getImageData(0, 0, 1, 1);

        const s = node.canvas.width;
        const ctx = node.canvas.getContext('2d');
        const side = Math.min(iw, ih);
        const sx = (iw - side) * 0.5;
        const sy = (ih - side) * 0.5;
        ctx.clearRect(0, 0, s, s);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, s, s);
        node.tex.needsUpdate = true;
        node.realPhotoLoaded = true;
        return true;
      } catch {
        // Canvas tainted under file:// — try untainted base64 STATIC_PHOTOS fallback if available!
        return false;
      }
    };

    const tryStaticFallback = () => {
      // Keep bespoke diamond-ring eclipse corona canvas for solar_eclipse when local JPG is absent
      if (node.data.id === 'solar_eclipse') return;
      const b64Url = _sgStaticPhotoUrl(node.data.staticFallback);
      if (!b64Url) return;
      const fb = new Image();
      fb.onload = () => drawCroppedIfSafe(fb);
      fb.src = b64Url;
    };

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!drawCroppedIfSafe(img)) tryStaticFallback();
    };
    img.onerror = () => tryStaticFallback();
    img.src = node.data.photo;
  }

  _getProceduralDataUrl(target) {
    const key = target.id || 'default';
    if (this._fallbackUrls.has(key)) return this._fallbackUrls.get(key);
    try {
      const url = _sgPaintProceduralPortrait(target, 512).toDataURL('image/png');
      this._fallbackUrls.set(key, url);
      return url;
    } catch {
      return '';
    }
  }

  _buildIssRig() {
    const group = new THREE.Group();
    group.visible = false;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float d = length(p);
          if (d > 0.5) discard;
          float pulse = 0.85 + 0.15 * sin(uTime * 7.5);
          float core = exp(-d * d * 75.0) * 1.4;
          float halo = exp(-d * 6.0) * 0.65;
          // Distinct sunlit ISS solar-array silhouette glint
          float wings = exp(-abs(p.y) * 34.0) * smoothstep(0.32, 0.08, abs(p.x)) * 0.9;
          float spine = exp(-abs(p.x) * 42.0) * smoothstep(0.20, 0.04, abs(p.y)) * 0.7;
          float a = clamp((core + halo + wings + spine) * pulse, 0.0, 1.0);
          vec3 col = mix(vec3(1.0, 0.86, 0.42), vec3(1.0, 0.99, 0.92), clamp(core, 0.0, 1.0));
          gl_FragColor = vec4(col * a, a);
        }
      `
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), mat);
    mesh.frustumCulled = false;
    group.add(mesh);
    this._root.add(group);
    this._iss = {
      active: false,
      group,
      mat,
      startAz: 240,
      endAz: 72,
      startEl: 22,
      endEl: 24,
      peakEl: 62,
      t: 0,
      dur: 22,
      az: 240,
      el: 22,
      worldPos: new THREE.Vector3(),
      charge: 0,
      captured: false,
      screenX: -999,
      screenY: -999,
      visibleOnScreen: false
    };
  }

  // --------------------------------------------------------------------------
  // Shooting Stars & ISS Transit Spawners
  // --------------------------------------------------------------------------
  _spawnMeteor(isAmbient = false) {
    if (!this._root) return;
    // Anchor meteor near current camera azimuth during Meteor Watch so sky stays thrilling!
    const centerAz = isAmbient ? Math.random() * 360 : _sgWrapAz(this.az + (Math.random() - 0.5) * 78);
    const startEl = isAmbient ? (34 + Math.random() * 38) : (40 + Math.random() * 34);
    const heading = (Math.random() - 0.5) * 1.15; // angled downward-diagonal streak
    const speedAz = Math.sin(heading) * (20 + Math.random() * 14);
    const speedEl = -(12 + Math.random() * 11);
    const isBolide = !isAmbient && Math.random() < 0.19;
    const dur = isBolide ? (2.35 + Math.random() * 0.65) : (1.55 + Math.random() * 0.75);
    const len = isBolide ? 20.5 : (13.0 + Math.random() * 6.5);
    const width = isBolide ? 1.55 : 0.95;

    const colHead = isBolide ? new THREE.Color(0xd8ffea) : new THREE.Color(0xffffff);
    const colTail = isBolide ? new THREE.Color(0x22f3a8) : new THREE.Color(0x93d5ff);

    const geo = new THREE.PlaneGeometry(len, width);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uHead: { value: colHead },
        uTail: { value: colTail },
        uAlpha: { value: 0.0 }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uHead;
        uniform vec3 uTail;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          // vUv.x = 1.0 is luminous coma head, 0.0 is trailing plasma fade
          float along = pow(max(0.0, vUv.x), 2.3) * smoothstep(1.0, 0.92, vUv.x);
          float widthScale = mix(0.18, 1.0, pow(max(0.0, vUv.x), 1.4));
          float across = exp(-pow(max(0.0, abs(vUv.y - 0.5) * 2.0 / max(0.05, widthScale)), 2.0) * 6.0);
          float head = exp(-length(vec2((vUv.x - 0.93) * 14.0, (vUv.y - 0.5) * 4.5)));
          vec3 col = mix(uTail, uHead, smoothstep(0.55, 0.96, vUv.x));
          float a = clamp((along * across * 0.95 + head * 1.25) * uAlpha, 0.0, 1.0);
          gl_FragColor = vec4(col * a, a);
        }
      `
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this._root.add(mesh);

    this._meteors.push({
      mesh,
      geo,
      mat,
      az: centerAz,
      el: startEl,
      speedAz,
      speedEl,
      len,
      t: 0,
      dur,
      isBolide,
      isAmbient,
      caught: false,
      sx1: -999, sy1: -999, sx2: -999, sy2: -999
    });
  }

  _removeMeteorAt(idx) {
    const m = this._meteors[idx];
    if (!m) return;
    if (m.mesh && m.mesh.parent) m.mesh.parent.remove(m.mesh);
    try { m.geo.dispose(); m.mat.dispose(); } catch {}
    this._meteors.splice(idx, 1);
  }

  triggerIssPass() {
    if (!this.active || !this._iss) return;
    const iss = this._iss;
    const baseAz = this.az;
    const dir = Math.random() > 0.5 ? 1 : -1;
    iss.active = true;
    iss.t = 0;
    iss.dur = 22;
    iss.startAz = _sgWrapAz(baseAz - dir * 56);
    iss.endAz = _sgWrapAz(baseAz + dir * 58);
    iss.startEl = 25;
    iss.endEl = 26;
    iss.peakEl = Math.min(64, Math.max(40, this.el + 12));
    iss.az = iss.startAz;
    iss.el = iss.startEl;
    iss.charge = 0;
    iss.captured = false;
    iss.group.visible = true;
    this._issCooldown = 36;

    // Gentle gentle pan hint toward the rising side if zoomed deep in
    if (this.zoomIdx > 0) this.setZoom(0);
    this._showToast('🛰️ ISS Overhead Pass! Track or tap the golden station beacon!', 'gold');
    try { if (typeof audio !== 'undefined' && audio && audio.dscanPing) audio.dscanPing(); } catch {}
    if (typeof STARGAZE_NARRATION !== 'undefined') _sgSpeak(STARGAZE_NARRATION.issInbound);
  }

  // --------------------------------------------------------------------------
  // Public Control API
  // --------------------------------------------------------------------------
  setSubMode(mode, silent = false) {
    const valid = ['free', 'hunt', 'constellations', 'meteors'];
    const m = valid.includes(mode) ? mode : 'free';
    this.subMode = m;
    this._huntCharge = 0;
    this._mwHoldingIss = false;

    if (m === 'hunt') {
      this._startHuntRound(true);
      if (!silent && typeof STARGAZE_NARRATION !== 'undefined') {
        _sgSpeak(this._huntTarget ? this._huntTarget.clue : STARGAZE_NARRATION.introHunt);
      }
    } else if (m === 'constellations') {
      this.constLinesOn = true;
      this._selectConstellation(this._activeConstId || 'orion', true);
      if (!silent && typeof STARGAZE_NARRATION !== 'undefined') {
        _sgSpeak(STARGAZE_NARRATION.introConstellations);
      }
    } else if (m === 'meteors') {
      this._startMeteorWatch(!silent);
    } else {
      this._mwRunning = false;
      if (!silent && typeof STARGAZE_NARRATION !== 'undefined') {
        _sgSpeak(STARGAZE_NARRATION.introFree);
      }
    }
    this._syncModeUi();
    this._syncControlsUi();
  }

  setZoom(idx) {
    const clamped = _sgClamp(Math.round(idx), 0, _SG_ZOOM_LEVELS.length - 1);
    if (clamped !== this.zoomIdx) {
      this.zoomIdx = clamped;
      try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
    }
    this._syncControlsUi();
    this._syncEyepiece();
  }

  setBortle(val) {
    const prev = this.bortle;
    this.bortle = _sgClamp(Number(val) || 2.2, 1, 9);
    if (this._skyMat) this._skyMat.uniforms.uBortle.value = this.bortle;
    if (this._starMat) this._starMat.uniforms.uBortle.value = this.bortle;
    for (const am of this._auroraMats) am.uniforms.uBortle.value = this.bortle;
    const lbl = this._hud && this._hud.querySelector('#sg-bortle-val');
    if (lbl) lbl.textContent = this._bortleLabel(this.bortle);
    const rng = this._hud && this._hud.querySelector('#sg-bortle-rng');
    if (rng && Math.abs(parseFloat(rng.value) - this.bortle) > 0.05) rng.value = String(this.bortle);
    if (prev > 2.2 && this.bortle <= 1.4) {
      this._showToast('🌌 Dark Sky Reserve — Milky Way & faint galaxies unlocked!', 'cyan');
    } else if (prev < 7.8 && this.bortle >= 8.5) {
      this._showToast('🏙️ City Skyglow — Only the brightest planets & stars shine through!', 'amber');
    }
  }

  _bortleLabel(b) {
    if (b <= 2.2) return `B${Math.round(b)} Dark Sky`;
    if (b <= 4.2) return `B${Math.round(b)} Rural`;
    if (b <= 6.5) return `B${Math.round(b)} Suburb`;
    return `B${Math.round(b)} City`;
  }

  lookAt(azDeg, elDeg, zoomIdx) {
    this._panAnim = {
      fromAz: this.az,
      fromEl: this.el,
      dAz: _sgDeltaAz(this.az, _sgWrapAz(azDeg)),
      toEl: _sgClamp(elDeg, 8, 82),
      t: 0,
      dur: 0.72
    };
    this.velAz = 0;
    this.velEl = 0;
    if (typeof zoomIdx === 'number') this.setZoom(zoomIdx);
  }

  // --------------------------------------------------------------------------
  // Real Seasonal Celestial Sphere Engine (Local Sidereal Time @ 35°N, 22:00)
  // --------------------------------------------------------------------------
  _getTargetNode(targetOrId) {
    const id = typeof targetOrId === 'string' ? targetOrId : targetOrId?.id;
    if (!id) return null;
    return this._targetNodes.find(n => n.data.id === id) || null;
  }

  _getTargetLiveCoords(targetOrId) {
    const node = this._getTargetNode(targetOrId);
    if (node) return { az: node.liveAz, el: node.liveEl, aboveHorizon: node.aboveHorizon };
    const t = typeof targetOrId === 'object' ? targetOrId : null;
    return { az: t?.az ?? 180, el: t?.el ?? 35, aboveHorizon: true };
  }

  _applySeasonalSky(opts = {}) {
    const skyUtcMs = _sgComputeSkyUtcMs(this.seasonMonth, this.seasonDay, this.localHour, this.seasonYear, this.lonDeg);
    const lstHours = _sgComputeLstHours(this.seasonMonth, this.seasonDay, this.localHour, this.seasonYear, this.lonDeg);
    const lat = this.latDeg;

    // 1. Rotate unified TRUE_SKY real starfield (Ecliptic-Scene -> Horizontal Alt/Az)
    if (this._starPts) {
      if (this._starPts.userData && this._starPts.userData.trueSkyStars && typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.buildHorizontalMatrix === 'function') {
        window.TRUE_SKY.buildHorizontalMatrix(lat, lstHours, this._starPts.matrix);
      } else {
        _sgBuildCelestialMatrix(lat, lstHours, this._starPts.matrix);
      }
      this._starPts.matrixWorldNeedsUpdate = true;
    }

    // 2. Rotate procedural Milky Way dust band + Great Rift + Galactic Core in SkyDome shader
    if (this._skyMat && this._skyMat.uniforms) {
      const coreHz = _sgRaDecToAzEl(17.761, -29.008, lat, lstHours);
      const ngpHz = _sgRaDecToAzEl(12.857, 27.128, lat, lstHours);
      _sgAzElToVec3(coreHz.az, coreHz.el, 1, this._skyMat.uniforms.uGalCore.value).normalize();
      _sgAzElToVec3(ngpHz.az, ngpHz.el, 1, this._skyMat.uniforms.uGalNormal.value).normalize();
    }

    // 3. Recompute live horizontal Alt/Az for all 8 constellations & their stars/beams
    const R_CONST = 140;
    const diff = this._tmpV1;
    for (const cn of this._constNodes) {
      const c = cn.data;
      let aboveCnt = 0;
      for (const sm of cn.starMeshes) {
        const s = sm.star;
        const hz = (typeof s.raHours === 'number' && typeof s.decDeg === 'number')
          ? _sgRaDecToAzEl(s.raHours, s.decDeg, lat, lstHours)
          : { az: s.az, el: s.el };
        sm.az = hz.az;
        sm.el = hz.el;
        sm.aboveHorizon = hz.el > 3.5;
        if (sm.aboveHorizon) aboveCnt++;
        _sgAzElToVec3(hz.az, hz.el, R_CONST, sm.worldPos);
        sm.mesh.position.copy(sm.worldPos);
        sm.mesh.lookAt(this._camPos);
        sm.mesh.visible = sm.aboveHorizon;
      }
      for (const em of cn.edgeMeshes) {
        const smA = cn.starMeshes[em.a];
        const smB = cn.starMeshes[em.b];
        em.aboveHorizon = !!(smA && smB && smA.aboveHorizon && smB.aboveHorizon);
        if (em.aboveHorizon) {
          diff.copy(smB.worldPos).sub(smA.worldPos);
          const len = Math.max(0.01, diff.length());
          em.mesh.position.copy(smA.worldPos).add(smB.worldPos).multiplyScalar(0.5);
          em.mesh.scale.set(1, len, 1);
          em.mesh.quaternion.setFromUnitVectors(_SG_UP, diff.divideScalar(len));
        }
        em.mesh.visible = em.aboveHorizon;
      }
      const cHz = (typeof c.raHours === 'number' && typeof c.decDeg === 'number')
        ? _sgRaDecToAzEl(c.raHours, c.decDeg, lat, lstHours)
        : { az: c.centerAz, el: c.centerEl };
      cn.centerAz = cHz.az;
      cn.centerEl = cHz.el;
      cn.aboveHorizon = aboveCnt >= Math.ceil(cn.starMeshes.length * 0.5) && cHz.el > 4.5;
      _sgAzElToVec3(cHz.az, cHz.el, R_CONST, cn.centerPos);
      cn.group.visible = cn.aboveHorizon;
    }

    // 4. Recompute live horizontal Alt/Az for all 18 deep-sky targets & LIVE geocentric planets!
    const R_TGT = 126;
    const resolvePlanet = typeof STARGAZE_RESOLVE_PLANET_RADEC === 'function' ? STARGAZE_RESOLVE_PLANET_RADEC : null;
    for (const node of this._targetNodes) {
      const t = node.data;
      if (t.planetId && resolvePlanet) {
        const live = resolvePlanet(t.planetId, skyUtcMs);
        if (live) {
          t.raHours = live.raHours;
          t.decDeg = live.decDeg;
          t.bestMonth = live.bestMonth;
          node.liveDistAU = live.distAU;
          node.liveConstellation = live.constellation;
        }
      }
      if (t.localHorizon || typeof t.raHours !== 'number' || typeof t.decDeg !== 'number') {
        node.liveAz = t.az;
        node.liveEl = t.el;
        node.aboveHorizon = true;
      } else {
        const hz = _sgRaDecToAzEl(t.raHours, t.decDeg, lat, lstHours);
        node.liveAz = hz.az;
        node.liveEl = hz.el;
        node.aboveHorizon = hz.el >= 6.0;
      }
      _sgAzElToVec3(node.liveAz, node.liveEl, R_TGT, node.worldPos);
      node.group.position.copy(node.worldPos);
      node.group.lookAt(this._camPos);
      node.group.visible = node.aboveHorizon;
    }

    // Optionally frame the season's hero constellation cleanly in the south/zenith vista
    if (opts.snapHero || opts.panHero) {
      const sId = _sgSeasonForMonth(this.seasonMonth);
      const sMeta = _SG_SEASONS.find(x => x.id === sId) || _SG_SEASONS[0];
      const heroCn = this._constNodes.find(cn => cn.data.id === sMeta.hero && cn.aboveHorizon)
        || this._constNodes.find(cn => cn.aboveHorizon);
      const goalAz = heroCn ? heroCn.centerAz : 180;
      const goalEl = heroCn ? _sgClamp(heroCn.centerEl, 22, 62) : 36;
      if (opts.snapHero) {
        this.az = goalAz;
        this.el = goalEl;
      } else {
        this.lookAt(goalAz, goalEl, 0);
      }
    }

    this._lastCompKey = '';
    if (this._hud) {
      this._syncSeasonUi();
      this._syncQuickBar();
      this._syncCompass();
      this._syncModeBanner();
    }
  }

  setSeasonMonth(month, opts = {}) {
    const m = ((Math.round(month) - 1) % 12 + 12) % 12 + 1;
    this.seasonMonth = m;
    this.seasonDay = opts.day || 15;
    if (typeof opts.latDeg === 'number') this.latDeg = _sgClamp(opts.latDeg, -65, 65);
    if (typeof opts.lonDeg === 'number') this.lonDeg = _sgClamp(opts.lonDeg, -180, 180);
    if (typeof opts.year === 'number') this.seasonYear = Math.round(opts.year);
    this._applySeasonalSky({ panHero: !!opts.panHero });
    if (!opts.silent) {
      const sId = _sgSeasonForMonth(this.seasonMonth);
      const sMeta = _SG_SEASONS.find(x => x.id === sId) || _SG_SEASONS[0];
      const mName = _SG_MONTH_NAMES[this.seasonMonth - 1];
      const latStr = `${Math.abs(Math.round(this.latDeg))}°${this.latDeg >= 0 ? 'N' : 'S'}`;
      this._showToast(`${sMeta.label} (${mName} · 22:00 · ${latStr}) — ${sMeta.desc}`, 'cyan');
    }
    try { if (!opts.silent && typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
  }

  setSeason(seasonId, opts = {}) {
    const s = _SG_SEASONS.find(x => x.id === seasonId) || _SG_SEASONS[0];
    this.latDeg = 35;
    this.setSeasonMonth(s.month, { day: s.day, panHero: opts.panHero !== false, silent: !!opts.silent });
  }

  stepMonth(delta) {
    this.latDeg = 35;
    this.setSeasonMonth(this.seasonMonth + (delta || 1), { day: 15, panHero: false });
  }

  _syncSeasonUi() {
    if (!this._hud) return;
    const curSeason = _sgSeasonForMonth(this.seasonMonth);
    this._hud.querySelectorAll('.sg-sbtn').forEach(b => {
      b.classList.toggle('on', b.dataset.season === curSeason && this.latDeg >= 0);
    });
    const mLbl = this._hud.querySelector('#sg-m-lbl');
    if (mLbl) {
      const latStr = `${Math.abs(Math.round(this.latDeg))}°${this.latDeg >= 0 ? 'N' : 'S'}`;
      mLbl.textContent = `${_SG_MONTH_NAMES[this.seasonMonth - 1]} · ${latStr}`;
    }
  }

  setLocation(latDeg, lonDeg = null, opts = {}) {
    if (typeof latDeg === 'number' && Number.isFinite(latDeg)) this.latDeg = _sgClamp(latDeg, -65, 65);
    if (typeof lonDeg === 'number' && Number.isFinite(lonDeg)) this.lonDeg = _sgClamp(lonDeg, -180, 180);
    this._applySeasonalSky({ panHero: !!opts.panHero });
    return { latDeg: this.latDeg, lonDeg: this.lonDeg };
  }

  getStatus() {
    const lstHours = _sgComputeLstHours(this.seasonMonth, this.seasonDay, this.localHour, this.seasonYear, this.lonDeg);
    return {
      active: this.active,
      subMode: this.subMode,
      season: _sgSeasonForMonth(this.seasonMonth),
      year: this.seasonYear,
      month: this.seasonMonth,
      monthName: _SG_MONTH_NAMES[this.seasonMonth - 1],
      latDeg: this.latDeg,
      lonDeg: this.lonDeg,
      localHour: this.localHour,
      lstHours: Number(lstHours.toFixed(2)),
      visibleConstellations: this._constNodes.filter(c => c.aboveHorizon).map(c => c.data.id),
      visibleTargets: this._targetNodes.filter(n => n.aboveHorizon).map(n => n.data.id)
    };
  }

  openTarget(targetOrId, opts = {}) {
    const targets = (typeof STARGAZE_TARGETS !== 'undefined' && STARGAZE_TARGETS) || [];
    let data = null;
    if (typeof targetOrId === 'string') {
      if (targetOrId === 'iss_pass' && typeof STARGAZE_ISS_MEDIA !== 'undefined') data = STARGAZE_ISS_MEDIA;
      else data = targets.find(t => t.id === targetOrId) || null;
    } else if (targetOrId && typeof targetOrId === 'object') {
      data = targetOrId;
    }
    if (!data) return;

    const isCatalog = targets.some(t => t.id === data.id);
    let newlyDiscovered = false;
    if (isCatalog) {
      const sv = _sgEnsureSave();
      if (sv && !sv.skyDiscovered[data.id]) {
        sv.skyDiscovered[data.id] = true;
        newlyDiscovered = true;
        _sgAwardCrystals(10);
        try { if (typeof persistSave === 'function') persistSave(); } catch {}
        try { if (typeof audio !== 'undefined' && audio && audio.crystal) audio.crystal(true); } catch {}
        const total = Object.keys(sv.skyDiscovered).filter(k => targets.some(x => x.id === k)).length;
        if (total >= targets.length && typeof STARGAZE_NARRATION !== 'undefined') {
          this._showToast(`🏆 All ${targets.length} Sky Wonders Discovered!`, 'gold');
        } else {
          this._showToast(`✨ Discovered ${data.name}! +10 ◆`, 'gold');
        }
      } else {
        try { if (typeof audio !== 'undefined' && audio && audio.hit) audio.hit(); } catch {}
      }
      if (typeof window !== 'undefined' && window.CosmicJournal && typeof window.CosmicJournal.record === 'function') {
        window.CosmicJournal.record({
          kind: 'stargaze',
          id: data.id,
          title: data.name,
          subtitle: `${data.catalog} · ${data.distance}`
        });
      }
    }

    this._stopActiveVideo();
    this.openCardData = { ...data, _newlyDiscovered: newlyDiscovered, _banner: opts.banner || '' };
    this._cardViewMode = data.video ? 'video' : 'photo';
    this._cardVideoFailed = false;
    this._inlineTrivia = null;
    this._renderViewerCard();
    this._syncTopCounter();
    this._syncQuickBar();
    this._syncReticleBadge();

    if (opts.speak !== false && data.fact) {
      _sgSpeak(data.fact);
    }
  }

  closeCard() {
    this._stopActiveVideo();
    this.openCardData = null;
    this._inlineTrivia = null;
    this._closeLightbox();
    const wrap = this._hud && this._hud.querySelector('#sg-card-wrap');
    if (wrap) { wrap.innerHTML = ''; wrap.classList.add('hidden'); }
    this._syncReticleBadge();
  }

  // --------------------------------------------------------------------------
  // Minigame Helpers: Sky Hunt, Constellations, Meteor & ISS Watch
  // --------------------------------------------------------------------------
  _startHuntRound(resetQueue = false) {
    const targets = (typeof STARGAZE_TARGETS !== 'undefined' && STARGAZE_TARGETS) || [];
    const upTargets = targets.filter(t => this._getTargetLiveCoords(t).aboveHorizon);
    const poolBase = upTargets.length ? upTargets : targets;
    if (resetQueue || !this._huntQueue.length) {
      const sv = _sgEnsureSave();
      const unseen = poolBase.filter(t => !(sv && sv.skyDiscovered[t.id]));
      const seen = poolBase.filter(t => sv && sv.skyDiscovered[t.id]);
      const shuffle = arr => arr.slice().sort(() => Math.random() - 0.5);
      this._huntQueue = [...shuffle(unseen), ...shuffle(seen)];
      if (resetQueue) { this._huntStreak = 0; this._huntCapturedCount = 0; }
    }
    // Pick next target that is currently above the horizon (or shift season cleanly if needed)
    let next = this._huntQueue.shift() || poolBase[0] || targets[0] || null;
    if (next && !this._getTargetLiveCoords(next).aboveHorizon && typeof next.bestMonth === 'number') {
      this.setSeasonMonth(next.bestMonth, { day: 15, latDeg: next.southernSky ? -35 : 35, panHero: false, silent: true });
    }
    this._huntTarget = next;
    this._huntCharge = 0;
    this._huntPingTimer = 0.6;
    this._syncModeBanner();
  }

  _completeHuntTarget() {
    const t = this._huntTarget;
    if (!t) return;
    this._huntStreak++;
    this._huntCapturedCount++;
    this._huntCharge = 0;
    _sgAwardCrystals(20);
    try {
      if (typeof audio !== 'undefined' && audio) {
        if (audio.sigComplete) audio.sigComplete();
        else if (audio.crystal) audio.crystal(true);
      }
    } catch {}
    this._triggerShutterFlash();
    this._showToast(`📸 CAPTURED ${t.shortName || t.name}! +20 ◆ · Streak ${this._huntStreak}`, 'gold');
    this.openTarget(t, { banner: `📸 Sky Hunt Captured · +20 ◆ (Streak ${this._huntStreak})`, speak: true });
    if (!this._huntQueue.length) {
      this._showToast('🏆 Full 18-Target Sky Hunt Complete!', 'gold');
    }
    this._startHuntRound(false);
  }

  _selectConstellation(id, shouldPan = true) {
    const list = (typeof STARGAZE_CONSTELLATIONS !== 'undefined' && STARGAZE_CONSTELLATIONS) || [];
    const c = list.find(x => x.id === id) || list[0];
    if (!c) return;
    this._activeConstId = c.id;
    this._constStep = 0;
    this._constVisited = new Set();
    this._constJustDone = false;
    let cn = this._constNodes.find(x => x.data.id === c.id);
    if (cn && !cn.aboveHorizon && typeof c.bestMonth === 'number') {
      const wantLat = c.southernSky ? -35 : 35;
      this.setSeasonMonth(c.bestMonth, { day: 15, latDeg: wantLat, panHero: false, silent: true });
      const sMeta = _SG_SEASONS.find(x => x.id === _sgSeasonForMonth(this.seasonMonth));
      const latTxt = c.southernSky ? '35°S Southern Sky' : `${_SG_MONTH_NAMES[this.seasonMonth - 1]} · 35°N`;
      this._showToast(`${sMeta ? sMeta.label : '✨'} (${latTxt}) — ${c.name} is now high in the sky!`, 'cyan');
    }
    if (shouldPan) {
      const az = cn ? cn.centerAz : c.centerAz;
      const el = cn ? cn.centerEl : c.centerEl;
      this.lookAt(az, _sgClamp(el, 16, 74), 0);
    }
    this._syncModeBanner();
  }

  _tapConstellationStar(starIdx) {
    const list = (typeof STARGAZE_CONSTELLATIONS !== 'undefined' && STARGAZE_CONSTELLATIONS) || [];
    const c = list.find(x => x.id === this._activeConstId);
    if (!c || this._constJustDone) return;
    const expected = c.traceOrder[this._constStep];
    if (starIdx !== expected) {
      try { if (typeof audio !== 'undefined' && audio && audio.boop) audio.boop(); } catch {}
      const expStar = c.stars[expected];
      this._showToast(`Tap star ${this._constStep + 1}: ${expStar ? expStar.name : 'pulsing ring'}!`, 'cyan');
      return;
    }

    this._constVisited.add(starIdx);
    // Rising Lydian harp chime using SCALE_NOTES!
    try {
      const notes = (typeof SCALE_NOTES !== 'undefined' && SCALE_NOTES) || [293.66, 329.63, 369.99, 415.30, 440.00, 493.88, 554.37, 587.33];
      const f = notes[Math.min(this._constStep, notes.length - 1)] * 1.5;
      if (typeof audio !== 'undefined' && audio && audio.tone) {
        audio.tone(f, { type: 'sine', dur: 0.48, vol: 0.16, lp: 2800, echo: true });
        audio.tone(f * 2, { type: 'triangle', dur: 0.24, vol: 0.06, at: 0.02, lp: 2600 });
      }
    } catch {}

    this._constStep++;
    if (this._constStep >= c.traceOrder.length) {
      this._constJustDone = true;
      const sv = _sgEnsureSave();
      const firstTime = sv && !sv.skyConstellations[c.id];
      if (sv) {
        sv.skyConstellations[c.id] = true;
        try { if (typeof persistSave === 'function') persistSave(); } catch {}
      }
      const reward = firstTime ? 25 : 10;
      _sgAwardCrystals(reward);
      try {
        if (typeof audio !== 'undefined' && audio) {
          if (audio.sigComplete) audio.sigComplete();
          else if (audio.fanfare) audio.fanfare();
        }
      } catch {}
      this._showToast(`✨ ${c.name} Complete! +${reward} ◆`, 'gold');
      if (typeof window !== 'undefined' && window.CosmicJournal && typeof window.CosmicJournal.record === 'function') {
        window.CosmicJournal.record({
          kind: 'stargaze',
          id: `const_${c.id}`,
          title: c.name,
          subtitle: c.subtitle
        });
      }
      _sgSpeak(c.story);
      this._syncTopCounter();
    }
    this._syncModeBanner();
  }

  _startMeteorWatch(speakIntro = true) {
    this._mwRunning = true;
    this._mwFinished = false;
    this._mwTimeLeft = 60;
    this._mwScore = 0;
    this._mwCaught = 0;
    this._mwBolides = 0;
    this._mwStreak = 0;
    this._meteorTimer = 0.45;
    this._issCooldown = 16;
    if (this.zoomIdx > 0) this.setZoom(0);
    // Launch an inviting first shooting star almost immediately!
    this._spawnMeteor(false);
    if (speakIntro && typeof STARGAZE_NARRATION !== 'undefined') {
      _sgSpeak(STARGAZE_NARRATION.meteorStart);
    }
    this._syncModeBanner();
  }

  _catchMeteor(idx, sx, sy) {
    const m = this._meteors[idx];
    if (!m || m.caught) return;
    m.caught = true;
    const reward = m.isBolide ? 15 : 5;
    const pts = m.isBolide ? 30 : 10;
    this._mwStreak++;
    this._mwCaught++;
    if (m.isBolide) this._mwBolides++;
    this._mwScore += pts + Math.min(20, (this._mwStreak - 1) * 2);
    _sgAwardCrystals(reward);

    const sv = _sgEnsureSave();
    if (sv && this._mwScore > sv.skyHighScore) {
      sv.skyHighScore = this._mwScore;
      try { if (typeof persistSave === 'function') persistSave(); } catch {}
    }

    try {
      if (typeof audio !== 'undefined' && audio && audio.crystal) audio.crystal(m.isBolide);
    } catch {}
    this._spawnPopFx(sx, sy, m.isBolide ? `💚 BOLIDE +${reward} ◆` : `🌠 +${reward} ◆`, m.isBolide ? '#34d399' : '#fde047');
    if (m.isBolide && typeof STARGAZE_NARRATION !== 'undefined') {
      this._showToast('💚 Rare Green Magnesium Bolide! +15 ◆', 'emerald');
    }
    this._removeMeteorAt(idx);
    this._syncModeBanner();
    this._syncTopCounter();
  }

  _captureIss() {
    const iss = this._iss;
    if (!iss || iss.captured) return;
    iss.captured = true;
    iss.active = false;
    iss.group.visible = false;
    iss.charge = 0;
    this._mwHoldingIss = false;
    this._mwScore += 50;
    _sgAwardCrystals(30);
    const sv = _sgEnsureSave();
    if (sv && this._mwScore > sv.skyHighScore) {
      sv.skyHighScore = this._mwScore;
      try { if (typeof persistSave === 'function') persistSave(); } catch {}
    }
    try {
      if (typeof audio !== 'undefined' && audio) {
        if (audio.sigComplete) audio.sigComplete();
        else if (audio.fanfare) audio.fanfare();
      }
    } catch {}
    this._triggerShutterFlash();
    this._showToast('🛰️ ISS Transit Captured! +30 ◆', 'gold');
    if (typeof STARGAZE_ISS_MEDIA !== 'undefined') {
      this.openTarget(STARGAZE_ISS_MEDIA, {
        banner: '🛰️ Live ISS Overhead Transit Captured · +30 ◆',
        speak: true
      });
    }
    this._syncModeBanner();
    this._syncTopCounter();
  }

  // --------------------------------------------------------------------------
  // Frame Update & Render
  // --------------------------------------------------------------------------
  update(dt, t) {
    if (!this.active || !this.scene || !this.camera) return;
    const step = _sgClamp(Number(dt) || 0.016, 0.001, 0.08);
    if (typeof t === 'number' && isFinite(t)) this._time = t;
    else if (typeof GLOBAL_TIME === 'number' && isFinite(GLOBAL_TIME)) this._time = GLOBAL_TIME;
    else this._time += step;
    const now = this._time;

    // 1. Update camera input (smooth lookAt pan, keyboard, inertia drag, FOV lerp)
    this._updateCamera(step);

    // 2. Shader uniforms (sky, twinkling stars, aurora curtains, fireflies, lantern flicker)
    if (this._skyMat) this._skyMat.uniforms.uTime.value = now;
    if (this._starMat) {
      this._starMat.uniforms.uTime.value = now;
      this._starMat.uniforms.uZoomBoost.value = 68 / Math.max(10, this.curFov);
    }
    for (const am of this._auroraMats) am.uniforms.uTime.value = now;
    if (this._fireflyMat) this._fireflyMat.uniforms.uTime.value = now;
    if (this._campfireHaloMat) {
      this._campfireHaloMat.uniforms.uPulse.value = 0.88 + 0.12 * Math.sin(now * 6.4) * Math.cos(now * 3.9);
    }
    if (this._obsBeaconMat) {
      this._obsBeaconMat.opacity = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(now * 2.1)), 4.0);
    }

    // 3. Update 18 floating real NASA photo sky billboards & reticle proximity detection
    const zoomScaleBoost = this.zoomIdx === 2 ? 1.48 : (this.zoomIdx === 1 ? 1.24 : 1.0);
    const focusRadius = this.zoomIdx === 2 ? 4.2 : (this.zoomIdx === 1 ? 6.8 : 9.8);
    let bestTarget = null;
    let bestSep = Infinity;

    for (const node of this._targetNodes) {
      const d = node.data;
      if (!node.aboveHorizon) {
        node.group.visible = false;
        continue;
      }
      node.group.visible = true;
      const sep = _sgAngSepDeg(this.az, this.el, node.liveAz, node.liveEl);
      if (sep < bestSep) { bestSep = sep; bestTarget = node; }

      const prox = _sgClamp(1 - sep / 24, 0, 1);
      const isHuntTarget = (this.subMode === 'hunt' && this._huntTarget && this._huntTarget.id === d.id);
      const bortleFade = _sgClamp(1 - Math.max(0, this.bortle - d.bortleMax) * 0.22, 0.22, 1.0);
      const zoomRecovery = this.zoomIdx === 2 ? 1.0 : (this.zoomIdx === 1 ? Math.max(bortleFade, 0.72) : bortleFade);

      let targetOp = 0.0;
      if (this.skyPhotosOn) {
        if (this.subMode === 'constellations') {
          targetOp = 0.18 + prox * 0.36;
        } else if (this.subMode === 'hunt') {
          targetOp = isHuntTarget ? (0.28 + Math.pow(prox, 1.4) * 0.68) : (0.14 + prox * 0.18);
        } else {
          // Always visibly glowing in the night sky, blooming crisp & vivid when aiming near or zoomed!
          const rest = (this.zoomIdx === 2 ? 0.82 : (this.zoomIdx === 1 ? 0.64 : 0.42)) * zoomRecovery;
          targetOp = Math.min(0.96, rest + Math.pow(prox, 1.35) * 0.56);
        }
      } else {
        targetOp = (this.zoomIdx >= 1 && sep < 11) ? (0.48 + prox * 0.44) : 0.0;
      }

      const targetScale = (1.0 + Math.pow(prox, 1.5) * 0.38) * (this.skyPhotosOn ? (0.94 + 0.16 * zoomScaleBoost) : 0.9);
      const ease = 1 - Math.exp(-step * 6.5);
      node.curOpacity += (targetOp - node.curOpacity) * ease;
      node.curScale += (targetScale - node.curScale) * ease;

      node.cardMat.uniforms.uOpacity.value = node.curOpacity;
      node.cardMat.uniforms.uRimGlow.value = 0.28 + prox * 0.62 + (isHuntTarget ? 0.35 : 0);
      node.cardMesh.scale.setScalar(node.curScale);
      node.cardMesh.visible = node.curOpacity > 0.015;

      node.haloMat.uniforms.uTime.value = now;
      node.haloMat.uniforms.uAlpha.value = this.skyPhotosOn
        ? (0.26 + prox * 0.38) * zoomRecovery
        : (0.62 + prox * 0.42) * zoomRecovery;
    }

    const nextFocus = (bestTarget && bestSep <= focusRadius) ? bestTarget.data : null;
    if (nextFocus !== this.focusedTarget) {
      this.focusedTarget = nextFocus;
      this._syncReticleBadge();
    }

    // 4. Update 8 constellations (glowing Cylinder beams & twinkling stars — seasonal visibility respected!)
    const sv = _sgEnsureSave();
    for (const cn of this._constNodes) {
      const cid = cn.data.id;
      const isDone = !!(sv && sv.skyConstellations[cid]);
      const isActive = (this.subMode === 'constellations' && cid === this._activeConstId);
      cn.group.visible = cn.aboveHorizon;
      if (!cn.aboveHorizon) continue;

      for (const em of cn.edgeMeshes) {
        em.mat.uniforms.uTime.value = now;
        if (!em.aboveHorizon) {
          em.mesh.visible = false;
          continue;
        }
        if (isActive) {
          const lit = this._constJustDone || (this._constVisited.has(em.a) && this._constVisited.has(em.b));
          em.mat.uniforms.uOpacity.value = lit ? 0.92 : 0.14;
          em.mat.uniforms.uColor.value.set(lit ? 0xffdf73 : cn.baseCol);
        } else if (this.constLinesOn) {
          em.mat.uniforms.uOpacity.value = isDone ? 0.56 : 0.22;
          em.mat.uniforms.uColor.value.set(isDone ? 0xffdc78 : cn.baseCol);
        } else {
          em.mat.uniforms.uOpacity.value = 0.0;
        }
        em.mesh.visible = em.mat.uniforms.uOpacity.value > 0.01;
      }

      for (const sm of cn.starMeshes) {
        sm.mesh.visible = sm.aboveHorizon;
        if (!sm.aboveHorizon) continue;
        sm.mat.uniforms.uTime.value = now;
        const isNext = isActive && !this._constJustDone && cn.data.traceOrder[this._constStep] === sm.idx;
        const isVis = isActive && (this._constJustDone || this._constVisited.has(sm.idx));
        sm.mat.uniforms.uBoost.value = isNext ? (1.55 + 0.4 * Math.sin(now * 6.0)) : (isVis ? 1.45 : (isActive ? 1.15 : 0.92));
      }
    }

    // 5. Update Sky Hunt radar & lock-on charge
    if (this.subMode === 'hunt' && this._huntTarget && !this.openCardData) {
      const ht = this._huntTarget;
      const hPos = this._getTargetLiveCoords(ht);
      const sep = _sgAngSepDeg(this.az, this.el, hPos.az, hPos.el);
      const lockTol = this.zoomIdx === 2 ? 4.8 : (this.zoomIdx === 1 ? 6.4 : 8.2);
      if (sep <= lockTol) {
        this._huntCharge = Math.min(1, this._huntCharge + step / 0.72);
        if (this._huntCharge >= 1) this._completeHuntTarget();
      } else {
        this._huntCharge = Math.max(0, this._huntCharge - step * 1.4);
      }
      // Subtle rising sonar proximity chime as you get close (< 28°)
      if (sep < 28) {
        this._huntPingTimer -= step;
        if (this._huntPingTimer <= 0) {
          this._huntPingTimer = _sgClamp(0.18 + (sep / 28) * 0.75, 0.18, 0.95);
          try {
            if (typeof audio !== 'undefined' && audio && audio.tone) {
              const pitch = 520 + (1 - sep / 28) * 660;
              audio.tone(pitch, { type: 'sine', dur: 0.09, vol: 0.045, lp: 3200 });
            }
          } catch {}
        }
      }
      this._syncHuntRadar(sep);
    }

    // 6. Update Shooting Stars (ambient in Free Sky + rapid Perseid shower in Meteor Watch)
    this._updateMeteors(step);

    // 7. Update ISS Overhead Pass
    this._updateIss(step, now);

    // 8. Sync projected HTML sky overlay markers & compass
    this._syncCompass();
    this._syncProjectedMarkers();
  }

  _updateCamera(step) {
    // Smooth scripted pan (lookAt)
    if (this._panAnim) {
      const a = this._panAnim;
      a.t += step;
      const p = _sgClamp(a.t / a.dur, 0, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      this.az = _sgWrapAz(a.fromAz + a.dAz * ease);
      this.el = a.fromEl + (a.toEl - a.fromEl) * ease;
      if (p >= 1) this._panAnim = null;
    } else {
      // Keyboard WASD / Arrow panning
      const zCfg = _SG_ZOOM_LEVELS[this.zoomIdx] || _SG_ZOOM_LEVELS[0];
      const boost = this._keys.has('Shift') ? 1.85 : 1.0;
      let kx = 0, ky = 0;
      if (this._keys.has('ArrowRight') || this._keys.has('d') || this._keys.has('D')) kx += 1;
      if (this._keys.has('ArrowLeft')  || this._keys.has('a') || this._keys.has('A')) kx -= 1;
      if (this._keys.has('ArrowUp')    || this._keys.has('w') || this._keys.has('W')) ky += 1;
      if (this._keys.has('ArrowDown')  || this._keys.has('s') || this._keys.has('S')) ky -= 1;
      if (kx || ky) {
        this.az = _sgWrapAz(this.az + kx * zCfg.keySpeed * boost * step);
        this.el = _sgClamp(this.el + ky * zCfg.keySpeed * boost * step, 4, 84);
        this.velAz = 0;
        this.velEl = 0;
      } else if (!this._drag) {
        // Silky touch/mouse swipe inertia
        this.az = _sgWrapAz(this.az + this.velAz * step);
        this.el = _sgClamp(this.el + this.velEl * step, 4, 84);
        const damp = Math.exp(-step * 5.8);
        this.velAz *= damp;
        this.velEl *= damp;
        if (Math.abs(this.velAz) < 0.05) this.velAz = 0;
        if (Math.abs(this.velEl) < 0.05) this.velEl = 0;
      }
    }

    // Smooth optical FOV lerp (1× = 68°, 8× = 28°, 40× = 10°)
    const targetFov = (_SG_ZOOM_LEVELS[this.zoomIdx] || _SG_ZOOM_LEVELS[0]).fov;
    if (Math.abs(this.curFov - targetFov) > 0.02) {
      this.curFov += (targetFov - this.curFov) * (1 - Math.exp(-step * 9.5));
      this.camera.fov = this.curFov;
      this.camera.updateProjectionMatrix();
    }

    // Apply camera look direction (North = -Z, East = +X, South = +Z, West = -X)
    _sgAzElToVec3(this.az, this.el, 20, this._tmpV1).add(this._camPos);
    this.camera.position.copy(this._camPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this._tmpV1);
    this.camera.updateMatrixWorld();
  }

  _updateMeteors(step) {
    if (this.subMode === 'meteors' && this._mwRunning && !this.openCardData) {
      this._mwTimeLeft -= step;
      if (this._mwTimeLeft <= 0) {
        this._mwTimeLeft = 0;
        this._mwRunning = false;
        this._mwFinished = true;
        this._syncModeBanner();
        if (typeof STARGAZE_NARRATION !== 'undefined') _sgSpeak(STARGAZE_NARRATION.meteorFinish);
      } else {
        this._meteorTimer -= step;
        if (this._meteorTimer <= 0 && this._meteors.length < 6) {
          this._spawnMeteor(false);
          this._meteorTimer = 0.85 + Math.random() * 0.95;
        }
        // Refresh countdown label smoothly
        const tEl = this._hud && this._hud.querySelector('#sg-mw-timer');
        if (tEl) tEl.textContent = `${Math.ceil(this._mwTimeLeft)}s`;
      }
    } else {
      // Serene ambient shooting star occasionally
      this._meteorTimer -= step;
      if (this._meteorTimer <= 0 && this._meteors.length < 2) {
        this._spawnMeteor(true);
        this._meteorTimer = 5.5 + Math.random() * 5.0;
      }
    }

    const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    const R = 114;

    for (let i = this._meteors.length - 1; i >= 0; i--) {
      const m = this._meteors[i];
      m.t += step;
      if (m.t >= m.dur) { this._removeMeteorAt(i); continue; }
      const p = m.t / m.dur;
      const curAz = _sgWrapAz(m.az + m.speedAz * m.t);
      const curEl = m.el + m.speedEl * m.t;
      if (curEl < 7) { this._removeMeteorAt(i); continue; }

      const head = _sgAzElToVec3(curAz, curEl, R, this._tmpV1);
      const tailAz = _sgWrapAz(curAz - m.speedAz * 0.42);
      const tailEl = curEl - m.speedEl * 0.42;
      const tail = _sgAzElToVec3(tailAz, tailEl, R, this._tmpV2);

      const dir = this._tmpV3.copy(head).sub(tail).normalize();
      const mid = this._tmpV4.copy(tail).add(head).multiplyScalar(0.5);
      const toCam = this._tmpV5.copy(this._camPos).sub(mid).normalize();
      const side = this._tmpV6.copy(toCam).cross(dir).normalize();
      const normal = toCam.copy(dir).cross(side).normalize();
      this._tmpM4.makeBasis(dir, side, normal);
      m.mesh.position.copy(mid);
      m.mesh.quaternion.setFromRotationMatrix(this._tmpM4);

      const fadeIn = _sgClamp(p / 0.14, 0, 1);
      const fadeOut = _sgClamp((1 - p) / 0.28, 0, 1);
      m.mat.uniforms.uAlpha.value = fadeIn * fadeOut * (m.isAmbient ? 0.72 : 1.0);

      // Project head & tail for generous tap-to-catch hit testing (zero allocations!)
      const ph = head.project(this.camera);
      const pt = tail.project(this.camera);
      if (ph.z < 1 && pt.z < 1) {
        m.sx1 = (pt.x * 0.5 + 0.5) * w;
        m.sy1 = (-pt.y * 0.5 + 0.5) * h;
        m.sx2 = (ph.x * 0.5 + 0.5) * w;
        m.sy2 = (-ph.y * 0.5 + 0.5) * h;
      } else {
        m.sx1 = m.sy1 = m.sx2 = m.sy2 = -999;
      }
    }
  }

  _updateIss(step, now) {
    const iss = this._iss;
    if (!iss) return;
    iss.mat.uniforms.uTime.value = now;

    if (!iss.active) {
      if (this.subMode === 'meteors' && this._mwRunning && !this.openCardData) {
        this._issCooldown -= step;
        if (this._issCooldown <= 0) this.triggerIssPass();
      }
      return;
    }

    iss.t += step;
    if (iss.t >= iss.dur) {
      iss.active = false;
      iss.group.visible = false;
      iss.charge = 0;
      this._mwHoldingIss = false;
      this._issCooldown = 20;
      return;
    }

    const p = iss.t / iss.dur;
    const dAz = _sgDeltaAz(iss.startAz, iss.endAz);
    iss.az = _sgWrapAz(iss.startAz + dAz * p);
    const arc = Math.sin(p * Math.PI);
    iss.el = iss.startEl + (iss.endEl - iss.startEl) * p + arc * (iss.peakEl - iss.startEl);
    _sgAzElToVec3(iss.az, iss.el, 118, iss.worldPos);
    iss.group.position.copy(iss.worldPos);
    iss.group.lookAt(this._camPos);

    // Track charge: keep center reticle within 13° OR hold directly on the ISS telemetry ring!
    const sep = _sgAngSepDeg(this.az, this.el, iss.az, iss.el);
    if (!this.openCardData && (sep <= 13.5 || this._mwHoldingIss)) {
      iss.charge = Math.min(1, iss.charge + step / 2.2);
      if (iss.charge >= 1) this._captureIss();
    } else {
      iss.charge = Math.max(0, iss.charge - step * 0.25);
    }

    const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    const proj = iss.worldPos.clone().project(this.camera);
    iss.visibleOnScreen = proj.z < 1 && proj.x > -1.08 && proj.x < 1.08 && proj.y > -1.08 && proj.y < 1.08;
    iss.screenX = (proj.x * 0.5 + 0.5) * w;
    iss.screenY = (-proj.y * 0.5 + 0.5) * h;
  }

  render(renderer) {
    if (!this.active || !this.scene || !this.camera || !renderer) return;
    if (typeof renderer.getSize === 'function') {
      renderer.getSize(this._tmpSize);
      if (this._tmpSize.x > 0 && this._tmpSize.y > 0) {
        const aspect = this._tmpSize.x / this._tmpSize.y;
        if (Math.abs(this.camera.aspect - aspect) > 0.002) {
          this.camera.aspect = aspect;
          this.camera.updateProjectionMatrix();
        }
      }
    }
    if (typeof renderer.getRenderTarget === 'function' && renderer.getRenderTarget()) {
      renderer.setRenderTarget(null);
    }
    const prevAuto = renderer.autoClear;
    renderer.autoClear = true;
    if (typeof renderer.clear === 'function') renderer.clear(true, true, true);
    renderer.render(this.scene, this.camera);
    renderer.autoClear = prevAuto;
  }

  // --------------------------------------------------------------------------
  // Self-Contained Scoped CSS (#v55-stargaze-style)
  // --------------------------------------------------------------------------
  _injectStyles() {
    if (typeof document === 'undefined' || document.getElementById('v55-stargaze-style')) return;
    const st = document.createElement('style');
    st.id = 'v55-stargaze-style';
    st.textContent = `
      #stargaze-hud {
        position: fixed; inset: 0; z-index: 28;
        font-family: 'Fredoka', system-ui, -apple-system, sans-serif;
        color: #eef6ff; pointer-events: none; overflow: hidden;
        user-select: none; -webkit-user-select: none;
      }
      #stargaze-hud.hidden { display: none !important; }
      #sg-stage {
        position: absolute; inset: 0; pointer-events: auto;
        touch-action: none; cursor: grab;
      }
      #sg-stage.dragging { cursor: grabbing; }

      /* Optical binocular / telescope circular eyepiece mask */
      #sg-eyepiece {
        position: absolute; inset: 0; pointer-events: none; opacity: 0;
        transition: opacity 0.28s ease;
      }
      #sg-eyepiece.mode-bino {
        opacity: 1;
        background: radial-gradient(circle at 38% 50%, transparent 25vmin, rgba(1,4,12,0.55) 36vmin, rgba(1,4,12,0.92) 48vmin),
                    radial-gradient(circle at 62% 50%, transparent 25vmin, rgba(1,4,12,0.55) 36vmin, rgba(1,4,12,0.92) 48vmin);
        background-blend-mode: darken;
      }
      #sg-eyepiece.mode-scope {
        opacity: 1;
        background: radial-gradient(circle at 50% 50%, transparent 33vmin, rgba(4,12,26,0.22) 35.5vmin, rgba(1,3,10,0.94) 39vmin);
      }
      #sg-eyepiece .sg-ep-ring {
        position: absolute; left: 50%; top: 50%;
        width: 71vmin; height: 71vmin; transform: translate(-50%, -50%);
        border-radius: 50%; border: 1.5px solid rgba(125,211,252,0.42);
        box-shadow: 0 0 36px rgba(56,189,248,0.18), inset 0 0 28px rgba(56,189,248,0.12);
        display: none;
      }
      #sg-eyepiece.mode-scope .sg-ep-ring { display: block; }
      #sg-eyepiece .sg-ep-badge {
        position: absolute; left: 50%; top: calc(50% - 37.5vmin);
        transform: translateX(-50%); font-size: 11px; font-weight: 700;
        letter-spacing: 1.1px; text-transform: uppercase; color: #7dd3fc;
        background: rgba(4,12,26,0.78); border: 1px solid rgba(125,211,252,0.45);
        padding: 3px 10px; border-radius: 99px; display: none;
      }
      #sg-eyepiece.mode-bino .sg-ep-badge, #sg-eyepiece.mode-scope .sg-ep-badge { display: inline-block; }

      /* Center aiming reticle */
      #sg-reticle {
        position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
        width: 58px; height: 58px; pointer-events: none;
      }
      #sg-reticle .sg-ret-circle {
        position: absolute; inset: 8px; border-radius: 50%;
        border: 1.5px solid rgba(186,230,253,0.48);
        transition: border-color 0.18s, transform 0.18s, box-shadow 0.18s;
      }
      #sg-reticle.locked .sg-ret-circle {
        border-color: #fde047; transform: scale(1.16);
        box-shadow: 0 0 18px rgba(253,224,71,0.55);
      }
      #sg-reticle .sg-ret-cross {
        position: absolute; left: 50%; top: 50%; width: 58px; height: 58px;
        transform: translate(-50%, -50%);
      }
      #sg-reticle .sg-ret-cross::before, #sg-reticle .sg-ret-cross::after {
        content: ''; position: absolute; background: rgba(186,230,253,0.45);
      }
      #sg-reticle .sg-ret-cross::before { left: 0; right: 0; top: 50%; height: 1px; mask: linear-gradient(90deg, #000 0 26%, transparent 26% 74%, #000 74% 100%); -webkit-mask: linear-gradient(90deg, #000 0 26%, transparent 26% 74%, #000 74% 100%); }
      #sg-reticle .sg-ret-cross::after  { top: 0; bottom: 0; left: 50%; width: 1px; mask: linear-gradient(180deg, #000 0 26%, transparent 26% 74%, #000 74% 100%); -webkit-mask: linear-gradient(180deg, #000 0 26%, transparent 26% 74%, #000 74% 100%); }
      #sg-reticle svg.sg-charge-svg { position: absolute; inset: -4px; width: 66px; height: 66px; transform: rotate(-90deg); }
      #sg-reticle circle.sg-charge-arc { fill: none; stroke: #fde047; stroke-width: 3.4; stroke-linecap: round; stroke-dasharray: 182; stroke-dashoffset: 182; transition: stroke-dashoffset 0.05s linear; }

      /* Floating reticle target quick-inspect pill */
      #sg-ret-badge {
        position: absolute; left: 50%; top: calc(50% + 42px); transform: translateX(-50%);
        pointer-events: auto; display: flex; align-items: center; gap: 9px;
        background: rgba(7, 12, 24, 0.90);
        border: 1px solid rgba(125,211,252,0.58); border-radius: 99px;
        padding: 5px 13px 5px 6px; box-shadow: 0 10px 28px rgba(0,0,0,0.55);
        cursor: pointer; transition: transform 0.14s, border-color 0.14s;
        max-width: min(360px, calc(100vw - 28px));
      }
      #sg-ret-badge:hover { transform: translateX(-50%) scale(1.03); border-color: #fde047; }
      #sg-ret-badge.hidden { display: none !important; }
      #sg-ret-badge img { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; border: 1.5px solid rgba(255,255,255,0.45); flex: none; }
      .sg-rb-txt { display: flex; flex-direction: column; min-width: 0; }
      .sg-rb-name { font-size: 13px; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sg-rb-sub { font-size: 10.5px; color: #9fd8f8; display: flex; align-items: center; gap: 6px; }
      .sg-vid-pill {
        display: inline-flex; align-items: center; gap: 3px;
        font-size: 9.5px; font-weight: 800; letter-spacing: 0.45px;
        color: #05131f; background: linear-gradient(135deg, #fde047, #38bdf8);
        padding: 1.5px 6px; border-radius: 99px; animation: sgPulsePill 1.6s ease-in-out infinite;
      }
      @keyframes sgPulsePill { 0%,100%{ filter: brightness(1); } 50%{ filter: brightness(1.22); } }

      /* Projected sky markers layer (labels, constellation pulsing rings, ISS beacon) */
      #sg-markers { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
      .sg-sky-lbl {
        position: absolute; transform: translate(-50%, 0);
        font-family: inherit; font-size: 10.5px; font-weight: 600; letter-spacing: 0.25px;
        color: rgba(226,242,255,0.88); text-shadow: 0 1px 6px #000, 0 0 10px rgba(0,0,0,0.9);
        white-space: nowrap; pointer-events: auto; cursor: pointer;
        padding: 2px 7px; border-radius: 99px;
        background: rgba(4,10,24,0.44); border: 1px solid rgba(148,197,255,0.22);
        transition: border-color 0.14s, background 0.14s;
      }
      .sg-sky-lbl:hover { background: rgba(8,22,48,0.84); border-color: rgba(253,224,71,0.75); color: #fff; }
      .sg-sky-lbl.done { border-color: rgba(52,211,153,0.45); color: #bbf7d0; }
      .sg-const-lbl {
        position: absolute; transform: translate(-50%, -50%);
        font-size: 10px; font-weight: 700; letter-spacing: 1.1px; text-transform: uppercase;
        color: rgba(147,197,253,0.58); text-shadow: 0 1px 8px #000; pointer-events: none;
        white-space: nowrap;
      }
      .sg-const-lbl.done { color: rgba(253,224,71,0.82); }
      .sg-star-node {
        position: absolute; transform: translate(-50%, -50%);
        width: 46px; height: 46px; border-radius: 50%;
        pointer-events: auto; cursor: pointer; touch-action: manipulation;
        display: flex; align-items: center; justify-content: center;
      }
      .sg-star-ring {
        width: 30px; height: 30px; border-radius: 50%;
        border: 2px solid rgba(186,230,253,0.45);
        display: flex; align-items: center; justify-content: center;
        font-size: 11px; font-weight: 800; color: #e0f2fe;
        background: rgba(5,14,32,0.55);
      }
      .sg-star-node.next .sg-star-ring {
        width: 38px; height: 38px; border: 2.5px solid #fde047;
        color: #fffbe0; background: rgba(250,204,21,0.22);
        box-shadow: 0 0 18px rgba(253,224,71,0.75);
        animation: sgStarPulse 1.1s ease-in-out infinite;
      }
      .sg-star-node.visited .sg-star-ring {
        width: 20px; height: 20px; font-size: 9px;
        border-color: #fde047; background: rgba(253,224,71,0.34); color: #fff;
      }
      .sg-star-name {
        position: absolute; top: 41px; left: 50%; transform: translateX(-50%);
        font-size: 10.5px; font-weight: 700; color: #fef08a; white-space: nowrap;
        text-shadow: 0 1px 6px #000; background: rgba(4,10,24,0.72);
        padding: 1px 6px; border-radius: 6px;
      }
      @keyframes sgStarPulse { 0%,100%{ transform: scale(1); } 50%{ transform: scale(1.18); } }

      #sg-iss-marker {
        position: absolute; transform: translate(-50%, -50%);
        width: 68px; height: 68px; border-radius: 50%;
        pointer-events: auto; cursor: pointer; touch-action: manipulation;
        display: flex; align-items: center; justify-content: center;
      }
      #sg-iss-marker.hidden { display: none !important; }
      #sg-iss-marker svg { width: 68px; height: 68px; transform: rotate(-90deg); }
      #sg-iss-marker .iss-bg { fill: rgba(250,204,21,0.08); stroke: rgba(253,224,71,0.55); stroke-width: 2; stroke-dasharray: 5 4; }
      #sg-iss-marker .iss-fg { fill: none; stroke: #34d399; stroke-width: 4; stroke-linecap: round; stroke-dasharray: 188; stroke-dashoffset: 188; }
      #sg-iss-marker .iss-tag {
        position: absolute; top: 66px; left: 50%; transform: translateX(-50%);
        white-space: nowrap; font-size: 11px; font-weight: 800; color: #fef08a;
        background: rgba(6,15,30,0.86); border: 1px solid rgba(253,224,71,0.75);
        padding: 2px 8px; border-radius: 99px; box-shadow: 0 0 14px rgba(253,224,71,0.45);
      }

      /* Top Glass Cockpit Bar */
      #sg-top {
        position: absolute; top: calc(10px + env(safe-area-inset-top, 0px));
        left: 12px; right: 12px; z-index: 5;
        display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
        pointer-events: none;
      }
      .sg-tabs {
        display: flex; gap: 5px; flex-wrap: wrap; pointer-events: auto;
        background: rgba(7, 12, 24, 0.90);
        border: 1px solid rgba(125,211,252,0.34); border-radius: 99px;
        padding: 4px;
      }
      .sg-tab {
        padding: 6px 12px; border-radius: 99px; border: none;
        background: transparent; color: #b9dbf5; font-family: inherit;
        font-size: 12px; font-weight: 700; cursor: pointer;
        transition: background 0.15s, color 0.15s, box-shadow 0.15s;
        touch-action: manipulation; white-space: nowrap;
      }
      .sg-tab:hover { color: #fff; background: rgba(125,211,252,0.14); }
      .sg-tab.on {
        color: #031120;
        background: linear-gradient(135deg, #67e8f9, #a5f3fc);
        box-shadow: 0 0 14px rgba(103,232,249,0.52);
      }
      .sg-stat-pill {
        pointer-events: auto; display: inline-flex; align-items: center; gap: 8px;
        background: rgba(7, 12, 24, 0.90);
        border: 1px solid rgba(125,211,252,0.34); border-radius: 99px;
        padding: 6px 13px; font-size: 12px; font-weight: 700; color: #e2f2ff;
      }
      .sg-stat-pill b { color: #fde047; }
      .sg-season-pill {
        pointer-events: auto; display: inline-flex; align-items: center; gap: 3px;
        background: rgba(7, 12, 24, 0.90);
        border: 1px solid rgba(125,211,252,0.34); border-radius: 99px;
        padding: 3px 5px;
      }
      .sg-sbtn {
        padding: 4px 8px; border-radius: 99px; border: none;
        background: transparent; color: #b9dbf5; font-family: inherit;
        font-size: 11px; font-weight: 700; cursor: pointer;
        transition: background 0.14s, color 0.14s; white-space: nowrap;
        touch-action: manipulation;
      }
      .sg-sbtn:hover { color: #fff; background: rgba(125,211,252,0.16); }
      .sg-sbtn.on {
        color: #191202; background: linear-gradient(135deg, #fde047, #fbbf24);
        box-shadow: 0 0 10px rgba(253,224,71,0.45);
      }
      .sg-mscrub {
        display: inline-flex; align-items: center; gap: 3px; margin-left: 2px;
        padding-left: 5px; border-left: 1px solid rgba(125,211,252,0.28);
        font-size: 11px; font-weight: 700; color: #a5e8ff; white-space: nowrap;
      }
      .sg-mstep {
        width: 20px; height: 20px; border-radius: 50%; border: none;
        background: rgba(125,211,252,0.14); color: #e2f5ff; font-weight: 800;
        font-size: 13px; line-height: 1; cursor: pointer; display: inline-flex;
        align-items: center; justify-content: center; padding: 0;
      }
      .sg-mstep:hover { background: rgba(125,211,252,0.3); color: #fff; }
      .sg-qp.below { opacity: 0.56; border-style: dashed; }
      #sg-exit-btn {
        margin-left: auto; pointer-events: auto; cursor: pointer;
        padding: 8px 15px; border-radius: 99px; font-family: inherit;
        font-size: 12.5px; font-weight: 800; color: #1b1200;
        background: linear-gradient(135deg, #fde047, #f59e0b);
        border: 1px solid rgba(255,248,200,0.85);
        box-shadow: 0 4px 18px rgba(245,158,11,0.42);
        transition: transform 0.12s, filter 0.12s;
        touch-action: manipulation; white-space: nowrap;
      }
      #sg-exit-btn:hover { transform: translateY(-1px); filter: brightness(1.08); }

      /* Mode Banner (Hunt clue + compass guidance / Constellation picker / Meteor HUD) */
      #sg-mode-banner {
        position: absolute; top: calc(58px + env(safe-area-inset-top, 0px));
        left: 50%; transform: translateX(-50%); z-index: 4;
        max-width: min(640px, calc(100vw - 24px));
        pointer-events: auto;
        background: rgba(7, 12, 24, 0.90);
        border: 1px solid rgba(125,211,252,0.38); border-radius: 16px;
        padding: 8px 14px; box-shadow: 0 10px 28px rgba(0,0,0,0.45);
        font-size: 12.5px; line-height: 1.35; text-align: center;
      }
      #sg-mode-banner.hidden { display: none !important; }
      .sg-mb-row { display: flex; align-items: center; justify-content: center; gap: 7px; flex-wrap: wrap; }
      .sg-chip {
        padding: 4px 10px; border-radius: 99px; font-family: inherit;
        font-size: 11px; font-weight: 700; cursor: pointer;
        background: rgba(125,211,252,0.12); color: #d5ecff;
        border: 1px solid rgba(125,211,252,0.34); transition: all 0.12s;
        touch-action: manipulation; white-space: nowrap;
      }
      .sg-chip:hover { background: rgba(125,211,252,0.24); color: #fff; }
      .sg-chip.on { background: rgba(253,224,71,0.25); border-color: #fde047; color: #fffbe0; }
      .sg-chip.done { border-color: rgba(52,211,153,0.65); color: #a7f3d0; }
      .sg-chip.gold { background: linear-gradient(135deg, rgba(253,224,71,0.32), rgba(245,158,11,0.3)); border-color: #fde047; color: #fff9db; }
      .sg-hunt-dir {
        display: inline-flex; align-items: center; gap: 6px; margin-top: 4px;
        padding: 3px 11px; border-radius: 99px; font-size: 11.5px; font-weight: 800;
        background: rgba(56,189,248,0.16); border: 1px solid rgba(103,232,249,0.48); color: #7dd3fc;
      }
      .sg-hunt-dir.warm { background: rgba(250,204,21,0.22); border-color: #fde047; color: #fef08a; }
      .sg-hunt-dir.hot  { background: rgba(52,211,153,0.28); border-color: #34d399; color: #d1fae5; }

      /* Compact Right-Side Optical Controls */
      #sg-controls {
        position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
        z-index: 4; pointer-events: auto;
        display: flex; flex-direction: column; gap: 7px; width: 116px;
        background: rgba(7, 12, 24, 0.90);
        border: 1px solid rgba(125,211,252,0.34); border-radius: 16px;
        padding: 9px 8px; box-shadow: 0 10px 28px rgba(0,0,0,0.45);
      }
      .sg-ctl-lbl { font-size: 9.5px; font-weight: 700; letter-spacing: 0.9px; text-transform: uppercase; color: #8ecae6; text-align: center; }
      .sg-zoom-grp { display: flex; gap: 3px; }
      .sg-zbtn {
        flex: 1; padding: 6px 0; border-radius: 9px; border: 1px solid rgba(125,211,252,0.3);
        background: rgba(125,211,252,0.09); color: #cde8ff; font-family: inherit;
        font-size: 11px; font-weight: 800; cursor: pointer; touch-action: manipulation;
      }
      .sg-zbtn.on { background: linear-gradient(135deg, #38bdf8, #818cf8); color: #031120; border-color: #bae6fd; }
      #sg-bortle-rng { width: 100%; accent-color: #fde047; cursor: pointer; margin: 2px 0; }
      #sg-bortle-val { font-size: 10px; font-weight: 700; color: #fef08a; text-align: center; }
      .sg-tog {
        padding: 5px 6px; border-radius: 9px; border: 1px solid rgba(125,211,252,0.28);
        background: rgba(255,255,255,0.04); color: #b7d6f0; font-family: inherit;
        font-size: 10.5px; font-weight: 700; cursor: pointer; touch-action: manipulation;
      }
      .sg-tog.on { background: rgba(56,189,248,0.22); border-color: #67e8f9; color: #eefaff; }

      /* Bottom 360° Compass Bar + Quick-Jump Sky Pills */
      #sg-bottom {
        position: absolute; left: 12px; right: 12px;
        bottom: calc(10px + env(safe-area-inset-bottom, 0px));
        z-index: 4; display: flex; flex-direction: column; align-items: center; gap: 6px;
        pointer-events: none;
      }
      #sg-quick-bar {
        pointer-events: auto; display: flex; align-items: center; gap: 5px;
        max-width: min(820px, calc(100vw - 24px));
        overflow-x: auto; scrollbar-width: none; padding: 3px 6px;
        background: rgba(7, 12, 24, 0.90);
        border: 1px solid rgba(125,211,252,0.28); border-radius: 99px;
      }
      #sg-quick-bar::-webkit-scrollbar { display: none; }
      #sg-quick-bar.hidden { display: none !important; }
      .sg-qp {
        flex: none; display: inline-flex; align-items: center; gap: 4px;
        padding: 4px 9px; border-radius: 99px; font-family: inherit;
        font-size: 10.5px; font-weight: 700; cursor: pointer;
        background: rgba(125,211,252,0.09); color: #d3ebff;
        border: 1px solid rgba(125,211,252,0.24); white-space: nowrap;
        touch-action: manipulation;
      }
      .sg-qp:hover { background: rgba(125,211,252,0.24); color: #fff; }
      .sg-qp.done { border-color: rgba(52,211,153,0.6); color: #a7f3d0; }
      .sg-qp.surprise { background: linear-gradient(135deg, rgba(168,85,247,0.35), rgba(56,189,248,0.35)); border-color: #c4b5fd; color: #fff; }
      .sg-qp-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; }

      #sg-compass {
        position: relative; width: min(460px, calc(100vw - 36px)); height: 32px;
        background: rgba(7, 12, 24, 0.90);
        border: 1px solid rgba(125,211,252,0.36); border-radius: 99px;
        overflow: hidden;
      }
      #sg-compass-track { position: absolute; inset: 0; }
      .sg-c-mark {
        position: absolute; top: 50%; transform: translate(-50%, -50%);
        font-size: 10.5px; font-weight: 700; color: rgba(186,230,253,0.72);
      }
      .sg-c-mark.major { font-size: 12px; font-weight: 800; color: #fff; }
      .sg-c-tick {
        position: absolute; bottom: 2px; width: 5px; height: 5px; border-radius: 50%;
        transform: translateX(-50%); opacity: 0.85;
      }
      .sg-c-tick.hunt { width: 8px; height: 8px; bottom: 1px; box-shadow: 0 0 8px #fde047; }
      #sg-compass-center {
        position: absolute; left: 50%; top: 0; bottom: 0; width: 2px;
        background: linear-gradient(180deg, #fde047, transparent 42%, transparent 58%, #fde047);
        transform: translateX(-50%);
      }
      #sg-readout {
        font-size: 10px; font-weight: 700; letter-spacing: 0.7px;
        color: rgba(186,230,253,0.78); text-shadow: 0 1px 4px #000;
      }

      /* Floating NASA Photo / Live Video Eyepiece Card */
      #sg-card-wrap {
        position: absolute; right: 16px; bottom: calc(56px + env(safe-area-inset-bottom, 0px));
        z-index: 8; pointer-events: auto;
        width: min(392px, calc(100vw - 24px));
        max-height: calc(100vh - 120px); overflow-y: auto;
        background: rgba(5,12,26,0.93); backdrop-filter: blur(16px);
        border: 1.5px solid rgba(125,211,252,0.52); border-radius: 20px;
        box-shadow: 0 22px 54px rgba(0,0,0,0.72), 0 0 24px rgba(56,189,248,0.18);
        padding: 12px;
      }
      #sg-card-wrap.hidden { display: none !important; }
      .sg-card-banner {
        font-size: 11px; font-weight: 800; color: #1b1200;
        background: linear-gradient(135deg, #fde047, #34d399);
        padding: 4px 10px; border-radius: 99px; margin-bottom: 8px;
        display: inline-block;
      }
      .sg-card-head { display: flex; align-items: flex-start; gap: 8px; margin-bottom: 8px; }
      .sg-card-title { font-size: 17px; font-weight: 800; color: #fff; line-height: 1.15; }
      .sg-card-cat { font-size: 11px; font-weight: 600; color: #7dd3fc; }
      .sg-card-close {
        margin-left: auto; width: 30px; height: 30px; border-radius: 50%;
        border: 1px solid rgba(125,211,252,0.38); background: rgba(125,211,252,0.12);
        color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; flex: none;
      }
      .sg-card-close:hover { background: rgba(244,63,94,0.35); border-color: #fb7185; }
      .sg-media-box {
        position: relative; width: 100%; aspect-ratio: 16 / 10;
        border-radius: 14px; overflow: hidden; background: #02050e;
        border: 1px solid rgba(186,230,253,0.28); margin-bottom: 8px;
      }
      .sg-media-box img, .sg-media-box video {
        width: 100%; height: 100%; object-fit: cover; display: block;
      }
      .sg-media-box img.kenburns {
        animation: sgKenBurns 14s ease-in-out infinite alternate;
        transform-origin: center center;
      }
      @keyframes sgKenBurns {
        0%   { transform: scale(1.0) translate(0%, 0%); }
        100% { transform: scale(1.22) translate(-2.5%, -2%); }
      }
      .sg-media-tag {
        position: absolute; left: 8px; top: 8px;
        font-size: 10px; font-weight: 800; letter-spacing: 0.5px;
        padding: 3px 8px; border-radius: 99px;
        background: rgba(3,10,24,0.78); color: #fde047;
        border: 1px solid rgba(253,224,71,0.45);
      }
      .sg-fs-btn {
        position: absolute; right: 8px; bottom: 8px;
        padding: 4px 9px; border-radius: 99px; border: 1px solid rgba(255,255,255,0.45);
        background: rgba(3,10,24,0.78); color: #fff; font-family: inherit;
        font-size: 11px; font-weight: 700; cursor: pointer;
      }
      .sg-media-switch { display: flex; gap: 5px; margin-bottom: 8px; flex-wrap: wrap; }
      .sg-meta-row { display: flex; gap: 5px; flex-wrap: wrap; margin-bottom: 7px; }
      .sg-meta-chip {
        font-size: 10px; font-weight: 700; color: #cfe8ff;
        background: rgba(125,211,252,0.12); border: 1px solid rgba(125,211,252,0.25);
        padding: 2.5px 8px; border-radius: 99px;
      }
      .sg-card-fact { margin: 0 0 8px; font-size: 12.5px; line-height: 1.42; color: #dbeeff; }
      .sg-card-credit { font-size: 9.5px; color: #8ab4d8; margin-bottom: 9px; }
      .sg-card-acts { display: flex; gap: 6px; flex-wrap: wrap; }
      .sg-act-btn {
        flex: 1; min-width: 110px; padding: 8px 11px; border-radius: 12px;
        border: 1px solid rgba(125,211,252,0.45); background: rgba(56,189,248,0.16);
        color: #eefaff; font-family: inherit; font-size: 12px; font-weight: 700;
        cursor: pointer; touch-action: manipulation;
      }
      .sg-act-btn:hover { background: rgba(56,189,248,0.28); }
      .sg-act-btn.trivia {
        background: linear-gradient(135deg, rgba(250,204,21,0.32), rgba(249,115,22,0.28));
        border-color: rgba(253,224,71,0.78); color: #fffbe0;
      }

      /* Inline fallback trivia (only if window.__openQuickTrivia isn't present) */
      .sg-inline-triv {
        margin-top: 9px; padding: 9px; border-radius: 12px;
        background: rgba(10,22,46,0.9); border: 1px solid rgba(253,224,71,0.45);
      }
      .sg-it-opt {
        display: block; width: 100%; text-align: left; margin-top: 5px;
        padding: 6px 9px; border-radius: 9px; border: 1px solid rgba(125,211,252,0.32);
        background: rgba(255,255,255,0.05); color: #eef6ff; font-family: inherit;
        font-size: 11.5px; font-weight: 600; cursor: pointer;
      }
      .sg-it-opt.ok { background: rgba(16,185,129,0.34); border-color: #34d399; }
      .sg-it-opt.bad { background: rgba(244,63,94,0.3); border-color: #fb7185; }

      /* Toast & Shutter Flash & Catch Pops */
      #sg-toast {
        position: absolute; left: 50%; bottom: calc(104px + env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%) translateY(8px); opacity: 0;
        z-index: 9; pointer-events: none;
        padding: 7px 16px; border-radius: 99px; font-size: 12.5px; font-weight: 800;
        background: rgba(5,14,32,0.92); border: 1.5px solid #67e8f9; color: #eefaff;
        box-shadow: 0 10px 28px rgba(0,0,0,0.55);
        transition: opacity 0.2s, transform 0.2s; white-space: nowrap; max-width: 92vw; overflow: hidden; text-overflow: ellipsis;
      }
      #sg-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
      #sg-toast.gold { border-color: #fde047; color: #fef08a; }
      #sg-toast.emerald { border-color: #34d399; color: #a7f3d0; }
      #sg-toast.amber { border-color: #fb923c; color: #fed7aa; }

      #sg-flash {
        position: absolute; inset: 0; pointer-events: none; z-index: 12;
        background: #fff; opacity: 0; transition: opacity 0.35s ease-out;
      }
      .sg-pop {
        position: absolute; transform: translate(-50%, -50%);
        pointer-events: none; z-index: 10; font-size: 14px; font-weight: 800;
        text-shadow: 0 2px 10px #000; animation: sgPopUp 0.9s ease-out forwards;
      }
      @keyframes sgPopUp {
        0%   { opacity: 1; transform: translate(-50%, -50%) scale(0.8); }
        30%  { opacity: 1; transform: translate(-50%, -95%) scale(1.18); }
        100% { opacity: 0; transform: translate(-50%, -155%) scale(0.95); }
      }

      /* Fullscreen NASA Lightbox */
      #sg-lightbox {
        position: fixed; inset: 0; z-index: 75;
        background: rgba(2, 6, 16, 0.96);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        padding: 20px; pointer-events: auto;
      }
      #sg-lightbox.hidden { display: none !important; }
      #sg-lightbox img, #sg-lightbox video {
        max-width: min(94vw, 1180px); max-height: 78vh;
        border-radius: 16px; border: 1.5px solid rgba(125,211,252,0.45);
        box-shadow: 0 24px 70px rgba(0,0,0,0.85); object-fit: contain; background: #000;
      }
      .sg-lb-cap {
        margin-top: 12px; text-align: center; max-width: 720px;
        font-size: 13px; color: #dbeeff;
      }
      .sg-lb-close {
        position: absolute; top: 16px; right: 18px;
        padding: 8px 16px; border-radius: 99px; border: 1px solid rgba(255,255,255,0.45);
        background: rgba(15,23,42,0.85); color: #fff; font-family: inherit;
        font-size: 13px; font-weight: 800; cursor: pointer;
      }

      @media (max-width: 720px) {
        #sg-controls { top: auto; bottom: calc(88px + env(safe-area-inset-bottom, 0px)); transform: none; width: 102px; padding: 7px 6px; }
        #sg-card-wrap { left: 10px; right: 10px; width: auto; bottom: calc(50px + env(safe-area-inset-bottom, 0px)); max-height: 64vh; }
        .sg-tab { padding: 5px 9px; font-size: 11px; }
      }
    `;
    document.head.appendChild(st);
  }

  // --------------------------------------------------------------------------
  // HUD Construction
  // --------------------------------------------------------------------------
  _buildHud() {
    if (typeof document === 'undefined') return;
    let el = document.getElementById('stargaze-hud');
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'stargaze-hud';

    const backLabel = this.returnTo === 'surface' ? '← Back to Earth' : '← Back to Sol';
    el.innerHTML = `
      <div id="sg-stage" aria-label="Interactive night sky dome"></div>
      <div id="sg-eyepiece">
        <div class="sg-ep-ring"></div>
        <div class="sg-ep-badge" id="sg-ep-badge">8× BINOCULARS</div>
      </div>
      <div id="sg-markers"></div>
      <div id="sg-iss-marker" class="hidden" title="Hold or tap to track ISS pass">
        <svg viewBox="0 0 68 68">
          <circle class="iss-bg" cx="34" cy="34" r="30"></circle>
          <circle class="iss-fg" id="sg-iss-arc" cx="34" cy="34" r="30"></circle>
        </svg>
        <div class="iss-tag" id="sg-iss-tag">🛰️ ISS · TRACK</div>
      </div>
      <div id="sg-reticle">
        <div class="sg-ret-circle"></div>
        <div class="sg-ret-cross"></div>
        <svg class="sg-charge-svg" viewBox="0 0 66 66">
          <circle class="sg-charge-arc" id="sg-charge-arc" cx="33" cy="33" r="29"></circle>
        </svg>
      </div>
      <button type="button" id="sg-ret-badge" class="hidden"></button>

      <div id="sg-top">
        <div class="sg-tabs" role="tablist">
          <button type="button" class="sg-tab on" data-mode="free">🔭 Free Sky</button>
          <button type="button" class="sg-tab" data-mode="hunt">🎯 Sky Hunt</button>
          <button type="button" class="sg-tab" data-mode="constellations">✨ Constellations</button>
          <button type="button" class="sg-tab" data-mode="meteors">🌠 Meteor &amp; ISS Watch</button>
        </div>
        <div class="sg-season-pill" id="sg-season-pill" role="group" aria-label="Seasonal night sky selector">
          ${_SG_SEASONS.map(s => `<button type="button" class="sg-sbtn" data-season="${s.id}" title="${_sgEsc(s.label)} · ${_sgEsc(s.desc)}">${_sgEsc(s.short)}</button>`).join('')}
          <span class="sg-mscrub">
            <button type="button" class="sg-mstep" id="sg-m-prev" aria-label="Previous month" title="Previous month">‹</button>
            <span id="sg-m-lbl">${_sgEsc(_SG_MONTH_NAMES[this.seasonMonth - 1])} · 35°N</span>
            <button type="button" class="sg-mstep" id="sg-m-next" aria-label="Next month" title="Next month">›</button>
          </span>
        </div>
        <div class="sg-stat-pill" id="sg-stat-pill"></div>
        <button type="button" id="sg-exit-btn">${_sgEsc(backLabel)}</button>
      </div>

      <div id="sg-mode-banner" class="hidden"></div>

      <div id="sg-controls">
        <div class="sg-ctl-lbl">Optics Zoom</div>
        <div class="sg-zoom-grp">
          <button type="button" class="sg-zbtn on" data-zoom="0">1×</button>
          <button type="button" class="sg-zbtn" data-zoom="1">8×</button>
          <button type="button" class="sg-zbtn" data-zoom="2">40×</button>
        </div>
        <div class="sg-ctl-lbl" style="margin-top:3px">Sky Darkness</div>
        <input type="range" id="sg-bortle-rng" min="1" max="9" step="0.2" value="${this.bortle}" aria-label="Bortle light pollution scale" />
        <div id="sg-bortle-val">${_sgEsc(this._bortleLabel(this.bortle))}</div>
        <button type="button" class="sg-tog on" id="sg-tog-lines">✦ Lines: ON</button>
        <button type="button" class="sg-tog on" id="sg-tog-photos">🖼 Photos: ON</button>
      </div>

      <div id="sg-bottom">
        <div id="sg-quick-bar"></div>
        <div id="sg-compass">
          <div id="sg-compass-track"></div>
          <div id="sg-compass-center"></div>
        </div>
        <div id="sg-readout">AZ 192° SSW · EL 36° · DRAG TO LOOK · TAP TO INSPECT</div>
      </div>

      <div id="sg-card-wrap" class="hidden"></div>
      <div id="sg-toast"></div>
      <div id="sg-flash"></div>
      <div id="sg-lightbox" class="hidden"></div>
    `;
    document.body.appendChild(el);
    this._hud = el;
    this._stage = el.querySelector('#sg-stage');

    // Bind static button handlers
    el.querySelectorAll('.sg-tab').forEach(b => {
      b.addEventListener('click', e => { e.stopPropagation(); this.setSubMode(b.dataset.mode); });
    });
    el.querySelectorAll('.sg-sbtn').forEach(b => {
      b.addEventListener('click', e => { e.stopPropagation(); this.setSeason(b.dataset.season); });
    });
    el.querySelector('#sg-m-prev')?.addEventListener('click', e => { e.stopPropagation(); this.stepMonth(-1); });
    el.querySelector('#sg-m-next')?.addEventListener('click', e => { e.stopPropagation(); this.stepMonth(1); });
    el.querySelector('#sg-exit-btn').addEventListener('click', e => { e.stopPropagation(); this.exit(); });
    el.querySelectorAll('.sg-zbtn').forEach(b => {
      b.addEventListener('click', e => { e.stopPropagation(); this.setZoom(Number(b.dataset.zoom)); });
    });
    const brng = el.querySelector('#sg-bortle-rng');
    brng.addEventListener('input', e => { e.stopPropagation(); this.setBortle(e.target.value); });
    el.querySelector('#sg-tog-lines').addEventListener('click', e => {
      e.stopPropagation();
      this.constLinesOn = !this.constLinesOn;
      this._syncControlsUi();
    });
    el.querySelector('#sg-tog-photos').addEventListener('click', e => {
      e.stopPropagation();
      this.skyPhotosOn = !this.skyPhotosOn;
      this._syncControlsUi();
    });
    el.querySelector('#sg-ret-badge').addEventListener('click', e => {
      e.stopPropagation();
      if (this.focusedTarget) this.openTarget(this.focusedTarget);
    });

    // ISS direct hold / tap tracking ring
    const issEl = el.querySelector('#sg-iss-marker');
    issEl.addEventListener('pointerdown', e => {
      e.stopPropagation();
      this._mwHoldingIss = true;
      if (this._iss && this._iss.active && !this._iss.captured) {
        this._iss.charge = Math.min(1, this._iss.charge + 0.36);
        try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
        if (this._iss.charge >= 1) this._captureIss();
      }
    });
    const endIssHold = () => { this._mwHoldingIss = false; };
    issEl.addEventListener('pointerup', endIssHold);
    issEl.addEventListener('pointercancel', endIssHold);
    issEl.addEventListener('pointerleave', endIssHold);

    this._syncTopCounter();
    this._syncQuickBar();
    this._syncEyepiece();
    this._initProjectedMarkerPool();
  }

  _initProjectedMarkerPool() {
    if (!this._hud) return;
    const layer = this._hud.querySelector('#sg-markers');
    if (!layer) return;
    layer.innerHTML = '';
    this._labelEls.clear();
    this._constLblEls.clear();
    this._starNodeEls = [];

    for (const node of this._targetNodes) {
      const t = node.data;
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'sg-sky-lbl';
      d.style.display = 'none';
      d.addEventListener('pointerdown', e => e.stopPropagation());
      d.addEventListener('click', e => { e.stopPropagation(); this.openTarget(t.id); });
      layer.appendChild(d);
      this._labelEls.set(t.id, d);
    }

    for (const cn of this._constNodes) {
      const d = document.createElement('div');
      d.className = 'sg-const-lbl';
      d.textContent = cn.data.name.split('·')[0].trim();
      d.style.display = 'none';
      layer.appendChild(d);
      this._constLblEls.set(cn.data.id, d);
    }

    // Pool of 8 interactive pulsing star tap targets (largest constellation has 7 stars)
    for (let i = 0; i < 8; i++) {
      const btn = document.createElement('div');
      btn.className = 'sg-star-node';
      btn.style.display = 'none';
      btn.innerHTML = `<div class="sg-star-ring"></div><div class="sg-star-name" style="display:none"></div>`;
      btn.addEventListener('pointerdown', e => {
        e.stopPropagation();
        const sIdx = Number(btn.dataset.starIdx);
        if (isFinite(sIdx)) this._tapConstellationStar(sIdx);
      });
      layer.appendChild(btn);
      this._starNodeEls.push(btn);
    }
  }

  _syncTopCounter() {
    if (!this._hud) return;
    const pill = this._hud.querySelector('#sg-stat-pill');
    if (!pill) return;
    const sv = _sgEnsureSave();
    const targets = (typeof STARGAZE_TARGETS !== 'undefined' && STARGAZE_TARGETS) || [];
    const consts = (typeof STARGAZE_CONSTELLATIONS !== 'undefined' && STARGAZE_CONSTELLATIONS) || [];
    const found = sv ? targets.filter(t => sv.skyDiscovered[t.id]).length : 0;
    const cDone = sv ? consts.filter(c => sv.skyConstellations[c.id]).length : 0;
    const best = (sv && sv.skyHighScore) || 0;
    pill.innerHTML = `<span><b>${found}/${targets.length}</b> Sky</span><span>·</span><span><b>${cDone}/${consts.length}</b> Stars</span>${best ? `<span>·</span><span>🏆 <b>${best}</b></span>` : ''}`;
  }

  _syncControlsUi() {
    if (!this._hud) return;
    this._hud.querySelectorAll('.sg-zbtn').forEach(b => {
      b.classList.toggle('on', Number(b.dataset.zoom) === this.zoomIdx);
    });
    const tl = this._hud.querySelector('#sg-tog-lines');
    if (tl) { tl.classList.toggle('on', this.constLinesOn); tl.textContent = `✦ Lines: ${this.constLinesOn ? 'ON' : 'OFF'}`; }
    const tp = this._hud.querySelector('#sg-tog-photos');
    if (tp) { tp.classList.toggle('on', this.skyPhotosOn); tp.textContent = `🖼 Photos: ${this.skyPhotosOn ? 'ON' : 'OFF'}`; }
  }

  _syncEyepiece() {
    if (!this._hud) return;
    const ep = this._hud.querySelector('#sg-eyepiece');
    const badge = this._hud.querySelector('#sg-ep-badge');
    if (!ep) return;
    ep.classList.remove('mode-bino', 'mode-scope');
    if (this.zoomIdx === 1) {
      ep.classList.add('mode-bino');
      if (badge) badge.textContent = '8× BINOCULARS · 28° FOV';
    } else if (this.zoomIdx === 2) {
      ep.classList.add('mode-scope');
      if (badge) badge.textContent = '40× TELESCOPE EYEPIECE · 10° FOV';
    }
  }

  _syncModeUi() {
    if (!this._hud) return;
    this._hud.querySelectorAll('.sg-tab').forEach(b => {
      b.classList.toggle('on', b.dataset.mode === this.subMode);
    });
    const qb = this._hud.querySelector('#sg-quick-bar');
    if (qb) qb.classList.toggle('hidden', this.subMode !== 'free');
    this._syncModeBanner();
    this._syncReticleBadge();
    const arc = this._hud.querySelector('#sg-charge-arc');
    if (arc && this.subMode !== 'hunt') arc.style.strokeDashoffset = '182';
  }

  _syncQuickBar() {
    if (!this._hud) return;
    const qb = this._hud.querySelector('#sg-quick-bar');
    if (!qb) return;
    const sv = _sgEnsureSave();
    const targets = (typeof STARGAZE_TARGETS !== 'undefined' && STARGAZE_TARGETS) || [];
    const ordered = targets.slice().sort((a, b) => {
      const ua = this._getTargetLiveCoords(a).aboveHorizon ? 0 : 1;
      const ub = this._getTargetLiveCoords(b).aboveHorizon ? 0 : 1;
      return ua - ub;
    });
    const pills = [
      `<button type="button" class="sg-qp surprise" data-surprise="1">✨ Surprise Me!</button>`,
      ...ordered.map(t => {
        const done = !!(sv && sv.skyDiscovered[t.id]);
        const up = this._getTargetLiveCoords(t).aboveHorizon;
        const vid = t.video ? ' ▶' : '';
        const offHint = !up && typeof t.bestMonth === 'number'
          ? ` (${t.southernSky ? '35°S' : _SG_MONTH_NAMES[t.bestMonth - 1]})`
          : '';
        return `<button type="button" class="sg-qp ${done ? 'done' : ''} ${up ? '' : 'below'}" data-tid="${_sgEsc(t.id)}" title="${_sgEsc(t.name)}${up ? '' : ' — tap to shift season into view'}">
          <span class="sg-qp-dot" style="background:${_sgEsc(t.color)}"></span>${done ? '✓ ' : ''}${_sgEsc(t.shortName || t.name)}${vid}${_sgEsc(offHint)}
        </button>`;
      })
    ];
    qb.innerHTML = pills.join('');
    qb.querySelector('[data-surprise]')?.addEventListener('click', e => {
      e.stopPropagation();
      const upPool = targets.filter(t => this._getTargetLiveCoords(t).aboveHorizon);
      const base = upPool.length ? upPool : targets;
      const unseen = base.filter(t => !(sv && sv.skyDiscovered[t.id]));
      const pool = unseen.length ? unseen : base;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) {
        const lc = this._getTargetLiveCoords(pick);
        this.lookAt(lc.az, lc.el, pick.bestTool === 'Telescope' ? 1 : 0);
        this._showToast(`🔭 Slewing toward ${pick.name}…`, 'cyan');
      }
    });
    qb.querySelectorAll('[data-tid]').forEach(b => {
      b.addEventListener('click', e => {
        e.stopPropagation();
        const t = targets.find(x => x.id === b.dataset.tid);
        if (!t) return;
        let lc = this._getTargetLiveCoords(t);
        if (!lc.aboveHorizon && typeof t.bestMonth === 'number') {
          this.setSeasonMonth(t.bestMonth, { day: 15, latDeg: t.southernSky ? -35 : 35, panHero: false, silent: true });
          lc = this._getTargetLiveCoords(t);
          const lbl = t.southernSky ? '35°S Southern Sky' : `${_SG_MONTH_NAMES[this.seasonMonth - 1]} · 22:00`;
          this._showToast(`🌌 Shifted sky to ${lbl} for ${t.name}!`, 'cyan');
        }
        this.lookAt(lc.az, lc.el, this.zoomIdx === 0 ? 1 : this.zoomIdx);
      });
    });
  }

  _syncModeBanner() {
    if (!this._hud) return;
    const mb = this._hud.querySelector('#sg-mode-banner');
    if (!mb) return;
    if (this.subMode === 'free') {
      mb.classList.add('hidden');
      mb.innerHTML = '';
      return;
    }
    mb.classList.remove('hidden');

    if (this.subMode === 'hunt' && this._huntTarget) {
      const ht = this._huntTarget;
      mb.innerHTML = `
        <div class="sg-mb-row">
          <b style="color:#fde047">🎯 SKY HUNT</b>
          <span style="color:#9fd8f8">Streak: <b>${this._huntStreak}</b> · Caught: <b>${this._huntCapturedCount}</b></span>
          <button type="button" class="sg-chip" id="sg-hunt-speak">🔊 Clue</button>
          <button type="button" class="sg-chip" id="sg-hunt-skip">Skip →</button>
        </div>
        <div style="margin-top:4px;color:#eaf6ff">${_sgEsc(ht.clue)}</div>
        <div class="sg-hunt-dir" id="sg-hunt-dir">Scanning compass…</div>
      `;
      mb.querySelector('#sg-hunt-speak').onclick = e => { e.stopPropagation(); _sgSpeak(ht.clue); };
      mb.querySelector('#sg-hunt-skip').onclick = e => {
        e.stopPropagation();
        this._huntStreak = 0;
        this._startHuntRound(false);
        if (this._huntTarget) _sgSpeak(this._huntTarget.clue);
      };
    } else if (this.subMode === 'constellations') {
      const list = (typeof STARGAZE_CONSTELLATIONS !== 'undefined' && STARGAZE_CONSTELLATIONS) || [];
      const sv = _sgEnsureSave();
      const cur = list.find(x => x.id === this._activeConstId) || list[0];
      const nextStar = cur && !this._constJustDone ? cur.stars[cur.traceOrder[this._constStep]] : null;
      const targets = (typeof STARGAZE_TARGETS !== 'undefined' && STARGAZE_TARGETS) || [];
      const linked = cur ? targets.find(t => t.id === cur.linkedTarget) : null;

      mb.innerHTML = `
        <div class="sg-mb-row">
          ${list.map(c => {
            const done = !!(sv && sv.skyConstellations[c.id]);
            return `<button type="button" class="sg-chip ${c.id === this._activeConstId ? 'on' : ''} ${done ? 'done' : ''}" data-cid="${_sgEsc(c.id)}">${done ? '✓ ' : ''}${_sgEsc(c.name.split('·')[0].trim().split(' the ')[0])}</button>`;
          }).join('')}
        </div>
        <div style="margin-top:6px;display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap">
          ${this._constJustDone
            ? `<span style="color:#fde047;font-weight:800">✨ ${_sgEsc(cur.name)} Connected!</span>
               ${linked ? `<button type="button" class="sg-chip gold" id="sg-const-photo">📷 Inspect ${_sgEsc(linked.shortName || linked.name)}</button>` : ''}
               <button type="button" class="sg-chip" id="sg-const-story">🔊 Story</button>
               <button type="button" class="sg-chip" id="sg-const-reset">↻ Trace Again</button>`
            : `<span>Trace <b style="color:#fde047">${_sgEsc(cur.name)}</b> · Tap star <b>${this._constStep + 1}/${cur.traceOrder.length}</b>: <b style="color:#7dd3fc">${_sgEsc(nextStar ? nextStar.name : '')}</b></span>
               <button type="button" class="sg-chip" id="sg-const-center">🎯 Center</button>`}
        </div>
      `;
      mb.querySelectorAll('[data-cid]').forEach(b => {
        b.onclick = e => { e.stopPropagation(); this._selectConstellation(b.dataset.cid, true); };
      });
      const ph = mb.querySelector('#sg-const-photo');
      if (ph && linked) ph.onclick = e => {
        e.stopPropagation();
        const lc = this._getTargetLiveCoords(linked);
        this.lookAt(lc.az, lc.el, 1);
        this.openTarget(linked);
      };
      const stBtn = mb.querySelector('#sg-const-story');
      if (stBtn && cur) stBtn.onclick = e => { e.stopPropagation(); _sgSpeak(cur.story); };
      const rsBtn = mb.querySelector('#sg-const-reset');
      if (rsBtn && cur) rsBtn.onclick = e => { e.stopPropagation(); this._selectConstellation(cur.id, false); };
      const ctBtn = mb.querySelector('#sg-const-center');
      if (ctBtn && cur) ctBtn.onclick = e => {
        e.stopPropagation();
        const cn = this._constNodes.find(x => x.data.id === cur.id);
        this.lookAt(cn ? cn.centerAz : cur.centerAz, _sgClamp(cn ? cn.centerEl : cur.centerEl, 16, 74), 0);
      };
    } else if (this.subMode === 'meteors') {
      const sv = _sgEnsureSave();
      const best = (sv && sv.skyHighScore) || 0;
      mb.innerHTML = `
        <div class="sg-mb-row">
          <b style="color:#fde047">🌠 METEOR &amp; ISS WATCH</b>
          <span>⏱ <b id="sg-mw-timer">${Math.ceil(this._mwTimeLeft)}s</b></span>
          <span>Score: <b style="color:#67e8f9">${this._mwScore}</b></span>
          <span>Caught: <b>${this._mwCaught}</b>${this._mwBolides ? ` (💚${this._mwBolides})` : ''}</span>
          <span>Best: <b style="color:#fde047">${best}</b></span>
          <button type="button" class="sg-chip gold" id="sg-iss-btn">🛰️ Trigger ISS Pass</button>
          <button type="button" class="sg-chip" id="sg-mw-restart">${this._mwFinished ? '▶ Play Again' : '↻ Restart'}</button>
        </div>
        <div style="margin-top:3px;font-size:11px;color:#b8dbf5">
          ${this._mwFinished
            ? `Shower complete! You caught <b>${this._mwCaught}</b> shooting stars for <b>${this._mwScore} pts</b>!`
            : 'Tap any shooting star streak (+5 ◆, green bolide +15 ◆)! Hold or tap the golden ISS (+30 ◆)!'}
        </div>
      `;
      mb.querySelector('#sg-iss-btn').onclick = e => { e.stopPropagation(); this.triggerIssPass(); };
      mb.querySelector('#sg-mw-restart').onclick = e => { e.stopPropagation(); this._startMeteorWatch(true); };
    }
  }

  _syncHuntRadar(sep) {
    if (!this._hud || !this._huntTarget) return;
    const el = this._hud.querySelector('#sg-hunt-dir');
    const arc = this._hud.querySelector('#sg-charge-arc');
    const ret = this._hud.querySelector('#sg-reticle');
    if (arc) arc.style.strokeDashoffset = String(182 * (1 - this._huntCharge));
    if (ret) ret.classList.toggle('locked', this._huntCharge > 0.05);
    if (!el) return;

    const hPos = this._getTargetLiveCoords(this._huntTarget);
    const dAz = _sgDeltaAz(this.az, hPos.az);
    const dEl = hPos.el - this.el;
    if (this._huntCharge > 0.05) {
      el.className = 'sg-hunt-dir hot';
      el.textContent = `📸 HOLD STEADY — LOCKING ${Math.round(this._huntCharge * 100)}%`;
      return;
    }
    const parts = [];
    if (dAz < -6) parts.push('◂ Pan Left');
    else if (dAz > 6) parts.push('Pan Right ▸');
    if (dEl > 5) parts.push('Look Higher ▲');
    else if (dEl < -5) parts.push('Look Lower ▼');
    const temp = sep < 18 ? 'HOT' : (sep < 45 ? 'WARM' : 'FAR');
    el.className = `sg-hunt-dir ${sep < 18 ? 'hot' : (sep < 45 ? 'warm' : '')}`;
    el.textContent = `${parts.join(' · ') || 'Center in Crosshair'}  (${Math.round(sep)}° · ${temp})`;
  }

  _syncReticleBadge() {
    if (!this._hud) return;
    const badge = this._hud.querySelector('#sg-ret-badge');
    const ret = this._hud.querySelector('#sg-reticle');
    if (!badge) return;
    const t = this.focusedTarget;
    const hide = !t || this.openCardData || this.subMode === 'hunt' || this.subMode === 'constellations';
    if (ret && this.subMode !== 'hunt') ret.classList.toggle('locked', !!t && !hide);
    if (hide) {
      badge.classList.add('hidden');
      return;
    }
    badge.classList.remove('hidden');
    const vidPill = t.video ? `<span class="sg-vid-pill">▶ LIVE VIDEO</span>` : '';
    const fbUrl = (t.id !== 'solar_eclipse' && _sgStaticPhotoUrl(t.staticFallback)) || this._getProceduralDataUrl(t);
    badge.innerHTML = `
      <img src="${_sgEsc(t.photo)}" alt="" />
      <span class="sg-rb-txt">
        <span class="sg-rb-name">${_sgEsc(t.name)}</span>
        <span class="sg-rb-sub">${_sgEsc(t.catalog)} ${vidPill} · Tap to Inspect</span>
      </span>
    `;
    const im = badge.querySelector('img');
    if (im) im.onerror = () => { im.onerror = null; im.src = fbUrl; };
  }

  _syncCompass() {
    if (!this._hud) return;
    const track = this._hud.querySelector('#sg-compass-track');
    const ro = this._hud.querySelector('#sg-readout');
    if (!track) return;

    const compKey = `${(this.az * 5) | 0}|${(this.el * 2) | 0}|${this.subMode}|${this.zoomIdx}|${this.seasonMonth}|${this.latDeg}|${this._huntTarget ? this._huntTarget.id : ''}|${this._iss && this._iss.active ? ((this._iss.az * 4) | 0) : -1}`;
    if (compKey === this._lastCompKey) return;
    this._lastCompKey = compKey;

    const span = 120; // visible degrees across compass strip
    let html = '';
    for (const [deg, lbl, major] of _SG_CARDINALS) {
      const d = _sgDeltaAz(this.az, deg);
      if (Math.abs(d) > span * 0.56) continue;
      const pct = 50 + (d / span) * 100;
      html += `<span class="sg-c-mark ${major ? 'major' : ''}" style="left:${pct.toFixed(1)}%">${lbl}</span>`;
    }
    // Target direction ticks (only objects currently above the horizon in this season!)
    for (const node of this._targetNodes) {
      if (!node.aboveHorizon) continue;
      const t = node.data;
      const isHunt = this.subMode === 'hunt' && this._huntTarget && this._huntTarget.id === t.id;
      if (this.subMode === 'hunt' && !isHunt) continue;
      const d = _sgDeltaAz(this.az, node.liveAz);
      if (Math.abs(d) > span * 0.52) continue;
      const pct = 50 + (d / span) * 100;
      html += `<span class="sg-c-tick ${isHunt ? 'hunt' : ''}" style="left:${pct.toFixed(1)}%;background:${isHunt ? '#fde047' : _sgEsc(t.color)}"></span>`;
    }
    if (this._iss && this._iss.active) {
      const d = _sgDeltaAz(this.az, this._iss.az);
      const pct = _sgClamp(50 + (d / span) * 100, 3, 97);
      html += `<span class="sg-c-tick hunt" style="left:${pct.toFixed(1)}%;background:#34d399"></span>`;
    }
    track.innerHTML = html;

    if (ro) {
      const z = _SG_ZOOM_LEVELS[this.zoomIdx] || _SG_ZOOM_LEVELS[0];
      const latStr = `${Math.abs(Math.round(this.latDeg))}°${this.latDeg >= 0 ? 'N' : 'S'}`;
      ro.textContent = `AZ ${String(Math.round(this.az)).padStart(3, '0')}° ${_sgCompassLabel(this.az)} · EL ${Math.round(this.el)}° · ${_SG_MONTH_NAMES[this.seasonMonth - 1].toUpperCase()} 22:00 ${latStr} · ${z.label} ${z.name.toUpperCase()}`;
    }
  }

  _syncProjectedMarkers() {
    if (!this._hud || !this.camera) return;

    const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    const sv = _sgEnsureSave();
    const showFreeLabels = this.subMode === 'free' && !this.openCardData;

    // 1. Persistent sky object labels (smooth 60fps reposition, zero click drop — seasonal visibility respected!)
    for (const node of this._targetNodes) {
      const t = node.data;
      const el = this._labelEls.get(t.id);
      if (!el) continue;
      const isFocused = this.focusedTarget && this.focusedTarget.id === t.id;
      if (!node.aboveHorizon || !showFreeLabels || isFocused) {
        el.style.display = 'none';
        continue;
      }
      const proj = this._tmpV1.copy(node.worldPos).project(this.camera);
      if (proj.z >= 1 || Math.abs(proj.x) > 0.92 || Math.abs(proj.y) > 0.84) {
        el.style.display = 'none';
        continue;
      }
      const sx = (proj.x * 0.5 + 0.5) * w;
      const sy = (-proj.y * 0.5 + 0.5) * h + 22;
      if (sy < 68 || sy > h - 98) {
        el.style.display = 'none';
        continue;
      }
      const done = !!(sv && sv.skyDiscovered[t.id]);
      el.style.display = 'block';
      el.style.left = `${sx.toFixed(1)}px`;
      el.style.top = `${sy.toFixed(1)}px`;
      el.classList.toggle('done', done);
      const wantKey = done ? '1' : '0';
      if (el.dataset.doneKey !== wantKey) {
        el.dataset.doneKey = wantKey;
        el.innerHTML = `${done ? '✓ ' : ''}${_sgEsc(t.shortName || t.name)}${t.video ? ' <span style="color:#fde047">▶</span>' : ''}`;
      }
    }

    // 2. Persistent constellation labels & pooled interactive pulsing star rings
    let usedStars = 0;
    for (const cn of this._constNodes) {
      const cid = cn.data.id;
      const done = !!(sv && sv.skyConstellations[cid]);
      const clEl = this._constLblEls.get(cid);
      if (clEl) {
        if (cn.aboveHorizon && this.constLinesOn && this.subMode !== 'hunt') {
          const cp = this._tmpV1.copy(cn.centerPos).project(this.camera);
          const cy = (-cp.y * 0.5 + 0.5) * h - 18;
          if (cp.z < 1 && Math.abs(cp.x) < 0.92 && Math.abs(cp.y) < 0.82 && cy > 64 && cy < h - 90) {
            clEl.style.display = 'block';
            clEl.style.left = `${((cp.x * 0.5 + 0.5) * w).toFixed(1)}px`;
            clEl.style.top = `${cy.toFixed(1)}px`;
            clEl.classList.toggle('done', done);
          } else {
            clEl.style.display = 'none';
          }
        } else {
          clEl.style.display = 'none';
        }
      }

      if (cn.aboveHorizon && this.subMode === 'constellations' && cid === this._activeConstId && !this._constJustDone) {
        cn.data.traceOrder.forEach((starIdx, orderPos) => {
          if (usedStars >= this._starNodeEls.length) return;
          const sm = cn.starMeshes[starIdx];
          if (!sm || !sm.aboveHorizon) return;
          const sp = this._tmpV1.copy(sm.worldPos).project(this.camera);
          if (sp.z >= 1 || Math.abs(sp.x) > 0.98 || Math.abs(sp.y) > 0.94) return;
          const btn = this._starNodeEls[usedStars++];
          const isNext = orderPos === this._constStep;
          const isVis = this._constVisited.has(starIdx);
          btn.dataset.starIdx = String(starIdx);
          btn.className = `sg-star-node ${isNext ? 'next' : (isVis ? 'visited' : '')}`;
          btn.style.display = 'flex';
          btn.style.left = `${((sp.x * 0.5 + 0.5) * w).toFixed(1)}px`;
          btn.style.top = `${((-sp.y * 0.5 + 0.5) * h).toFixed(1)}px`;
          const ring = btn.firstElementChild;
          const nm = btn.lastElementChild;
          const rTxt = isVis ? '✓' : String(orderPos + 1);
          if (ring.textContent !== rTxt) ring.textContent = rTxt;
          if (isNext) {
            nm.style.display = 'block';
            if (nm.textContent !== sm.star.name) nm.textContent = sm.star.name;
          } else {
            nm.style.display = 'none';
          }
        });
      }
    }
    for (let i = usedStars; i < this._starNodeEls.length; i++) {
      this._starNodeEls[i].style.display = 'none';
    }

    // 3. ISS Overhead Pass live tracking ring
    const issEl = this._hud.querySelector('#sg-iss-marker');
    if (issEl && this._iss) {
      if (this._iss.active && this._iss.visibleOnScreen && !this.openCardData) {
        issEl.classList.remove('hidden');
        issEl.style.left = `${this._iss.screenX.toFixed(1)}px`;
        issEl.style.top = `${this._iss.screenY.toFixed(1)}px`;
        const arc = this._hud.querySelector('#sg-iss-arc');
        if (arc) arc.style.strokeDashoffset = String(188 * (1 - this._iss.charge));
        const tag = this._hud.querySelector('#sg-iss-tag');
        if (tag) tag.textContent = this._iss.charge > 0.04 ? `🛰️ LOCK ${Math.round(this._iss.charge * 100)}%` : '🛰️ ISS · TAP / TRACK';
      } else {
        issEl.classList.add('hidden');
      }
    }
  }

  // --------------------------------------------------------------------------
  // Real NASA Photo / Live Video Eyepiece Viewer Card + Fullscreen Lightbox
  // --------------------------------------------------------------------------
  _stopActiveVideo() {
    if (!this._hud) return;
    this._hud.querySelectorAll('video').forEach(v => {
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
    });
  }

  _wireImgFallback(imgEl, target) {
    if (!imgEl || !target) return;
    let stage = 0;
    // Keep diamond-ring eclipse corona canvas for solar_eclipse when local JPG is missing
    const staticUrl = target.id === 'solar_eclipse' ? null : _sgStaticPhotoUrl(target.staticFallback);
    imgEl.onerror = () => {
      if (stage === 0 && staticUrl && imgEl.src !== staticUrl) {
        stage = 1;
        imgEl.src = staticUrl;
      } else {
        imgEl.onerror = null;
        imgEl.src = this._getProceduralDataUrl(target);
      }
    };
  }

  _renderViewerCard() {
    if (!this._hud) return;
    const wrap = this._hud.querySelector('#sg-card-wrap');
    const t = this.openCardData;
    if (!wrap || !t) return;
    this._stopActiveVideo();
    wrap.classList.remove('hidden');

    const hasVid = !!t.video;
    const hasAltVid = !!t.altVideo;
    const showVideo = (this._cardViewMode === 'video' && hasVid && !this._cardVideoFailed)
      || (this._cardViewMode === 'altVideo' && hasAltVid);
    const activeVideoSrc = this._cardViewMode === 'altVideo' ? t.altVideo : t.video;
    const useKenBurns = this._cardViewMode === 'video' && this._cardVideoFailed;

    const banner = t._banner
      ? `<div class="sg-card-banner">${_sgEsc(t._banner)}</div>`
      : (t._newlyDiscovered ? `<div class="sg-card-banner">✨ New Sky Discovery · +10 ◆</div>` : '');

    const mediaHtml = showVideo
      ? `<video id="sg-card-video" src="${_sgEsc(activeVideoSrc)}" autoplay loop muted playsinline webkit-playsinline preload="metadata"></video>
         <span class="sg-media-tag">${this._cardViewMode === 'altVideo' ? '☀ NASA SOLAR VIDEO' : '▶ LIVE NASA VIDEO'}</span>`
      : `<img id="sg-card-img" class="${useKenBurns ? 'kenburns' : ''}" src="${_sgEsc(t.photo)}" alt="${_sgEsc(t.name)}" decoding="async" />
         <span class="sg-media-tag">${useKenBurns ? '✨ CINEMATIC ZOOM' : '📷 NASA PHOTOGRAPH'}</span>`;

    const switchHtml = (hasVid || hasAltVid) ? `
      <div class="sg-media-switch">
        ${hasVid ? `<button type="button" class="sg-chip ${this._cardViewMode === 'video' ? 'on' : ''}" data-vm="video">🎬 ${this._cardVideoFailed ? 'Cinematic' : 'Live Video'}</button>` : ''}
        <button type="button" class="sg-chip ${this._cardViewMode === 'photo' ? 'on' : ''}" data-vm="photo">📷 NASA Photo</button>
        ${hasAltVid ? `<button type="button" class="sg-chip ${this._cardViewMode === 'altVideo' ? 'on' : ''}" data-vm="altVideo">☀ Solar Flare Video</button>` : ''}
      </div>` : '';

    let inlineTrivHtml = '';
    if (this._inlineTrivia) {
      const it = this._inlineTrivia;
      inlineTrivHtml = `
        <div class="sg-inline-triv">
          <div style="font-size:12px;font-weight:700;color:#fef08a">❓ ${_sgEsc(it.q.q)}</div>
          ${it.q.choices.map((ch, i) => {
            const cls = it.picked < 0 ? '' : (i === it.q.ans ? 'ok' : (i === it.picked ? 'bad' : ''));
            return `<button type="button" class="sg-it-opt ${cls}" data-it="${i}" ${it.picked >= 0 ? 'disabled' : ''}><b>${i + 1}.</b> ${_sgEsc(ch)}</button>`;
          }).join('')}
          ${it.picked >= 0 ? `<div style="margin-top:6px;font-size:11px;color:#cfe8ff"><b style="color:${it.picked === it.q.ans ? '#34d399' : '#fde047'}">${it.picked === it.q.ans ? 'Correct! +15 ◆' : 'Nice try! +5 ◆'}</b> ${_sgEsc(it.q.explain)}</div>` : ''}
        </div>`;
    }

    wrap.innerHTML = `
      ${banner}
      <div class="sg-card-head">
        <div>
          <div class="sg-card-title">${_sgEsc(t.name)}</div>
          <div class="sg-card-cat">${_sgEsc(t.catalog)} · ${_sgEsc(t.category)}</div>
        </div>
        <button type="button" class="sg-card-close" id="sg-card-close" aria-label="Close">✕</button>
      </div>
      <div class="sg-media-box">
        ${mediaHtml}
        <button type="button" class="sg-fs-btn" id="sg-fs-btn">⛶ Fullscreen</button>
      </div>
      ${switchHtml}
      <div class="sg-meta-row">
        <span class="sg-meta-chip">📏 ${_sgEsc(t.distance)}</span>
        <span class="sg-meta-chip">🔭 Best: ${_sgEsc(t.bestTool)}</span>
      </div>
      <p class="sg-card-fact">${_sgEsc(t.fact)}</p>
      <div class="sg-card-credit">Credit: ${_sgEsc(t.credit)} (Public Domain)</div>
      <div class="sg-card-acts">
        <button type="button" class="sg-act-btn" id="sg-card-speak">🔊 Listen</button>
        ${t.trivia ? `<button type="button" class="sg-act-btn trivia" id="sg-card-trivia">❓ Quick Trivia (+15 ◆)</button>` : ''}
      </div>
      ${inlineTrivHtml}
    `;

    // Wire seamless offline fallbacks
    const imgEl = wrap.querySelector('#sg-card-img');
    if (imgEl) this._wireImgFallback(imgEl, t);
    const vidEl = wrap.querySelector('#sg-card-video');
    if (vidEl) {
      const onVidFail = () => {
        if (!this.active || !this.openCardData || this.openCardData.id !== t.id) return;
        if (this._cardViewMode === 'altVideo') {
          this._cardViewMode = 'photo';
        } else {
          this._cardVideoFailed = true;
        }
        this._renderViewerCard();
      };
      vidEl.addEventListener('error', onVidFail, { once: true });
      const p = vidEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // If autoplay blocked or media unplayable while source failed, keep image fallback clean
          if (vidEl.error) onVidFail();
        });
      }
    }

    wrap.querySelector('#sg-card-close').onclick = e => { e.stopPropagation(); this.closeCard(); };
    wrap.querySelector('#sg-fs-btn').onclick = e => { e.stopPropagation(); this._openLightbox(); };
    wrap.querySelector('#sg-card-speak').onclick = e => { e.stopPropagation(); _sgSpeak(t.fact); };
    wrap.querySelectorAll('[data-vm]').forEach(b => {
      b.onclick = e => {
        e.stopPropagation();
        this._cardViewMode = b.dataset.vm;
        if (this._cardViewMode === 'video') this._cardVideoFailed = false;
        this._renderViewerCard();
      };
    });
    const trivBtn = wrap.querySelector('#sg-card-trivia');
    if (trivBtn && t.trivia) {
      trivBtn.onclick = e => {
        e.stopPropagation();
        if (typeof window !== 'undefined' && typeof window.__openQuickTrivia === 'function') {
          window.__openQuickTrivia({
            bodyId: 'earth',
            worldName: t.name,
            title: t.name,
            fact: t.fact,
            customQ: {
              q: t.trivia.q,
              choices: t.trivia.choices,
              ans: t.trivia.ans,
              explain: t.trivia.explain
            }
          });
        } else {
          this._inlineTrivia = { q: t.trivia, picked: -1 };
          this._renderViewerCard();
          _sgSpeak(t.trivia.q);
        }
      };
    }
    wrap.querySelectorAll('[data-it]').forEach(b => {
      b.onclick = e => {
        e.stopPropagation();
        if (!this._inlineTrivia || this._inlineTrivia.picked >= 0) return;
        const pick = Number(b.dataset.it);
        this._inlineTrivia.picked = pick;
        const ok = pick === this._inlineTrivia.q.ans;
        _sgAwardCrystals(ok ? 15 : 5);
        try { if (typeof audio !== 'undefined' && audio) ok ? audio.crystal?.(true) : audio.boop?.(); } catch {}
        _sgSpeak(this._inlineTrivia.q.explain);
        this._renderViewerCard();
      };
    });
  }

  _openLightbox() {
    if (!this._hud || !this.openCardData) return;
    const lb = this._hud.querySelector('#sg-lightbox');
    const t = this.openCardData;
    this._lightboxOpen = true;
    lb.classList.remove('hidden');

    const showVid = (this._cardViewMode === 'video' && t.video && !this._cardVideoFailed)
      || (this._cardViewMode === 'altVideo' && t.altVideo);
    const vSrc = this._cardViewMode === 'altVideo' ? t.altVideo : t.video;

    lb.innerHTML = `
      <button type="button" class="sg-lb-close" id="sg-lb-close">✕ Close</button>
      ${showVid
        ? `<video id="sg-lb-vid" src="${_sgEsc(vSrc)}" autoplay loop muted playsinline webkit-playsinline controls></video>`
        : `<img id="sg-lb-img" src="${_sgEsc(t.photo)}" alt="${_sgEsc(t.name)}" />`}
      <div class="sg-lb-cap"><b>${_sgEsc(t.name)}</b> (${_sgEsc(t.catalog)}) — ${_sgEsc(t.credit)}</div>
    `;
    const im = lb.querySelector('#sg-lb-img');
    if (im) this._wireImgFallback(im, t);
    const vd = lb.querySelector('#sg-lb-vid');
    if (vd) {
      vd.addEventListener('error', () => {
        if (!this._lightboxOpen) return;
        this._cardVideoFailed = true;
        this._openLightbox();
      }, { once: true });
    }
    lb.querySelector('#sg-lb-close').onclick = e => { e.stopPropagation(); this._closeLightbox(); };
    lb.onclick = e => { if (e.target === lb) this._closeLightbox(); };
  }

  _closeLightbox() {
    this._lightboxOpen = false;
    if (!this._hud) return;
    const lb = this._hud.querySelector('#sg-lightbox');
    if (!lb) return;
    lb.querySelectorAll('video').forEach(v => {
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
    });
    lb.classList.add('hidden');
    lb.innerHTML = '';
  }

  // --------------------------------------------------------------------------
  // Toast, Shutter Flash & Juicy Catch Pop FX
  // --------------------------------------------------------------------------
  _showToast(msg, tone = 'cyan') {
    if (!this._hud) return;
    const el = this._hud.querySelector('#sg-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = `show ${tone}`;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3200);
  }

  _clearToast() {
    clearTimeout(this._toastTimer);
    this._toastTimer = 0;
  }

  _triggerShutterFlash() {
    if (!this._hud) return;
    const fl = this._hud.querySelector('#sg-flash');
    if (!fl) return;
    fl.style.transition = 'none';
    fl.style.opacity = '0.62';
    void fl.offsetWidth;
    fl.style.transition = 'opacity 0.36s ease-out';
    fl.style.opacity = '0';
  }

  _spawnPopFx(x, y, text, color) {
    if (!this._hud) return;
    const p = document.createElement('div');
    p.className = 'sg-pop';
    p.textContent = text;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.color = color || '#fde047';
    this._hud.appendChild(p);
    setTimeout(() => { try { p.remove(); } catch {} }, 950);
  }

  // --------------------------------------------------------------------------
  // Pointer, Touch Pinch, Mouse Wheel & Keyboard Input
  // --------------------------------------------------------------------------
  _wireInput() {
    if (!this._stage || this._bound) return;

    const onPointerDown = e => {
      if (!this.active) return;
      e.stopPropagation();
      try { if (typeof audio !== 'undefined' && audio && audio.unlock) audio.unlock(); } catch {}
      try { if (typeof speech !== 'undefined' && speech && speech.prime) speech.prime(); } catch {}
      try { this._stage.setPointerCapture(e.pointerId); } catch {}
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this._pointers.size === 2) {
        const pts = [...this._pointers.values()];
        this._pinchDist0 = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this._drag = null;
        return;
      }
      this._panAnim = null;
      this._drag = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: performance.now(),
        startT: performance.now(),
        moved: 0
      };
      this.velAz = 0;
      this.velEl = 0;
      this._stage.classList.add('dragging');
    };

    const onPointerMove = e => {
      if (!this.active || !this._pointers.has(e.pointerId)) return;
      e.stopPropagation();
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Two-finger pinch-to-zoom
      if (this._pointers.size === 2 && this._pinchDist0 > 12) {
        const pts = [...this._pointers.values()];
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const ratio = d / this._pinchDist0;
        if (ratio > 1.34) {
          this.setZoom(this.zoomIdx + 1);
          this._pinchDist0 = d;
        } else if (ratio < 0.74) {
          this.setZoom(this.zoomIdx - 1);
          this._pinchDist0 = d;
        }
        return;
      }

      if (!this._drag || this._drag.id !== e.pointerId) return;
      const dx = e.clientX - this._drag.lastX;
      const dy = e.clientY - this._drag.lastY;
      this._drag.moved += Math.hypot(dx, dy);
      const now = performance.now();
      const dt = Math.max(0.008, (now - this._drag.lastT) / 1000);
      this._drag.lastX = e.clientX;
      this._drag.lastY = e.clientY;
      this._drag.lastT = now;

      const sens = (_SG_ZOOM_LEVELS[this.zoomIdx] || _SG_ZOOM_LEVELS[0]).dragSens;
      const dAz = -dx * sens;
      const dEl = dy * sens;
      this.az = _sgWrapAz(this.az + dAz);
      this.el = _sgClamp(this.el + dEl, 4, 84);
      this.velAz = _sgClamp(dAz / dt, -220, 220);
      this.velEl = _sgClamp(dEl / dt, -140, 140);
    };

    const onPointerUp = e => {
      if (!this.active) return;
      e.stopPropagation();
      this._pointers.delete(e.pointerId);
      try { this._stage.releasePointerCapture(e.pointerId); } catch {}
      if (this._drag && this._drag.id === e.pointerId) {
        const elapsed = performance.now() - this._drag.startT;
        const wasTap = this._drag.moved < 12 && elapsed < 420;
        const tx = e.clientX, ty = e.clientY;
        this._drag = null;
        this._stage.classList.remove('dragging');
        if (wasTap) {
          this.velAz = 0;
          this.velEl = 0;
          this._handleSkyTap(tx, ty);
        }
      }
      if (this._pointers.size < 2) this._pinchDist0 = 0;
    };

    const onWheel = e => {
      if (!this.active) return;
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now < this._wheelLock) return;
      if (Math.abs(e.deltaY) < 4) return;
      this._wheelLock = now + 210;
      this.setZoom(this.zoomIdx + (e.deltaY < 0 ? 1 : -1));
    };

    const onKeyDown = e => {
      if (!this.active) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      // Don't hijack keys when Quick Trivia modal (#v52-quick-card) is open!
      const qc = document.getElementById('v52-quick-card');
      if (qc && !qc.classList.contains('hidden')) return;

      const k = e.key;
      if (k === 'Escape') {
        e.preventDefault(); e.stopImmediatePropagation();
        if (this._lightboxOpen) this._closeLightbox();
        else if (this.openCardData) this.closeCard();
        else this.exit();
        return;
      }
      if (k === '1') { e.preventDefault(); this.setZoom(0); return; }
      if (k === '2') { e.preventDefault(); this.setZoom(1); return; }
      if (k === '3') { e.preventDefault(); this.setZoom(2); return; }
      if (k === 'l' || k === 'L') { this.constLinesOn = !this.constLinesOn; this._syncControlsUi(); return; }
      if (k === 'p' || k === 'P') { this.skyPhotosOn = !this.skyPhotosOn; this._syncControlsUi(); return; }
      if ((k === 'Enter' || k === ' ') && this.focusedTarget && !this.openCardData && this.subMode === 'free') {
        e.preventDefault();
        this.openTarget(this.focusedTarget);
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'Shift'].includes(k)) {
        if (k.startsWith('Arrow')) e.preventDefault();
        this._keys.add(k);
        this._panAnim = null;
      }
    };

    const onKeyUp = e => { this._keys.delete(e.key); };

    this._stage.addEventListener('pointerdown', onPointerDown);
    this._stage.addEventListener('pointermove', onPointerMove);
    this._stage.addEventListener('pointerup', onPointerUp);
    this._stage.addEventListener('pointercancel', onPointerUp);
    this._stage.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);

    this._bound = { onPointerDown, onPointerMove, onPointerUp, onWheel, onKeyDown, onKeyUp };
  }

  _unwireInput() {
    if (!this._bound) return;
    const b = this._bound;
    if (this._stage) {
      this._stage.removeEventListener('pointerdown', b.onPointerDown);
      this._stage.removeEventListener('pointermove', b.onPointerMove);
      this._stage.removeEventListener('pointerup', b.onPointerUp);
      this._stage.removeEventListener('pointercancel', b.onPointerUp);
      this._stage.removeEventListener('wheel', b.onWheel);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', b.onKeyDown, true);
      window.removeEventListener('keyup', b.onKeyUp);
    }
    this._bound = null;
  }

  _handleSkyTap(tx, ty) {
    if (!this.camera) return;
    const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const h = (typeof window !== 'undefined' && window.innerHeight) || 720;

    // 1. Always allow tapping active shooting stars (super generous 68px hit radius for iPad fingers!)
    let bestM = -1, bestMD = 68;
    for (let i = 0; i < this._meteors.length; i++) {
      const m = this._meteors[i];
      if (m.caught || m.sx1 < -500) continue;
      const dist = _sgDistPtSeg(tx, ty, m.sx1, m.sy1, m.sx2, m.sy2);
      if (dist < bestMD) { bestMD = dist; bestM = i; }
    }
    if (bestM >= 0) {
      this._catchMeteor(bestM, tx, ty);
      return;
    }

    // 2. Tap near active ISS beacon
    if (this._iss && this._iss.active && this._iss.visibleOnScreen) {
      if (Math.hypot(tx - this._iss.screenX, ty - this._iss.screenY) < 74) {
        this._iss.charge = Math.min(1, this._iss.charge + 0.38);
        try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
        if (this._iss.charge >= 1) this._captureIss();
        return;
      }
    }

    // 3. In Constellations mode, generous tap hit testing on active constellation stars
    if (this.subMode === 'constellations' && !this._constJustDone) {
      const cn = this._constNodes.find(x => x.data.id === this._activeConstId);
      if (cn && cn.aboveHorizon) {
        let bestS = -1, bestSD = 64;
        for (const sm of cn.starMeshes) {
          if (!sm.aboveHorizon) continue;
          const sp = this._tmpV1.copy(sm.worldPos).project(this.camera);
          if (sp.z >= 1) continue;
          const sx = (sp.x * 0.5 + 0.5) * w;
          const sy = (-sp.y * 0.5 + 0.5) * h;
          const d = Math.hypot(tx - sx, ty - sy);
          if (d < bestSD) { bestSD = d; bestS = sm.idx; }
        }
        if (bestS >= 0) {
          this._tapConstellationStar(bestS);
          return;
        }
      }
    }

    // 4. In Free Sky (or tapping target card), open closest visible sky wonder within 58px!
    if (this.subMode === 'free') {
      let bestNode = null, bestD = 58;
      for (const node of this._targetNodes) {
        if (!node.aboveHorizon) continue;
        const sp = this._tmpV1.copy(node.worldPos).project(this.camera);
        if (sp.z >= 1) continue;
        const sx = (sp.x * 0.5 + 0.5) * w;
        const sy = (-sp.y * 0.5 + 0.5) * h;
        const d = Math.hypot(tx - sx, ty - sy);
        if (d < bestD) { bestD = d; bestNode = node; }
      }
      if (bestNode) {
        this.openTarget(bestNode.data);
        return;
      }
    }

    // 5. In Meteor Watch, show a tiny miss ripple indicator or reset streak on wide miss? Keep friendly — don't punish exploration taps!
    if (this.openCardData) this.closeCard();
  }
}

function _sgSmoothstep(e0, e1, x) {
  const t = _sgClamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

const StargazeMode = new StargazeController();
if (typeof window !== 'undefined') window.StargazeMode = StargazeMode;
