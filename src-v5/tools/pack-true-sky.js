#!/usr/bin/env node
// ============================================================================
// src-v5/tools/pack-true-sky.js — Reproducible Packer for Odyssey v14.0
// "One True Sky" Real Star Catalog, 88 IAU Constellations & Milky Way Map.
//
// Downloads raw open astronomical datasets into .cache/true-sky/ (gitignored)
// and emits compact, zero-dependency src-v5/00b-true-sky-catalog.js (<= 145 KB).
//
// Sources:
//   - HYG Database v4.1 (CC BY-SA 4.0, Astronexus / David Nash)
//   - d3-celestial IAU Constellation Names, Stick Lines, Boundaries & Milky Way
//     Contours (BSD-3-Clause, Olaf Frohn)
// ============================================================================

const fs = require('fs');
const path = require('path');
const https = require('https');

const ROOT = path.resolve(__dirname, '../..');
const CACHE_DIR = path.join(ROOT, '.cache', 'true-sky');
const OUT_FILE = path.join(ROOT, 'src-v5', '00b-true-sky-catalog.js');

const SOURCES = {
  hyg: {
    file: 'hygdata_v41.csv',
    url: 'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv'
  },
  constNames: {
    file: 'constellations.json',
    url: 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/constellations.json'
  },
  constLines: {
    file: 'constellations.lines.json',
    url: 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/constellations.lines.json'
  },
  constBounds: {
    file: 'constellations.bounds.json',
    url: 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/constellations.bounds.json'
  },
  milkyWay: {
    file: 'milkyway.json',
    url: 'https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/milkyway.json'
  }
};

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'Odyssey-TrueSky-Packer/1.0' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return downloadFile(res.headers.location, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} fetching ${url}`));
      }
      const tmp = dest + '.tmp';
      const out = fs.createWriteStream(tmp);
      res.pipe(out);
      out.on('finish', () => {
        out.close(() => {
          fs.renameSync(tmp, dest);
          resolve();
        });
      });
      out.on('error', err => {
        try { fs.unlinkSync(tmp); } catch {}
        reject(err);
      });
    });
    req.on('error', reject);
  });
}

async function ensureCached() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  for (const [key, src] of Object.entries(SOURCES)) {
    const dest = path.join(CACHE_DIR, src.file);
    if (!fs.existsSync(dest) || fs.statSync(dest).size < 100) {
      console.log(`Downloading ${key} -> ${path.relative(ROOT, dest)} ...`);
      await downloadFile(src.url, dest);
    }
  }
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function wrapDeg360(d) { const m = d % 360; return m < 0 ? m + 360 : m; }

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function spectToBv(spect) {
  const c = String(spect || '').trim().toUpperCase()[0];
  switch (c) {
    case 'O': return -0.30;
    case 'B': return -0.14;
    case 'A': return 0.06;
    case 'F': return 0.36;
    case 'G': return 0.65;
    case 'K': return 1.08;
    case 'M': return 1.56;
    case 'C': case 'R': case 'N': case 'S': return 1.85;
    case 'W': return -0.25;
    default: return 0.45;
  }
}

// Guaranteed Odyssey interstellar hero & exoplanet host stars (real J2000 values).
// Note: 'proxima' represents Odyssey's Alpha / Proxima Centauri triple system barycenter
// (Alpha Cen AB at 1.339 pc, RA 14h39m36.5s, Dec -60°50'02") so jumping there reveals
// Sol at RA 2h39.6m, Dec +60.8°, appMag +0.46 inside Cassiopeia; Proxima Centauri (HIP 70890)
// is also included in the star catalog as 'proxima_c'!
const HERO_SPECS = [
  { id: 'sol',        hip: null,    name: 'Sol (The Sun)',          raDeg: 0.0,      decDeg: 0.0,       distPc: 0.0,     absMag: 4.83,  bv: 0.65, isSol: true },
  { id: 'proxima',    hip: '71683', name: 'Alpha Centauri A',       raDeg: 219.9021, decDeg: -60.8340,  distPc: 1.3390,  absMag: 4.38,  bv: 0.71, forceCoords: true },
  { id: 'proxima_c',  hip: '70890', name: 'Proxima Centauri',       raDeg: 217.4289, decDeg: -62.6795,  distPc: 1.3020,  absMag: 15.53, bv: 1.81 },
  { id: 'barnards',   hip: '87937', name: "Barnard's Star",         raDeg: 269.4521, decDeg: 4.6934,    distPc: 1.8282,  absMag: 13.22, bv: 1.57 },
  { id: 'sirius',     hip: '32349', name: 'Sirius',                 raDeg: 101.2872, decDeg: -16.7161,  distPc: 2.6371,  absMag: 1.45,  bv: 0.01 },
  { id: 'eps_eri',    hip: '16537', name: 'Epsilon Eridani',        raDeg: 53.2327,  decDeg: -9.4583,   distPc: 3.2161,  absMag: 6.18,  bv: 0.88 },
  { id: 'tau_ceti',   hip: '8102',  name: 'Tau Ceti',               raDeg: 26.0172,  decDeg: -15.9375,  distPc: 3.6502,  absMag: 5.68,  bv: 0.73 },
  { id: 'vega',       hip: '91262', name: 'Vega',                   raDeg: 279.2346, decDeg: 38.7837,   distPc: 7.6787,  absMag: 0.60,  bv: 0.00 },
  { id: 'trappist1',  hip: null,    name: 'TRAPPIST-1',             raDeg: 346.6224, decDeg: -5.0413,   distPc: 12.47,   absMag: 18.40, bv: 2.10 },
  { id: 'pegasi51',   hip: '113357',name: '51 Pegasi',              raDeg: 344.3666, decDeg: 20.7688,   distPc: 15.6079, absMag: 4.48,  bv: 0.67 },
  { id: 'k2_18',      hip: null,    name: 'K2-18',                  raDeg: 172.5605, decDeg: 7.5884,    distPc: 38.03,   absMag: 10.60, bv: 1.54 },
  { id: 'hr_8799',    hip: '114189',name: 'HR 8799',                raDeg: 346.8696, decDeg: 21.1343,   distPc: 40.88,   absMag: 2.91,  bv: 0.26 },
  { id: 'pleiades',   hip: '17702', name: 'Alcyone (Pleiades M45)', raDeg: 56.8712,  decDeg: 24.1051,   distPc: 136.2,   absMag: -2.80, bv: -0.09 },
  { id: 'betelgeuse', hip: '27989', name: 'Betelgeuse',             raDeg: 88.7929,  decDeg: 7.4071,    distPc: 168.0,   absMag: -5.68, bv: 1.50 },
  { id: 'kepler186',  hip: null,    name: 'Kepler-186',             raDeg: 298.6527, decDeg: 43.9550,   distPc: 178.5,   absMag: 8.40,  bv: 1.45 },
  { id: 'psr_b1257',  hip: null,    name: 'Lich Pulsar (PSR B1257+12)', raDeg: 195.0149, decDeg: 12.6824, distPc: 705.0, absMag: 15.00, bv: -0.30 }
];

// Quantization constants (must match 00b-true-sky-catalog.js decoder)
// absMag_u8: absMag = raw * 0.12 - 10.05  -> covers [-10.05, +20.55], exact on Sol = 4.83 (raw = 124)!
const ABS_MAG_OFFSET = 10.05;
const ABS_MAG_STEP = 0.12;
// bv_u8: bv = raw * 0.01 - 0.40 -> covers [-0.40, +2.15]
// logDist_u16: 0 -> 0 pc (Sol), else 10^((raw / 65535) * 5.0 - 1.0) covering [0.1 pc, 10000 pc]

function encodeStarRecord(buf, offset, star) {
  const raDeg = wrapDeg360(star.raDeg);
  const decDeg = clamp(star.decDeg, -90, 90);
  const raU16 = Math.round((raDeg / 360) * 65535) & 0xffff;
  const decI16 = clamp(Math.round((decDeg / 90) * 32767), -32767, 32767);
  const absU8 = clamp(Math.round((star.absMag + ABS_MAG_OFFSET) / ABS_MAG_STEP), 0, 255);
  const bvU8 = clamp(Math.round((star.bv + 0.40) * 100), 0, 255);
  let distU16 = 0;
  if (star.distPc > 0) {
    const dClamped = clamp(star.distPc, 0.1001, 10000);
    distU16 = clamp(Math.round(((Math.log10(dClamped) + 1.0) / 5.0) * 65535), 1, 65535);
  }
  buf.writeUInt16LE(raU16, offset);
  buf.writeInt16LE(decI16, offset + 2);
  buf.writeUInt8(absU8, offset + 4);
  buf.writeUInt8(bvU8, offset + 5);
  buf.writeUInt16LE(distU16, offset + 6);
}

function packStars() {
  const csvPath = path.join(CACHE_DIR, SOURCES.hyg.file);
  const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/);
  const header = parseCsvLine(lines[0]);
  const col = Object.fromEntries(header.map((k, i) => [k, i]));

  const heroByHip = new Map();
  for (const h of HERO_SPECS) {
    if (h.hip) heroByHip.set(h.hip, h);
  }

  const stars = [];
  // Index 0 = Sol (The Sun)
  stars.push({
    hip: null,
    proper: 'Sol (The Sun)',
    raDeg: 0.0,
    decDeg: 0.0,
    distPc: 0.0,
    vmag: -26.74,
    absMag: 4.83,
    bv: 0.65,
    heroId: 'sol'
  });

  const matchedHeroes = new Set(['sol']);

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const idNum = cols[col.id];
    if (idNum === '0') continue; // Sol already placed at index 0

    const hip = cols[col.hip] || '';
    const vmag = parseFloat(cols[col.mag]);
    if (!Number.isFinite(vmag)) continue;

    const hero = hip ? heroByHip.get(hip) : null;
    if (vmag > 6.50 && !hero) continue;

    let raDeg = wrapDeg360(parseFloat(cols[col.ra]) * 15.0);
    let decDeg = clamp(parseFloat(cols[col.dec]), -90, 90);
    let distPc = parseFloat(cols[col.dist]);
    let absMag = parseFloat(cols[col.absmag]);
    let bv = parseFloat(cols[col.ci]);
    let proper = (cols[col.proper] || '').trim();

    if (!Number.isFinite(bv)) bv = spectToBv(cols[col.spect]);

    // Alpha Cen B (HIP 71681): keep consistent 1.339 pc distance alongside Alpha Cen A
    if (hip === '71681') {
      distPc = 1.3390;
      absMag = vmag - 5.0 * Math.log10(distPc / 10.0);
    }

    // Handle missing/sentinel HYG distances (100000 pc) while preserving exact Vmag from Sol
    if (!Number.isFinite(distPc) || distPc <= 0 || distPc >= 99999) {
      distPc = 420.0;
      absMag = vmag - 5.0 * Math.log10(distPc / 10.0);
    } else if (!Number.isFinite(absMag)) {
      absMag = vmag - 5.0 * Math.log10(distPc / 10.0);
    } else {
      // Ensure absMag is strictly self-consistent with vmag & distPc (within HYG precision)
      const calcAbs = vmag - 5.0 * Math.log10(distPc / 10.0);
      if (Math.abs(calcAbs - absMag) > 0.25) absMag = calcAbs;
    }

    if (hero) {
      matchedHeroes.add(hero.id);
      if (hero.forceCoords) {
        raDeg = hero.raDeg;
        decDeg = hero.decDeg;
        distPc = hero.distPc;
        absMag = hero.absMag;
        bv = hero.bv;
      } else {
        // Use exact literature distance if HYG parallax was noisy (e.g. Betelgeuse / HR 8799)
        if (hero.id === 'betelgeuse' || hero.id === 'hr_8799' || hero.id === 'pleiades') {
          distPc = hero.distPc;
          absMag = vmag - 5.0 * Math.log10(distPc / 10.0);
        }
      }
      if (!proper) proper = hero.name;
    }

    stars.push({
      hip,
      proper,
      raDeg,
      decDeg,
      distPc,
      vmag,
      absMag,
      bv,
      heroId: hero ? hero.id : null
    });
  }

  // Append any hero stars fainter than HYG / missing from HYG (TRAPPIST-1, K2-18, Kepler-186, Lich Pulsar)
  for (const h of HERO_SPECS) {
    if (matchedHeroes.has(h.id)) continue;
    const vmag = h.absMag + 5.0 * Math.log10(Math.max(h.distPc, 0.1) / 10.0);
    stars.push({
      hip: h.hip,
      proper: h.name,
      raDeg: h.raDeg,
      decDeg: h.decDeg,
      distPc: h.distPc,
      vmag,
      absMag: h.absMag,
      bv: h.bv,
      heroId: h.id
    });
    matchedHeroes.add(h.id);
  }

  // Sort stars (keeping index 0 = Sol!) by apparent magnitude ascending so brightest stars come first
  const sol = stars[0];
  const rest = stars.slice(1).sort((a, b) => a.vmag - b.vmag);
  const sorted = [sol, ...rest];

  // Encode 8 bytes per star
  const buf = Buffer.alloc(sorted.length * 8);
  const heroStars = {};
  const starNames = {};
  let nameCount = 0;

  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    encodeStarRecord(buf, i * 8, s);
    if (s.heroId) {
      const spec = HERO_SPECS.find(h => h.id === s.heroId);
      heroStars[s.heroId] = {
        idx: i,
        name: spec ? spec.name : s.proper,
        raDeg: Number(s.raDeg.toFixed(4)),
        decDeg: Number(s.decDeg.toFixed(4)),
        distPc: Number(s.distPc.toFixed(4)),
        bv: Number(s.bv.toFixed(2)),
        absMag: Number(s.absMag.toFixed(2))
      };
      starNames[i] = spec ? spec.name : s.proper;
      nameCount++;
    } else if (s.proper && nameCount < 320) {
      starNames[i] = s.proper;
      nameCount++;
    }
  }

  // Convenience alias: alpha_cen -> same entry as proxima (Alpha / Proxima Centauri system)
  heroStars.alpha_cen = Object.assign({}, heroStars.proxima);

  return {
    count: sorted.length,
    b64: buf.toString('base64'),
    heroStars,
    starNames,
    nameCount
  };
}

function enclosesNorthPole(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const d = ((ring[i][0] - ring[j][0]) % 360 + 540) % 360 - 180;
    sum += d;
  }
  return Math.abs(sum) > 180;
}

function packConstellations() {
  const cj = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, SOURCES.constNames.file), 'utf8'));
  const cl = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, SOURCES.constLines.file), 'utf8'));
  const cb = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, SOURCES.constBounds.file), 'utf8'));

  // Build map of 88 unique IAU constellations (merging Serpens Caput + Serpens Cauda into 'Ser')
  const byId = new Map();
  for (const f of cj.features) {
    const id = f.id;
    const rawName = (f.properties && (f.properties.name || f.properties.en)) || id;
    const name = id === 'Ser' ? 'Serpens' : rawName;
    const raDeg = wrapDeg360(f.geometry.coordinates[0]);
    const decDeg = clamp(f.geometry.coordinates[1], -90, 90);
    if (!byId.has(id)) {
      byId.set(id, { id, name, raDeg, decDeg, segments: [] });
    }
  }

  // Gather stick-figure line segments per constellation
  for (const f of cl.features) {
    const rec = byId.get(f.id);
    if (!rec) continue;
    for (const chain of f.geometry.coordinates) {
      for (let i = 0; i < chain.length - 1; i++) {
        const a = chain[i], b = chain[i + 1];
        rec.segments.push([
          wrapDeg360(a[0]), clamp(a[1], -90, 90),
          wrapDeg360(b[0]), clamp(b[1], -90, 90)
        ]);
      }
    }
  }

  const list = [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
  if (list.length !== 88) {
    throw new Error(`Expected 88 IAU constellations, got ${list.length}`);
  }
  const idToIdx = new Map(list.map((c, i) => [c.id, i]));

  // Pack stick segments: 8 bytes per segment (ra0_u16, dec0_i16, ra1_u16, dec1_i16) at 0.01° precision
  let totalSegs = 0;
  for (const c of list) totalSegs += c.segments.length;
  const segBuf = Buffer.alloc(totalSegs * 8);
  const meta = [];
  let segOffset = 0;

  for (const c of list) {
    const start = segOffset;
    for (const s of c.segments) {
      const o = segOffset * 8;
      segBuf.writeUInt16LE(Math.round(s[0] * 100) % 36000, o);
      segBuf.writeInt16LE(clamp(Math.round(s[1] * 100), -9000, 9000), o + 2);
      segBuf.writeUInt16LE(Math.round(s[2] * 100) % 36000, o + 4);
      segBuf.writeInt16LE(clamp(Math.round(s[3] * 100), -9000, 9000), o + 6);
      segOffset++;
    }
    meta.push([
      c.id,
      c.name,
      Math.round(c.raDeg * 100),
      Math.round(c.decDeg * 100),
      start,
      c.segments.length
    ]);
  }

  // Pack all 89 exact IAU constellation boundary polygons (4 bytes/vertex: ra_u16, dec_i16 at 0.01°)
  let totalVerts = 0;
  for (const f of cb.features) totalVerts += f.geometry.coordinates[0].length;
  const bndBuf = Buffer.alloc(totalVerts * 4);
  const bndMeta = [];
  let vOff = 0;

  for (const f of cb.features) {
    const cIdx = idToIdx.get(f.id);
    if (cIdx === undefined) continue;
    const ring = f.geometry.coordinates[0];
    const polar = enclosesNorthPole(ring);
    const avgDec = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const isNP = polar && avgDec > 0 ? 1 : 0;
    const start = vOff;
    for (const pt of ring) {
      const o = vOff * 4;
      const ra = wrapDeg360(pt[0]);
      const dec = clamp(pt[1], -90, 90);
      bndBuf.writeUInt16LE(Math.round(ra * 100) % 36000, o);
      bndBuf.writeInt16LE(clamp(Math.round(dec * 100), -9000, 9000), o + 2);
      vOff++;
    }
    bndMeta.push([cIdx, start, ring.length, isNP]);
  }

  return {
    count: list.length,
    totalSegs,
    totalVerts,
    meta,
    linesB64: segBuf.toString('base64'),
    bndMeta,
    boundsB64: bndBuf.toString('base64')
  };
}

// Rasterize d3-celestial real Milky Way contours (ol1..ol5) into a compact 160x48
// 4-bit Galactic-coordinate (l in [0,360), b in [-45,+45]) luminance grid!
function packMilkyWayGrid() {
  const mw = JSON.parse(fs.readFileSync(path.join(CACHE_DIR, SOURCES.milkyWay.file), 'utf8'));
  const W = 160;
  const H = 48;
  const B_MIN = -45.0;
  const B_MAX = 45.0;
  const DEG = Math.PI / 180;

  // Exact IAU/Hipparcos J2000 Galactic -> Equatorial transpose basis
  // Rows of Eq -> Gal:
  const GX = [-0.0548755604, -0.8734370902, -0.4838350155];
  const GY = [ 0.4941094279, -0.4448296300,  0.7469822445];
  const GZ = [-0.8676661490, -0.1980763734,  0.4559837762];

  function eqDegToGalDeg(raDeg, decDeg) {
    const ra = raDeg * DEG, dec = decDeg * DEG;
    const cd = Math.cos(dec);
    const x = cd * Math.cos(ra), y = cd * Math.sin(ra), z = Math.sin(dec);
    const gx = GX[0] * x + GX[1] * y + GX[2] * z;
    const gy = GY[0] * x + GY[1] * y + GY[2] * z;
    const gz = GZ[0] * x + GZ[1] * y + GZ[2] * z;
    let l = Math.atan2(gy, gx) / DEG;
    if (l < 0) l += 360;
    const b = Math.asin(clamp(gz, -1, 1)) / DEG;
    return [l, b];
  }

  // Project each GeoJSON Polygon ring into Galactic (l, b) and precompute latitude bbox.
  // In d3-celestial milkyway.json, each feature ol1..ol5 is a GeoJSON Polygon whose
  // coordinates array is a list of closed rings (including 360°-wrapping belt boundaries
  // in ol1 and nested dark-rift holes). Even-odd ray-casting northward to b = +90°
  // (where the North Galactic Pole is strictly outside the Milky Way) naturally handles
  // both the full-sky equatorial belt AND every dark absorption hole!
  const layers = [];
  const layerWeights = { ol1: 2.2, ol2: 3.0, ol3: 3.6, ol4: 3.6, ol5: 2.6 };

  for (const f of mw.features) {
    const weight = layerWeights[f.id] || 2.5;
    const rawRings = f.geometry.type === 'MultiPolygon'
      ? f.geometry.coordinates.flat()
      : f.geometry.coordinates;
    const rings = [];
    for (const ring of rawRings) {
      if (!Array.isArray(ring) || ring.length < 3) continue;
      const pts = new Float32Array(ring.length * 2);
      let minB = 90, maxB = -90;
      for (let i = 0; i < ring.length; i++) {
        const gb = eqDegToGalDeg(wrapDeg360(ring[i][0]), ring[i][1]);
        pts[i * 2] = gb[0];
        pts[i * 2 + 1] = gb[1];
        if (gb[1] < minB) minB = gb[1];
        if (gb[1] > maxB) maxB = gb[1];
      }
      rings.push({ pts, minB, maxB });
    }
    layers.push({ id: f.id, weight, rings });
  }

  function countNorthCrossings(lDeg, bDeg, pts) {
    let crossings = 0;
    const n = pts.length >> 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const x1 = ((pts[j * 2] - lDeg) % 360 + 540) % 360 - 180;
      const x2 = ((pts[i * 2] - lDeg) % 360 + 540) % 360 - 180;
      if (Math.abs(x2 - x1) > 120) continue;
      if ((x1 > 0) !== (x2 > 0)) {
        const y1 = pts[j * 2 + 1], y2 = pts[i * 2 + 1];
        const yCross = y1 + (y2 - y1) * (-x1) / (x2 - x1);
        if (yCross > bDeg) crossings++;
      }
    }
    return crossings;
  }

  function samplePoint(lDeg, bDeg) {
    let lum = 0;
    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      let c = 0;
      for (let ri = 0; ri < layer.rings.length; ri++) {
        const r = layer.rings[ri];
        if (bDeg > r.maxB) continue; // ray goes north (+b), so rings strictly south of bDeg can never cross
        c += countNorthCrossings(lDeg, bDeg, r.pts);
      }
      if ((c & 1) === 1) lum += layer.weight;
    }
    return clamp(lum, 0, 15);
  }

  // 2x2 box-filter supersampling for smooth anti-aliased contours
  const nibbles = new Uint8Array(W * H);
  let nonZero = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let sy = 0; sy < 2; sy++) {
        const b = B_MIN + ((y + (sy + 0.5) * 0.5) / H) * (B_MAX - B_MIN);
        for (let sx = 0; sx < 2; sx++) {
          const l = ((x + (sx + 0.5) * 0.5) / W) * 360.0;
          sum += samplePoint(l, b);
        }
      }
      const q = clamp(Math.round(sum * 0.25), 0, 15);
      nibbles[y * W + x] = q;
      if (q > 0) nonZero++;
    }
  }

  // Pack two 4-bit nibbles per byte (160*48 / 2 = 3,840 bytes!)
  const packed = Buffer.alloc((W * H) >> 1);
  for (let i = 0; i < packed.length; i++) {
    packed[i] = (nibbles[i * 2] << 4) | nibbles[i * 2 + 1];
  }

  return {
    w: W,
    h: H,
    bMin: B_MIN,
    bMax: B_MAX,
    nonZero,
    b64: packed.toString('base64')
  };
}

async function main() {
  const t0 = Date.now();
  await ensureCached();

  console.log('Packing HYG v4.1 stars...');
  const stars = packStars();
  console.log(`  -> ${stars.count} stars (${(stars.b64.length / 1024).toFixed(1)} KB b64), ${stars.nameCount} proper names, ${Object.keys(stars.heroStars).length} hero keys.`);

  console.log('Packing 88 IAU constellations & exact boundaries...');
  const consts = packConstellations();
  console.log(`  -> ${consts.count} constellations, ${consts.totalSegs} stick segments (${(consts.linesB64.length / 1024).toFixed(1)} KB b64), ${consts.totalVerts} boundary vertices (${(consts.boundsB64.length / 1024).toFixed(1)} KB b64).`);

  console.log('Rasterizing real ESO/d3-celestial Milky Way contours...');
  const mw = packMilkyWayGrid();
  console.log(`  -> ${mw.w}x${mw.h} 4-bit Galactic map (${mw.nonZero} lit cells, ${(mw.b64.length / 1024).toFixed(1)} KB b64).`);

  const outJs = `// ============================================================================
// 00b-true-sky-catalog.js — Packed Real Star Catalog (HYG v4.1, Vmag <= 6.50),
// 88 IAU Constellations (Stick Lines + Exact IAU Boundaries) & Real Milky Way
// Galactic Contour Luminance Map.
//
// AUTO-GENERATED by src-v5/tools/pack-true-sky.js — DO NOT HAND-EDIT!
// Credits:
//   - HYG Database v4.1 (CC BY-SA 4.0, Astronexus / David Nash)
//   - d3-celestial IAU Constellation Lines, Boundaries & Milky Way Contours
//     (BSD-3-Clause, Olaf Frohn)
// ============================================================================

(function () {
  function b64ToBytes(b64) {
    if (typeof atob === 'function') {
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  const STAR_COUNT = ${stars.count};
  const STARS_B64 = ${JSON.stringify(stars.b64)};
  const STAR_NAMES = ${JSON.stringify(stars.starNames)};
  const HERO_STARS = ${JSON.stringify(stars.heroStars)};

  // [id, name, raDeg*100, decDeg*100, segStart, segCount]
  const CONST_META = ${JSON.stringify(consts.meta)};
  const CONST_LINES_B64 = ${JSON.stringify(consts.linesB64)};

  // [constIdx, vertStart, vertCount, isNorthPole]
  const CONST_BND_META = ${JSON.stringify(consts.bndMeta)};
  const CONST_BND_B64 = ${JSON.stringify(consts.boundsB64)};

  // 160x48 4-bit Galactic (l in [0..360), b in [-45..+45]) Milky Way contours
  const MW_GRID = {
    w: ${mw.w},
    h: ${mw.h},
    bMin: ${mw.bMin},
    bMax: ${mw.bMax},
    b64: ${JSON.stringify(mw.b64)}
  };

  let _starsCache = null;
  let _constsCache = null;
  let _boundsCache = null;
  let _mwCache = null;

  function decodeStars() {
    if (_starsCache) return _starsCache;
    const bytes = b64ToBytes(STARS_B64);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const raRad = new Float32Array(STAR_COUNT);
    const decRad = new Float32Array(STAR_COUNT);
    const absMag = new Float32Array(STAR_COUNT);
    const bv = new Float32Array(STAR_COUNT);
    const distPc = new Float32Array(STAR_COUNT);
    const TWO_PI = Math.PI * 2;
    const HALF_PI = Math.PI * 0.5;
    for (let i = 0; i < STAR_COUNT; i++) {
      const o = i * 8;
      raRad[i] = (dv.getUint16(o, true) / 65535) * TWO_PI;
      decRad[i] = (dv.getInt16(o + 2, true) / 32767) * HALF_PI;
      absMag[i] = dv.getUint8(o + 4) * ${ABS_MAG_STEP} - ${ABS_MAG_OFFSET};
      bv[i] = dv.getUint8(o + 5) * 0.01 - 0.40;
      const ld = dv.getUint16(o + 6, true);
      distPc[i] = ld === 0 ? 0.0 : Math.pow(10, (ld / 65535) * 5.0 - 1.0);
    }
    _starsCache = { count: STAR_COUNT, raRad, decRad, absMag, bv, distPc };
    return _starsCache;
  }

  function decodeConstellations() {
    if (_constsCache) return _constsCache;
    const bytes = b64ToBytes(CONST_LINES_B64);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const list = new Array(CONST_META.length);
    for (let i = 0; i < CONST_META.length; i++) {
      const m = CONST_META[i];
      const start = m[4], segs = m[5];
      const lines = new Float32Array(segs * 4);
      for (let s = 0; s < segs; s++) {
        const o = (start + s) * 8;
        lines[s * 4]     = dv.getUint16(o, true) * 0.01;
        lines[s * 4 + 1] = dv.getInt16(o + 2, true) * 0.01;
        lines[s * 4 + 2] = dv.getUint16(o + 4, true) * 0.01;
        lines[s * 4 + 3] = dv.getInt16(o + 6, true) * 0.01;
      }
      list[i] = {
        id: m[0],
        name: m[1],
        raDeg: m[2] * 0.01,
        decDeg: m[3] * 0.01,
        lines
      };
    }
    _constsCache = list;
    return _constsCache;
  }

  function decodeBoundaries() {
    if (_boundsCache) return _boundsCache;
    const bytes = b64ToBytes(CONST_BND_B64);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const polys = new Array(CONST_BND_META.length);
    for (let i = 0; i < CONST_BND_META.length; i++) {
      const m = CONST_BND_META[i];
      const cIdx = m[0], start = m[1], count = m[2], isNP = !!m[3];
      const coords = new Float32Array(count * 2);
      let minDec = 90, maxDec = -90;
      for (let k = 0; k < count; k++) {
        const o = (start + k) * 4;
        const ra = dv.getUint16(o, true) * 0.01;
        const dec = dv.getInt16(o + 2, true) * 0.01;
        coords[k * 2] = ra;
        coords[k * 2 + 1] = dec;
        if (dec < minDec) minDec = dec;
        if (dec > maxDec) maxDec = dec;
      }
      polys[i] = {
        id: CONST_META[cIdx][0],
        name: CONST_META[cIdx][1],
        coords,
        minDec,
        maxDec,
        isNP
      };
    }
    _boundsCache = polys;
    return _boundsCache;
  }

  function decodeMilkyWayGrid() {
    if (_mwCache) return _mwCache;
    const bytes = b64ToBytes(MW_GRID.b64);
    const data = new Float32Array(MW_GRID.w * MW_GRID.h);
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      data[i * 2] = ((b >> 4) & 0x0f) / 15.0;
      data[i * 2 + 1] = (b & 0x0f) / 15.0;
    }
    _mwCache = { w: MW_GRID.w, h: MW_GRID.h, bMin: MW_GRID.bMin, bMax: MW_GRID.bMax, data };
    return _mwCache;
  }

  const catalog = {
    version: 'HYG-4.1+IAU-88',
    starCount: STAR_COUNT,
    constellationCount: CONST_META.length,
    STAR_NAMES,
    HERO_STARS,
    decodeStars,
    decodeConstellations,
    decodeBoundaries,
    decodeMilkyWayGrid
  };

  if (typeof window !== 'undefined') window.TRUE_SKY_CATALOG = catalog;
  if (typeof globalThis !== 'undefined') globalThis.TRUE_SKY_CATALOG = catalog;
})();
`;

  fs.writeFileSync(OUT_FILE, outJs, 'utf8');
  const sizeBytes = fs.statSync(OUT_FILE).size;
  console.log(`\nWrote ${path.relative(ROOT, OUT_FILE)}: ${(sizeBytes / 1024).toFixed(1)} KB (${sizeBytes} bytes) in ${((Date.now() - t0) / 1000).toFixed(2)}s`);
  if (sizeBytes > 148 * 1024) {
    console.warn(`WARNING: Output exceeds 148 KB target (${(sizeBytes / 1024).toFixed(1)} KB)!`);
  }
}

main().catch(err => {
  console.error('pack-true-sky failed:', err);
  process.exit(1);
});
