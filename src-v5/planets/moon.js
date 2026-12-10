// ============================================================================
// planets/moon.js — Earth's Moon (Luna) Rich Surface Module
// Authentic Apollo 11/15/17 & LRO lunar geology and human-exploration landmarks:
//  - Sinuous Hadley-style volcanic lunar rille with stratified rim outcrops
//  - Crisp fresh micro-craters with bright powdery ejecta lips & orange glass
//  - Stark high-contrast highland anorthosite & dark vesicular mare basalt field
//  - Shimmering micrometeorite impact glass beads catching vacuum sunlight
//  - Detailed Apollo Lunar Roving Vehicle (LRV) with wire-mesh wheels, umbrella
//    S-band dish aimed directly at Earthrise, tire tracks & astronaut bootprints
//  - Interactive Apollo 15 Galileo Hammer & Falcon Feather 1/6g Vacuum Drop
//  - Interactive ALSEP Active Seismic Mortar & Moonquake Thumper (30 m wave)
//  - Interactive Artemis South-Pole VSAT Solar Tower & Ice Core Drill Rig
// ============================================================================

(function () {
  if (typeof registerPlanetModule !== 'function') return;

  const LUNAR_G = 1.62; // True 1/6g lunar surface gravity (m/s^2)

  // Key site coordinates (verified clear of landing pad (0,13), ship (11,15),
  // base (-12,12), Retroreflector (-7.8,3.8), Tranquility (-24,-20),
  // existing ALSEP (-15.5,-12.5), Tycho (4,-40), and South Pole ice floor (34,-12))
  const LRV_POS = { x: -18.6, z: -2.8, rotY: 0.72 };
  const THUMPER_POS = { x: -16.0, z: -2.0 };
  const GALILEO_POS = { x: 15.0, z: 0.0, rotY: -0.52 };
  const ARTEMIS_POS = { x: 24.0, z: -14.0 };

  // 14 deterministic fresh micro-craters (r = 2.5-4.4 m) sculpted into terrain
  // and ringed with bright powdery ejecta lips & angular rim cobbles.
  // Crater index 5 is an Apollo 17 Shorty-Crater homage with pyroclastic orange glass.
  const MICRO_CRATERS = [
    { x:   4.5, z:  -3.2, r: 2.8, d: 0.62, pyro: false },
    { x:  -2.0, z:  -4.2, r: 2.5, d: 0.56, pyro: false },
    { x:  23.5, z:   4.5, r: 3.8, d: 0.84, pyro: false },
    { x: -29.0, z:   4.0, r: 4.2, d: 0.92, pyro: false },
    { x: -31.5, z:  -3.5, r: 2.9, d: 0.64, pyro: false },
    { x:  -7.5, z: -19.5, r: 2.7, d: 0.60, pyro: true  },
    { x:  19.5, z: -24.5, r: 3.5, d: 0.78, pyro: false },
    { x: -26.0, z:  17.0, r: 4.4, d: 0.96, pyro: false },
    { x:  27.5, z:  16.5, r: 3.9, d: 0.86, pyro: false },
    { x:   1.0, z:  32.0, r: 4.1, d: 0.90, pyro: false },
    { x: -16.0, z:  29.5, r: 3.3, d: 0.72, pyro: false },
    { x:  17.0, z:  28.5, r: 2.8, d: 0.62, pyro: false },
    { x: -42.0, z: -21.0, r: 4.3, d: 0.94, pyro: false },
    { x:  44.0, z:   4.0, r: 3.7, d: 0.80, pyro: false }
  ];

  // Inline math helpers (zero allocation, safe inside heightOffset)
  function _clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function _smooth(e0, e1, x) {
    const t = _clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function _lerp(a, b, t) { return a + (b - a) * t; }

  // Hadley-style sinuous lunar rille centerline meandering across mid-field (z ~ -14.5..-7.5)
  function _rilleCenterZ(x) {
    return -11.2 - 3.2 * Math.sin((x + 6.0) * 0.11) + 1.1 * Math.sin(x * 0.23);
  }
  function _rilleHalfWidth(x) {
    return 2.95 + 0.35 * Math.sin(x * 0.27);
  }
  function _rilleEndMask(x) {
    return _smooth(-52, -40, x) * (1 - _smooth(9, 16.5, x));
  }

  // Smooth mask keeping key landmarks & interactive pads cleanly level
  function _flatPadMask(x, z, cx, cz, innerR, outerR) {
    const d = Math.hypot(x - cx, z - cz);
    return _smooth(innerR, outerR, d);
  }

  // Lazy cache for module-level shared geometries (marked shared so worldGroup never disposes them)
  let _SHARED = null;
  function _getSharedGeos(helpers) {
    if (_SHARED) return _SHARED;

    // 1. Sharp angular highland anorthosite boulder geometry
    const anorthGeo = new THREE.DodecahedronGeometry(1, 0);
    const aPos = anorthGeo.attributes.position;
    for (let i = 0; i < aPos.count; i++) {
      const vx = aPos.getX(i), vy = aPos.getY(i), vz = aPos.getZ(i);
      const facet = 0.82 + 0.34 * Math.abs(Math.sin(vx * 3.7 + vy * 2.3 - vz * 4.1));
      const shelf = vy > 0.15 ? 0.86 : 1.06;
      aPos.setXYZ(i, vx * facet * 1.08, vy * facet * shelf, vz * facet * 0.94);
    }
    anorthGeo.computeVertexNormals();

    // 2. Dark fractured vesicular mare basalt boulder geometry
    const basaltGeo = new THREE.DodecahedronGeometry(1, 0);
    const bPos = basaltGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const vx = bPos.getX(i), vy = bPos.getY(i), vz = bPos.getZ(i);
      const jag = 0.78 + 0.38 * Math.abs(Math.cos(vx * 4.9 - vz * 3.1 + vy * 1.7));
      bPos.setXYZ(i, vx * jag * 1.16, vy * jag * 0.72, vz * jag * 1.02);
    }
    basaltGeo.computeVertexNormals();

    // 3. Stratified Hadley Rille rim bedrock outcrop slab
    const outcropGeo = new THREE.BoxGeometry(1.85, 0.44, 0.92, 3, 2, 2);
    const oPos = outcropGeo.attributes.position;
    for (let i = 0; i < oPos.count; i++) {
      const vx = oPos.getX(i), vy = oPos.getY(i), vz = oPos.getZ(i);
      const step = Math.sin(vx * 2.4 + vz * 3.1) * 0.11;
      const ledge = vy > 0 ? 1.08 : 0.90;
      oPos.setXYZ(i, vx + step * 0.6, vy + Math.cos(vx * 3.8) * 0.04, vz * ledge + step);
    }
    outcropGeo.computeVertexNormals();

    // 4. Parabolic umbrella S-band dish for the Apollo LRV (LatheGeometry from Vector3 profile)
    const dishPts = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const r = 0.035 + u * 0.62;
      const y = 0.24 * u * u;
      dishPts.push(new THREE.Vector3(r, y, 0));
    }
    const umbrellaDish = new THREE.LatheGeometry(dishPts, 16);

    // 5. LRV open-spoke wire-mesh wheel & fender primitives
    const wheelMeshBand = new THREE.CylinderGeometry(0.45, 0.45, 0.26, 20, 1, true);
    wheelMeshBand.rotateZ(Math.PI * 0.5);
    const wheelLipRing = new THREE.TorusGeometry(0.45, 0.020, 8, 24);
    wheelLipRing.rotateY(Math.PI * 0.5);
    const wheelInnerRing = new THREE.TorusGeometry(0.28, 0.030, 8, 20);
    wheelInnerRing.rotateY(Math.PI * 0.5);
    const wheelHub = new THREE.CylinderGeometry(0.11, 0.11, 0.25, 14);
    wheelHub.rotateZ(Math.PI * 0.5);
    const fenderArc = new THREE.CylinderGeometry(0.52, 0.52, 0.30, 12, 1, true, -0.75, 1.50);
    fenderArc.rotateZ(Math.PI * 0.5);

    // 6. Flat ground decal quads & micro-crater ejecta / dust rings
    const trackQuad = new THREE.PlaneGeometry(0.30, 0.72);
    trackQuad.rotateX(-Math.PI * 0.5);
    const bootQuad = new THREE.PlaneGeometry(0.22, 0.38);
    bootQuad.rotateX(-Math.PI * 0.5);
    const ejectaRing = new THREE.RingGeometry(0.68, 1.62, 28, 1);
    ejectaRing.rotateX(-Math.PI * 0.5);
    const dustPuffRing = new THREE.RingGeometry(0.18, 1.0, 28, 1);
    dustPuffRing.rotateX(-Math.PI * 0.5);

    _SHARED = {
      anorthGeo,
      basaltGeo,
      outcropGeo,
      umbrellaDish,
      wheelMeshBand,
      wheelLipRing,
      wheelInnerRing,
      wheelHub,
      fenderArc,
      trackQuad,
      bootQuad,
      ejectaRing,
      dustPuffRing
    };
    const mark = helpers?.markShared || (typeof markShared === 'function' ? markShared : null);
    if (mark) mark(...Object.values(_SHARED));
    return _SHARED;
  }

  // Helper to check if (x, z) is clear for boulders/props (strictly protects all Moon sites)
  function _isMoonSceneryClear(x, z, helpers, extraPad = 4.5) {
    if (!helpers.isClear(x, z, extraPad)) return false;
    // Protect Apollo LRV Park, existing ALSEP station, and landmark interiors
    if (Math.hypot(x - LRV_POS.x, z - LRV_POS.z) < 5.4) return false;
    if (Math.hypot(x - THUMPER_POS.x, z - THUMPER_POS.z) < 5.0) return false;
    if (Math.hypot(x - GALILEO_POS.x, z - GALILEO_POS.z) < 5.5) return false;
    if (Math.hypot(x - ARTEMIS_POS.x, z - ARTEMIS_POS.z) < 5.2) return false;
    if (Math.hypot(x - (-15.5), z - (-12.5)) < 4.8) return false;
    if (Math.hypot(x - (-24), z - (-20)) < 11.2) return false;
    if (Math.hypot(x - 4, z - (-40)) < 18.5) return false;
    if (Math.hypot(x - 34, z - (-12)) < 11.5) return false;
    // Keep Hadley Rille walkable floor clear of random boulders
    if (_rilleEndMask(x) > 0.15 && Math.abs(z - _rilleCenterZ(x)) < _rilleHalfWidth(x) * 0.95) return false;
    return true;
  }

  // ==========================================================================
  // Procedural Canvas Textures (per-visit, auto-disposed by worldGroup)
  // ==========================================================================
  function _makeWheelMeshTex(helpers) {
    return helpers.makeCanvasTex(256, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // Translucent metallic shadow base for woven piano-wire look
      ctx.fillStyle = 'rgba(28, 30, 36, 0.56)';
      ctx.fillRect(0, 0, w, h);
      // Woven diagonal zinc-coated steel wire mesh
      ctx.strokeStyle = 'rgba(218, 206, 174, 0.86)';
      ctx.lineWidth = 1.6;
      for (let x = -h; x < w + h; x += 8) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + h, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + h, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      // Riveted titanium chevron V-treads across the middle 50% of tire width
      ctx.strokeStyle = '#eef4ff';
      ctx.lineWidth = 4.2;
      for (let x = 8; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x - 6, 12);
        ctx.lineTo(x + 8, h * 0.5);
        ctx.lineTo(x - 6, h - 12);
        ctx.stroke();
      }
      // Rim border bands
      ctx.fillStyle = '#c9b47a';
      ctx.fillRect(0, 0, w, 4);
      ctx.fillRect(0, h - 4, w, 4);
    });
  }

  function _makeUmbrellaDishTex(helpers) {
    return helpers.makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(214, 174, 82, 0.34)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255, 224, 132, 0.88)';
      ctx.lineWidth = 1.4;
      for (let x = 0; x <= w; x += 12) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y <= h; y += 12) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 245, 205, 0.95)';
      ctx.lineWidth = 3;
      ctx.strokeRect(1, 1, w - 2, h - 2);
    });
  }

  function _makeConsoleTex(helpers) {
    return helpers.makeCanvasTex(256, 192, (ctx, w, h) => {
      ctx.fillStyle = '#181e28';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#9aa8bc';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      // Attitude / Navigation Heading Dial
      ctx.strokeStyle = '#62f5ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(64, 68, 36, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#0d2636';
      ctx.beginPath(); ctx.arc(64, 68, 33, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd24a';
      ctx.beginPath(); ctx.moveTo(64, 68); ctx.lineTo(84, 52); ctx.stroke();
      // Speed / Range gauge
      ctx.strokeStyle = '#dfe8f5';
      ctx.beginPath(); ctx.arc(178, 68, 34, Math.PI * 0.8, Math.PI * 2.2); ctx.stroke();
      ctx.fillStyle = '#52ff9b';
      ctx.font = '700 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LRV-1', 178, 74);
      // Battery bars
      ctx.fillStyle = '#c8d4e6';
      ctx.font = '700 13px sans-serif';
      ctx.fillText('BATT 1', 56, 134);
      ctx.fillText('BATT 2', 132, 134);
      ctx.fillText('S-BAND', 206, 134);
      ctx.fillStyle = '#52ff9b';
      ctx.fillRect(26, 144, 60, 14);
      ctx.fillRect(102, 144, 54, 14);
      ctx.fillStyle = '#ffd24a';
      ctx.fillRect(178, 144, 52, 14);
    });
  }

  function _makeTireTrackTex(helpers) {
    return helpers.makeCanvasTex(64, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(30, 34, 42, 0.56)';
      ctx.fillRect(8, 2, w - 16, h - 4);
      ctx.strokeStyle = 'rgba(14, 16, 22, 0.85)';
      ctx.lineWidth = 4;
      for (let y = 10; y < h - 6; y += 22) {
        ctx.beginPath();
        ctx.moveTo(12, y);
        ctx.lineTo(w * 0.5, y + 10);
        ctx.lineTo(w - 12, y);
        ctx.stroke();
      }
      // Subtle sunlit powdery rim edges pushed aside by mesh wheel
      ctx.fillStyle = 'rgba(182, 188, 198, 0.34)';
      ctx.fillRect(4, 4, 4, h - 8);
      ctx.fillRect(w - 8, 4, 4, h - 8);
    });
  }

  function _makeBootprintTex(helpers) {
    return helpers.makeCanvasTex(64, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // Apollo lunar overshoe silhouette
      ctx.fillStyle = 'rgba(26, 29, 36, 0.78)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.32, 19, 34, 0, 0, Math.PI * 2);
      ctx.ellipse(w * 0.5, h * 0.76, 16, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      // Iconic horizontal ribbed boot treads
      ctx.strokeStyle = 'rgba(150, 156, 168, 0.55)';
      ctx.lineWidth = 3;
      for (let y = 14; y <= 112; y += 11) {
        ctx.beginPath();
        ctx.moveTo(15, y);
        ctx.lineTo(w - 15, y);
        ctx.stroke();
      }
    });
  }

  function _makeFeatherTex(helpers) {
    return helpers.makeCanvasTex(256, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      // Outer falcon feather contour silhouette
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, 24);
      ctx.bezierCurveTo(cx + 88, 70, cx + 98, 220, cx + 62, 370);
      ctx.bezierCurveTo(cx + 42, 415, cx + 16, 432, cx + 5, 444);
      ctx.lineTo(cx - 5, 444);
      ctx.bezierCurveTo(cx - 16, 432, cx - 44, 412, cx - 64, 368);
      ctx.bezierCurveTo(cx - 94, 218, cx - 82, 72, cx, 24);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 24, 0, 460);
      grad.addColorStop(0, '#eef3fa');
      grad.addColorStop(0.22, '#ffffff');
      grad.addColorStop(0.76, '#f6f5ee');
      grad.addColorStop(1, '#e6e4dc');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();

      // Delicate peregrine falcon vane striations & soft subtle slate-taupe barring
      for (let y = 32; y < 438; y += 7) {
        const bar = Math.sin(y * 0.085) > 0.55;
        ctx.strokeStyle = bar ? 'rgba(154, 160, 174, 0.36)' : 'rgba(216, 224, 236, 0.55)';
        ctx.lineWidth = bar ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.quadraticCurveTo(cx + 45, y - 16, cx + 98, y - 34);
        ctx.moveTo(cx, y);
        ctx.quadraticCurveTo(cx - 45, y - 16, cx - 98, y - 34);
        ctx.stroke();
      }
      // Fine natural feather notches along edges
      ctx.fillStyle = 'rgba(0, 0, 0, 0)';
      ctx.restore();

      // Fluffy white downy barbs near the lower calamus
      ctx.strokeStyle = 'rgba(248, 250, 255, 0.85)';
      ctx.lineWidth = 2;
      for (let y = 395; y < 452; y += 6) {
        const span = 28 * (1 - (y - 395) / 62);
        ctx.beginPath();
        ctx.moveTo(cx, y); ctx.lineTo(cx + span, y - 9);
        ctx.moveTo(cx, y); ctx.lineTo(cx - span, y - 9);
        ctx.stroke();
      }

      // Gleaming central ivory rachis quill
      const qGrad = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
      qGrad.addColorStop(0, '#cfd4dc');
      qGrad.addColorStop(0.5, '#ffffff');
      qGrad.addColorStop(1, '#bfc6d2');
      ctx.strokeStyle = qGrad;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, 38);
      ctx.quadraticCurveTo(cx + 3, 250, cx, 496);
      ctx.stroke();
    });
  }

  function _makeGalileoSignTex(helpers) {
    return helpers.makeCanvasTex(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#09111f';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 5;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.strokeStyle = 'rgba(98, 245, 255, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const maxW = w - 56;
      const fitDraw = (txt, weight, maxPx, fam, y, col) => {
        let px = maxPx;
        ctx.font = `${weight} ${px}px ${fam}`;
        while (ctx.measureText(txt).width > maxW && px > 12) {
          px -= 1;
          ctx.font = `${weight} ${px}px ${fam}`;
        }
        ctx.fillStyle = col;
        ctx.fillText(txt, w * 0.5, y, maxW);
      };
      const galKnown = !window.DiscoveryFog || window.DiscoveryFog.isExperimentDiscovered('moon', 'moon_galileo_drop');
      fitDraw(galKnown ? 'APOLLO 15 · GALILEO VACUUM DROP' : 'LUNAR GRAVITY DROP RIG', 800, 26, 'system-ui, -apple-system, sans-serif', 46, '#ffd24a');
      fitDraw('g = 1.62 m/s² (1/6 g) · 0.00 Pa AIR DRAG', 700, 19, 'monospace', 88, '#8ef8ff');
    });
  }

  function _makeRulerTex(helpers) {
    return helpers.makeCanvasTex(64, 256, (ctx, w, h) => {
      ctx.fillStyle = '#141a24';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#e8eef8' : '#2a3342';
        ctx.fillRect(4, i * 32, 18, 32);
      }
      ctx.fillStyle = '#8ef8ff';
      ctx.font = '700 18px monospace';
      ctx.textAlign = 'left';
      for (let m = 0; m <= 4; m++) {
        const y = h - 10 - m * 58;
        ctx.fillRect(22, y - 2, 12, 3);
        ctx.fillText(`${m}m`, 35, y + 5);
      }
    });
  }

  function _makeSolarWingTex(helpers) {
    return helpers.makeCanvasTex(256, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0f275c');
      grad.addColorStop(0.5, '#1a4294');
      grad.addColorStop(1, '#102a66');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Fine photovoltaic cell grid
      ctx.strokeStyle = 'rgba(130, 198, 255, 0.52)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= w; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y <= h; y += 32) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      // Golden power busbars
      ctx.fillStyle = '#e5b84b';
      ctx.fillRect(w * 0.5 - 3, 0, 6, h);
      ctx.strokeStyle = '#d4e2f5';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    });
  }

  function _makeEjectaApronTex(helpers) {
    return helpers.makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.5;
      // Soft bright powdery ejecta collar
      const g = ctx.createRadialGradient(cx, cy, 46, cx, cy, 124);
      g.addColorStop(0, 'rgba(220, 226, 236, 0.0)');
      g.addColorStop(0.24, 'rgba(232, 236, 244, 0.72)');
      g.addColorStop(0.52, 'rgba(202, 208, 218, 0.34)');
      g.addColorStop(1, 'rgba(180, 186, 198, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // Crisp radiating micro-ejecta streaks
      ctx.strokeStyle = 'rgba(238, 242, 248, 0.42)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.08;
        const r1 = 56 + (i % 4) * 5;
        const r2 = 104 + (i % 3) * 10;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }
    });
  }

  // ==========================================================================
  // Terrain-Conforming Seismic Shockwave Field (30 m radius, zero clipping!)
  // ==========================================================================
  function _buildSeismicField(surface, cx, cz, cy) {
    const radialSegs = 28;
    const angSegs = 64;
    const maxR = 31.2;
    const minR = 0.55;
    const vCount = (radialSegs + 1) * (angSegs + 1);
    const positions = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const indices = [];

    let vi = 0;
    for (let ir = 0; ir <= radialSegs; ir++) {
      const fr = ir / radialSegs;
      const r = _lerp(minR, maxR, fr);
      for (let ia = 0; ia <= angSegs; ia++) {
        const theta = (ia / angSegs) * Math.PI * 2;
        const lx = Math.cos(theta) * r;
        const lz = Math.sin(theta) * r;
        const wy = surface.getHeight(cx + lx, cz + lz);
        positions[vi * 3] = lx;
        positions[vi * 3 + 1] = (wy - cy) + 0.16;
        positions[vi * 3 + 2] = lz;
        uvs[vi * 2] = r;
        uvs[vi * 2 + 1] = theta;
        vi++;
      }
    }

    const row = angSegs + 1;
    for (let ir = 0; ir < radialSegs; ir++) {
      for (let ia = 0; ia < angSegs; ia++) {
        const a = ir * row + ia;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uWaveTime: { value: 0 },
        uFade: { value: 0 },
        uColP: { value: new THREE.Color(0x8ef8ff) },
        uColS: { value: new THREE.Color(0xffd24a) },
        uColR: { value: new THREE.Color(0x52c8ff) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uWaveTime;
        uniform float uFade;
        uniform vec3 uColP;
        uniform vec3 uColS;
        uniform vec3 uColR;
        varying vec2 vUv;
        void main() {
          float r = vUv.x;
          float ang = vUv.y;
          float outerMask = 1.0 - smoothstep(26.0, 30.8, r);
          float innerMask = smoothstep(0.6, 1.3, r);

          // 1) Fast P-wave leading compression pulse (reaches 30 m in ~1.5 s)
          float rP = uWaveTime * 19.5;
          float wP = exp(-pow((r - rP) / 0.95, 2.0)) * (1.0 - smoothstep(1.3, 1.85, uWaveTime));

          // 2) Primary S-wave shear wavefront with subtle azimuthal interference
          float rS = max(0.0, (uWaveTime - 0.14) * 13.8);
          float dS = r - rS;
          float wS = exp(-pow(dS / 1.35, 2.0)) * step(0.14, uWaveTime) * (1.0 - smoothstep(2.0, 2.65, uWaveTime));
          float ringTail = exp(-max(0.0, -dS) * 0.45) * step(dS, 0.0) * (0.5 + 0.5 * sin(dS * 4.8)) * 0.35 * step(0.18, uWaveTime) * (1.0 - smoothstep(2.2, 3.0, uWaveTime));

          // 3) Trailing resonant Rayleigh wave ("ringing like a bell")
          float rR = max(0.0, (uWaveTime - 0.38) * 9.8);
          float wR = exp(-pow((r - rR) / 1.55, 2.0)) * step(0.38, uWaveTime) * (1.0 - smoothstep(2.9, 3.7, uWaveTime));

          // Subtle dry-crust resonant harmonic ripples pulsing radially
          float bell = (0.5 + 0.5 * sin(r * 2.1 - uWaveTime * 11.0)) * exp(-r * 0.075) * 0.24 * (1.0 - smoothstep(1.8, 4.3, uWaveTime));
          float sector = 0.88 + 0.12 * sin(ang * 12.0 + r * 0.4);

          vec3 col = uColP * (wP * 1.15) + uColS * (wS * 1.35 + ringTail) + uColR * (wR * 1.05 + bell);
          float alpha = clamp((wP * 0.85 + wS * 0.95 + ringTail * 0.7 + wR * 0.75 + bell) * outerMask * innerMask * sector * uFade, 0.0, 1.0);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.renderOrder = 6;
    return { mesh, mat };
  }

  // ==========================================================================
  // 1. Apollo Lunar Roving Vehicle (LRV) Park + Tracks + Bootprints + Gnomon
  // ==========================================================================
  function _buildApolloLRV(surface, group, helpers, geos) {
    const { GEO, addPart, sciFiMat } = helpers;
    const lrvY = surface.getHeight(LRV_POS.x, LRV_POS.z);
    const root = new THREE.Group();
    root.position.set(LRV_POS.x, lrvY, LRV_POS.z);
    root.rotation.y = LRV_POS.rotY;
    group.add(root);

    const aluM = sciFiMat(0xdce3ee, { roughness: 0.24, metalness: 0.82, env: 1, rimColor: 0xeaf4ff, rimStrength: 0.35 });
    const darkAluM = sciFiMat(0x5a6270, { roughness: 0.38, metalness: 0.72, env: 0.7 });
    const darkM = sciFiMat(0x1f2532, { roughness: 0.50, metalness: 0.55 });
    const goldFoilM = sciFiMat(0xf5bc3b, { roughness: 0.16, metalness: 0.94, env: 1, rimColor: 0xffeaa0, rimStrength: 0.52 });
    const bronzeM = sciFiMat(0xc49540, { roughness: 0.28, metalness: 0.88, env: 0.9 });
    const seatWebM = sciFiMat(0xeef2f7, { roughness: 0.72, metalness: 0.08 });
    const fenderM = sciFiMat(0xe2e7ef, { roughness: 0.36, metalness: 0.28, side: THREE.DoubleSide });
    const tapeM = sciFiMat(0xc96c32, { roughness: 0.55, metalness: 0.12 }); // Apollo 17 map-and-tape fender repair!
    const cyanLedM = new THREE.MeshBasicMaterial({ color: 0x62f5ff });

    // --- Silver Tubular Aluminum 3-Section Folding Chassis ---
    addPart(root, GEO.box, aluM, [0, 0.52, 0.02], { scale: [1.34, 0.08, 1.38] });      // Center cockpit floorboard
    addPart(root, GEO.box, aluM, [0, 0.56, 1.05], { scale: [1.18, 0.09, 0.74] });      // Forward equipment bay deck
    addPart(root, GEO.box, aluM, [0, 0.56, -1.04], { scale: [1.22, 0.09, 0.78] });     // Aft sample/tool bay deck
    // Tubular aluminum side chassis rails & protective roll frame
    for (const sx of [-0.66, 0.66]) {
      addPart(root, GEO.cyl, aluM, [sx, 0.60, 0.02], { scale: [0.032, 2.74, 0.032], rot: [Math.PI * 0.5, 0, 0] });
      addPart(root, GEO.cyl, aluM, [sx, 0.84, -0.45], { scale: [0.026, 0.52, 0.026] });
      addPart(root, GEO.cyl, aluM, [sx, 0.82, 0.58], { scale: [0.024, 0.48, 0.024], rot: [0.18, 0, 0] });
    }
    // Cross-members & front bumper rail
    addPart(root, GEO.cyl, aluM, [0, 0.58, 1.44], { scale: [0.03, 1.24, 0.03], rot: [0, 0, Math.PI * 0.5] });
    addPart(root, GEO.cyl, aluM, [0, 0.58, -1.44], { scale: [0.03, 1.24, 0.03], rot: [0, 0, Math.PI * 0.5] });
    // Footrest bars
    addPart(root, GEO.box, darkAluM, [-0.42, 0.58, 0.62], { scale: [0.36, 0.05, 0.22], rot: [-0.35, 0, 0] });
    addPart(root, GEO.box, darkAluM, [0.42, 0.58, 0.62], { scale: [0.36, 0.05, 0.22], rot: [-0.35, 0, 0] });

    // --- 4 Iconic Open-Spoke Gold/Zinc Wire-Mesh Wheels with Fender Guards ---
    const wheelTex = _makeWheelMeshTex(helpers);
    const wheelMeshMat = new THREE.MeshBasicMaterial({
      map: wheelTex,
      transparent: true,
      side: THREE.DoubleSide
    });
    const wheelCorners = [
      { x: -1.04, z:  1.22, tape: false },
      { x:  1.04, z:  1.22, tape: false },
      { x: -1.04, z: -1.22, tape: false },
      { x:  1.04, z: -1.22, tape: true  } // Famous Apollo 17 right-rear fender repair!
    ];
    for (let w = 0; w < wheelCorners.length; w++) {
      const wc = wheelCorners[w];
      const wg = new THREE.Group();
      wg.position.set(wc.x, 0.45, wc.z);
      root.add(wg);

      // Woven wire-mesh tire band + twin rim lips + inner gold bump-stop ring + spun hub
      wg.add(new THREE.Mesh(geos.wheelMeshBand, wheelMeshMat));
      const lipL = new THREE.Mesh(geos.wheelLipRing, aluM);
      lipL.position.x = -0.13; wg.add(lipL);
      const lipR = new THREE.Mesh(geos.wheelLipRing, aluM);
      lipR.position.x = 0.13; wg.add(lipR);
      wg.add(new THREE.Mesh(geos.wheelInnerRing, bronzeM));
      wg.add(new THREE.Mesh(geos.wheelHub, aluM));

      // 6 open radial spokes connecting hub to outer mesh rim
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI;
        addPart(wg, GEO.box, bronzeM, [0, 0, 0], { scale: [0.022, 0.84, 0.024], rot: [ang, 0, 0] });
      }

      // Upper & lower wishbone suspension struts into chassis
      const dirIn = wc.x < 0 ? 1 : -1;
      addPart(root, GEO.cyl, darkAluM, [wc.x + dirIn * 0.24, 0.56, wc.z], {
        scale: [0.024, 0.48, 0.024], rot: [0, 0, Math.PI * 0.5 + dirIn * 0.18]
      });
      addPart(root, GEO.cyl, darkAluM, [wc.x + dirIn * 0.24, 0.44, wc.z], {
        scale: [0.024, 0.46, 0.024], rot: [0, 0, Math.PI * 0.5 - dirIn * 0.12]
      });

      // Curved fiberglass dust fender hovering over the wheel arch
      const fend = new THREE.Mesh(geos.fenderArc, fenderM);
      fend.position.set(wc.x, 0.50, wc.z);
      root.add(fend);
      if (wc.tape) {
        addPart(root, GEO.box, tapeM, [wc.x, 0.99, wc.z - 0.18], { scale: [0.33, 0.04, 0.34], rot: [-0.36, 0, 0] });
      }
    }

    // --- Twin Folding Crew Seat Frames (tubular aluminum + white nylon webbing) ---
    for (const sx of [-0.44, 0.44]) {
      // Seat pan + angled tubular backrest
      addPart(root, GEO.box, seatWebM, [sx, 0.82, -0.10], { scale: [0.54, 0.06, 0.52] });
      addPart(root, GEO.box, seatWebM, [sx, 1.24, -0.38], { scale: [0.54, 0.72, 0.06], rot: [-0.18, 0, 0] });
      // Tubular seat frame rails & under-seat support legs
      for (const side of [-0.28, 0.28]) {
        addPart(root, GEO.cyl, aluM, [sx + side, 0.68, -0.10], { scale: [0.020, 0.30, 0.020] });
        addPart(root, GEO.cyl, aluM, [sx + side, 1.24, -0.39], { scale: [0.020, 0.76, 0.020], rot: [-0.18, 0, 0] });
      }
      addPart(root, GEO.cyl, aluM, [sx, 1.60, -0.45], { scale: [0.022, 0.58, 0.022], rot: [0, 0, Math.PI * 0.5] });
      // Outer folding armrest
      const armSide = sx < 0 ? -0.31 : 0.31;
      addPart(root, GEO.cyl, aluM, [sx + armSide, 1.06, -0.14], { scale: [0.018, 0.48, 0.018], rot: [Math.PI * 0.5, 0, 0] });
    }

    // --- Center Control & Display Console (C&D) + T-Handle Hand Controller ---
    addPart(root, GEO.cyl, darkAluM, [0, 0.82, 0.34], { scale: [0.045, 0.56, 0.045], rot: [-0.22, 0, 0] });
    addPart(root, GEO.box, darkAluM, [0, 1.14, 0.42], { scale: [0.42, 0.32, 0.14], rot: [-0.42, 0, 0] });
    const consoleTex = _makeConsoleTex(helpers);
    const consoleScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.26),
      new THREE.MeshBasicMaterial({ map: consoleTex })
    );
    consoleScreen.position.set(0, 1.16, 0.345);
    consoleScreen.rotation.set(0.42, Math.PI, 0);
    root.add(consoleScreen);
    // T-Handle drive/steering joystick between seats
    addPart(root, GEO.cyl, aluM, [0, 0.96, 0.12], { scale: [0.024, 0.32, 0.024], rot: [0.16, 0, 0] });
    addPart(root, GEO.cyl, darkM, [0, 1.13, 0.15], { scale: [0.028, 0.22, 0.028], rot: [0, 0, Math.PI * 0.5] });

    // --- Forward Gold-Foil Battery Boxes & Thermal Radiator Louvers ---
    for (const bx of [-0.42, 0.42]) {
      addPart(root, GEO.box, goldFoilM, [bx, 0.82, 1.08], { scale: [0.44, 0.40, 0.56] });
      addPart(root, GEO.box, aluM, [bx, 1.04, 1.08], { scale: [0.40, 0.03, 0.50] });
    }
    // Signal Processing Unit (central gold thermal box)
    addPart(root, GEO.box, goldFoilM, [0, 0.78, 1.12], { scale: [0.34, 0.34, 0.46] });

    // --- Iconic Umbrella High-Gain S-Band Dish Aimed Directly at Earthrise! ---
    addPart(root, GEO.cyl, aluM, [-0.58, 1.38, 0.96], { scale: [0.032, 1.56, 0.032] });
    const dishPivot = new THREE.Group();
    dishPivot.position.set(-0.58, 2.20, 0.96);
    root.add(dishPivot);

    const dishTex = _makeUmbrellaDishTex(helpers);
    const dishMat = new THREE.MeshBasicMaterial({
      map: dishTex,
      transparent: true,
      side: THREE.DoubleSide
    });
    const dishMesh = new THREE.Mesh(geos.umbrellaDish, dishMat);
    dishPivot.add(dishMesh);
    // 8 radial umbrella ribs + central coaxial feed-horn needle
    for (let r = 0; r < 8; r++) {
      const a = (r / 8) * Math.PI * 2;
      addPart(dishPivot, GEO.cyl, aluM, [Math.cos(a) * 0.32, 0.11, Math.sin(a) * 0.32], {
        scale: [0.011, 0.66, 0.011],
        rot: [Math.sin(a) * 1.24, 0, -Math.cos(a) * 1.24]
      });
    }
    addPart(dishPivot, GEO.cyl, bronzeM, [0, 0.30, 0], { scale: [0.022, 0.58, 0.022] });
    addPart(dishPivot, GEO.sphereLo, goldFoilM, [0, 0.60, 0], { scale: 0.055 });

    // Aim dish local +Y directly toward Earthrise in world coordinates!
    const earthWorld = surface._moonEarthPos
      ? surface._moonEarthPos.clone()
      : new THREE.Vector3(-85.0, 32.0, -211.0);
    root.updateMatrixWorld(true);
    const dishWorldPos = new THREE.Vector3();
    dishPivot.getWorldPosition(dishWorldPos);
    const worldAim = earthWorld.sub(dishWorldPos).normalize();
    const invRootQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -LRV_POS.rotY, 0));
    const localAim = worldAim.applyQuaternion(invRootQ).normalize();
    dishPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), localAim);

    // --- Color TV Camera on Gimbal + Tall Low-Gain Whip Antenna ---
    addPart(root, GEO.cyl, aluM, [0.58, 1.18, 0.98], { scale: [0.028, 1.12, 0.028] });
    const camGrp = new THREE.Group();
    camGrp.position.set(0.58, 1.78, 0.98);
    camGrp.rotation.y = 0.45;
    root.add(camGrp);
    addPart(camGrp, GEO.cyl, aluM, [0, 0, 0], { scale: [0.11, 0.38, 0.11], rot: [Math.PI * 0.5, 0, 0] });
    addPart(camGrp, GEO.cone, darkM, [0, 0, 0.24], { scale: [0.12, 0.14, 0.12], rot: [-Math.PI * 0.5, 0, 0] });
    addPart(camGrp, GEO.sphereLo, cyanLedM, [0, 0, 0.26], { scale: 0.055 });

    // Low-gain whip antenna (oscillates when the moonquake seismic thumper fires!)
    const lrvWhip = new THREE.Group();
    lrvWhip.position.set(0.58, 1.06, -0.58);
    root.add(lrvWhip);
    addPart(lrvWhip, GEO.cyl, aluM, [0, 0.88, 0], { scale: [0.015, 1.76, 0.015] });
    addPart(lrvWhip, GEO.sphereLo, goldFoilM, [0, 1.78, 0], { scale: 0.045 });

    // --- Aft Lunar Geology Tool Carrier (Sample Bags, Scoop, Core Tubes) ---
    addPart(root, GEO.box, darkAluM, [0, 0.94, -1.16], { scale: [1.08, 0.52, 0.46] });
    addPart(root, GEO.box, seatWebM, [-0.28, 1.06, -1.16], { scale: [0.36, 0.34, 0.32] });
    addPart(root, GEO.box, goldFoilM, [0.26, 1.04, -1.16], { scale: [0.38, 0.32, 0.34] });
    // Long-handled lunar regolith scoop strapped to rack
    addPart(root, GEO.cyl, aluM, [0.58, 1.18, -1.24], { scale: [0.016, 1.15, 0.016], rot: [0.12, 0, -0.22] });
    addPart(root, GEO.box, aluM, [0.70, 1.74, -1.30], { scale: [0.16, 0.12, 0.14], rot: [0.2, 0, -0.22] });
    // Core drive tubes
    for (let ct = 0; ct < 3; ct++) {
      addPart(root, GEO.cyl, aluM, [-0.48 + ct * 0.11, 1.32, -1.36], { scale: [0.022, 0.54, 0.022] });
    }

    // --- Apollo 15 Geological Gnomon & "Genesis Rock" Anorthosite Specimen ---
    const gx = -17.3, gz = -0.3;
    const gy = surface.getHeight(gx, gz);
    const gnomon = new THREE.Group();
    gnomon.position.set(gx, gy, gz);
    group.add(gnomon);
    for (let leg = 0; leg < 3; leg++) {
      const a = (leg / 3) * Math.PI * 2;
      addPart(gnomon, GEO.cyl, aluM, [Math.cos(a) * 0.18, 0.24, Math.sin(a) * 0.18], {
        scale: [0.014, 0.56, 0.014], rot: [Math.sin(a) * 0.46, 0, -Math.cos(a) * 0.46]
      });
    }
    addPart(gnomon, GEO.cyl, sciFiMat(0xf4f7fc, { roughness: 0.35 }), [0, 0.56, 0], { scale: [0.022, 0.48, 0.022] });
    addPart(gnomon, GEO.box, sciFiMat(0x52ff9b, { roughness: 0.4 }), [0, 0.52, 0.04], { scale: [0.08, 0.24, 0.015] });
    // Pale crystalline white "Genesis Rock" anorthosite cobble right beside the gnomon
    addPart(gnomon, geos.anorthGeo, sciFiMat(0xedf2fa, { roughness: 0.65, metalness: 0.05 }), [0.52, 0.14, 0.22], {
      scale: [0.24, 0.18, 0.20], rot: [0.3, 0.9, 0.1]
    });
    // Leaning sample-return scoop planted beside the rock
    addPart(gnomon, GEO.cyl, aluM, [0.85, 0.48, 0.18], { scale: [0.015, 1.05, 0.015], rot: [0.16, 0, -0.25] });
    addPart(gnomon, GEO.box, darkAluM, [0.72, 0.05, 0.26], { scale: [0.14, 0.07, 0.16], rot: [0, 0.4, 0] });

    // --- Curved Twin Wire-Mesh Tire Tracks Leading Back Toward Eagle Lander (-24, -20) ---
    const trackSegs = 28;
    const trackTex = _makeTireTrackTex(helpers);
    const trackMat = new THREE.MeshBasicMaterial({
      map: trackTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    const trackInst = new THREE.InstancedMesh(geos.trackQuad, trackMat, trackSegs * 2);
    const m4 = new THREE.Matrix4();
    const posV = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sclV = new THREE.Vector3(1, 1, 1);
    const eul = new THREE.Euler();

    let ti = 0;
    for (let s = 0; s < trackSegs; s++) {
      const u = s / (trackSegs - 1);
      // Smooth excursion arc curving from just behind LRV (-19.8, -3.9) to Tranquility (-22.6, -15.6)
      const cx = _lerp(-19.8, -22.6, u) - Math.sin(u * Math.PI) * 3.1;
      const cz = _lerp(-3.9, -15.6, u);
      const u2 = Math.min(1, u + 0.035);
      const nx = _lerp(-19.8, -22.6, u2) - Math.sin(u2 * Math.PI) * 3.1 - cx;
      const nz = _lerp(-3.9, -15.6, u2) - cz;
      const ang = Math.atan2(nx, nz);
      const px = Math.cos(ang), pz = -Math.sin(ang);
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const side = sideIdx === 0 ? -0.98 : 0.98;
        const tx = cx + px * side;
        const tz = cz + pz * side;
        const ty = surface.getHeight(tx, tz);
        posV.set(tx, ty + 0.05, tz);
        eul.set(0, ang, 0);
        quat.setFromEuler(eul);
        m4.compose(posV, quat, sclV);
        trackInst.setMatrixAt(ti++, m4);
      }
    }
    trackInst.instanceMatrix.needsUpdate = true;
    trackInst.computeBoundingSphere();
    group.add(trackInst);

    // --- Crisp Ribbed Apollo Astronaut Bootprint Tracks (LRV -> ALSEP Thumper -> Gnomon) ---
    const bootCount = 24;
    const bootTex = _makeBootprintTex(helpers);
    const bootMat = new THREE.MeshBasicMaterial({
      map: bootTex,
      transparent: true,
      opacity: 0.86,
      depthWrite: false
    });
    const bootInst = new THREE.InstancedMesh(geos.bootQuad, bootMat, bootCount);
    for (let b = 0; b < bootCount; b++) {
      const u = b / (bootCount - 1);
      let bx, bz, bang;
      if (b < 14) {
        const v = b / 13;
        bx = _lerp(-17.4, -15.6, v) + Math.sin(v * Math.PI) * 0.45;
        bz = _lerp(-2.9, -1.5, v);
        bang = 0.85;
      } else {
        const v = (b - 14) / 9;
        bx = _lerp(-15.7, -17.1, v);
        bz = _lerp(-1.4, -0.35, v);
        bang = -0.78;
      }
      const stepOff = (b % 2 === 0 ? -0.14 : 0.14);
      const fx = bx + Math.cos(bang) * stepOff;
      const fz = bz - Math.sin(bang) * stepOff;
      const fy = surface.getHeight(fx, fz);
      posV.set(fx, fy + 0.055, fz);
      eul.set(0, bang + (b % 2 === 0 ? 0.08 : -0.08), 0);
      quat.setFromEuler(eul);
      m4.compose(posV, quat, sclV);
      bootInst.setMatrixAt(b, m4);
    }
    bootInst.instanceMatrix.needsUpdate = true;
    bootInst.computeBoundingSphere();
    group.add(bootInst);

    return { root, lrvWhip, dishPivot };
  }

  // ==========================================================================
  // 2. Interactive ALSEP Moonquake Seismic Thumper (x: -16, z: -2)
  // ==========================================================================
  function _buildAlsepThumper(surface, group, helpers, state) {
    const { GEO, addPart, sciFiMat } = helpers;

    const item = helpers.addInteractable({
      id: 'moon_alsep_thumper',
      label: 'Fire Seismic Thumper',
      badge: 'ALSEP Moonquake Thumper',
      badgeY: 3.35,
      x: THUMPER_POS.x,
      z: THUMPER_POS.z,
      color: 0xffd24a,
      ringRadius: 2.05,
      radius: 7.6,
      autoRadius: 2.85,
      cooldown: 6.5,
      onTrigger: ({ surface: srf, state: st, helpers: h, firstTime }) => {
        const th = st.thumper;
        th.active = true;
        th.t = 0;
        th.field.mesh.visible = true;
        th.flash.visible = true;
        th.flashMat.opacity = 1.0;

        // Crisp ballistic lunar dust & mortar flash spray
        st.scratchV.set(THUMPER_POS.x, th.groundY + 0.55, THUMPER_POS.z);
        if (srf.fx) {
          srf.fx.burst(st.scratchV, {
            count: 28, speed: 6.8, size: 0.44, life: 0.78,
            colors: [0xffd24a, 0x8ef8ff, 0xe8edf5]
          });
        }

        // Sub-bass seismic impact + iconic "Moon ringing like a bell" harmonic decay!
        if (h.audio) {
          h.audio.noise?.({ dur: 0.22, vol: 0.26, freq: 115, type: 'lowpass', q: 2.4 });
          h.audio.tone?.(58, { type: 'sine', dur: 1.0, vol: 0.26, slide: 36, lp: 240 });
          // Inharmonic dry-regolith lunar crust ringing bell partials
          h.audio.tone?.(46,  { type: 'sine',     dur: 3.6, vol: 0.20, at: 0.02, lp: 220, echo: true });
          h.audio.tone?.(94,  { type: 'triangle', dur: 3.0, vol: 0.12, at: 0.06, lp: 420, echo: true });
          h.audio.tone?.(152, { type: 'sine',     dur: 2.6, vol: 0.085, at: 0.11, lp: 900, echo: true });
          h.audio.tone?.(238, { type: 'sine',     dur: 2.2, vol: 0.055, at: 0.16, lp: 1400, echo: true });
          h.audio.tone?.(376, { type: 'sine',     dur: 1.7, vol: 0.035, at: 0.22, lp: 2200, echo: true });
          if (firstTime) h.audio.crystal?.(true);
        }

        if (firstTime) {
          h.awardCrystals(6);
          h.showBanner('🔔 Moonquake shockwave racing 30 m across the crust! Apollo seismometers proved the dry Moon rings for up to an hour after impacts! (+6 ◆)', 4.6);
        } else {
          h.showBanner('🔔 ALSEP Seismic Thumper fired! Sub-bass moonquake wave ringing 30 m across the dry lunar crust!', 3.6);
        }
      }
    });

    const root = item.root;
    const groundY = item.y;
    const goldM = sciFiMat(0xf4be3c, { roughness: 0.16, metalness: 0.92, env: 1, rimColor: 0xffeaa0, rimStrength: 0.5 });
    const steelM = sciFiMat(0xdce5f2, { roughness: 0.22, metalness: 0.82, env: 1 });
    const darkM = sciFiMat(0x232934, { roughness: 0.44, metalness: 0.65 });
    const rtgGlowM = sciFiMat(0x3a2016, { roughness: 0.4, metalness: 0.6, emissive: 0xff6222, emissiveIntensity: 0.42 });

    // --- Active Seismic Mortar Package Assembly (MPA, 4 angled grenade launch tubes) ---
    addPart(root, GEO.box, goldM, [-0.36, 0.14, -0.18], { scale: [0.96, 0.24, 0.78] });
    addPart(root, GEO.box, steelM, [-0.36, 0.30, -0.18], { scale: [0.84, 0.06, 0.66] });
    for (let t = 0; t < 4; t++) {
      const tx = -0.62 + t * 0.175;
      addPart(root, GEO.cyl, steelM, [tx, 0.62, -0.30], {
        scale: [0.055, 0.76, 0.055], rot: [-0.62, 0, 0]
      });
      addPart(root, GEO.torus, goldM, [tx, 0.92, -0.52], {
        scale: 0.058, rot: [0.95, 0, 0]
      });
    }
    // Mortar central telemetry whip
    addPart(root, GEO.cyl, steelM, [-0.72, 0.88, 0.08], { scale: [0.014, 1.25, 0.014] });

    // --- Iconic Apollo Active Seismic Thumper Staff (slams downward on trigger!) ---
    addPart(root, GEO.cyl, steelM, [0.46, 0.06, 0.18], { scale: [0.30, 0.10, 0.30] });
    const plunger = new THREE.Group();
    plunger.position.set(0.46, 0.0, 0.18);
    root.add(plunger);
    addPart(plunger, GEO.cyl, steelM, [0, 0.78, 0], { scale: [0.042, 1.48, 0.042] });
    addPart(plunger, GEO.cyl, goldM, [0, 0.36, 0], { scale: [0.11, 0.36, 0.11] });
    addPart(plunger, GEO.cyl, darkM, [0, 1.54, 0], { scale: [0.032, 0.34, 0.032], rot: [0, 0, Math.PI * 0.5] });
    const thumperLedMat = new THREE.MeshBasicMaterial({ color: 0xffd24a });
    addPart(plunger, GEO.sphereLo, thumperLedMat, [0, 1.62, 0], { scale: 0.06 });

    // --- SNAP-27 Finned Plutonium RTG Power Cask ---
    const rtgX = 1.22, rtgZ = -0.68;
    const rtgY = surface.getHeight(THUMPER_POS.x + rtgX, THUMPER_POS.z + rtgZ) - groundY;
    const rtgGrp = new THREE.Group();
    rtgGrp.position.set(rtgX, rtgY, rtgZ);
    root.add(rtgGrp);
    addPart(rtgGrp, GEO.cyl, rtgGlowM, [0, 0.42, 0], { scale: [0.15, 0.78, 0.15] });
    for (let fin = 0; fin < 8; fin++) {
      const a = (fin / 8) * Math.PI * 2;
      addPart(rtgGrp, GEO.box, darkM, [Math.cos(a) * 0.21, 0.42, Math.sin(a) * 0.21], {
        scale: [0.14, 0.70, 0.02], rot: [0, -a, 0]
      });
    }
    // Flat Kapton power ribbon cable connecting RTG to MPA
    addPart(root, GEO.box, goldM, [0.44, 0.04, -0.44], { scale: [1.55, 0.015, 0.09], rot: [0, 0.32, 0] });

    // --- 3 Spiked Geophone Seismic Pods radiating out along the crust ---
    const geophones = [];
    const geoSpecs = [
      { dx: 2.8, dz: -1.4, dist: 3.13 },
      { dx: 5.5, dz: -2.4, dist: 6.00 },
      { dx: 8.2, dz: -3.2, dist: 8.80 }
    ];
    for (let i = 0; i < geoSpecs.length; i++) {
      const gs = geoSpecs[i];
      const gy = surface.getHeight(THUMPER_POS.x + gs.dx, THUMPER_POS.z + gs.dz) - groundY;
      const gp = new THREE.Group();
      gp.position.set(gs.dx, gy, gs.dz);
      root.add(gp);
      addPart(gp, GEO.cyl, steelM, [0, 0.16, 0], { scale: [0.14, 0.26, 0.14] });
      addPart(gp, GEO.cyl, goldM, [0, 0.32, 0], { scale: [0.09, 0.08, 0.09] });
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x52ff9b });
      const led = addPart(gp, GEO.sphereLo, ledMat, [0, 0.40, 0], { scale: 0.065 });
      geophones.push({ group: gp, led, ledMat, dist: gs.dist, baseY: gy });
    }

    // --- Ignition Flash Halo + 30 m Terrain-Conforming Seismic Wave Field ---
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe488,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const flash = addPart(root, GEO.sphere, flashMat, [0.46, 0.35, 0.18], { scale: 0.65 });
    flash.visible = false;

    const field = _buildSeismicField(surface, THUMPER_POS.x, THUMPER_POS.z, groundY);
    root.add(field.mesh);

    state.thumper = {
      item,
      groundY,
      plunger,
      thumperLedMat,
      geophones,
      flash,
      flashMat,
      field,
      active: false,
      t: 0
    };
  }

  // ==========================================================================
  // 3. Interactive Apollo 15 Galileo Hammer & Falcon Feather 1/6g Vacuum Drop
  // ==========================================================================
  function _buildGalileoDrop(surface, group, helpers, geos, state) {
    const { GEO, addPart, sciFiMat } = helpers;

    // Exact lunar vacuum drop physics:
    // Clamps sit on the y = 4.40 m crossbar; specimens suspended at yStart = 3.74 m
    // and fall H = 3.60 m to lunar dust yLand = 0.14 m at g = 1.62 m/s^2 -> tFall = 2.1082 s!
    const yStart = 3.74;
    const yLand = 0.14;
    const dropDist = yStart - yLand;
    const tFall = Math.sqrt((2 * dropDist) / LUNAR_G);

    const item = helpers.addInteractable({
      id: 'moon_galileo_drop',
      label: 'Drop Hammer & Feather',
      badge: 'Galileo 1/6g Vacuum Drop',
      badgeY: 5.75,
      x: GALILEO_POS.x,
      z: GALILEO_POS.z,
      color: 0x62f5ff,
      ringRadius: 2.35,
      radius: 8.0,
      autoRadius: 3.05,
      cooldown: 7.6,
      onTrigger: ({ state: st, helpers: h, firstTime }) => {
        const g = st.galileo;
        g.phase = 'falling';
        g.t = 0;
        g.firstPending = firstTime;
        g.hammer.position.set(-0.92, yStart, 0);
        g.feather.position.set(0.92, yStart, 0);
        g.hammer.rotation.set(0, 0, 0);
        g.feather.rotation.set(0, 0, 0);
        g.syncBar.visible = true;
        g.syncBar.position.y = yStart;
        g.hoistL.visible = false;
        g.hoistR.visible = false;
        g.gateLedMat.color.setHex(0x62f5ff);
        if (h.audio) {
          h.audio.tone?.(1120, { type: 'triangle', dur: 0.09, vol: 0.12, slide: 740, lp: 2800 });
        }
      }
    });

    const root = item.root;
    const rig = new THREE.Group();
    rig.rotation.y = GALILEO_POS.rotY;
    root.add(rig);

    const steelM = sciFiMat(0xdde6f4, { roughness: 0.22, metalness: 0.84, env: 1, rimColor: 0xe6f4ff, rimStrength: 0.36 });
    const darkM = sciFiMat(0x202736, { roughness: 0.45, metalness: 0.65 });
    const goldM = sciFiMat(0xf5bf3e, { roughness: 0.16, metalness: 0.94, env: 1, rimColor: 0xffeaa0, rimStrength: 0.52 });
    const padDustM = sciFiMat(0x525763, { roughness: 0.90, metalness: 0.04 });

    // --- Lunar Test Pad & Dual Target Catch Circles ---
    addPart(rig, GEO.cyl, padDustM, [0, 0.04, 0], { scale: [2.45, 0.06, 1.55] });
    const targetMat = new THREE.MeshBasicMaterial({
      color: 0x8ef8ff, transparent: true, opacity: 0.48,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    for (const tx of [-0.92, 0.92]) {
      const tr = new THREE.Mesh(GEO.torusThin, targetMat);
      tr.position.set(tx, 0.08, 0);
      tr.rotation.x = Math.PI * 0.5;
      tr.scale.set(0.56, 0.56, 0.4);
      rig.add(tr);
    }

    // --- Twin Truss Uprights & Overhead Release Crossbar at y = 4.40 m ---
    for (const px of [-1.78, 1.78]) {
      // Gold Kapton thermal anchor footpad
      addPart(rig, GEO.cyl, goldM, [px, 0.12, 0], { scale: [0.38, 0.16, 0.38] });
      // Twin A-frame pillar legs
      addPart(rig, GEO.cyl, steelM, [px, 2.30, -0.22], { scale: [0.055, 4.46, 0.055], rot: [0.06, 0, 0] });
      addPart(rig, GEO.cyl, steelM, [px, 2.30,  0.22], { scale: [0.055, 4.46, 0.055], rot: [-0.06, 0, 0] });
      // Cross-bracing rungs
      for (let r = 0; r < 4; r++) {
        addPart(rig, GEO.box, darkM, [px, 0.85 + r * 1.0, 0], { scale: [0.08, 0.06, 0.38] });
      }
    }
    // Main release crossbar at y + 4.40 m!
    addPart(rig, GEO.box, steelM, [0, 4.40, 0], { scale: [3.96, 0.18, 0.30] });
    addPart(rig, GEO.box, goldM, [0, 4.54, 0], { scale: [3.68, 0.07, 0.22] });

    // Overhead Apollo 15 Telemetry Signboard (dynamically updates on discovery / Reveal All!)
    const signTex = _makeGalileoSignTex(helpers);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
    surface._propPlates = surface._propPlates || [];
    surface._propPlates.push({
      bodyId: 'moon',
      expId: 'moon_galileo_drop',
      shownKnown: !window.DiscoveryFog || window.DiscoveryFog.isExperimentDiscovered('moon', 'moon_galileo_drop'),
      redraw: () => {
        const oldMap = signMat.map;
        signMat.map = _makeGalileoSignTex(helpers);
        signMat.needsUpdate = true;
        if (oldMap && oldMap !== signMat.map && typeof oldMap.dispose === 'function') oldMap.dispose();
      }
    });
    addPart(rig, GEO.box, darkM, [0, 4.98, 0], { scale: [3.08, 0.72, 0.07] });
    const signFront = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 0.64), signMat);
    signFront.position.set(0, 4.98, 0.042);
    rig.add(signFront);
    const signBack = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 0.64), signMat);
    signBack.position.set(0, 4.98, -0.042);
    signBack.rotation.y = Math.PI;
    rig.add(signBack);

    // Vertical Metric Height Scale Pole (0 m .. 4 m) beside right pillar
    const rulerTex = _makeRulerTex(helpers);
    const rulerBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 4.0),
      new THREE.MeshBasicMaterial({ map: rulerTex, side: THREE.DoubleSide })
    );
    rulerBoard.position.set(1.46, 2.15, 0.02);
    rig.add(rulerBoard);

    // --- Twin Articulated Electromagnetic Release Clamps at y = 4.40 m ---
    const clampJaws = [];
    for (const cx of [-0.92, 0.92]) {
      addPart(rig, GEO.box, goldM, [cx, 4.26, 0], { scale: [0.34, 0.14, 0.24] });
      const jawL = new THREE.Group();
      jawL.position.set(cx - 0.12, 4.18, 0);
      addPart(jawL, GEO.box, steelM, [0.02, -0.14, 0], { scale: [0.045, 0.26, 0.08] });
      rig.add(jawL);
      const jawR = new THREE.Group();
      jawR.position.set(cx + 0.12, 4.18, 0);
      addPart(jawR, GEO.box, steelM, [-0.02, -0.14, 0], { scale: [0.045, 0.26, 0.08] });
      rig.add(jawR);
      clampJaws.push({ jawL, jawR });
    }

    // --- Specimen 1: Gleaming Apollo 15 Geological Aluminum Hammer (1.32 kg) ---
    const hammer = new THREE.Group();
    hammer.position.set(-0.92, yStart, 0);
    rig.add(hammer);
    // Gleaming brushed aluminum-steel hammer head + rock-pick chisel nose
    addPart(hammer, GEO.box, steelM, [0.02, 0.18, 0], { scale: [0.36, 0.13, 0.13] });
    addPart(hammer, GEO.cone, steelM, [0.27, 0.18, 0], { scale: [0.068, 0.18, 0.068], rot: [0, 0, -Math.PI * 0.5] });
    addPart(hammer, GEO.box, goldM, [-0.17, 0.18, 0], { scale: [0.05, 0.14, 0.14] });
    // Tubular aluminum handle + dark textured EVA glove grip + lanyard ring
    addPart(hammer, GEO.cyl, steelM, [0, -0.14, 0], { scale: [0.036, 0.58, 0.036] });
    addPart(hammer, GEO.cyl, darkM, [0, -0.28, 0], { scale: [0.046, 0.26, 0.046] });
    addPart(hammer, GEO.torus, goldM, [0, -0.44, 0], { scale: 0.048 });

    // --- Specimen 2: Delicate White Peregrine Falcon Feather (0.03 kg) ---
    const feather = new THREE.Group();
    feather.position.set(0.92, yStart, 0);
    rig.add(feather);
    const featherTex = _makeFeatherTex(helpers);
    const featherMat = new THREE.MeshBasicMaterial({
      map: featherTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });
    // Crossed twin subtle-dihedral vane planes + 3D ivory quill so it reads crisply from 360 deg!
    const vaneA = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.78), featherMat);
    vaneA.position.y = -0.02;
    vaneA.rotation.y = 0.28;
    feather.add(vaneA);
    const vaneB = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.78), featherMat);
    vaneB.position.y = -0.02;
    vaneB.rotation.y = -0.28;
    feather.add(vaneB);
    addPart(feather, GEO.cyl, sciFiMat(0xf8fbff, { roughness: 0.25 }), [0, -0.02, 0], { scale: [0.012, 0.74, 0.012] });

    // --- Horizontal Optical Sync Laser Bar (proves identical altitude throughout fall!) ---
    const syncBarMat = new THREE.MeshBasicMaterial({
      color: 0x62f5ff, transparent: true, opacity: 0.58,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const syncBar = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.045), syncBarMat);
    syncBar.position.set(0, yStart, 0);
    syncBar.visible = false;
    rig.add(syncBar);

    // --- Twin Magnetic Hoist Reset Beams ---
    const hoistMat = new THREE.MeshBasicMaterial({
      color: 0x62f5ff, transparent: true, opacity: 0.34,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const hoistL = addPart(rig, GEO.cyl, hoistMat, [-0.92, 2.2, 0], { scale: [0.045, 4.1, 0.045] });
    const hoistR = addPart(rig, GEO.cyl, hoistMat, [ 0.92, 2.2, 0], { scale: [0.045, 4.1, 0.045] });
    hoistL.visible = false;
    hoistR.visible = false;

    // --- Optical Touchdown Finish Gates + Twin Expanding Regolith Dust Puffs ---
    const gateLedMat = new THREE.MeshBasicMaterial({ color: 0x62f5ff });
    for (const gx of [-1.42, -0.42, 0.42, 1.42]) {
      addPart(rig, GEO.cyl, darkM, [gx, 0.22, 0.42], { scale: [0.026, 0.40, 0.026] });
      addPart(rig, GEO.sphereLo, gateLedMat, [gx, 0.44, 0.42], { scale: 0.048 });
    }
    const dustMatL = new THREE.MeshBasicMaterial({
      color: 0xdce2ec, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide
    });
    const dustMatR = new THREE.MeshBasicMaterial({
      color: 0xdce2ec, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide
    });
    const dustL = new THREE.Mesh(geos.dustPuffRing, dustMatL);
    dustL.position.set(-0.92, 0.10, 0);
    dustL.visible = false;
    rig.add(dustL);
    const dustR = new THREE.Mesh(geos.dustPuffRing, dustMatR);
    dustR.position.set(0.92, 0.10, 0);
    dustR.visible = false;
    rig.add(dustR);

    // --- Tripod Apollo TV Broadcast Camera Recording the Drop ---
    const tvCam = new THREE.Group();
    tvCam.position.set(0.0, 0, 2.55);
    rig.add(tvCam);
    for (let leg = 0; leg < 3; leg++) {
      const a = (leg / 3) * Math.PI * 2 + 0.5;
      addPart(tvCam, GEO.cyl, steelM, [Math.cos(a) * 0.28, 0.62, Math.sin(a) * 0.28], {
        scale: [0.018, 1.32, 0.018], rot: [Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24]
      });
    }
    addPart(tvCam, GEO.cyl, steelM, [0, 1.32, 0], { scale: [0.11, 0.36, 0.11], rot: [Math.PI * 0.5, 0, 0] });
    addPart(tvCam, GEO.cone, darkM, [0, 1.32, -0.22], { scale: [0.12, 0.14, 0.12], rot: [Math.PI * 0.5, 0, 0] });
    const tallyLedMat = new THREE.MeshBasicMaterial({ color: 0xff4455 });
    addPart(tvCam, GEO.sphereLo, tallyLedMat, [0.08, 1.44, 0.04], { scale: 0.042 });

    // Pre-computed exact world positions for twin dust bursts (zero per-frame allocations!)
    const cosY = Math.cos(GALILEO_POS.rotY), sinY = Math.sin(GALILEO_POS.rotY);
    const impactWorldL = new THREE.Vector3(
      GALILEO_POS.x + (-0.92) * cosY,
      item.y + 0.24,
      GALILEO_POS.z - (-0.92) * sinY
    );
    const impactWorldR = new THREE.Vector3(
      GALILEO_POS.x + (0.92) * cosY,
      item.y + 0.24,
      GALILEO_POS.z - (0.92) * sinY
    );

    state.galileo = {
      item,
      rig,
      hammer,
      feather,
      clampJaws,
      syncBar,
      syncBarMat,
      hoistL,
      hoistR,
      gateLedMat,
      tallyLedMat,
      dustL,
      dustR,
      dustMatL,
      dustMatR,
      impactWorldL,
      impactWorldR,
      yStart,
      yLand,
      tFall,
      phase: 'ready',
      t: 0,
      dustT: 0,
      firstPending: false
    };
  }

  // ==========================================================================
  // 4. Artemis South-Pole Ice Core Rig (x: 24, z: -14, bright sunlit rim!)
  // ==========================================================================
  function _buildArtemisRig(surface, group, helpers, state) {
    const { GEO, addPart, sciFiMat } = helpers;

    const item = helpers.addInteractable({
      id: 'moon_artemis_ice_drill',
      label: 'Extract Ice Core',
      badge: 'Artemis Ice Core Rig',
      badgeY: 6.85,
      x: ARTEMIS_POS.x,
      z: ARTEMIS_POS.z,
      color: 0x55d8ff,
      ringRadius: 2.25,
      radius: 7.8,
      autoRadius: 2.95,
      cooldown: 7.0,
      onTrigger: ({ state: st, helpers: h, firstTime }) => {
        const art = st.artemis;
        art.phase = 'drilling';
        art.t = 0;
        art.firstPending = firstTime;
        art.sparkAccum = 0;
        if (h.audio) {
          h.audio.tone?.(128, { type: 'sawtooth', dur: 0.45, vol: 0.10, slide: 180, lp: 650 });
          h.audio.noise?.({ dur: 0.35, vol: 0.08, freq: 1100, type: 'bandpass', q: 2.2 });
        }
      }
    });

    const root = item.root;
    // Face directly east-southeast overlooking the shadowed South Pole Ice Crater (34, -12)
    const rig = new THREE.Group();
    rig.rotation.y = Math.atan2(34 - ARTEMIS_POS.x, -12 - ARTEMIS_POS.z);
    root.add(rig);

    const whiteM = sciFiMat(0xeef4fc, { roughness: 0.24, metalness: 0.32, env: 1, rimColor: 0x9ef4ff, rimStrength: 0.36 });
    const steelM = sciFiMat(0xcbd6e6, { roughness: 0.22, metalness: 0.85, env: 1 });
    const goldM = sciFiMat(0xf4be3c, { roughness: 0.16, metalness: 0.94, env: 1, rimColor: 0xffeaa0, rimStrength: 0.5 });
    const darkM = sciFiMat(0x202736, { roughness: 0.42, metalness: 0.72 });

    // --- 4-Legged Titanium Lunar Lander Base (deeply grounded on rim bench!) ---
    addPart(rig, GEO.cyl, whiteM, [0, 1.38, 0], { scale: [1.18, 0.52, 1.18] });
    addPart(rig, GEO.cyl, goldM, [0, 1.04, 0], { scale: [1.08, 0.22, 1.08] });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const sx = Math.cos(a), sz = Math.sin(a);
      addPart(rig, GEO.cyl, steelM, [sx * 1.18, 0.56, sz * 1.18], {
        scale: [0.06, 1.72, 0.06], rot: [sz * 0.38, 0, -sx * 0.38]
      });
      addPart(rig, GEO.cyl, goldM, [sx * 1.48, -0.06, sz * 1.48], { scale: [0.34, 0.14, 0.34] });
    }

    // --- Tall Vertical Solar Array Tower (NASA VSAT for low South Pole Sun!) ---
    addPart(rig, GEO.cyl, steelM, [-0.62, 3.65, -0.58], { scale: [0.075, 4.65, 0.075] });
    addPart(rig, GEO.cyl, goldM, [-0.62, 1.85, -0.58], { scale: [0.16, 0.38, 0.16] });
    const solarPivot = new THREE.Group();
    solarPivot.position.set(-0.62, 4.55, -0.58);
    rig.add(solarPivot);

    const solarTex = _makeSolarWingTex(helpers);
    const solarMat = new THREE.MeshBasicMaterial({ map: solarTex, side: THREE.DoubleSide });
    addPart(solarPivot, GEO.box, steelM, [0, 0, 0], { scale: [1.96, 0.07, 0.08] });
    for (const wx of [-0.56, 0.56]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 2.55), solarMat);
      wing.position.set(wx, 0, 0.045);
      solarPivot.add(wing);
      addPart(solarPivot, GEO.box, darkM, [wx, 0, 0], { scale: [0.90, 2.60, 0.03] });
    }
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x55e8ff });
    addPart(rig, GEO.sphereLo, beaconMat, [-0.62, 6.08, -0.58], { scale: 0.11 });

    // --- Forward TRIDENT Ice-Drill Mast & Cryogenic Sample Chamber ---
    addPart(rig, GEO.box, whiteM, [0, 1.82, 0.94], { scale: [0.64, 2.65, 0.24] });
    for (const rx of [-0.24, 0.24]) {
      addPart(rig, GEO.cyl, steelM, [rx, 1.72, 1.12], { scale: [0.032, 2.85, 0.032] });
    }
    addPart(rig, GEO.box, goldM, [0, 3.16, 1.06], { scale: [0.68, 0.18, 0.38] });

    // Animated Helical Auger Drill Assembly (plunges down & extracts frozen core)
    const auger = new THREE.Group();
    auger.position.set(0, 1.32, 1.16);
    rig.add(auger);
    addPart(auger, GEO.cyl, darkM, [0, 0.96, 0], { scale: [0.16, 0.34, 0.16] });
    addPart(auger, GEO.cyl, steelM, [0, -0.10, 0], { scale: [0.055, 1.92, 0.055] });
    for (let fl = 0; fl < 7; fl++) {
      addPart(auger, GEO.torus, steelM, [0, -0.82 + fl * 0.22, 0], {
        scale: 0.095, rot: [Math.PI * 0.5 + 0.36, 0, fl * 0.85]
      });
    }
    addPart(auger, GEO.cone, steelM, [0, -1.14, 0], { scale: [0.085, 0.24, 0.085], rot: [Math.PI, 0, 0] });

    // Transparent Cryogenic Ice Core Chamber + Luminous Extracted Water-Ice Core Rod
    const cryoGlassM = sciFiMat(0x9eefff, {
      roughness: 0.08, metalness: 0.25, opacity: 0.36, transparent: true, env: 1
    });
    addPart(rig, GEO.cyl, cryoGlassM, [0.58, 2.08, 0.72], { scale: [0.18, 1.15, 0.18] });
    addPart(rig, GEO.cyl, steelM, [0.58, 2.68, 0.72], { scale: [0.22, 0.10, 0.22] });
    addPart(rig, GEO.cyl, steelM, [0.58, 1.48, 0.72], { scale: [0.22, 0.10, 0.22] });

    const iceCoreMat = sciFiMat(0x8ef6ff, {
      roughness: 0.06, metalness: 0.18, emissive: 0x4ae4ff, emissiveIntensity: 0.65,
      rimColor: 0xffffff, rimStrength: 0.85, unique: true
    });
    const iceCore = addPart(rig, GEO.cyl, iceCoreMat, [0.58, 1.56, 0.72], { scale: [0.10, 0.10, 0.10] });

    // Compact MSolo Mass Spectrometer + Down-Crater Rim Floodlight Cone
    addPart(rig, GEO.box, whiteM, [-0.52, 1.88, 0.68], { scale: [0.42, 0.34, 0.36] });
    addPart(rig, GEO.sphereLo, beaconMat, [-0.52, 1.94, 0.88], { scale: 0.08 });
    const floodMat = new THREE.MeshBasicMaterial({
      color: 0x9ceeff, transparent: true, opacity: 0.08,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    addPart(rig, GEO.cone, floodMat, [0, 1.25, 3.9], {
      scale: [1.85, 6.2, 1.85], rot: [-1.22, 0, 0]
    });

    // Borehole frost glow halo at the drill entry point
    const boreHaloMat = new THREE.MeshBasicMaterial({
      color: 0x7cf2ff, transparent: true, opacity: 0.18,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const boreHalo = new THREE.Mesh(GEO.torusThin, boreHaloMat);
    boreHalo.position.set(0, 0.12, 1.16);
    boreHalo.rotation.x = Math.PI * 0.5;
    boreHalo.scale.set(0.45, 0.45, 0.4);
    rig.add(boreHalo);

    // Pre-allocated world drill burst position
    const rigRot = rig.rotation.y;
    const drillWorld = new THREE.Vector3(
      ARTEMIS_POS.x + Math.sin(rigRot) * 1.16,
      item.y + 0.25,
      ARTEMIS_POS.z + Math.cos(rigRot) * 1.16
    );

    state.artemis = {
      item,
      solarPivot,
      beaconMat,
      auger,
      iceCore,
      iceCoreMat,
      boreHalo,
      boreHaloMat,
      drillWorld,
      phase: 'idle',
      t: 0,
      sparkAccum: 0,
      firstPending: false
    };
  }

  // ==========================================================================
  // 5. Stark Anorthosite & Mare Basalt Boulders, Rille Outcrops, Ejecta & Glass
  // ==========================================================================
  function _buildLunarGeology(surface, group, helpers, geos, state) {
    const rng = helpers.makeRng(19690720);
    const fogCfg = surface.scene?.fog || null;
    const m4 = new THREE.Matrix4();
    const posV = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const sclV = new THREE.Vector3();
    const eul = new THREE.Euler();
    const col = new THREE.Color();

    // --- A. Bright Powdery Micro-Crater Ejecta Lip Aprons (all 14 sculpted micro-craters!) ---
    const ejectaTex = _makeEjectaApronTex(helpers);
    const ejectaMat = new THREE.MeshBasicMaterial({
      map: ejectaTex,
      transparent: true,
      opacity: 0.50,
      depthWrite: false
    });
    const ejectaInst = new THREE.InstancedMesh(geos.ejectaRing, ejectaMat, MICRO_CRATERS.length);
    for (let i = 0; i < MICRO_CRATERS.length; i++) {
      const c = MICRO_CRATERS[i];
      const cy = surface.getHeight(c.x + c.r * 0.96, c.z);
      posV.set(c.x, cy + 0.08, c.z);
      eul.set(0, rng() * Math.PI * 2, 0);
      quat.setFromEuler(eul);
      sclV.set(c.r, 1, c.r);
      m4.compose(posV, quat, sclV);
      ejectaInst.setMatrixAt(i, m4);
      if (c.pyro) col.setHex(0x885c42); // Darker volcanic pyroclastic collar around Shorty-style crater!
      else col.setHex(0xdde2ec);
      ejectaInst.setColorAt(i, col);
    }
    ejectaInst.instanceMatrix.needsUpdate = true;
    ejectaInst.instanceColor.needsUpdate = true;
    ejectaInst.computeBoundingSphere();
    group.add(ejectaInst);

    // --- B. Hadley Rille Stratified Bedrock Wall Outcrops (44 ledges along both rims!) ---
    const nOutcrops = 44;
    const outcropMat = helpers.rockInstancedMat(0x5b616e, { fog: fogCfg });
    const outcropInst = new THREE.InstancedMesh(geos.outcropGeo, outcropMat, nOutcrops);
    for (let i = 0; i < nOutcrops; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const u = (Math.floor(i / 2) + 0.35 + rng() * 0.35) / (nOutcrops * 0.5);
      const rx = _lerp(-45, 12.5, u);
      const cz = _rilleCenterZ(rx);
      const w = _rilleHalfWidth(rx);
      const rz = cz + side * (w * (0.94 + rng() * 0.24));
      if (!helpers.isClear(rx, rz, 4.2) || Math.hypot(rx - (-15.5), rz - (-12.5)) < 4.5) {
        sclV.setScalar(0.001);
        posV.set(rx, -20, rz);
        quat.identity();
      } else {
        const slopeTan = (_rilleCenterZ(rx + 0.5) - _rilleCenterZ(rx - 0.5));
        const yaw = -Math.atan2(slopeTan, 1.0) + (rng() - 0.5) * 0.25;
        const ry = surface.getHeight(rx, rz);
        const s = 0.72 + rng() * 0.82;
        posV.set(rx, ry + 0.08, rz);
        eul.set(side * 0.14, yaw, (rng() - 0.5) * 0.12);
        quat.setFromEuler(eul);
        sclV.set(s * (1.0 + rng() * 0.45), s * (0.65 + rng() * 0.45), s * 0.95);
      }
      m4.compose(posV, quat, sclV);
      outcropInst.setMatrixAt(i, m4);
      const sh = 0.78 + rng() * 0.34;
      outcropInst.setColorAt(i, col.setRGB(sh * 0.96, sh * 0.98, sh * 1.03));
    }
    outcropInst.instanceMatrix.needsUpdate = true;
    outcropInst.instanceColor.needsUpdate = true;
    outcropInst.computeBoundingSphere();
    group.add(outcropInst);

    // --- C. Sunlit Highland White Anorthosite Boulders (84 angular high-contrast clasts) ---
    const nAnorth = 84;
    const anorthMat = helpers.rockInstancedMat(0xe6ebf4, { fog: fogCfg });
    const anorthInst = new THREE.InstancedMesh(geos.anorthGeo, anorthMat, nAnorth);
    let ai = 0;
    for (let i = 0; i < nAnorth; i++) {
      let x, z;
      if (i < 28) {
        // Clustered around our 14 fresh micro-crater rims
        const cr = MICRO_CRATERS[i % MICRO_CRATERS.length];
        const a = rng() * Math.PI * 2;
        const rad = cr.r * (0.96 + rng() * 0.58);
        x = cr.x + Math.cos(a) * rad;
        z = cr.z + Math.sin(a) * rad;
      } else if (i < 48) {
        // Scattered bright highland clasts near Tycho ejecta rays & rim shoulders
        const a = rng() * Math.PI * 2;
        const rad = 22.5 + rng() * 24;
        x = 4 + Math.cos(a) * rad;
        z = -40 + Math.sin(a) * rad;
      } else {
        x = (rng() - 0.5) * 145;
        z = (rng() - 0.5) * 135;
      }

      if (!_isMoonSceneryClear(x, z, helpers, 4.5)) {
        posV.set(0, -30, 0);
        sclV.setScalar(0.001);
        quat.identity();
      } else {
        const y = surface.getHeight(x, z);
        const s = 0.24 + Math.pow(rng(), 2.2) * 1.18;
        posV.set(x, y + s * 0.28, z);
        eul.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
        quat.setFromEuler(eul);
        sclV.set(s * (0.85 + rng() * 0.45), s * (0.68 + rng() * 0.42), s * (0.85 + rng() * 0.45));
      }
      m4.compose(posV, quat, sclV);
      anorthInst.setMatrixAt(ai, m4);
      const bright = 0.88 + rng() * 0.14;
      anorthInst.setColorAt(ai, col.setRGB(bright, bright * 1.01, bright * 1.03));
      ai++;
    }
    anorthInst.instanceMatrix.needsUpdate = true;
    anorthInst.instanceColor.needsUpdate = true;
    anorthInst.computeBoundingSphere();
    group.add(anorthInst);

    // --- D. Dark Vesicular Mare Basalt Boulders (94 high-contrast charcoal blocks) ---
    const nBasalt = 94;
    const basaltMat = helpers.rockInstancedMat(0x525763, { fog: fogCfg });
    const basaltInst = new THREE.InstancedMesh(geos.basaltGeo, basaltMat, nBasalt);
    for (let i = 0; i < nBasalt; i++) {
      let x, z;
      if (i < 30) {
        // Dark volcanic mare basalt boulders perched along Hadley Rille outer shoulder
        const side = i % 2 === 0 ? -1 : 1;
        const rx = _lerp(-46, 13, rng());
        x = rx;
        z = _rilleCenterZ(rx) + side * (_rilleHalfWidth(rx) + 1.1 + rng() * 3.8);
      } else if (i < 54) {
        // Rim cobbles ejected around micro-craters
        const cr = MICRO_CRATERS[i % MICRO_CRATERS.length];
        const a = rng() * Math.PI * 2;
        const rad = cr.r * (0.92 + rng() * 0.72);
        x = cr.x + Math.cos(a) * rad;
        z = cr.z + Math.sin(a) * rad;
      } else {
        x = (rng() - 0.5) * 155;
        z = (rng() - 0.5) * 145;
      }

      if (!_isMoonSceneryClear(x, z, helpers, 4.5)) {
        posV.set(0, -30, 0);
        sclV.setScalar(0.001);
        quat.identity();
      } else {
        const y = surface.getHeight(x, z);
        const s = 0.22 + Math.pow(rng(), 2.1) * 1.15;
        posV.set(x, y + s * 0.24, z);
        eul.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
        quat.setFromEuler(eul);
        sclV.set(s * (1.0 + rng() * 0.45), s * (0.62 + rng() * 0.36), s * (0.85 + rng() * 0.42));
      }
      m4.compose(posV, quat, sclV);
      basaltInst.setMatrixAt(i, m4);
      const tone = 0.74 + rng() * 0.32;
      basaltInst.setColorAt(i, col.setRGB(tone * 0.96, tone * 0.98, tone * 1.04));
    }
    basaltInst.instanceMatrix.needsUpdate = true;
    basaltInst.instanceColor.needsUpdate = true;
    basaltInst.computeBoundingSphere();
    group.add(basaltInst);

    // --- E. Shimmering Micrometeorite Glass Beads & Apollo 17 Orange Volcanic Glass ---
    const beadCount = 260;
    const bPos = new Float32Array(beadCount * 3);
    const bCol = new Float32Array(beadCount * 3);
    const bSeed = new Float32Array(beadCount);
    const bSize = new Float32Array(beadCount);

    const pyroCrater = MICRO_CRATERS[5]; // Apollo 17 Shorty-Crater orange glass deposit
    for (let i = 0; i < beadCount; i++) {
      let x, z, isOrange = false;
      if (i < 42) {
        // Apollo 17 fiery-orange pyroclastic glass beads glistening around crater #5!
        const a = rng() * Math.PI * 2;
        const rad = pyroCrater.r * (0.68 + rng() * 0.88);
        x = pyroCrater.x + Math.cos(a) * rad;
        z = pyroCrater.z + Math.sin(a) * rad;
        isOrange = true;
      } else if (i < 130) {
        // Fresh micro-crater impact-melt glass beads catching harsh vacuum Sun
        const cr = MICRO_CRATERS[i % MICRO_CRATERS.length];
        const a = rng() * Math.PI * 2;
        const rad = cr.r * (0.75 + rng() * 0.95);
        x = cr.x + Math.cos(a) * rad;
        z = cr.z + Math.sin(a) * rad;
      } else {
        // Scattered regolith agglutinate glass spherules across the lunar mare
        x = (rng() - 0.5) * 105;
        z = (rng() - 0.5) * 95;
      }
      const y = surface.getHeight(x, z) + 0.08 + rng() * 0.06;
      bPos[i * 3] = x;
      bPos[i * 3 + 1] = y;
      bPos[i * 3 + 2] = z;

      if (isOrange) {
        bCol[i * 3] = 1.0;
        bCol[i * 3 + 1] = 0.54 + rng() * 0.22;
        bCol[i * 3 + 2] = 0.14 + rng() * 0.14;
      } else {
        const tint = 0.88 + rng() * 0.12;
        bCol[i * 3] = tint;
        bCol[i * 3 + 1] = tint * 0.98 + 0.02;
        bCol[i * 3 + 2] = 1.0;
      }
      bSeed[i] = rng() * 62.83;
      bSize[i] = isOrange ? (5.5 + rng() * 4.5) : (4.2 + rng() * 4.8);
    }

    const beadGeo = new THREE.BufferGeometry();
    beadGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    beadGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(bCol, 3));
    beadGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(bSeed, 1));
    beadGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(bSize, 1));

    const sunDirInit = surface.sunDir
      ? surface.sunDir.clone().normalize()
      : new THREE.Vector3(-0.48, 0.44, -0.76).normalize();

    const beadMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunDirInit }
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSeed;
        attribute float aSize;
        uniform float uTime;
        uniform vec3 uSunDir;
        varying vec3 vColor;
        varying float vGlint;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec3 V = normalize(cameraPosition - wp.xyz);
          // Random tilted micro-facet normal per glass bead for razor-sharp view-dependent sparkle
          vec3 N = normalize(vec3(sin(aSeed * 1.7) * 0.55, 0.88, cos(aSeed * 2.3) * 0.55));
          vec3 H = normalize(normalize(uSunDir) + V);
          float spec = pow(max(dot(N, H), 0.0), 18.0);
          float pulse = 0.45 + 0.55 * pow(max(0.0, sin(uTime * 2.4 + aSeed)), 4.0);
          float dist = length(cameraPosition - wp.xyz);
          float distFade = 1.0 - smoothstep(42.0, 95.0, dist);
          vGlint = clamp((0.28 + spec * 1.9) * pulse * distFade, 0.0, 1.4);
          vColor = aColor;
          vec4 mv = viewMatrix * wp;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * (18.0 / max(-mv.z, 2.0)) * (0.7 + 0.65 * vGlint), 1.5, 11.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vGlint;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(p, p);
          if (r2 > 1.0) discard;
          float core = exp(-r2 * 7.5);
          float star = exp(-abs(p.x) * 8.0) * exp(-abs(p.y) * 2.4) + exp(-abs(p.y) * 8.0) * exp(-abs(p.x) * 2.4);
          float a = clamp((core + star * 0.42) * vGlint, 0.0, 1.0);
          vec3 col = mix(vColor, vec3(1.0), core * 0.72);
          gl_FragColor = vec4(col * a, a);
        }
      `
    });
    const beads = new THREE.Points(beadGeo, beadMat);
    beads.frustumCulled = false;
    group.add(beads);
    state.beadMat = beadMat;
  }

  // ==========================================================================
  // Register Moon Planet Module
  // ==========================================================================
  registerPlanetModule('moon', {
    heightOffset(x, z, baseH) {
      let delta = 0;

      // Smoothly protect key landmarks & flat instrument pads from terrain warping
      const mTranq = _flatPadMask(x, z, -24, -20, 9.5, 14.5);
      const mAlsep = _flatPadMask(x, z, -15.5, -12.5, 3.6, 7.0);
      const mTycho = _flatPadMask(x, z, 4, -40, 19.0, 25.0);
      const mSouth = _flatPadMask(x, z, 34, -12, 13.0, 18.0);
      const mRetro = _flatPadMask(x, z, -7.8, 3.8, 5.2, 8.8);
      const mLrv   = _flatPadMask(x, z, -17.4, -2.4, 4.4, 8.2);
      const mGal   = _flatPadMask(x, z, GALILEO_POS.x, GALILEO_POS.z, 4.4, 8.2);
      const siteMask = mTranq * mAlsep * mTycho * mSouth * mRetro * mLrv * mGal;

      // 1. Sinuous Hadley-Style Lunar Rille meandering across mid-field (z ~ -14.5..-7.5)
      const rEnd = _rilleEndMask(x);
      if (rEnd > 0.001) {
        const cz = _rilleCenterZ(x);
        const dz = Math.abs(z - cz);
        if (dz < 9.5) {
          const w = _rilleHalfWidth(x);
          const u = dz / w;
          const trough = u < 1.8 ? -1.65 * Math.exp(-Math.pow(u, 2.6)) : 0;
          const levee = 0.38 * Math.exp(-Math.pow((u - 1.28) / 0.42, 2));
          delta += (trough + levee) * rEnd * mTranq * mAlsep * mLrv * mSouth;
        }
      }

      // 2. Crisp Fresh Micro-Craters (r = 2.5-4.4 m) with Raised Ejecta Lips
      for (let i = 0; i < MICRO_CRATERS.length; i++) {
        const c = MICRO_CRATERS[i];
        const dx = x - c.x, dz = z - c.z;
        const maxD = c.r * 1.65;
        if (dx > maxD || dx < -maxD || dz > maxD || dz < -maxD) continue;
        const d = Math.hypot(dx, dz);
        if (d >= maxD) continue;
        const u = d / c.r;
        const bowl = u < 0.94 ? -c.d * Math.pow(Math.cos((u / 0.94) * Math.PI * 0.5), 1.15) : 0;
        const lip = (0.115 * c.r) * Math.exp(-Math.pow((u - 0.98) / 0.18, 2));
        delta += bowl + lip;
      }

      // 3. Subtle Undulating Mare Regolith Swells
      if (typeof fbm2 === 'function') {
        const swell = fbm2(x * 0.048 + 11.3, z * 0.048 - 7.1, 2) * 0.48
          + Math.sin(x * 0.065 + z * 0.04) * 0.18;
        delta += swell * siteMask;
      }

      // 4. Artemis Sunlit Rim Overlook Promontory Bench at (24, -14)
      const dArt = Math.hypot(x - ARTEMIS_POS.x, z - ARTEMIS_POS.z);
      if (dArt < 6.5) {
        delta += Math.exp(-Math.pow(dArt / 3.4, 2.4)) * 1.45;
      }

      return delta;
    },

    onEnterSky(surface) {
      // Crisp airless Apollo Hasselblad contrast: razor-sharp solar highlight & deep obsidian void
      if (surface.scene && surface.scene.background && surface.scene.background.setHex) {
        surface.scene.background.setHex(0x010206);
      }
      if (surface.scene && surface.scene.fog) {
        surface.scene.fog.color.setHex(0x02040a);
        surface.scene.fog.near = 155;
        surface.scene.fog.far = 450;
      }
      if (surface.sunL) {
        surface.sunL.color.setHex(0xfffdf8);
        surface.sunL.intensity = 2.75;
      }
      if (surface.hemi) {
        surface.hemi.color.setHex(0x6c727e);
        surface.hemi.groundColor.setHex(0x474b54);
        surface.hemi.intensity = 0.94;
      }
      if (typeof GLOBAL_SKY_COL !== 'undefined') GLOBAL_SKY_COL.value.setHex(0x6c727e);
      if (typeof GLOBAL_GROUND_COL !== 'undefined') GLOBAL_GROUND_COL.value.setHex(0x474b54);
    },

    build(surface, group, helpers) {
      const geos = _getSharedGeos(helpers);
      const state = {
        scratchV: new THREE.Vector3(),
        dustBurstOpts: {
          count: 20, speed: 3.6, size: 0.34, life: 0.68,
          colors: [0xdce2ec, 0xa8b0be, 0xffd24a, 0x8ef8ff]
        },
        drillBurstOpts: {
          count: 10, speed: 3.2, size: 0.28, life: 0.55,
          colors: [0x8ef8ff, 0xeef8ff, 0xb8c2d0]
        },
        lrv: null,
        thumper: null,
        galileo: null,
        artemis: null,
        beadMat: null
      };

      // Register all 3 interactive stations FIRST so helpers.isClear automatically protects them
      _buildAlsepThumper(surface, group, helpers, state);
      _buildGalileoDrop(surface, group, helpers, geos, state);
      _buildArtemisRig(surface, group, helpers, state);

      // Build Apollo LRV Park, tracks, bootprints & geological gnomon
      state.lrv = _buildApolloLRV(surface, group, helpers, geos);

      // Build stark airless boulders, Hadley Rille bedrock outcrops, ejecta & glass beads
      _buildLunarGeology(surface, group, helpers, geos, state);

      return state;
    },

    update(dt, t, ctx) {
      const { surface, state, helpers } = ctx;
      if (!state) return;
      const reduced = helpers.isReducedMotion();

      // 1. Micrometeorite glass bead vacuum sunlight glint
      if (state.beadMat) {
        state.beadMat.uniforms.uTime.value = reduced ? 0.5 : t;
      }

      // 2. ALSEP Moonquake Seismic Thumper + 30 m Crust Shockwave + Bell Ringing
      const th = state.thumper;
      if (th) {
        if (th.active) {
          th.t += dt;
          const wt = th.t;

          // Physical thumper plunger slam & rebound
          if (wt < 0.14) {
            th.plunger.position.y = -0.22 * (wt / 0.14);
          } else if (wt < 0.48) {
            th.plunger.position.y = -0.22 * (1 - (wt - 0.14) / 0.34);
          } else {
            th.plunger.position.y = 0;
          }

          // Mortar flash flare decay
          if (wt < 0.32) {
            const fu = wt / 0.32;
            th.flash.visible = true;
            th.flash.scale.setScalar(0.65 + fu * 2.2);
            th.flashMat.opacity = (1 - fu) * 0.85;
          } else {
            th.flash.visible = false;
          }

          // Update terrain-conforming 30 m seismic wavefront shader
          const fade = 1 - _smooth(3.4, 4.5, wt);
          th.field.mat.uniforms.uWaveTime.value = wt;
          th.field.mat.uniforms.uFade.value = fade;

          // Sequential geophone pulse + subtle seismic vibration as wavefronts pass each pod!
          const rS = Math.max(0, (wt - 0.14) * 13.8);
          for (let i = 0; i < th.geophones.length; i++) {
            const gp = th.geophones[i];
            const waveHit = Math.exp(-Math.pow((gp.dist - rS) / 2.2, 2));
            const ring = Math.exp(-wt * 0.75) * (0.5 + 0.5 * Math.sin(wt * 18 - gp.dist));
            gp.led.scale.setScalar(0.065 + (waveHit * 0.075 + ring * 0.025));
            if (waveHit > 0.35) gp.ledMat.color.setHex(0xffd24a);
            else if (ring > 0.35) gp.ledMat.color.setHex(0x8ef8ff);
            else gp.ledMat.color.setHex(0x52ff9b);
          }

          // Subtle resonant moonquake oscillation on the neighboring LRV whip antenna
          if (state.lrv && state.lrv.lrvWhip && !reduced) {
            const decay = Math.exp(-wt * 0.85);
            state.lrv.lrvWhip.rotation.z = Math.sin(wt * 22.0) * 0.12 * decay;
            state.lrv.lrvWhip.rotation.x = Math.cos(wt * 17.5) * 0.07 * decay;
          }
          // Gentle tremor feedback near epicenter
          if (!reduced && wt < 0.85 && surface.camShakeY !== undefined) {
            const dPlayer = Math.hypot(surface.pos.x - THUMPER_POS.x, surface.pos.z - THUMPER_POS.z);
            if (dPlayer < 32) {
              const str = (1 - dPlayer / 32) * (1 - wt / 0.85) * 0.16;
              surface.camShakeY = Math.max(surface.camShakeY, str);
            }
          }

          if (wt >= 4.55) {
            th.active = false;
            th.field.mesh.visible = false;
            th.flash.visible = false;
            th.plunger.position.y = 0;
            if (state.lrv && state.lrv.lrvWhip) state.lrv.lrvWhip.rotation.set(0, 0, 0);
            for (let i = 0; i < th.geophones.length; i++) {
              th.geophones[i].led.scale.setScalar(0.065);
              th.geophones[i].ledMat.color.setHex(0x52ff9b);
            }
          }
        } else {
          // Idle status pulse on thumper beacon
          const idleP = 0.5 + 0.5 * Math.sin(t * 2.6);
          th.thumperLedMat.color.setRGB(1.0, 0.78 + idleP * 0.18, 0.25 + idleP * 0.25);
        }
      }

      // 3. Apollo 15 Galileo Hammer & Falcon Feather 1/6g Vacuum Drop Physics
      const gal = state.galileo;
      if (gal) {
        // Blinking TV camera tally light
        const recBlink = Math.sin(t * 5.0) > 0;
        gal.tallyLedMat.color.setHex(gal.phase === 'falling' ? 0x52ff9b : (recBlink ? 0xff4455 : 0x551822));

        // Clamp jaw articulation angle
        const jawOpen = (gal.phase === 'falling' || gal.phase === 'landed') ? 0.42 : 0.0;
        for (let i = 0; i < gal.clampJaws.length; i++) {
          const cj = gal.clampJaws[i];
          cj.jawL.rotation.z = _lerp(cj.jawL.rotation.z, -jawOpen, Math.min(1, dt * 14));
          cj.jawR.rotation.z = _lerp(cj.jawR.rotation.z,  jawOpen, Math.min(1, dt * 14));
        }

        if (gal.phase === 'falling') {
          gal.t += dt;
          const elapsed = gal.t;
          // True 1/6g lunar vacuum kinematics: y = yStart - 0.5 * 1.62 * t^2 (ZERO air drag!)
          const yNow = Math.max(gal.yLand, gal.yStart - 0.5 * LUNAR_G * elapsed * elapsed);
          gal.hammer.position.y = yNow;
          gal.feather.position.y = yNow;
          gal.syncBar.position.y = yNow;
          gal.syncBarMat.opacity = 0.46 + 0.24 * Math.sin(elapsed * 20.0);

          if (elapsed >= gal.tFall) {
            // EXACT SIMULTANEOUS TOUCHDOWN!
            gal.hammer.position.y = gal.yLand;
            gal.feather.position.y = gal.yLand;
            gal.syncBar.visible = false;
            gal.phase = 'landed';
            gal.t = 0;
            gal.dustT = 0.001;
            gal.dustL.visible = true;
            gal.dustR.visible = true;
            gal.gateLedMat.color.setHex(0x52ff9b);

            // Twin regolith dust puffs & sparkles at both exact impact pads!
            if (surface.fx) {
              surface.fx.burst(gal.impactWorldL, state.dustBurstOpts);
              surface.fx.burst(gal.impactWorldR, state.dustBurstOpts);
            }
            if (helpers.audio) {
              helpers.audio.tone?.(96, { type: 'sine', dur: 0.22, vol: 0.20, slide: 54, lp: 280 });
              helpers.audio.tone?.(523.25, { type: 'sine', dur: 0.42, vol: 0.14, at: 0.02, echo: true });
              helpers.audio.tone?.(783.99, { type: 'sine', dur: 0.48, vol: 0.14, at: 0.02, echo: true });
              if (gal.firstPending) helpers.audio.crystal?.(true);
            }
            if (gal.firstPending) {
              helpers.awardCrystals(6);
              helpers.showBanner('🔨🪶 "How about that! In a vacuum with zero air resistance, hammer & feather hit together!" (+6 ◆)', 4.8);
              gal.firstPending = false;
            } else {
              helpers.showBanner('🔨🪶 "How about that! In a vacuum with zero air resistance, hammer & feather hit together!" (Δt = 0.000 s · 1.62 m/s²)', 4.2);
            }
          }
        } else if (gal.phase === 'landed') {
          gal.t += dt;
          // Natural inelastic settle onto the powdery regolith dust
          const settle = _smooth(0, 0.16, gal.t);
          gal.hammer.rotation.z = settle * 1.38;
          gal.hammer.rotation.x = settle * 0.28;
          gal.feather.rotation.z = -settle * 1.44;
          gal.feather.rotation.x = settle * 0.35;

          if (gal.t >= 3.45) {
            gal.phase = 'hoisting';
            gal.t = 0;
            gal.hoistL.visible = true;
            gal.hoistR.visible = true;
          }
        } else if (gal.phase === 'hoisting') {
          gal.t += dt;
          const u = _smooth(0, 1.35, gal.t);
          const yNow = _lerp(gal.yLand, gal.yStart, u);
          gal.hammer.position.y = yNow;
          gal.feather.position.y = yNow;
          gal.hammer.rotation.z = (1 - u) * 1.38;
          gal.hammer.rotation.x = (1 - u) * 0.28;
          gal.feather.rotation.z = -(1 - u) * 1.44;
          gal.feather.rotation.x = (1 - u) * 0.35;

          if (gal.t >= 1.35) {
            gal.phase = 'ready';
            gal.t = 0;
            gal.hammer.position.y = gal.yStart;
            gal.feather.position.y = gal.yStart;
            gal.hammer.rotation.set(0, 0, 0);
            gal.feather.rotation.set(0, 0, 0);
            gal.hoistL.visible = false;
            gal.hoistR.visible = false;
            gal.gateLedMat.color.setHex(0x62f5ff);
            helpers.audio?.tick?.();
          }
        }

        // Expanding twin regolith dust puff rings on impact
        if (gal.dustT > 0) {
          gal.dustT += dt;
          const du = gal.dustT / 0.85;
          if (du >= 1) {
            gal.dustT = 0;
            gal.dustL.visible = false;
            gal.dustR.visible = false;
          } else {
            const sc = 0.28 + du * 1.25;
            const op = (1 - du) * (1 - du) * 0.72;
            gal.dustL.scale.setScalar(sc);
            gal.dustR.scale.setScalar(sc);
            gal.dustMatL.opacity = op;
            gal.dustMatR.opacity = op;
          }
        }
      }

      // 4. Artemis South-Pole Vertical Solar Tower & Ice Core Drill Mast
      const art = state.artemis;
      if (art) {
        // Gentle solar-tracking sweep on the South Pole VSAT vertical array
        if (!reduced) {
          art.solarPivot.rotation.y = Math.sin(t * 0.25) * 0.32;
        }
        const bPulse = 0.5 + 0.5 * Math.sin(t * 3.8);
        art.beaconMat.color.setRGB(0.28 + bPulse * 0.35, 0.84 + bPulse * 0.16, 1.0);

        if (art.phase === 'drilling') {
          art.t += dt;
          const du = _clamp(art.t / 1.9, 0, 1);
          art.auger.rotation.y += dt * (reduced ? 5.0 : 18.0);
          art.auger.position.y = _lerp(1.32, 0.26, du);
          art.boreHalo.scale.setScalar(0.45 + Math.sin(art.t * 18.0) * 0.08 + du * 0.25);
          art.boreHaloMat.opacity = 0.45 + 0.35 * Math.sin(art.t * 15.0);

          art.sparkAccum += dt;
          if (art.sparkAccum >= 0.32) {
            art.sparkAccum = 0;
            if (surface.fx) surface.fx.burst(art.drillWorld, state.drillBurstOpts);
          }

          if (art.t >= 1.9) {
            art.phase = 'extracting';
            art.t = 0;
            helpers.audio?.tone?.(440, { type: 'sine', dur: 0.35, vol: 0.12, slide: 660, lp: 2000, echo: true });
          }
        } else if (art.phase === 'extracting') {
          art.t += dt;
          const eu = _smooth(0, 1.5, art.t);
          art.auger.rotation.y += dt * (reduced ? 3.0 : 9.0);
          art.auger.position.y = _lerp(0.26, 1.32, eu);
          // Luminous frozen water-ice core rod rises into the cryogenic cylinder!
          art.iceCore.scale.set(0.11, 0.12 + eu * 0.86, 0.11);
          art.iceCore.position.y = 1.56 + eu * 0.48;
          art.boreHaloMat.opacity = 0.55 * (1 - eu * 0.65);

          if (art.t >= 1.5) {
            art.phase = 'display';
            art.t = 0;
            if (helpers.audio) {
              helpers.audio.tone?.(880, { type: 'sine', dur: 0.45, vol: 0.14, slide: 1320, lp: 3200, echo: true });
              if (art.firstPending) helpers.audio.crystal?.(true);
            }
            if (art.firstPending) {
              helpers.awardCrystals(6);
              helpers.showBanner('❄️ Artemis South-Pole Ice Core extracted! Ancient water-ice frozen in shadowed lunar craters will supply drinking water & rocket fuel! (+6 ◆)', 4.8);
              art.firstPending = false;
            } else {
              helpers.showBanner('❄️ Artemis Ice Core sample sealed! Pure H₂O water-ice confirmed in permanently shadowed South Pole regolith!', 3.8);
            }
          }
        } else if (art.phase === 'display') {
          art.t += dt;
          art.iceCore.rotation.y += dt * 0.9;
          art.boreHaloMat.opacity = 0.22;
          if (art.t >= 3.2) {
            art.phase = 'idle';
            art.t = 0;
            art.iceCore.scale.set(0.10, 0.10, 0.10);
            art.iceCore.position.y = 1.56;
          }
        } else {
          art.boreHaloMat.opacity = 0.14 + bPulse * 0.08;
        }
      }
    }
  });
})();
