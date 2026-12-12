// ============================================================================
// 10f-eve-hud-flight.js — EveHud mixin: semicircular ship HUD + hairline target brackets
// (split from its predecessor in JS_FILES; shares the same global scope)
// ============================================================================

// Real gravitational parameters GM (km^3 / s^2) for truthful orbital velocities across every world
const BODY_GM_KM3_S2 = {
  sun: 132712440018,
  mercury: 22032,
  venus: 324859,
  earth: 398600.44,
  moon: 4904.87,
  mars: 42828.37,
  phobos: 0.00071,
  deimos: 0.000096,
  vesta: 17.29,
  ceres: 62.63,
  pallas: 13.6,
  hygiea: 5.8,
  jupiter: 126686534,
  io: 5959.9,
  europa: 3202.7,
  ganymede: 9887.8,
  callisto: 7179.3,
  saturn: 37931187,
  mimas: 2.5,
  enceladus: 7.2,
  tethys: 41.2,
  dione: 73.1,
  rhea: 153.9,
  titan: 8978.1,
  hyperion: 0.37,
  iapetus: 120.5,
  chiron: 0.32,
  chariklo: 0.47,
  uranus: 5793939,
  miranda: 4.4,
  ariel: 83.5,
  umbriel: 85.1,
  titania: 226.9,
  oberon: 205.3,
  neptune: 6836529,
  proteus: 2.9,
  triton: 1428.5,
  nereid: 2.1,
  pluto: 869.6,
  charon: 105.9,
  orcus: 42.5,
  vanth: 5.8,
  haumea: 267.4,
  hiiaka: 1.2,
  namaka: 0.12,
  quaoar: 80.1,
  weywot: 0.12,
  makemake: 206.8,
  mk2: 0.13,
  eris: 1108.0,
  dysnomia: 5.5,
  gonggong: 116.8,
  xiangliu: 0.2,
  sedna: 66.7,
  planet_nine: 2000000,
  comet: 1.468e-5
};

// Shared truthful local orbital / station-keeping speed (km/s) used by both OrbitPilot HUD & WarpDrive decel
// Supports both object targetRef ({ kind, id }, shipPos, worldObj, sigsObj, boostMul)
// and direct shorthand computeOrbitSpeedKmS('comet', altKm, boostMul).
function computeOrbitSpeedKmS(targetRef, shipPos, worldObj, sigsObj, boostMul = 1.0) {
  if (!targetRef) return 1.0 * boostMul;
  if (typeof targetRef === 'string') {
    const gmStr = BODY_GM_KM3_S2[targetRef];
    const altKm = (typeof shipPos === 'number' && isFinite(shipPos)) ? Math.max(0, shipPos) : 0;
    const bMul = (typeof worldObj === 'number' && isFinite(worldObj)) ? worldObj : 1.0;
    if (gmStr > 0) {
      const rBody = (typeof REAL_BODY_RADIUS_KM !== 'undefined' && REAL_BODY_RADIUS_KM[targetRef]) || 5.5;
      const rKm = Math.max(rBody + altKm, 1);
      return Math.max(1e-6, Math.min(Math.sqrt(gmStr / rKm), 450)) * bMul;
    }
    return 0.5 * bMul;
  }

  const w = worldObj || (typeof world !== 'undefined' ? world : null);
  const s = sigsObj || (typeof signatures !== 'undefined' ? signatures : null);

  if (targetRef.kind === 'sig') {
    const it = s && typeof s.get === 'function' ? s.get(targetRef.id) : null;
    const linked = targetRef.id === 'halley_core' ? 'comet' : it?.def?.linkedBody;
    if (linked && BODY_GM_KM3_S2[linked] && w?.bodies && shipPos && typeof computeSpaceGapKm === 'function') {
      const lRec = w.bodies.get(linked);
      if (lRec && lRec.worldPos) {
        const dUnits = shipPos.distanceTo(lRec.worldPos);
        const soiLim = linked === 'comet'
          ? 48
          : lRec.parentId
            ? (typeof _moonCloseOuterUnits === 'function' ? _moonCloseOuterUnits(lRec) : 28)
            : (typeof getBodySoiUnits === 'function' ? getBodySoiUnits(lRec) : 140);
        if (dUnits <= soiLim) {
          const altKm = computeSpaceGapKm(shipPos, lRec.worldPos, lRec.radius, lRec, w);
          const rKm = Math.max(((typeof REAL_BODY_RADIUS_KM !== 'undefined' && REAL_BODY_RADIUS_KM[linked]) || 500) + altKm, 1);
          const vGrav = Math.sqrt(BODY_GM_KM3_S2[linked] / rKm);
          return Math.max(1e-6, Math.min(vGrav, 450)) * boostMul;
        }
      }
    }
    return 0.4 * boostMul; // Deep-space probe / asteroid station-keeping flyby
  }

  const id = targetRef.id;
  const gm = BODY_GM_KM3_S2[id];
  if (gm > 0 && w?.bodies && shipPos && typeof computeSpaceGapKm === 'function' && typeof REAL_BODY_RADIUS_KM !== 'undefined') {
    const orbRec = w.bodies.get(id);
    if (orbRec && orbRec.worldPos) {
      const altKm = computeSpaceGapKm(shipPos, orbRec.worldPos, orbRec.radius, orbRec, w);
      const rKm = Math.max((REAL_BODY_RADIUS_KM[id] || 500) + altKm, 1);
      const vGrav = Math.sqrt(gm / rKm);
      return Math.max(1e-6, Math.min(vGrav, 450)) * boostMul;
    }
  }
  return 0.5 * boostMul;
}

Object.assign(EveHud.prototype, {
  _isCinematicBusy() {
    return !!(typeof window !== 'undefined' && (window.CameraDirector?.busy || window.FirstLight?.active));
  },

  _ensureScaleLens() {
    if (this._scaleLensInit || typeof document === 'undefined') return;
    const wrap = document.querySelector('#ship-hud .ship-arc-wrap');
    if (!wrap) return;
    this._scaleLensInit = true;

    if (!document.getElementById('v65-scale-lens-css')) {
      const st = document.createElement('style');
      st.id = 'v65-scale-lens-css';
      st.textContent = `
        #hud-scale-lens-box {
          position: absolute;
          left: 50%;
          bottom: calc(100% + 4px);
          transform: translateX(-50%);
          z-index: 12;
          display: flex;
          flex-direction: column;
          align-items: center;
          pointer-events: none;
        }
        #hud-scale-lens-box.hidden { display: none !important; }
        #hud-scale-lens {
          pointer-events: auto;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 3px 9px;
          border-radius: 99px;
          border: 1px solid rgba(110, 231, 255, 0.36);
          background: rgba(5, 13, 28, 0.76);
          backdrop-filter: blur(8px);
          color: #bfeaff;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 9.5px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          cursor: pointer;
          white-space: nowrap;
          opacity: 0.78;
          transition: opacity 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, transform 0.15s ease;
        }
        #hud-scale-lens.fast {
          opacity: 1;
          border-color: rgba(255, 209, 102, 0.62);
          color: #fff4d4;
          box-shadow: 0 0 12px rgba(255, 209, 102, 0.22);
        }
        #hud-scale-lens:hover, #hud-scale-lens.open {
          opacity: 1;
          border-color: #6ee7ff;
          color: #ffffff;
          box-shadow: 0 0 14px rgba(110, 231, 255, 0.34);
        }
        #hud-scale-lens-tip {
          pointer-events: auto;
          margin-bottom: 6px;
          width: min(272px, calc(100vw - 28px));
          padding: 9px 11px;
          border-radius: 10px;
          background: rgba(5, 13, 28, 0.94);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(110, 231, 255, 0.45);
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.62), 0 0 16px rgba(91, 228, 255, 0.18);
          color: #d8eeff;
          font-size: 11px;
          line-height: 1.4;
          text-align: left;
        }
        #hud-scale-lens-tip.hidden { display: none !important; }
        #hud-scale-lens-tip b { color: #ffd166; display: block; margin-bottom: 3px; font-size: 11.5px; }
        #hud-scale-lens-tip em { color: #7ef0ff; display: block; margin-bottom: 3px; font-style: normal; font-family: var(--font-mono, ui-monospace, monospace); font-size: 10.5px; font-weight: 700; letter-spacing: 0.04em; }
        #hud-scale-lens-tip span { color: #9ec8e6; font-size: 10.5px; display: block; }
        #hud-scale-lens-astro {
          margin-top: 6px;
          padding-top: 5px;
          border-top: 1px solid rgba(110, 231, 255, 0.22);
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 9.8px;
          font-weight: 700;
          letter-spacing: 0.02em;
          color: #ffe399;
          white-space: normal;
          overflow: visible;
          line-height: 1.35;
        }
        #hud-scale-lens-astro.hidden { display: none !important; }
        #ship-hud.overdrive .ship-arc-svg {
          filter: drop-shadow(0 0 14px rgba(255, 200, 72, 0.58)) drop-shadow(0 4px 18px rgba(0, 0, 0, 0.65));
        }
        #ship-hud.overdrive #hud-outer-arc:not(.warp),
        #hud-outer-arc.overdrive {
          stroke: #ffd166;
          stroke-width: 3.4;
          filter: drop-shadow(0 0 8px rgba(255, 209, 102, 0.95));
        }
        #ship-hud.overdrive #ship-vel-val {
          color: #fff3c4;
          text-shadow: 0 0 12px rgba(255, 209, 102, 0.72);
        }
        #ship-hud.overdrive .sh-mode.boost {
          color: #ffd166;
          text-shadow: 0 0 9px rgba(255, 209, 102, 0.85);
        }
        #ship-hud.overdrive .cap-seg.on.surge {
          fill: rgba(255, 214, 108, 0.96);
        }
      `;
      document.head.appendChild(st);
    }

    const box = document.createElement('div');
    box.id = 'hud-scale-lens-box';
    box.className = 'hidden';
    box.innerHTML =
      `<div id="hud-scale-lens-tip" class="hidden" role="tooltip">` +
        `<b>Scenic scale — real planets sit ~40,000× farther apart!</b>` +
        `<em id="hud-scale-lens-rate">Scenic scale</em>` +
        `<span>Real distances &amp; light-time are shown live while scenic compression lets you cruise between worlds in seconds.</span>` +
        `<div id="hud-scale-lens-astro" class="hidden"></div>` +
      `</div>` +
      `<button type="button" id="hud-scale-lens" aria-expanded="false" title="Scenic scale — real planets sit ~40,000× farther apart!">🔭 Scale Lens</button>`;
    wrap.appendChild(box);

    const btn = box.querySelector('#hud-scale-lens');
    const tip = box.querySelector('#hud-scale-lens-tip');
    this._scaleLensBox = box;
    this._scaleLensBtn = btn;
    this._scaleLensTip = tip;
    this._scaleLensRate = box.querySelector('#hud-scale-lens-rate');
    this._scaleLensAstro = box.querySelector('#hud-scale-lens-astro');
    this._scaleLensPinned = false;

    const syncTip = (hover = false) => {
      const open = this._scaleLensPinned || hover;
      tip.classList.toggle('hidden', !open);
      btn.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) this._updateScaleLensAstro();
    };

    box.addEventListener('pointerdown', e => e.stopPropagation());
    btn.addEventListener('click', e => {
      e.stopPropagation();
      this._scaleLensPinned = !this._scaleLensPinned;
      syncTip(false);
      audio?.tick?.();
    });
    btn.addEventListener('mouseenter', () => syncTip(true));
    btn.addEventListener('mouseleave', () => syncTip(false));
    tip.addEventListener('click', e => {
      e.stopPropagation();
      this._scaleLensPinned = false;
      syncTip(false);
    });
    window.addEventListener('pointerdown', e => {
      if (this._scaleLensPinned && !box.contains(e.target)) {
        this._scaleLensPinned = false;
        syncTip(false);
      }
    });
  },

  _updateScaleLensAstro() {
    const astroEl = this._scaleLensAstro;
    if (!astroEl || typeof world === 'undefined' || !world?.bodies || typeof G === 'undefined' || !G.pos) return;
    let astroRec = null;
    const otRef = (typeof window !== 'undefined' && window.ObjectTracker?.active && window.ObjectTracker.target)
      ? window.ObjectTracker.target : null;
    const activeOrbRef = (typeof orbitPilot !== 'undefined' && orbitPilot?.active && orbitPilot.target)
      ? orbitPilot.target : otRef;
    if (activeOrbRef) {
      if (activeOrbRef.kind === 'world') {
        astroRec = world.bodies.get(activeOrbRef.id) || null;
      } else if (activeOrbRef.kind === 'sig' && typeof signatures !== 'undefined') {
        const linked = activeOrbRef.id === 'halley_core' ? 'comet' : signatures.get?.(activeOrbRef.id)?.def?.linkedBody;
        if (linked) astroRec = world.bodies.get(linked) || null;
      }
    }
    if (!astroRec) {
      let bestD = Infinity;
      for (const rec of world.bodies.values()) {
        if (!rec || !rec.worldPos) continue;
        if (!(BODY_GM_KM3_S2[rec.id] > 0)) continue;
        const d = G.pos.distanceTo(rec.worldPos);
        const soiLim = rec.id === 'comet'
          ? 48
          : rec.parentId
            ? (typeof _moonCloseOuterUnits === 'function' ? _moonCloseOuterUnits(rec) : Math.max(24, rec.radius * 5))
            : (typeof getBodySoiUnits === 'function' ? getBodySoiUnits(rec) : Math.max(140, rec.radius * 6 + 60));
        if (d <= soiLim && d < bestD) {
          bestD = d;
          astroRec = rec;
        }
      }
    }
    if (!astroRec || !astroRec.worldPos || !(BODY_GM_KM3_S2[astroRec.id] > 0)) {
      astroEl.classList.add('hidden');
      return;
    }
    const gm = BODY_GM_KM3_S2[astroRec.id];
    const altKm = typeof computeSpaceGapKm === 'function'
      ? computeSpaceGapKm(G.pos, astroRec.worldPos, astroRec.radius, astroRec, world)
      : Math.max(0, (G.pos.distanceTo(astroRec.worldPos) - (astroRec.radius || 1)) * 528);
    const rBodyKm = (typeof REAL_BODY_RADIUS_KM !== 'undefined' && REAL_BODY_RADIUS_KM[astroRec.id]) || 500;
    const rKm = Math.max(rBodyKm + altKm, 1);
    const vOrb = Math.max(0.001, Math.min(Math.sqrt(gm / rKm), 600));
    const vEsc = vOrb * Math.SQRT2;
    // Oberth periapsis velocity-gain multiplier for a standard 2 km/s prograde burn: sqrt(1 + 2 * v_esc / dv)
    const oberth = Math.sqrt(1 + vEsc);
    const vOrbStr = vOrb < 100 ? vOrb.toFixed(2) : vOrb.toFixed(1);
    const vEscStr = vEsc < 100 ? vEsc.toFixed(1) : vEsc.toFixed(0);
    setText(astroEl, `v_orb: ${vOrbStr} km/s · v_esc: ${vEscStr} km/s · Oberth ×${oberth.toFixed(1)}`);
    astroEl.classList.remove('hidden');
  },

  _ensureOverviewScaleNote() {
    if (this._ovScaleNoteInit || typeof document === 'undefined') return;
    const ov = document.getElementById('eve-overview');
    if (!ov) return;
    this._ovScaleNoteInit = true;
    if (!document.getElementById('ov-scale-note')) {
      const note = document.createElement('div');
      note.id = 'ov-scale-note';
      note.textContent = 'Visual scale · True km & speeds';
      note.style.cssText = 'padding:5px 9px 6px;font-size:10px;line-height:1.25;letter-spacing:0.015em;color:rgba(165,205,235,0.68);border-top:1px solid rgba(110,190,255,0.14);background:rgba(5,12,24,0.45);text-align:center;flex:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      ov.appendChild(note);
    }
  },

  _ensureObjectTrackerHooks() {
    if (typeof document === 'undefined') return;
    if (!document.getElementById('v11-ot-hud-css')) {
      const st = document.createElement('style');
      st.id = 'v11-ot-hud-css';
      st.textContent = `
        .ot-orbit-pill {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 1px 6px;
          border-radius: 999px;
          border: 1px solid rgba(255, 209, 102, 0.56);
          background: rgba(24, 42, 68, 0.86);
          color: #ffe399;
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 8.5px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          line-height: 1.25;
          white-space: nowrap;
          flex: none;
          box-shadow: 0 0 8px rgba(255, 209, 102, 0.22);
        }
        .ot-orbit-pill.approaching {
          border-color: rgba(110, 231, 255, 0.54);
          color: #8df0ff;
          box-shadow: 0 0 8px rgba(110, 231, 255, 0.22);
        }
        .ot-orbit-pill.chip {
          margin-left: 5px;
          font-size: 8.5px;
          padding: 1px 5px;
        }
        .ot-orbit-pill.hidden { display: none !important; }
      `;
      document.head.appendChild(st);
    }

    // Capture-phase Overview row dblclick: locks & tracks ANY planet, moon, signature, or station
    // directly into smart approach + pseudogravity orbit follow!
    const ovList = $('ov-list');
    if (ovList && !ovList.dataset.otDblBound) {
      ovList.dataset.otDblBound = '1';
      ovList.addEventListener('dblclick', e => {
        const row = e.target?.closest?.('.ov-row');
        if (!row) return;
        const kind = row.dataset.kind;
        const id = row.dataset.id;
        if (!kind || !id || !window.ObjectTracker?.lockAndTrack) return;
        e.preventDefault();
        e.stopPropagation();
        window.HUDFocus?.noteOverviewInteract?.();
        window.ObjectTracker.lockAndTrack({ kind, id });
      }, true);
    }

    // Also route dblclick AND touch double-tap on 2D tactical brackets straight to ObjectTracker
    // (recording Tap #1 on PointerRouter so bracket->canvas & bracket->bracket double-taps work
    // natively on both Chrome and real iOS Safari without any deferred tap-to-fly race!)
    const tbHost = $('tactical-brackets');
    if (tbHost && !tbHost.dataset.otDblBound) {
      tbHost.dataset.otDblBound = '1';
      tbHost.addEventListener('pointerup', e => {
        if (e.button && e.button !== 0) return;
        const item = e.target?.closest?.('.tb-item');
        if (!item) return;
        const kind = item.dataset.kind;
        const id = item.dataset.id;
        if (!kind || !id) return;
        const ptr = window.__cosmicGame?.pointer;
        if (ptr && typeof ptr.recordExternalTap === 'function') {
          const locked = ptr.recordExternalTap(e.clientX, e.clientY, { kind, id });
          if (locked) {
            e.preventDefault();
            e.stopPropagation();
          }
        }
      }, true);
      tbHost.addEventListener('dblclick', e => {
        const item = e.target?.closest?.('.tb-item');
        if (!item) return;
        const kind = item.dataset.kind;
        const id = item.dataset.id;
        if (!kind || !id || !window.ObjectTracker?.lockAndTrack) return;
        e.preventDefault();
        e.stopPropagation();
        window.__cosmicGame?.pointer?.cancelPendingTap?.();
        const ot = window.ObjectTracker;
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (ot?.active && ot._lastLockAt && (nowMs - ot._lastLockAt) < 280) return;
        ot.lockAndTrack({ kind, id });
      }, true);
    }
  },

  _syncObjectTrackerBadge() {
    if (typeof document === 'undefined') return;
    const ot = typeof window !== 'undefined' ? window.ObjectTracker : null;
    const curId = this.selected?.id || null;
    const isTracked = !!(ot?.active && ot.target?.id && curId && ot.target.id === curId);
    const isApproach = isTracked && ot.phase === 'approaching';
    const tagTxt = isApproach ? '◎ LOCK' : '◎ ORBIT';

    // 1) Overview Selected Target badge (#ov-sel-badge sibling in .ov-sel-row)
    const selBadge = $('ov-sel-badge');
    if (selBadge && selBadge.parentNode) {
      let pill = this._ovSelOtPill;
      if (!pill || !pill.isConnected) {
        pill = document.getElementById('ov-sel-ot-badge');
        if (!pill) {
          pill = document.createElement('span');
          pill.id = 'ov-sel-ot-badge';
          pill.className = 'ot-orbit-pill hidden';
          selBadge.insertAdjacentElement('afterend', pill);
        }
        this._ovSelOtPill = pill;
      }
      pill.classList.toggle('hidden', !isTracked);
      pill.classList.toggle('approaching', isApproach);
      if (isTracked) setText(pill, tagTxt);
    }

    // 2) Quiet Cockpit collapsed Selected Target chip (#v7-target-chip)
    const chip = document.getElementById('v7-target-chip');
    if (chip) {
      let cPill = this._chipOtPill;
      if (!cPill || !cPill.isConnected) {
        cPill = document.getElementById('v7-tc-ot-badge');
        if (!cPill) {
          cPill = document.createElement('span');
          cPill.id = 'v7-tc-ot-badge';
          cPill.className = 'ot-orbit-pill chip hidden';
          chip.appendChild(cPill);
        }
        this._chipOtPill = cPill;
      }
      cPill.classList.toggle('hidden', !isTracked);
      cPill.classList.toggle('approaching', isApproach);
      if (isTracked) setText(cPill, tagTxt);
    }
  },

  updateShipHud() {
    this._ensureScaleLens();
    this._ensureOverviewScaleNote();
    this._ensureObjectTrackerHooks();
    this._syncObjectTrackerBadge();
    const cinBusy = this._isCinematicBusy();
    const camDirBusy = !!(
      (typeof CameraDirector !== 'undefined' && CameraDirector?.busy) ||
      (typeof window !== 'undefined' && window.CameraDirector?.busy)
    );

    // Pre-allocated velocity tracker (zero per-frame heap allocations)
    if (!this._prevShipPos) {
      this._prevShipPos = new THREE.Vector3();
      this._adjPrevPos = new THREE.Vector3();
      this._hasPrevShipPos = false;
      this._emaSpeedKms = 0;
      this._lastSpeedFrameT = -1;
      this._wasOrbiting = false;
      this._lastOrbitKmS = 0;
      this._lastOrbitBodyId = null;
      this._lastWarpStage = 'idle';
      this._prevWarpGapKm = null;
      this._prevWarpTargetKey = '';
      this._decelFromWarp = false;
      this._lastTrueSpeedKms = 0;
      this._lastTrueSpeedFmt = { val: '0.0', unit: 'km/s' };
    }

    // 1. Truthful Velocity readout:
    //    - During CameraDirector cinematics (Flare / Eclipse / Comet): cleanly zeroed to 0.0 km/s
    //    - During WarpDrive (align / spool / warp / decel): stage-reset tight responsive EMA of |d(km)/dt|
    //    - In orbit: exact Newtonian circular orbital speed sqrt(GM / rKm)
    //    - In manual flight / cruise / autopilot: exact physical speed from computeTrueSpeed
    const inWarpTransit = warpDrive.active && (warpDrive.stage === 'warp' || warpDrive.stage === 'decel');
    const inInterstellar = G.pos.length() > (typeof SOLAR_RADIUS !== 'undefined' ? SOLAR_RADIUS : 7420);
    const cKmS = typeof C_KM_S !== 'undefined' ? C_KM_S : 299792.458;
    const dt = clamp(G.frameDt || 0.016, 0.001, 0.1);
    const curFrameT = typeof GLOBAL_TIME !== 'undefined' ? GLOBAL_TIME.value : -1;

    // Smooth warp stage transitions: reset cleanly on fresh align/idle, carry EMA & radial gap
    // seamlessly across spool -> warp -> decel so frame 1 never drops and decel never spikes!
    const curWarpStage = warpDrive.active ? warpDrive.stage : 'idle';
    if (curWarpStage !== this._lastWarpStage) {
      const prevStage = this._lastWarpStage;
      this._lastWarpStage = curWarpStage;
      if (curWarpStage === 'idle' || curWarpStage === 'align') {
        this._emaSpeedKms = 0;
        this._prevWarpGapKm = null;
        this._prevWarpTargetKey = '';
        this._decelFromWarp = false;
      } else if (curWarpStage === 'decel') {
        this._decelFromWarp = (prevStage === 'warp');
        if (!this._decelFromWarp) {
          this._emaSpeedKms = 0;
          this._prevWarpGapKm = null;
          this._prevWarpTargetKey = '';
        }
      } else {
        this._decelFromWarp = false;
      }
    }

    let velNum = '0.0';
    let velUnit = 'km/s';
    let trueSpeedKms = 0;

    if (camDirBusy) {
      this._prevShipPos.copy(G.pos);
      this._hasPrevShipPos = true;
      this._wasOrbiting = false;
      this._emaSpeedKms = 0;
      this._cometActiveId = null;
      this._cometBlendK = 1;
      this._lastSpeedFrameT = curFrameT;
      trueSpeedKms = 0;
      velNum = '0.0';
      velUnit = 'km/s';
    } else if (warpDrive.active) {
      // Smooth, continuous analytic warp speedometer driven directly by WarpDrive.displaySpeedKmS:
      // monotonic ease-in during spool, single smooth peak during warp, smooth log-geometric
      // deceleration down to vOrb during decel (zero frame-delta noise, zero frozen plateaus!).
      const analyticSpd = (typeof warpDrive.displaySpeedKmS === 'number' && isFinite(warpDrive.displaySpeedKmS) && warpDrive.displaySpeedKmS >= 0)
        ? warpDrive.displaySpeedKmS
        : Math.max(0, (warpDrive.auPerSec || 0) * (typeof KM_PER_AU !== 'undefined' ? KM_PER_AU : 149597870.7));
      trueSpeedKms = analyticSpd;
      this._wasOrbiting = false;
      this._cometActiveId = null;
      this._cometBlendK = 1;
      this._emaSpeedKms = trueSpeedKms;
      this._prevShipPos.copy(G.pos);
      this._hasPrevShipPos = true;
      this._lastSpeedFrameT = curFrameT;
      const fmt = typeof fmtTrueSpeed === 'function'
        ? fmtTrueSpeed(trueSpeedKms)
        : { val: trueSpeedKms < 0.05 ? '0.0' : String(Math.round(trueSpeedKms)), unit: 'km/s' };
      velNum = fmt.val;
      velUnit = fmt.unit;
    } else if (orbitPilot.active && orbitPilot.target) {
      this._cometActiveId = null;
      this._cometBlendK = 1;
      const boostMul = G.boostT > 0 ? 1.32 : 1.0;
      const orbKms = computeOrbitSpeedKmS(orbitPilot.target, G.pos, world, signatures, boostMul);
      if ((this._captureEaseT || 0) > 0 && (this._captureFromKms || 0) > orbKms * 1.08) {
        const dur = this._captureEaseDur || 0.90;
        this._captureEaseT = Math.max(0, this._captureEaseT - dt);
        const u = clamp(1 - this._captureEaseT / dur, 0, 1);
        const e = u * u * (3 - 2 * u);
        const logFrom = Math.log(Math.max(0.05, this._captureFromKms));
        const logTo = Math.log(Math.max(0.05, orbKms));
        trueSpeedKms = Math.exp(logFrom * (1 - e) + logTo * e);
      } else {
        this._captureEaseT = 0;
        trueSpeedKms = orbKms;
      }
      const fmt = typeof fmtTrueSpeed === 'function'
        ? fmtTrueSpeed(trueSpeedKms)
        : { val: trueSpeedKms < 10 ? trueSpeedKms.toFixed(1) : Math.round(trueSpeedKms).toLocaleString(), unit: 'km/s' };
      velNum = fmt.val;
      velUnit = fmt.unit;
      this._prevShipPos.copy(G.pos);
      this._hasPrevShipPos = true;
      this._wasOrbiting = true;
      this._lastOrbitKmS = orbKms;
      if (orbitPilot.target.kind === 'world') {
        this._lastOrbitBodyId = orbitPilot.target.id;
      } else if (orbitPilot.target.kind === 'sig') {
        const sigIt = typeof signatures !== 'undefined' && typeof signatures.get === 'function'
          ? signatures.get(orbitPilot.target.id) : null;
        this._lastOrbitBodyId = orbitPilot.target.id === 'halley_core'
          ? 'comet'
          : (sigIt?.def?.linkedBody || null);
      } else {
        this._lastOrbitBodyId = null;
      }
      this._emaSpeedKms = trueSpeedKms;
      this._lastSpeedFrameT = curFrameT;
    } else if (typeof window !== 'undefined' && window.ObjectTracker?.active && !window.ObjectTracker.viaWarp && window.ObjectTracker.phase === 'orbiting' && window.ObjectTracker.target) {
      const ot = window.ObjectTracker;
      const spdMul = clamp(ot.speedRatio || 1.0, 0.35, 2.4);
      const orbKms = ot.target.kind === 'station'
        ? 7.66 * spdMul
        : computeOrbitSpeedKmS(ot.target, G.pos, world, signatures, spdMul);
      trueSpeedKms = orbKms;
      const fmt = typeof fmtTrueSpeed === 'function'
        ? fmtTrueSpeed(trueSpeedKms)
        : { val: trueSpeedKms < 10 ? trueSpeedKms.toFixed(1) : Math.round(trueSpeedKms).toLocaleString(), unit: 'km/s' };
      velNum = fmt.val;
      velUnit = fmt.unit;
      this._prevShipPos.copy(G.pos);
      this._hasPrevShipPos = true;
      this._wasOrbiting = true;
      this._lastOrbitKmS = orbKms;
      if (ot.target.kind === 'world') this._lastOrbitBodyId = ot.target.id;
      else if (ot.target.kind === 'station') this._lastOrbitBodyId = 'earth';
      else this._lastOrbitBodyId = null;
      this._emaSpeedKms = trueSpeedKms;
      this._lastSpeedFrameT = curFrameT;
    } else {
      this._captureEaseT = 0;
      if (this._wasOrbiting) {
        this._wasOrbiting = false;
        // Carry prior orbital speed seamlessly into manual W thrust (NEVER reset to 0 or jump 78x);
        // only clear to 0 when orbit was explicitly halted to a stationary stop (e.g. pressing C).
        const v5SeedKmS = (typeof V5Flight !== 'undefined' && V5Flight._orbitSeedKmS > 0) ? V5Flight._orbitSeedKmS : 0;
        const exitingWithThrust = Math.abs(G.speed || 0) > 1e-4
          || v5SeedKmS > 0
          || (typeof V5Flight !== 'undefined' && (V5Flight._wThrottle || 0) > 0);
        if (exitingWithThrust) {
          this._emaSpeedKms = Math.max(this._emaSpeedKms || 0, this._lastOrbitKmS || 0, v5SeedKmS);
        } else {
          this._emaSpeedKms = 0;
        }
      }
      if (!this._hasPrevShipPos || G.phase !== 'roam') {
        this._prevShipPos.copy(G.pos);
        this._hasPrevShipPos = true;
        this._emaSpeedKms = 0;
        this._cometActiveId = null;
        this._cometBlendK = 1;
        this._lastSpeedFrameT = curFrameT;
      } else {
        const dUnitsSq = this._prevShipPos.distanceToSquared(G.pos);
        const isDupFrame = curFrameT >= 0 && curFrameT === this._lastSpeedFrameT && dUnitsSq <= 1e-10;
        if (!isDupFrame) {
          const stepDt = (this._lastSpeedFrameT >= 0 && curFrameT > this._lastSpeedFrameT)
            ? clamp(curFrameT - this._lastSpeedFrameT, 0.001, 0.12)
            : dt;
          const dUnits = Math.sqrt(dUnitsSq);
          // Ignore one-frame teleports (e.g. warp snap / respawn / followComet)
          const maxStepU = Math.max(280, Math.abs(G.speed || 0) * stepDt * 8 + 100);
          if (dUnits <= maxStepU) {
            // Subtract exact same-frame SOI co-moving displacement applied in 05d-flight.js so parked/manual
            // flight always measures true planet/comet-relative 3D speed |Δpos_rel| / dt with zero frame-order jitter!
            this._adjPrevPos.copy(this._prevShipPos);
            const manualStationKeep = !G.tapFlyActive && !G.targetPos;
            if (manualStationKeep && curFrameT >= 0 && G._soiStepT === curFrameT) {
              this._adjPrevPos.x += G._soiStepX || 0;
              this._adjPrevPos.y += G._soiStepY || 0;
              this._adjPrevPos.z += G._soiStepZ || 0;
            } else if (manualStationKeep && world?.bodies) {
              let holdBody = null;
              let holdW = 0;
              for (const rec of world.bodies.values()) {
                if (!rec || !rec.worldPos || !rec._prevWorldPos || rec.id === 'sun') continue;
                if (rec.id === 'comet') {
                  const dC = G.pos.distanceTo(rec.worldPos);
                  if (dC < 48) {
                    holdBody = rec;
                    holdW = clamp(1 - (dC - 28) / 20, 0, 1);
                    break;
                  }
                } else if (rec.parentId) {
                  const mOuter = typeof _moonCloseOuterUnits === 'function' ? _moonCloseOuterUnits(rec) : 28;
                  const mInner = typeof _moonCloseInnerUnits === 'function' ? _moonCloseInnerUnits(rec, mOuter) : 16;
                  const dM = G.pos.distanceTo(rec.worldPos);
                  if (dM < mOuter) {
                    holdBody = rec;
                    holdW = clamp(1 - (dM - mInner) / Math.max(1, mOuter - mInner), 0, 1);
                    break;
                  }
                }
              }
              if (!holdBody && world.comet67PRec?.worldPos && world.comet67PRec?.prevWorldPos) {
                const d67 = G.pos.distanceTo(world.comet67PRec.worldPos);
                if (d67 < 64) {
                  holdBody = { worldPos: world.comet67PRec.worldPos, _prevWorldPos: world.comet67PRec.prevWorldPos };
                  holdW = clamp(1 - (d67 - 44) / 20, 0, 1);
                }
              }
              if (!holdBody && typeof _findContainingParentSOI === 'function') {
                const soiBody = _findContainingParentSOI(G.pos, world);
                if (soiBody && soiBody._prevWorldPos && soiBody.worldPos) {
                  const dSoi = G.pos.distanceTo(soiBody.worldPos);
                  const soiR = typeof getBodySoiUnits === 'function' ? getBodySoiUnits(soiBody) : 140;
                  holdBody = soiBody;
                  holdW = clamp(1 - (dSoi - soiR * 0.55) / Math.max(10, soiR * 0.45), 0, 1);
                }
              }
              if (holdBody && holdW > 0.001) {
                const dpx = (holdBody.worldPos.x - holdBody._prevWorldPos.x) * holdW;
                const dpy = (holdBody.worldPos.y - holdBody._prevWorldPos.y) * holdW;
                const dpz = (holdBody.worldPos.z - holdBody._prevWorldPos.z) * holdW;
                const pStepSq = dpx * dpx + dpy * dpy + dpz * dpz;
                if (pStepSq > 1e-14 && pStepSq < 1600) {
                  this._adjPrevPos.x += dpx;
                  this._adjPrevPos.y += dpy;
                  this._adjPrevPos.z += dpz;
                }
              }
            }
            const focusId = this.selected?.kind === 'world' ? this.selected.id : null;
            const relStepU = G.pos.distanceTo(this._adjPrevPos);
            const relSpeedU = relStepU / stepDt;
            let instKms = 0;
            if (relStepU > 1e-7) {
              const solarEdge = typeof SOLAR_RADIUS !== 'undefined' ? SOLAR_RADIUS : 7420;
              if (!inInterstellar && G.pos.length() <= solarEdge * 0.98 && world?.bodies
                && typeof isotropicKmPerUnit === 'function' && typeof _bodyLocalBlendBounds === 'function') {
                // Isotropic analytic near-planet speedometer: |Δpos_rel| / dt * isotropicKmPerUnit(rec, r),
                // smoothly joining interplanetary computeTrueSpeed across [blendOuter, rFarJoin].
                let nearParent = null;
                let nearParentD = Infinity;
                let nearParentBounds = null;
                let nearMoon = null;
                let nearMoonD = Infinity;
                let nearMoonOuter = 0;
                let cometRec = null;
                let cometD = Infinity;
                for (const rec of world.bodies.values()) {
                  if (!rec || !rec.worldPos) continue;
                  const d = G.pos.distanceTo(rec.worldPos);
                  if (rec.id === 'comet') {
                    if (d < 68) { cometRec = rec; cometD = d; }
                    continue;
                  }
                  if (rec.parentId) {
                    const mOuter = typeof _moonCloseOuterUnits === 'function' ? _moonCloseOuterUnits(rec) : 18;
                    if (d < mOuter && d < nearMoonD) {
                      nearMoon = rec;
                      nearMoonD = d;
                      nearMoonOuter = mOuter;
                    }
                  } else {
                    const b = _bodyLocalBlendBounds(rec, rec.radius || 1, world);
                    const rJoin = b.rFarJoin || (b.blendOuter + Math.max(36, b.blendOuter * 0.35));
                    if (d < rJoin && d < nearParentD) {
                      nearParent = rec;
                      nearParentD = d;
                      nearParentBounds = b;
                    }
                  }
                }
                // Include CosmicEvents bilobed Comet 67P (stored on world.comet67PRec, outside world.bodies)
                const c67Pos = world.comet67PRec?.worldPos || window.CosmicEvents?.getCometTarget?.('comet_67p')?.worldPos || null;
                if (c67Pos) {
                  const d67 = G.pos.distanceTo(c67Pos);
                  if (d67 < 140 && d67 < cometD) {
                    cometRec = { id: 'comet_67p', worldPos: c67Pos };
                    cometD = d67;
                  }
                }
                if (this._lastOrbitBodyId && !nearParent && !nearMoon && !cometRec) {
                  this._lastOrbitBodyId = null;
                } else if (this._lastOrbitBodyId && nearParent && nearParent.id !== this._lastOrbitBodyId
                  && !nearMoon && !cometRec && nearParentD > (nearParentBounds?.blendOuter || 144)) {
                  this._lastOrbitBodyId = null;
                }

                if (cometRec) {
                  const is67P = cometRec.id === 'comet_67p';
                  const cInner = is67P ? 54 : 34;
                  const cSpan = is67P ? 86 : 34;
                  // 67P: 2 * 1.68 u * 1.22 km/u = 4.10 km true diameter; Halley: 12.5 km/u preserves ~179 km/s ramp
                  const kmPerU = is67P ? 1.22 : 12.5;
                  const localKms = relSpeedU * kmPerU;
                  if (cometD <= cInner) {
                    this._cometActiveId = cometRec.id;
                    this._cometKmPerU = kmPerU;
                    this._cometBlendK = 0;
                    instKms = localKms;
                  } else {
                    const farKms = typeof computeTrueSpeed === 'function'
                      ? computeTrueSpeed(this._adjPrevPos, G.pos, stepDt, world, focusId)
                      : relSpeedU * (typeof LOCAL_KM_PER_UNIT !== 'undefined' ? LOCAL_KM_PER_UNIT : 528);
                    const kc = clamp((cometD - cInner) / cSpan, 0, 1);
                    let bk = kc;
                    if (this._cometActiveId === cometRec.id && typeof this._cometBlendK === 'number') {
                      // Time-paced log-scale transition (<= 0.24/s -> ~4.2 s breakaway) eliminates multi-decade speed cliffs!
                      const maxStep = stepDt * 0.24;
                      bk = kc > this._cometBlendK
                        ? Math.min(kc, this._cometBlendK + maxStep)
                        : Math.max(kc, this._cometBlendK - maxStep * 2.0);
                      this._cometBlendK = bk;
                    } else {
                      this._cometActiveId = cometRec.id;
                      this._cometKmPerU = kmPerU;
                      this._cometBlendK = bk;
                    }
                    const sc = bk * bk * (3 - 2 * bk);
                    if (localKms > 1e-5 && farKms > 1e-5) {
                      instKms = Math.exp(Math.log(localKms) * (1 - sc) + Math.log(farKms) * sc);
                    } else {
                      instKms = localKms * (1 - sc) + farKms * sc;
                    }
                  }
                } else if (nearMoon && (this._lastOrbitBodyId !== nearMoon.parentId || this.selected?.id === nearMoon.id)) {
                  this._cometActiveId = null;
                  this._cometBlendK = 1;
                  const rMoonKm = (typeof REAL_BODY_RADIUS_KM !== 'undefined' && REAL_BODY_RADIUS_KM[nearMoon.id]) || 1737.4;
                  const moonKmPerU = rMoonKm / Math.max(0.2, nearMoon.radius || 1);
                  const mInner = typeof _moonCloseInnerUnits === 'function'
                    ? _moonCloseInnerUnits(nearMoon, nearMoonOuter)
                    : nearMoonOuter * 0.8;
                  const localKms = relSpeedU * moonKmPerU;
                  if (nearMoonD <= mInner) {
                    instKms = localKms;
                  } else {
                    const pRec = nearParent || world.bodies.get(nearMoon.parentId);
                    const parentKms = pRec && pRec.worldPos
                      ? relSpeedU * isotropicKmPerUnit(pRec, G.pos.distanceTo(pRec.worldPos), world)
                      : (typeof computeTrueSpeed === 'function' ? computeTrueSpeed(this._adjPrevPos, G.pos, stepDt, world, focusId) : localKms);
                    const km = clamp((nearMoonD - mInner) / Math.max(0.5, nearMoonOuter - mInner), 0, 1);
                    const sm = km * km * (3 - 2 * km);
                    instKms = localKms * (1 - sm) + parentKms * sm;
                  }
                } else if (nearParent) {
                  this._cometActiveId = null;
                  this._cometBlendK = 1;
                  const isoKms = relSpeedU * isotropicKmPerUnit(nearParent, nearParentD, world);
                  const rIso = nearParentBounds.blendOuter;
                  const rJoin = nearParentBounds.rFarJoin || (rIso + Math.max(36, rIso * 0.35));
                  if (nearParentD <= rIso) {
                    instKms = isoKms;
                  } else {
                    const farKms = typeof computeTrueSpeed === 'function'
                      ? computeTrueSpeed(this._adjPrevPos, G.pos, stepDt, world, focusId)
                      : isoKms;
                    const uJ = clamp((nearParentD - rIso) / Math.max(1, rJoin - rIso), 0, 1);
                    const sJ = uJ * uJ * uJ * (10 - 15 * uJ + 6 * uJ * uJ);
                    instKms = isoKms * (1 - sJ) + farKms * sJ;
                  }
                } else {
                  const farKms = typeof computeTrueSpeed === 'function'
                    ? computeTrueSpeed(this._adjPrevPos, G.pos, stepDt, world, focusId)
                    : 0;
                  // Finish any in-progress time-paced comet breakaway smoothly even after passing cOuter (140 u)
                  if (this._cometActiveId && typeof this._cometBlendK === 'number' && this._cometBlendK < 1) {
                    this._cometBlendK = Math.min(1, this._cometBlendK + stepDt * 0.24);
                    const bk = this._cometBlendK;
                    const sc = bk * bk * (3 - 2 * bk);
                    const localKms = relSpeedU * (this._cometKmPerU || 1.22);
                    if (localKms > 1e-5 && farKms > 1e-5) {
                      instKms = Math.exp(Math.log(localKms) * (1 - sc) + Math.log(farKms) * sc);
                    } else {
                      instKms = farKms;
                    }
                    if (this._cometBlendK >= 1) this._cometActiveId = null;
                  } else {
                    this._cometActiveId = null;
                    this._cometBlendK = 1;
                    instKms = farKms;
                  }
                }
              } else {
                instKms = typeof computeTrueSpeed === 'function'
                  ? computeTrueSpeed(this._adjPrevPos, G.pos, stepDt, world, focusId)
                  : 0;
              }
            }
            const zeroFloor = 1e-5;
            if (instKms < zeroFloor && Math.abs(G.speed || 0) < 0.08) {
              this._emaSpeedKms *= Math.exp(-stepDt * 24);
              if (this._emaSpeedKms < 0.05) this._emaSpeedKms = 0;
            } else if (this._emaSpeedKms <= zeroFloor) {
              this._emaSpeedKms = instKms;
            } else if (instKms > zeroFloor) {
              // Adaptive geometric / log-space EMA: light anti-jitter at steady speed, tight (<8%) tracking across scale blends
              const logDiff = Math.abs(Math.log(instKms) - Math.log(this._emaSpeedKms));
              const baseAlpha = 1 - Math.exp(-stepDt * 28);
              const alpha = clamp(Math.max(baseAlpha, Math.min(0.88, logDiff * 4.5)), 0.12, 0.92);
              this._emaSpeedKms = Math.exp(
                Math.log(this._emaSpeedKms) * (1 - alpha) + Math.log(instKms) * alpha
              );
            } else {
              this._emaSpeedKms *= Math.exp(-stepDt * 18);
              if (this._emaSpeedKms < 0.05) this._emaSpeedKms = 0;
            }
          }
          this._prevShipPos.copy(G.pos);
          this._lastSpeedFrameT = curFrameT;
        }
      }
      trueSpeedKms = this._emaSpeedKms;
      const fmt = typeof fmtTrueSpeed === 'function'
        ? fmtTrueSpeed(trueSpeedKms)
        : { val: trueSpeedKms < 0.05 ? '0.0' : String(Math.round(trueSpeedKms)), unit: 'km/s' };
      velNum = fmt.val;
      velUnit = fmt.unit;
    }
    this._lastTrueSpeedKms = trueSpeedKms;
    this._lastTrueSpeedFmt = { val: velNum, unit: velUnit };
    setText($('ship-vel-val'), velNum);
    setText($('ship-vel-unit'), velUnit);

    // Keep selected Overview row & header distance synced frame-for-frame with Target Chip (zero 0.25s lag)
    if (this.selected && G.state === 'run' && G.phase === 'roam' && typeof fmtSpaceGap === 'function') {
      const sel = this.selected;
      if (sel.kind === 'world') {
        const sRec = world?.bodies?.get?.(sel.id);
        if (sRec && sRec.worldPos) {
          const distTxt = fmtSpaceGap(G.pos, sRec.worldPos, sRec.radius, sRec);
          const rowEl = this._distEls?.get('world:' + sel.id);
          if (rowEl) setText(rowEl, distTxt);
          const meta = typeof getBodyMeta === 'function' ? getBodyMeta(sel.id) : null;
          if (meta) setText($('ov-sel-sub'), `${meta.kind} · ${distTxt}`);
        }
      } else if (sel.kind === 'sig' && typeof signatures !== 'undefined') {
        const it = signatures.get(sel.id);
        if (it && it.worldPos) {
          const distTxt = fmtSpaceGap(G.pos, it.worldPos);
          const rowEl = this._distEls?.get('sig:' + sel.id);
          if (rowEl) setText(rowEl, distTxt);
          setText($('ov-sel-sub'), distTxt);
        }
      }
    }

    // Sync subtle Scale Lens chip/tooltip with live c-equivalent speed when cruising fast in scenic space
    if (this._scaleLensBox && this._scaleLensBtn) {
      const cruisingFast = inWarpTransit || inInterstellar || trueSpeedKms >= 10000 || (!orbitPilot.active && Math.abs(G.speed) > 36);
      const showLens = G.state === 'run' && G.phase === 'roam'
        && !G.starChartOpen && !G.challengeOpen && !LB.open
        && !cinBusy && (cruisingFast || this._scaleLensPinned);
      this._scaleLensBox.classList.toggle('hidden', !showLens);
      this._scaleLensBtn.classList.toggle('fast', cruisingFast);
      if (showLens) {
        let rateTxt = 'Sub-light · Scenic scale';
        let chipTxt = '🔭 Scale Lens';
        if (trueSpeedKms >= cKmS) {
          const cMult = trueSpeedKms / cKmS;
          const cStr = cMult < 10
            ? cMult.toFixed(1)
            : cMult < 10000
              ? Math.round(cMult).toLocaleString()
              : `${(cMult / 1000).toFixed(1)}k`;
          rateTxt = `${cStr} c · Scenic scale`;
          chipTxt = `🔭 ${cStr} c · Scale Lens`;
        } else if (trueSpeedKms >= 10000) {
          const cFrac = (trueSpeedKms / cKmS).toFixed(2);
          rateTxt = `${cFrac} c · Scenic scale`;
          chipTxt = `🔭 ${cFrac} c · Scale Lens`;
        }
        setText(this._scaleLensRate, rateTxt);
        setText(this._scaleLensBtn, chipTxt);
        const wantTitle = `${rateTxt} — real planets sit ~40,000× farther apart!`;
        if (this._scaleLensBtn.title !== wantTitle) this._scaleLensBtn.title = wantTitle;
        if (this._scaleLensTip && !this._scaleLensTip.classList.contains('hidden')) {
          this._updateScaleLensAstro();
        }
      }
      if (!showLens && this._scaleLensPinned) {
        this._scaleLensPinned = false;
        this._scaleLensTip?.classList.add('hidden');
        this._scaleLensBtn.classList.remove('open');
      }
    }

    const isOverdrive = !!(G.overdriveT > 0 || G.boostT > 0);
    $('ship-hud')?.classList.toggle('overdrive', isOverdrive);

    const otActive = !!(typeof window !== 'undefined' && window.ObjectTracker?.active && !window.ObjectTracker.viaWarp);
    const otOrbit = !!(otActive && window.ObjectTracker.phase === 'orbiting');
    const otApproach = !!(otActive && window.ObjectTracker.phase === 'approaching');
    let modeLbl = 'STANDBY';
    if (warpDrive.stage === 'align') modeLbl = 'ALIGNING';
    else if (warpDrive.stage === 'spool') modeLbl = 'SPOOLING';
    else if (warpDrive.stage === 'warp') modeLbl = 'WARP';
    else if (warpDrive.stage === 'decel') modeLbl = 'DECEL';
    else if (G.inTail) modeLbl = 'TAIL SURF';
    else if (isOverdrive && !otOrbit) modeLbl = 'OVERDRIVE';
    else if (otOrbit) modeLbl = isOverdrive ? 'ESCAPE BURN' : 'ORBIT LOCK';
    else if (otApproach) modeLbl = 'TRACKING';
    else if (orbitPilot.active) modeLbl = 'ORBIT';
    else if (G.targetPos) modeLbl = 'APPROACH';
    else if (inInterstellar) modeLbl = 'INTERSTELLAR';
    else if (Math.abs(G.speed) > 2) modeLbl = G.speedMode === 'fast' ? 'MAX THRUST' : 'CRUISE';
    const modeEl = $('ship-mode-lbl');
    setText(modeEl, modeLbl);
    if (modeEl) modeEl.className = 'sh-mode' + (warpDrive.active ? ' warp' : (orbitPilot.active || otActive) ? (isOverdrive ? ' boost' : ' orbit') : isOverdrive ? ' boost' : '');

    // 2. Capacitor 16-segment arc
    const cap = clamp(G.capacitor ?? 1, 0, 1);
    const lit = Math.round(cap * this._capSegs.length);
    const low = cap < 0.28;
    for (let i = 0; i < this._capSegs.length; i++) {
      const p = this._capSegs[i];
      const on = i < lit;
      p.classList.toggle('on', on);
      p.classList.toggle('low', on && low);
      p.classList.toggle('surge', on && (warpDrive.active || isOverdrive));
    }

    // 3. Outer Warp Spool / Speed arc (stroke-dasharray path length = 264)
    const outerArc = $('hud-outer-arc');
    if (outerArc) {
      const cfgSpd = Math.max(0.25, (typeof window !== 'undefined' && window.EngineConfig?.v?.cruiseSpeed) ?? 1);
      const speedDenom = (inInterstellar
        ? (G.speedMode === 'fast' ? 2200 : 1250)
        : (G.speedMode === 'fast' ? 220 : 135)) * cfgSpd;
      const frac = warpDrive.active
        ? clamp(warpDrive.spoolFrac, 0, 1)
        : clamp(Math.abs(G.speed) / speedDenom, 0, 1) * 0.72;
      outerArc.style.strokeDashoffset = String((264 * (1 - frac)).toFixed(1));
      outerArc.classList.toggle('warp', warpDrive.active);
      outerArc.classList.toggle('overdrive', !warpDrive.active && isOverdrive);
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
    const orbitModuleOn = orbitPilot.active || otOrbit;
    mo?.classList.toggle('on', orbitModuleOn);
    setRing('mod-orbit', orbitModuleOn ? 1 : 0);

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
    this._ensureObjectTrackerHooks();
    const cinBusy = this._isCinematicBusy();
    const showSpace = G.state === 'run' && G.phase === 'roam' && !cinBusy && !G.starChartOpen && !G.challengeOpen && !LB.open && scope.state === 'idle' && warpDrive.stage !== 'warp' && warpDrive.stage !== 'spool';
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
          rec,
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
          kind: 'sig', id: it.id, rec: null, pos: it.worldPos, name: it.def.shortName, dist: d,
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
          kind: 'world', id: m.bodyId, rec, pos: rec.worldPos, radius: rec.radius, name: getBodyMeta(m.bodyId).name, dist: d,
          selected: false, pinged: false, col: '#9cc8e8',
          done: worldProgress(m.bodyId).complete, prio: d + 40
        });
      }
    }
    extras.sort((a, b) => a.prio - b.prio);
    const maxExtra = tacticalOverlay.enabled ? 7 : 4;
    for (let i = 0; i < Math.min(maxExtra, extras.length); i++) candidates.push(extras[i]);

    let slot = 0;
    const otTrack = typeof window !== 'undefined' ? window.ObjectTracker : null;
    for (const c of candidates) {
      if (slot >= this._brackets.length) break;
      // Avoid duplicate reticle overlap when ObjectTracker draws its animated corner-bracket reticle on this target
      if (otTrack?.active && otTrack.isTracking?.(c.kind, c.id)) continue;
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
      let distLbl = '';
      if (showLbl) {
        distLbl = (c.selected && typeof fmtSpaceGapWithLight === 'function')
          ? fmtSpaceGapWithLight(G.pos, c.pos, c.radius || 0, c.rec)
          : fmtSpaceGap(G.pos, c.pos, c.radius || 0, c.rec);
      }
      setText(b.distEl, distLbl);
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
  if (typeof window !== 'undefined' && (window.CameraDirector?.busy || window.FirstLight?.active)) return;
  // Mutual exclusivity: opening #sig-card always closes #photo-card
  if (typeof closePhotoCard === 'function') closePhotoCard();
  else if (typeof hidePhotoCard === 'function') hidePhotoCard();
  else if (typeof show === 'function') show('photo-card', false);
  const d = item.def;
  const el = $('sig-card');
  if (!el) return;
  const mediaEntry = window.NasaMediaArchive?.getForSignature?.(d.id) || null;
  const mediaHtml = mediaEntry ? (window.NasaMediaArchive.renderInlineStrip(mediaEntry, { compact: true }) || '') : '';
  const firstLore = (d.lore && d.lore[0]) ? `<p class="sg-body" style="opacity:.82;font-size:11.5px;margin-top:4px">${esc(d.lore[0])}</p>` : '';
  el.innerHTML = `
    <div class="sg-head">
      <span class="sg-code" style="color:#${d.color.toString(16).padStart(6, '0')}">${sigTypeGlyph(d)} ${esc(d.code)} · ${esc(d.sigClass)}</span>
      <span class="sg-status">${isNew ? 'NEW' : 'LOGGED'}</span>
      <button class="dc-close" id="btn-sg-close" aria-label="Close">✕</button>
    </div>
    <div class="sg-title">${esc(d.name)}</div>
    <div class="sg-sub">${esc(d.kind)} · ${esc(d.au)}</div>
    ${mediaHtml}
    <p class="sg-body">${esc(d.summary)}</p>
    ${firstLore}
    ${isNew ? `<div class="dc-reward">+${d.rewardCrystals} ◆ · +${d.rewardStars} ★</div>` : ''}
    <div style="margin-top:8px;display:flex;gap:6px">
      <button type="button" class="ap-btn" id="btn-sg-read" aria-label="Listen to dossier" style="padding:0 11px">🔊 Listen</button>
      <button type="button" class="ap-btn land" id="btn-sg-trivia" style="flex:1">❓ Quick Trivia (+15 ◆)</button>
    </div>
  `;
  if (mediaEntry) {
    el.querySelectorAll('[data-v9-open-theater]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const playVideo = btn.getAttribute('data-v9-play-video') === '1';
        window.NasaMediaArchive?.openTheater?.(mediaEntry, { playVideo });
      });
    });
  }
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
  window.ModalStack?.push?.('sig-card', hideSignatureCard);
  layoutLeftStack();
  try {
    window.dispatchEvent(new CustomEvent('sso:sig-scan', {
      detail: { sigId: d.id, rec: item, isNew: !!isNew }
    }));
  } catch {}
}

function hideSignatureCard() {
  window.ModalStack?.remove?.('sig-card');
  G.sigCardT = 0;
  show('sig-card', false);
}

// Guard unsolicited space tips & gravity-assist toasts while CameraDirector or FirstLight is active
if (typeof EveHud !== 'undefined' && EveHud.prototype) {
  EveHud.prototype.canShowSpaceTip = function () {
    return !this._isCinematicBusy()
      && typeof G !== 'undefined' && G.state === 'run' && G.phase === 'roam'
      && !G.starChartOpen && !G.challengeOpen;
  };
}
