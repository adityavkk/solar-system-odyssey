// ============================================================================
// 00c-true-sky-renderer.js — Unified "One True Sky" GPU Renderer (Odyssey v14.0)
//
// Exposes window.TRUE_SKY:
//   - ONE shared GPU BufferGeometry of ~8,927 real HYG v4.1 stars (Vmag <= 6.50
//     + Sol + all Odyssey interstellar exoplanet hosts), reused across Space,
//     Planetary Surfaces, and Earth Stargaze Observatory with ZERO buffer clones.
//   - Real-time 3D stellar parallax in the vertex shader via shared uObsPc
//     (parsecs in unified right-handed Ecliptic-Scene frame). Sol smoothly
//     emerges at mag +0.46 inside Cassiopeia when jumping to Alpha Centauri!
//   - Baked 512x256 real Galactic Milky Way DataTexture (1 texture fetch/px,
//     oriented to real North Galactic Pole RA 192.8595° Dec +27.1284°, Sgr A*
//     core, 60.19° ecliptic tilt — replaces slow 35-noise procedural shader).
//   - Exact 88 IAU constellation boundary lookup (Ophiuchus on 2026-12-11,
//     Cassiopeia from Alpha Centauri) & Sun ecliptic projection.
//   - Two-finger sky-rest constellation peek gesture (TRUE_SKY.bindTwoFingerSkyPeek).
//
// Uses ONLY THREE.* symbols exported in src-v5/build.js threeObjExpr.
// ============================================================================

(function () {
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const TWO_PI = Math.PI * 2;
  const OBLIQ_RAD = 23.4392911 * DEG;
  const COS_EPS = Math.cos(OBLIQ_RAD);
  const SIN_EPS = Math.sin(OBLIQ_RAD);

  function _clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function _wrapDeg(d) { const m = d % 360; return m < 0 ? m + 360 : m; }
  function _safeMarkShared(...objs) {
    if (typeof markShared === 'function') markShared(...objs);
    return objs[0];
  }
  function _getGlobalTimeUniform() {
    if (typeof GLOBAL_TIME !== 'undefined' && GLOBAL_TIME && typeof GLOBAL_TIME.value === 'number') {
      return GLOBAL_TIME;
    }
    return { value: 0 };
  }

  // --------------------------------------------------------------------------
  // Unified Right-Handed Ecliptic-Scene Frame (matches 00-clock.js exactly!)
  //   +X = Vernal Equinox (λ=0°, β=0°, RA=0h, Dec=0°)
  //   +Y = North Ecliptic Pole (β=+90°)
  //   -Z = Summer Solstice (λ=90°, β=0°)  ==>  z_scene = -y_ecl
  // --------------------------------------------------------------------------
  function raDecToEclScene(raRad, decRad, out) {
    const dst = out || new THREE.Vector3();
    const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
    if (clk && typeof clk.raDecToEclScene === 'function') {
      const r = clk.raDecToEclScene(raRad, decRad, dst);
      if (r && typeof r.x === 'number') {
        if (r !== dst) dst.set(r.x, r.y, r.z);
        return dst;
      }
    }
    const cosD = Math.cos(decRad);
    const sinD = Math.sin(decRad);
    const xEq = cosD * Math.cos(raRad);
    const yEq = cosD * Math.sin(raRad);
    const zEq = sinD;
    const xEcl = xEq;
    const yEcl = yEq * COS_EPS + zEq * SIN_EPS;
    const zEcl = -yEq * SIN_EPS + zEq * COS_EPS;
    return dst.set(xEcl, zEcl, -yEcl);
  }

  function eclSceneToRaDec(v) {
    const x = v.x || 0, y = v.y || 0, z = v.z || 0;
    const len = Math.hypot(x, y, z) || 1;
    const xEcl = x / len;
    const yEcl = -z / len;
    const zEcl = y / len;
    const xEq = xEcl;
    const yEq = yEcl * COS_EPS - zEcl * SIN_EPS;
    const zEq = yEcl * SIN_EPS + zEcl * COS_EPS;
    let raRad = Math.atan2(yEq, xEq);
    if (raRad < 0) raRad += TWO_PI;
    const decRad = Math.asin(_clamp(zEq, -1, 1));
    return {
      raRad,
      decRad,
      raDeg: raRad * RAD,
      raHours: (raRad * RAD) / 15.0,
      decDeg: decRad * RAD
    };
  }

  // Constant matrix: Ecliptic-Scene unit vector -> J2000 Equatorial unit vector
  //   xEq = sx
  //   yEq = -SIN_EPS * sy - COS_EPS * sz
  //   zEq =  COS_EPS * sy - SIN_EPS * sz
  const ECL_SCENE_TO_EQ_MAT4 = new THREE.Matrix4().set(
    1,        0,         0, 0,
    0, -SIN_EPS,  -COS_EPS, 0,
    0,  COS_EPS,  -SIN_EPS, 0,
    0,        0,         0, 1
  );

  // Constant matrix: J2000 Equatorial unit vector -> Ecliptic-Scene unit vector
  const EQ_TO_ECL_SCENE_MAT4 = new THREE.Matrix4().set(
    1,        0,        0, 0,
    0, -SIN_EPS,  COS_EPS, 0,
    0, -COS_EPS, -SIN_EPS, 0,
    0,        0,        0, 1
  );

  // Build horizontal Alt/Az transform matrix directly from Ecliptic-Scene -> Local Horizontal
  // (+X = East, +Y = Zenith/Up, -Z = North, +Z = South) for observer latitude & LST (hours).
  const _tmpEqToHoriz = new THREE.Matrix4();
  function buildHorizontalMatrix(latDeg, lstHours, outMat4) {
    const lat = latDeg * DEG;
    const lst = lstHours * 15.0 * DEG;
    const sL = Math.sin(lst), cL = Math.cos(lst);
    const sP = Math.sin(lat), cP = Math.cos(lat);
    _tmpEqToHoriz.set(
      -sL,     cL,     0,  0,
      cP * cL, cP * sL, sP, 0,
      sP * cL, sP * sL, -cP, 0,
      0,       0,       0,  1
    );
    return (outMat4 || new THREE.Matrix4()).multiplyMatrices(_tmpEqToHoriz, ECL_SCENE_TO_EQ_MAT4);
  }

  // Exact IAU/Hipparcos J2000 Equatorial -> Galactic orthonormal basis:
  //   NGP (b=+90°): RA 192.85948°, Dec +27.12825°  (60.19° tilt to Ecliptic!)
  //   GC  (l=0°, b=0°, Sagittarius A*): RA 266.40510°, Dec -28.93617°
  const EQ_TO_GAL_ROWS = [
    [-0.0548755604, -0.8734370902, -0.4838350155], // gX (l=0°, b=0° Sgr A*)
    [ 0.4941094279, -0.4448296300,  0.7469822445], // gY (l=90°, b=0° Cygnus)
    [-0.8676661490, -0.1980763734,  0.4559837762]  // gZ (b=+90° North Galactic Pole)
  ];

  // Compose Ecliptic-Scene -> Galactic 3x3 matrix (row-major -> Three.js Matrix3.set):
  //   M_ecl_to_gal = M_eq_to_gal * M_eclScene_to_eq
  const ECL_TO_GAL_MAT3 = (() => {
    const e2g = EQ_TO_GAL_ROWS;
    const s2e = [
      [1, 0, 0],
      [0, -SIN_EPS, -COS_EPS],
      [0,  COS_EPS, -SIN_EPS]
    ];
    const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        m[r * 3 + c] = e2g[r][0] * s2e[0][c] + e2g[r][1] * s2e[1][c] + e2g[r][2] * s2e[2][c];
      }
    }
    return new THREE.Matrix3().set(
      m[0], m[1], m[2],
      m[3], m[4], m[5],
      m[6], m[7], m[8]
    );
  })();

  // --------------------------------------------------------------------------
  // Realistic Blackbody Star RGB from B-V Color Index (Ballesteros 2012 + Planck)
  // --------------------------------------------------------------------------
  function bvToRgb(bv, out) {
    const x = _clamp(Number.isFinite(bv) ? bv : 0.45, -0.40, 2.15);
    // Ballesteros (2012) effective temperature (K)
    const tK = _clamp(4600.0 * (1.0 / (0.92 * x + 1.7) + 1.0 / (0.92 * x + 0.62)), 1900, 34000);
    const t = tK / 100.0;
    let r, g, b;
    if (t <= 66.0) {
      r = 1.0;
      g = _clamp((99.4708025861 * Math.log(Math.max(t, 1.0)) - 161.1195681661) / 255.0, 0.0, 1.0);
      b = t <= 19.0 ? 0.0 : _clamp((138.5177312231 * Math.log(t - 10.0) - 305.0447927307) / 255.0, 0.0, 1.0);
    } else {
      r = _clamp((329.698727446 * Math.pow(t - 60.0, -0.1332047592)) / 255.0, 0.0, 1.0);
      g = _clamp((288.1221695283 * Math.pow(t - 60.0, -0.0755148492)) / 255.0, 0.0, 1.0);
      b = 1.0;
    }
    // Restrained astrophotography saturation (luminous crisp colors, never cartoon neon)
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = 0.84;
    r = _clamp(lum + (r - lum) * sat, 0.22, 1.0);
    g = _clamp(lum + (g - lum) * sat, 0.22, 1.0);
    b = _clamp(lum + (b - lum) * sat, 0.22, 1.0);
    // Normalize peak channel to 1.0 so apparent magnitude controls flux cleanly
    const pk = Math.max(r, g, b, 0.01);
    const dst = out || [0, 0, 0];
    dst[0] = r / pk;
    dst[1] = g / pk;
    dst[2] = b / pk;
    return dst;
  }

  // --------------------------------------------------------------------------
  // Catalog Access & Exact 88 IAU Constellation Boundary Lookup
  // --------------------------------------------------------------------------
  function _getCatalog() {
    return (typeof window !== 'undefined' && window.TRUE_SKY_CATALOG)
      || (typeof globalThis !== 'undefined' && globalThis.TRUE_SKY_CATALOG)
      || null;
  }

  let _boundsPolys = null;
  let _constList = null;

  function _getConstList() {
    if (_constList) return _constList;
    const cat = _getCatalog();
    _constList = cat ? cat.decodeConstellations() : [];
    return _constList;
  }

  function _getBoundPolys() {
    if (_boundsPolys) return _boundsPolys;
    const cat = _getCatalog();
    _boundsPolys = cat ? cat.decodeBoundaries() : [];
    return _boundsPolys;
  }

  function _ptInBoundRing(raDeg, decDeg, coords) {
    let inside = false;
    const n = coords.length >> 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const x1 = ((coords[j * 2] - raDeg) % 360 + 540) % 360 - 180;
      const x2 = ((coords[i * 2] - raDeg) % 360 + 540) % 360 - 180;
      if (Math.abs(x2 - x1) > 180) continue;
      if ((x1 > 0) !== (x2 > 0)) {
        const y1 = coords[j * 2 + 1];
        const y2 = coords[i * 2 + 1];
        const yCross = y1 + (y2 - y1) * (-x1) / (x2 - x1);
        if (yCross > decDeg) inside = !inside;
      }
    }
    return inside;
  }

  function getConstellationInfoAtRaDec(raDeg, decDeg) {
    const ra = _wrapDeg(Number(raDeg) || 0);
    const dec = _clamp(Number(decDeg) || 0, -90, 90);
    if (dec > 88.5) return { id: 'UMi', name: 'Ursa Minor' };
    if (dec < -88.5) return { id: 'Oct', name: 'Octans' };

    const polys = _getBoundPolys();
    for (let i = 0; i < polys.length; i++) {
      const p = polys[i];
      if (!p.isNP && (dec < p.minDec - 0.5 || dec > p.maxDec + 0.5)) continue;
      let hit = _ptInBoundRing(ra, dec, p.coords);
      if (p.isNP) hit = !hit;
      if (hit) return { id: p.id, name: p.name };
    }

    // Fallback: nearest IAU constellation centroid on the celestial sphere
    const list = _getConstList();
    let best = null, bestDot = -2;
    const raR = ra * DEG, decR = dec * DEG;
    const cd = Math.cos(decR), sd = Math.sin(decR);
    const qx = cd * Math.cos(raR), qy = cd * Math.sin(raR), qz = sd;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const cr = c.raDeg * DEG, cd2 = c.decDeg * DEG, ccd = Math.cos(cd2);
      const dot = qx * (ccd * Math.cos(cr)) + qy * (ccd * Math.sin(cr)) + qz * Math.sin(cd2);
      if (dot > bestDot) { bestDot = dot; best = c; }
    }
    return best ? { id: best.id, name: best.name } : { id: 'Ori', name: 'Orion' };
  }

  function getConstellationAtRaDec(raDeg, decDeg) {
    return getConstellationInfoAtRaDec(raDeg, decDeg).name;
  }

  function getConstellationAtDir(dirEclScene) {
    const eq = eclSceneToRaDec(dirEclScene);
    return getConstellationAtRaDec(eq.raDeg, eq.decDeg);
  }

  // --------------------------------------------------------------------------
  // Shared Observer Parsec State (3D Parallax Across All Scenes)
  // --------------------------------------------------------------------------
  const uObsPc = { value: new THREE.Vector3(0, 0, 0) };
  let _observerStarId = 'sol';
  const _obsListeners = new Set();

  function _notifyObs() {
    for (const fn of _obsListeners) {
      try { fn(uObsPc.value, _observerStarId); } catch {}
    }
  }

  function setObserverParsec(x, y, z, starIdOpt) {
    uObsPc.value.set(Number(x) || 0, Number(y) || 0, Number(z) || 0);
    _observerStarId = starIdOpt || (uObsPc.value.lengthSq() < 1e-6 ? 'sol' : 'custom');
    _notifyObs();
    return getObserverParsec();
  }

  function resetObserverToSol() {
    return setObserverParsec(0, 0, 0, 'sol');
  }

  function getObserverParsec() {
    return {
      x: uObsPc.value.x,
      y: uObsPc.value.y,
      z: uObsPc.value.z,
      distPc: uObsPc.value.length(),
      starId: _observerStarId
    };
  }

  function _resolveHeroKey(starId) {
    const cat = _getCatalog();
    if (!cat || !cat.HERO_STARS) return null;
    const raw = String(starId || '').trim().toLowerCase();
    if (!raw || raw === 'sun') return 'sol';
    if (cat.HERO_STARS[raw]) return raw;
    const aliases = {
      alpha_centauri: 'proxima',
      'alpha centauri': 'proxima',
      proxima_centauri: 'proxima',
      barnard: 'barnards',
      barnards_star: 'barnards',
      sirius_ab: 'sirius',
      epsilon_eridani: 'eps_eri',
      eps_eridani: 'eps_eri',
      'tau ceti': 'tau_ceti',
      '51_pegasi': 'pegasi51',
      pegasi_51: 'pegasi51',
      trappist: 'trappist1',
      trappist_1: 'trappist1',
      k218: 'k2_18',
      hr8799: 'hr_8799',
      kepler_186: 'kepler186',
      lich: 'psr_b1257',
      m45: 'pleiades'
    };
    const mapped = aliases[raw];
    return (mapped && cat.HERO_STARS[mapped]) ? mapped : null;
  }

  function setObserverStar(starId) {
    const key = _resolveHeroKey(starId);
    if (!key || key === 'sol') return resetObserverToSol();
    const cat = _getCatalog();
    const hero = cat.HERO_STARS[key];
    const dir = raDecToEclScene(hero.raDeg * DEG, hero.decDeg * DEG, new THREE.Vector3());
    dir.multiplyScalar(hero.distPc);
    return setObserverParsec(dir.x, dir.y, dir.z, key);
  }

  // Exact JS math mirror of the vertex shader for any star from any observer position!
  function queryStarFromObserver(starIdOrIdx, obsPcOpt) {
    const cat = _getCatalog();
    if (!cat) return null;
    const obs = obsPcOpt
      ? (obsPcOpt.isVector3 ? obsPcOpt : new THREE.Vector3(obsPcOpt.x || 0, obsPcOpt.y || 0, obsPcOpt.z || 0))
      : uObsPc.value;

    let id = null, name = '', raDeg = 0, decDeg = 0, distPc = 0, absMag = 4.83, bv = 0.65;
    if (typeof starIdOrIdx === 'number') {
      const s = cat.decodeStars();
      const idx = _clamp(Math.floor(starIdOrIdx), 0, s.count - 1);
      id = idx === 0 ? 'sol' : String(idx);
      name = cat.STAR_NAMES[idx] || `Star #${idx}`;
      raDeg = s.raRad[idx] * RAD;
      decDeg = s.decRad[idx] * RAD;
      distPc = s.distPc[idx];
      absMag = s.absMag[idx];
      bv = s.bv[idx];
    } else {
      const key = _resolveHeroKey(starIdOrIdx);
      if (key && cat.HERO_STARS[key]) {
        const h = cat.HERO_STARS[key];
        id = key;
        name = h.name;
        raDeg = h.raDeg;
        decDeg = h.decDeg;
        distPc = h.distPc;
        absMag = h.absMag;
        bv = h.bv;
      } else {
        // Search by proper name
        const targetLower = String(starIdOrIdx || '').trim().toLowerCase();
        let foundIdx = -1;
        for (const [k, nm] of Object.entries(cat.STAR_NAMES || {})) {
          if (nm.toLowerCase() === targetLower) { foundIdx = parseInt(k, 10); break; }
        }
        if (foundIdx < 0) return null;
        return queryStarFromObserver(foundIdx, obs);
      }
    }

    const starPc = raDecToEclScene(raDeg * DEG, decDeg * DEG, new THREE.Vector3()).multiplyScalar(distPc);
    const relPc = starPc.sub(obs);
    const dObs = relPc.length();
    const dirEclScene = dObs > 1e-6 ? relPc.clone().multiplyScalar(1 / dObs) : new THREE.Vector3(1, 0, 0);
    const eq = eclSceneToRaDec(dirEclScene);
    const appMag = absMag + 5.0 * Math.log10(Math.max(dObs, 0.01) * 0.1);
    const cInfo = getConstellationInfoAtRaDec(eq.raDeg, eq.decDeg);

    return {
      id,
      name,
      dirEclScene,
      raDeg: eq.raDeg,
      raHours: eq.raHours,
      decDeg: eq.decDeg,
      distPc: dObs,
      absMag,
      appMag,
      bv,
      constellation: cInfo.name,
      constellationId: cInfo.id
    };
  }

  // --------------------------------------------------------------------------
  // Sun Ecliptic & Constellation Projection (live UTC -> Ophiuchus on 2026-12-11!)
  // --------------------------------------------------------------------------
  function _fallbackEarthEclScene(jd) {
    // Accurate J2000 Earth Keplerian elements (JPL Standish 1800-2050)
    const T = (jd - 2451545.0) / 36525.0;
    const L = _wrapDeg(100.46457166 + 35999.37244981 * T);
    const wbar = _wrapDeg(102.93768193 + 0.32327364 * T);
    const e = 0.01671123 - 0.00004392 * T;
    let M = (L - wbar) * DEG;
    M = ((M + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
    let E = M + e * Math.sin(M);
    for (let i = 0; i < 6; i++) {
      const f = E - e * Math.sin(E) - M;
      E -= f / (1 - e * Math.cos(E));
    }
    const v = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E * 0.5), Math.sqrt(1 - e) * Math.cos(E * 0.5));
    const lon = wbar * DEG + v;
    const r = 1.00000261 * (1 - e * Math.cos(E));
    // Unified right-handed Ecliptic-Scene: x = r cos(lon), y = 0, z = -r sin(lon)
    return { x: r * Math.cos(lon), y: 0, z: -r * Math.sin(lon) };
  }

  function projectSunConstellation(utcMsOpt) {
    const clk = typeof window !== 'undefined' ? window.ODYSSEY_CLOCK : null;
    const utcMs = (typeof utcMsOpt === 'number' && Number.isFinite(utcMsOpt))
      ? utcMsOpt
      : (clk && typeof clk.utcMs === 'number' ? clk.utcMs : Date.now());
    const jd = (clk && typeof clk.utcMsToJd === 'function')
      ? clk.utcMsToJd(utcMs)
      : (utcMs / 86400000.0 + 2440587.5);

    let earthVec = null;
    if (clk && typeof clk.solvePlanetState === 'function') {
      try {
        const st = clk.solvePlanetState('earth', jd);
        if (st && st.posEclScene && typeof st.posEclScene.x === 'number') {
          earthVec = st.posEclScene;
        } else if (st && typeof st.x === 'number' && typeof st.z === 'number') {
          earthVec = { x: st.x, y: st.y || 0, z: st.z };
        } else if (st && typeof st.lon === 'number') {
          const lat = st.lat || 0;
          const cl = Math.cos(lat);
          earthVec = { x: Math.cos(st.lon) * cl, y: Math.sin(lat), z: -Math.sin(st.lon) * cl };
        }
      } catch {}
    }
    if (!earthVec) earthVec = _fallbackEarthEclScene(jd);

    // Geocentric Sun direction = -Earth heliocentric vector
    const sunDir = new THREE.Vector3(-earthVec.x, -(earthVec.y || 0), -earthVec.z).normalize();
    // Ecliptic longitude λ from unified Ecliptic-Scene (xEcl = sx, yEcl = -sz)
    const sunLonDeg = _wrapDeg(Math.atan2(-sunDir.z, sunDir.x) * RAD);
    const eq = eclSceneToRaDec(sunDir);
    const cInfo = getConstellationInfoAtRaDec(eq.raDeg, eq.decDeg);

    return {
      utcMs,
      jd,
      sunLonDeg,
      raDeg: eq.raDeg,
      raHours: eq.raHours,
      decDeg: eq.decDeg,
      dirEclScene: sunDir,
      constellation: cInfo.name,
      constellationId: cInfo.id
    };
  }

  // --------------------------------------------------------------------------
  // Shared GPU Star BufferGeometry (built ONCE, shared by Space / Surface / Stargaze)
  // --------------------------------------------------------------------------
  let _sharedStarGeo = null;

  function _getSharedStarGeo() {
    if (_sharedStarGeo) return _sharedStarGeo;
    const cat = _getCatalog();
    if (!cat) return null;
    const s = cat.decodeStars();
    const n = s.count;

    const pos = new Float32Array(n * 3);
    const aDir = new Float32Array(n * 3);
    const aDistPc = new Float32Array(n);
    const aAbsMag = new Float32Array(n);
    const aColor = new Float32Array(n * 3);
    const aPhase = new Float32Array(n);

    const tmpV = new THREE.Vector3();
    const tmpRgb = [1, 1, 1];
    const DEFAULT_BOUNDS_R = 112000;

    // Deterministic phase hash (no Math.random drift)
    let seed = 20261211;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    for (let i = 0; i < n; i++) {
      raDecToEclScene(s.raRad[i], s.decRad[i], tmpV).normalize();
      aDir[i * 3]     = tmpV.x;
      aDir[i * 3 + 1] = tmpV.y;
      aDir[i * 3 + 2] = tmpV.z;
      pos[i * 3]      = tmpV.x * DEFAULT_BOUNDS_R;
      pos[i * 3 + 1]  = tmpV.y * DEFAULT_BOUNDS_R;
      pos[i * 3 + 2]  = tmpV.z * DEFAULT_BOUNDS_R;

      aDistPc[i] = s.distPc[i];
      aAbsMag[i] = s.absMag[i];
      bvToRgb(s.bv[i], tmpRgb);
      aColor[i * 3]     = tmpRgb[0];
      aColor[i * 3 + 1] = tmpRgb[1];
      aColor[i * 3 + 2] = tmpRgb[2];
      aPhase[i] = rnd() * 62.8318;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aDir', new THREE.Float32BufferAttribute(aDir, 3));
    geo.setAttribute('aDistPc', new THREE.Float32BufferAttribute(aDistPc, 1));
    geo.setAttribute('aAbsMag', new THREE.Float32BufferAttribute(aAbsMag, 1));
    geo.setAttribute('aColor', new THREE.Float32BufferAttribute(aColor, 3));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(aPhase, 1));
    _safeMarkShared(geo);
    _sharedStarGeo = geo;
    return _sharedStarGeo;
  }

  function createSharedStarPoints(opts) {
    const cfg = opts || {};
    const radius = typeof cfg.radius === 'number' ? cfg.radius : 112000;
    const sceneMode = cfg.scene || 'space'; // 'space' | 'surface' | 'stargaze'
    const sizeScale = typeof cfg.sizeScale === 'number' ? cfg.sizeScale : 1.0;
    const geo = _getSharedStarGeo();
    if (!geo) return null;

    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio)
      ? Math.min(window.devicePixelRatio, 2)
      : 1;
    const isHorizonScene = sceneMode === 'surface' || sceneMode === 'stargaze';
    const isStargaze = sceneMode === 'stargaze';
    const uTimeRef = isStargaze ? { value: 0 } : _getGlobalTimeUniform();
    const uExpRef = (typeof window !== 'undefined' && window.GLOBAL_EXPOSURE)
      ? window.GLOBAL_EXPOSURE
      : { value: 1.0 };

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uObsPc: uObsPc, // shared across ALL starfield instances!
        uRadius: { value: radius },
        uTime: uTimeRef,
        uDpr: { value: dpr },
        uPixelRatio: { value: dpr },
        uSizeScale: { value: sizeScale },
        uStarBright: { value: typeof cfg.brightness === 'number' ? cfg.brightness : 1.0 },
        uTwinkle: { value: isStargaze ? 1.35 : (sceneMode === 'surface' ? 0.65 : 0.45) },
        uOpacity: { value: typeof cfg.opacity === 'number' ? cfg.opacity : 1.0 },
        uExposure: uExpRef,
        uBortle: { value: typeof cfg.bortle === 'number' ? cfg.bortle : 1.0 },
        uZoomBoost: { value: 1.0 },
        uHorizonFade: { value: isHorizonScene ? 1.0 : 0.0 }
      },
      vertexShader: `
        attribute vec3 aDir;
        attribute float aDistPc;
        attribute float aAbsMag;
        attribute vec3 aColor;
        attribute float aPhase;

        uniform vec3 uObsPc;
        uniform float uRadius;
        uniform float uTime;
        uniform float uDpr;
        uniform float uPixelRatio;
        uniform float uSizeScale;
        uniform float uStarBright;
        uniform float uTwinkle;
        uniform float uOpacity;
        uniform float uExposure;
        uniform float uBortle;
        uniform float uZoomBoost;
        uniform float uHorizonFade;

        varying vec3 vCol;
        varying float vAlpha;
        varying float vHero;

        void main() {
          vec3 starPc = aDir * aDistPc;
          vec3 relPc = starPc - uObsPc;
          float dObs = length(relPc);

          // Hide Sol when observer is inside Sol System (< 0.05 pc); show Sol as a bright
          // mag +0.46 star in Cassiopeia when visiting Alpha Centauri (1.339 pc)!
          float isSol = step(aDistPc, 0.001);
          float solVis = smoothstep(0.05, 0.25, length(uObsPc));
          // Also hide any host star the observer is currently sitting directly on (< 0.04 pc)
          float hostVis = smoothstep(0.03, 0.15, dObs);
          float vis = mix(hostVis, solVis, isSol);

          vec3 dir = relPc / max(dObs, 1e-5);
          float appMag = aAbsMag + 5.0 * log(max(dObs, 0.01) * 0.1) / 2.3025851;

          // Limiting magnitude responds cleanly to Bortle skyglow & binocular/telescope zoom
          float poll = clamp((uBortle - 1.0) / 8.0, 0.0, 1.0);
          float zoomMagGain = 1.65 * log2(max(uZoomBoost, 1.0));
          float magLim = mix(6.60, 2.35, poll) + zoomMagGain;
          float magVis = smoothstep(magLim + 0.55, magLim - 0.55, appMag);

          // World-space direction for horizon fade & low-elevation atmospheric scintillation
          vec3 worldDir = normalize((modelMatrix * vec4(dir, 0.0)).xyz);
          float horizVis = mix(1.0, smoothstep(-0.015, 0.11, worldDir.y), uHorizonFade);

          // Subtle twinkling in vacuum, stronger chromatic scintillation near Earth horizon
          float lowScint = mix(1.0, 1.0 + 1.8 * pow(max(0.0, 1.0 - max(worldDir.y, 0.0) * 2.4), 2.0), uHorizonFade);
          float twSpeed = 1.15 + fract(aPhase) * 2.1;
          float twWave = sin(uTime * twSpeed + aPhase * 7.3) * cos(uTime * twSpeed * 0.61 + aPhase * 3.1);
          float twAmp = clamp(0.11 * uTwinkle * lowScint, 0.0, 0.34);
          float tw = clamp((1.0 - twAmp * 0.45) + twAmp * twWave, 0.35, 1.32);

          // Physical flux -> perceptual astrophotograph luminosity & pinpoint size
          float flux = pow(2.5118864, clamp(2.2 - appMag, -6.5, 4.4));
          float lum = clamp(pow(flux, 0.27) * 0.56, 0.10, 1.48);
          float baseSz = clamp(
            1.15 + max(0.0, 6.2 - appMag) * 0.54 + smoothstep(1.8, -1.5, appMag) * 2.35,
            1.12,
            8.2
          );
          float dpr = max(uDpr, uPixelRatio);
          float zoomSz = 1.0 + 0.22 * min(log2(max(uZoomBoost, 1.0)), 2.5);
          float ptSz = clamp(baseSz * dpr * uSizeScale * zoomSz * (0.94 + 0.08 * tw), 1.0, 16.0);

          vHero = smoothstep(1.55, -0.45, appMag);
          float expGain = clamp(pow(max(uExposure, 0.15), 0.55), 0.35, 1.85);
          vCol = aColor * lum * tw * uStarBright * expGain;
          vAlpha = vis * magVis * horizVis * uOpacity;

          vec3 skyPos = dir * uRadius;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(skyPos, 1.0);
          gl_PointSize = vAlpha > 0.004 ? ptSz : 0.0;
        }
      `,
      fragmentShader: `
        varying vec3 vCol;
        varying float vAlpha;
        varying float vHero;

        void main() {
          if (vAlpha < 0.004) discard;
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d);
          if (r2 > 0.25) discard;
          float r = sqrt(r2);

          // Crisp astrophotography optical PSF: tight pinpoint core + gentle halo + delicate spikes on mag < 1.5
          float core = exp(-r2 * 56.0);
          float halo = exp(-r * 8.2) * 0.28;
          float spike = (
            exp(-abs(d.x) * 40.0) * exp(-abs(d.y) * 6.8) +
            exp(-abs(d.y) * 40.0) * exp(-abs(d.x) * 6.8)
          ) * vHero * 0.38;

          float psf = core + halo + spike;
          if (psf < 0.01) discard;

          float peak = max(vCol.r, max(vCol.g, vCol.b));
          vec3 hotCore = mix(vCol, vec3(1.0, 0.99, 0.97) * peak, 0.30 + 0.28 * vHero);
          vec3 col = hotCore * core + vCol * (halo * 1.10 + spike) + vec3(1.0, 0.99, 0.97) * core * core * vHero * 0.28;
          float a = clamp(psf * vAlpha, 0.0, 1.0);
          gl_FragColor = vec4(col * vAlpha, a);
        }
      `
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = isHorizonScene ? -9 : -10;
    pts.userData.trueSkyStars = true;
    pts.userData.sceneMode = sceneMode;
    return pts;
  }

  // --------------------------------------------------------------------------
  // Baked 512x256 Galactic Milky Way DataTexture (computed ONCE at boot in ~6 ms)
  // --------------------------------------------------------------------------
  let _sharedMwTex = null;
  let _sharedMwGeo = null;

  function _hash3(x, y, z) {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function _noise3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);
    const n000 = _hash3(ix, iy, iz), n100 = _hash3(ix + 1, iy, iz);
    const n010 = _hash3(ix, iy + 1, iz), n110 = _hash3(ix + 1, iy + 1, iz);
    const n001 = _hash3(ix, iy, iz + 1), n101 = _hash3(ix + 1, iy, iz + 1);
    const n011 = _hash3(ix, iy + 1, iz + 1), n111 = _hash3(ix + 1, iy + 1, iz + 1);
    const a = (n000 + (n100 - n000) * fx) * (1 - fy) + (n010 + (n110 - n010) * fx) * fy;
    const b = (n001 + (n101 - n001) * fx) * (1 - fy) + (n011 + (n111 - n011) * fx) * fy;
    return a + (b - a) * fz;
  }
  function _fbm3(x, y, z) {
    return 0.54 * _noise3(x, y, z)
         + 0.28 * _noise3(x * 2.13 + 3.1, y * 2.13 - 1.7, z * 2.13 + 2.4)
         + 0.18 * _noise3(x * 4.41 - 2.3, y * 4.41 + 4.2, z * 4.41 - 1.9);
  }

  function _getSharedMilkyWayTex() {
    if (_sharedMwTex) return _sharedMwTex;
    const cat = _getCatalog();
    const grid = cat ? cat.decodeMilkyWayGrid() : null;

    const W = 512, H = 256;
    const rgba = new Uint8Array(W * H * 4);

    function sampleContour(lDeg, bDeg) {
      if (!grid || bDeg < grid.bMin || bDeg > grid.bMax) return 0;
      const fx = ((_wrapDeg(lDeg) / 360.0) * grid.w);
      const fy = ((bDeg - grid.bMin) / (grid.bMax - grid.bMin)) * (grid.h - 1);
      const x0 = Math.floor(fx) % grid.w;
      const x1 = (x0 + 1) % grid.w;
      const y0 = _clamp(Math.floor(fy), 0, grid.h - 1);
      const y1 = _clamp(y0 + 1, 0, grid.h - 1);
      const tx = fx - Math.floor(fx);
      const ty = fy - Math.floor(fy);
      const a = grid.data[y0 * grid.w + x0] * (1 - tx) + grid.data[y0 * grid.w + x1] * tx;
      const b = grid.data[y1 * grid.w + x0] * (1 - tx) + grid.data[y1 * grid.w + x1] * tx;
      return a + (b - a) * ty;
    }

    for (let y = 0; y < H; y++) {
      const v = (y + 0.5) / H;
      const bDeg = (v - 0.5) * 180.0;
      const bRad = bDeg * DEG;
      const cosB = Math.cos(bRad), sinB = Math.sin(bRad);
      const absB = Math.abs(bDeg);
      const latBand = Math.exp(-(bDeg * bDeg) / 290.0);
      const coreBand = Math.exp(-(bDeg * bDeg) / 85.0);

      for (let x = 0; x < W; x++) {
        const u = (x + 0.5) / W;
        const lDeg = u * 360.0;
        const lRad = lDeg * DEG;
        const gx = cosB * Math.cos(lRad);
        const gy = cosB * Math.sin(lRad);
        const gz = sinB;

        // Real ESO/d3-celestial Milky Way contour brightness (includes Great Rift dark lanes!)
        const contour = sampleContour(lDeg, bDeg);

        // Seamless 3D unit-sphere fbm detail (zero longitudinal seam at l=0°/360°!)
        const n1 = _fbm3(gx * 5.2, gy * 5.2, gz * 5.2);
        const n2 = _fbm3(gx * 13.5 + 4.1, gy * 13.5 - 2.7, gz * 13.5 + 1.9);

        // Distance from Galactic Center (Sagittarius A* at l=0°, b=0°)
        const dLonGC = ((lDeg + 180) % 360) - 180;
        const gcProx = Math.exp(-(dLonGC * dLonGC) / 1450.0) * Math.exp(-(bDeg * bDeg) / 170.0);

        // Subtle Cygnus Star Cloud (l ~ 76°) & Carina-Vela glow (l ~ 287°)
        const dCyg = ((lDeg - 76 + 540) % 360) - 180;
        const cygBoost = Math.exp(-(dCyg * dCyg) / 480.0) * coreBand * 0.35;
        const dCar = ((lDeg - 287 + 540) % 360) - 180;
        const carBoost = Math.exp(-(dCar * dCar) / 520.0) * coreBand * 0.32;

        // Large & Small Magellanic Clouds at their true Galactic coordinates!
        const dLmcL = ((lDeg - 280.5 + 540) % 360) - 180;
        const dLmcB = bDeg - (-32.9);
        const lmc = Math.exp(-(dLmcL * dLmcL * 0.08 + dLmcB * dLmcB * 0.14)) * (0.55 + 0.45 * n2);
        const dSmcL = ((lDeg - 302.8 + 540) % 360) - 180;
        const dSmcB = bDeg - (-44.3);
        const smc = Math.exp(-(dSmcL * dSmcL * 0.16 + dSmcB * dSmcB * 0.24)) * (0.55 + 0.45 * n2);

        // Dark dust absorption lanes inside the real contour rift & galactic equator
        const riftMask = Math.exp(-(bDeg * bDeg) / 14.0) * (0.35 + 0.65 * Math.max(0, 1.0 - contour * 1.4));
        const dustAbs = 1.0 - _clamp(riftMask * Math.max(0, n2 - 0.38) * 1.15, 0.0, 0.68);

        // Soft outer galactic halo blended seamlessly with the real contours
        const cloud = (contour * (0.72 + 0.52 * n1) + latBand * 0.16 * n1 + cygBoost + carBoost) * dustAbs;
        const warmCore = (gcProx * (0.55 + 0.85 * contour + 0.35 * n1)) * (0.45 + 0.55 * dustAbs);

        // Delicate high-latitude faint deep-space cosmic veil (so polar sky isn't flat black)
        const hiVeil = (1.0 - latBand * 0.6) * Math.max(0, n1 - 0.44) * 0.045;

        // Restrained deep-space astrophotography palette (rich obsidian void + silver-indigo arms + warm gold Sgr A* bulge)
        let r = 0.008 + hiVeil * 0.55 + cloud * 0.115 + warmCore * 0.255 + (lmc * 0.11 + smc * 0.075);
        let g = 0.012 + hiVeil * 0.80 + cloud * 0.145 + warmCore * 0.205 + (lmc * 0.13 + smc * 0.090);
        let b = 0.024 + hiVeil * 1.25 + cloud * 0.225 + warmCore * 0.155 + (lmc * 0.18 + smc * 0.125);

        // Faint dusty violet-rose emission hint near Carina & Sagittarius H-II clouds
        const hii = (carBoost + gcProx * 0.5) * Math.max(0, n2 - 0.50) * 0.22;
        r += hii * 0.95;
        g += hii * 0.32;
        b += hii * 0.55;

        // Gentle alpha = structural luminance (used when blended additively over surface skies)
        const lumA = _clamp((cloud * 0.92 + warmCore * 0.85 + lmc * 0.55 + smc * 0.38) * (absB < 58 ? 1.0 : 0.35), 0.0, 1.0);

        const idx = (y * W + x) * 4;
        rgba[idx]     = _clamp(Math.round(r * 255), 0, 255);
        rgba[idx + 1] = _clamp(Math.round(g * 255), 0, 255);
        rgba[idx + 2] = _clamp(Math.round(b * 255), 0, 255);
        rgba[idx + 3] = _clamp(Math.round(lumA * 255), 0, 255);
      }
    }

    const tex = new THREE.DataTexture(rgba, W, H, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _safeMarkShared(tex);
    _sharedMwTex = tex;
    return _sharedMwTex;
  }

  function createSharedMilkyWayDome(opts) {
    const cfg = opts || {};
    const radius = typeof cfg.radius === 'number' ? cfg.radius : 118000;
    const additive = !!cfg.additive;
    const horizonFade = !!cfg.horizonFade;

    if (!_sharedMwGeo) {
      _sharedMwGeo = _safeMarkShared(new THREE.SphereGeometry(1, 48, 28));
    }
    const mwTex = _getSharedMilkyWayTex();
    const uExpRef = (typeof window !== 'undefined' && window.GLOBAL_EXPOSURE)
      ? window.GLOBAL_EXPOSURE
      : { value: 1.0 };

    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: additive,
      depthWrite: false,
      depthTest: additive,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: false,
      uniforms: {
        uMwMap: { value: mwTex },
        uEclToGal: { value: ECL_TO_GAL_MAT3 },
        uNebulaGain: { value: typeof cfg.gain === 'number' ? cfg.gain : 1.0 },
        uOpacity: { value: typeof cfg.opacity === 'number' ? cfg.opacity : 1.0 },
        uExposure: uExpRef,
        uHorizonFade: { value: horizonFade ? 1.0 : 0.0 },
        uAdditive: { value: additive ? 1.0 : 0.0 }
      },
      vertexShader: `
        varying vec3 vLocalDir;
        varying vec3 vWorldDir;
        void main() {
          vLocalDir = normalize(position);
          vWorldDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMwMap;
        uniform mat3 uEclToGal;
        uniform float uNebulaGain;
        uniform float uOpacity;
        uniform float uExposure;
        uniform float uHorizonFade;
        uniform float uAdditive;
        varying vec3 vLocalDir;
        varying vec3 vWorldDir;

        void main() {
          vec3 g = normalize(uEclToGal * normalize(vLocalDir));
          float u = fract(atan(g.y, g.x) * 0.15915494309189535);
          float v = clamp(asin(clamp(g.z, -1.0, 1.0)) * 0.3183098861837907 + 0.5, 0.002, 0.998);
          vec4 sampleMw = texture2D(uMwMap, vec2(u, v));

          float horiz = mix(1.0, smoothstep(-0.02, 0.15, vWorldDir.y), uHorizonFade);
          float expGain = clamp(pow(max(uExposure, 0.15), 0.5), 0.35, 1.65);

          if (uAdditive > 0.5) {
            float a = sampleMw.a * uNebulaGain * uOpacity * horiz * expGain;
            if (a < 0.002) discard;
            vec3 glow = max(sampleMw.rgb - vec3(0.008, 0.012, 0.024), vec3(0.0)) * 1.45 * uNebulaGain * uOpacity * horiz * expGain;
            gl_FragColor = vec4(glow, clamp(a, 0.0, 1.0));
          } else {
            vec3 voidBase = vec3(0.007, 0.011, 0.022);
            vec3 neb = max(sampleMw.rgb - voidBase, vec3(0.0));
            vec3 col = voidBase + neb * uNebulaGain * expGain;
            gl_FragColor = vec4(col * uOpacity, 1.0);
          }
        }
      `
    });

    const mesh = new THREE.Mesh(_sharedMwGeo, mat);
    mesh.scale.setScalar(radius);
    mesh.frustumCulled = false;
    mesh.renderOrder = additive ? -8 : -12;
    mesh.userData.nebulaMat = mat;
    mesh.userData.trueSkyMilkyWay = true;
    return mesh;
  }

  // --------------------------------------------------------------------------
  // Two-Finger Sky Rest Constellation Peek Gesture (iPad-native, zero HUD bloat)
  // Rest two fingers still (< 14 px) on the sky for >= 0.55 s -> softly fades in
  // constellation lines; lifting either finger or pinching fades them cleanly back.
  // --------------------------------------------------------------------------
  function bindTwoFingerSkyPeek(domEl, opts) {
    if (!domEl || typeof domEl.addEventListener !== 'function') return () => {};
    const cfg = opts || {};
    const maxMovePx = typeof cfg.maxMovePx === 'number' ? cfg.maxMovePx : 14;
    const holdMs = typeof cfg.holdMs === 'number' ? cfg.holdMs : 550;
    const onOpacity = typeof cfg.onOpacity === 'function' ? cfg.onOpacity : null;
    const isPermanentOn = typeof cfg.isPermanentOn === 'function' ? cfg.isPermanentOn : () => false;

    const touches = new Map();
    let timerId = 0;
    let peeking = false;
    let curAlpha = 0;
    let targetAlpha = 0;
    let rafId = 0;
    let lastMs = 0;

    function _stepAlpha(now) {
      const dt = lastMs ? Math.min(0.05, (now - lastMs) * 0.001) : 0.016;
      lastMs = now;
      const rate = targetAlpha > curAlpha ? 4.8 : 6.5;
      curAlpha += (targetAlpha - curAlpha) * (1 - Math.exp(-rate * dt));
      if (Math.abs(curAlpha - targetAlpha) < 0.005) curAlpha = targetAlpha;
      if (onOpacity) onOpacity(curAlpha, peeking || curAlpha > 0.005);
      if (Math.abs(curAlpha - targetAlpha) >= 0.005) {
        rafId = requestAnimationFrame(_stepAlpha);
      } else {
        rafId = 0;
        lastMs = 0;
      }
    }

    function _setTarget(val) {
      targetAlpha = val;
      if (!rafId && typeof requestAnimationFrame === 'function') {
        lastMs = 0;
        rafId = requestAnimationFrame(_stepAlpha);
      } else if (typeof requestAnimationFrame !== 'function') {
        curAlpha = val;
        if (onOpacity) onOpacity(curAlpha, peeking || curAlpha > 0.005);
      }
    }

    function _cancelHold() {
      if (timerId) { clearTimeout(timerId); timerId = 0; }
      if (peeking) {
        peeking = false;
        _setTarget(0);
      }
    }

    function onDown(e) {
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
      touches.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY });
      if (touches.size === 2 && !isPermanentOn()) {
        if (timerId) clearTimeout(timerId);
        timerId = setTimeout(() => {
          timerId = 0;
          if (touches.size !== 2 || isPermanentOn()) return;
          for (const p of touches.values()) {
            if (Math.hypot(p.x - p.x0, p.y - p.y0) >= maxMovePx) return;
          }
          peeking = true;
          _setTarget(1.0);
        }, holdMs);
      } else if (touches.size > 2) {
        _cancelHold();
      }
    }

    function onMove(e) {
      const p = touches.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (Math.hypot(p.x - p.x0, p.y - p.y0) >= maxMovePx) {
        _cancelHold();
      }
    }

    function onUp(e) {
      if (!touches.has(e.pointerId)) return;
      touches.delete(e.pointerId);
      if (touches.size < 2) _cancelHold();
    }

    domEl.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });

    return function unbind() {
      _cancelHold();
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      domEl.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }

  // --------------------------------------------------------------------------
  // Public window.TRUE_SKY API
  // --------------------------------------------------------------------------
  const cat = _getCatalog();
  const TRUE_SKY = {
    version: '14.0',
    OBLIQ_RAD,
    ECL_SCENE_TO_EQ_MAT4,
    EQ_TO_ECL_SCENE_MAT4,
    ECL_TO_GAL_MAT3,
    uObsPc,
    get starCount() { return (_getCatalog() || {}).starCount || 0; },
    get constellationCount() { return (_getCatalog() || {}).constellationCount || 0; },
    get HERO_STARS() { return (_getCatalog() || {}).HERO_STARS || {}; },
    get STAR_NAMES() { return (_getCatalog() || {}).STAR_NAMES || {}; },
    get constellations() { return _getConstList(); },

    raDecToEclScene,
    eclSceneToRaDec,
    buildHorizontalMatrix,
    bvToRgb,

    createSharedStarPoints,
    createSharedMilkyWayDome,

    setObserverParsec,
    setObserverStar,
    resetObserverToSol,
    getObserverParsec,
    onObserverChange(fn) {
      if (typeof fn === 'function') _obsListeners.add(fn);
      return () => _obsListeners.delete(fn);
    },

    queryStarFromObserver,
    getConstellationAtRaDec,
    getConstellationInfoAtRaDec,
    getConstellationAtDir,
    projectSunConstellation,
    bindTwoFingerSkyPeek
  };

  if (typeof window !== 'undefined') window.TRUE_SKY = TRUE_SKY;
  if (typeof globalThis !== 'undefined') globalThis.TRUE_SKY = TRUE_SKY;
})();
