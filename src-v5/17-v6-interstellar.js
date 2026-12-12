// ============================================================================
// 17-v6-interstellar.js — Solar System Odyssey Seamless Cosmic Zoom & Hyper-Warp
//   1. InterstellarJump (alias InterstellarJourney) — Relativistic Starbow
//      Hyper-Warp from outside Sol's Oort Cloud or Cosmic Zoom into flyable
//      exoplanet star systems + 1-click return jump back to Sol.
//   2. SeamlessCosmicZoom — Natural logarithmic continuous zoom continuum
//      from active starship flight (scale 0.0) -> Local Planet & Inner Solar
//      System (0.01..0.24) -> Outer Solar System, Kuiper Belt & Oort Cloud
//      (0.24..0.48) -> 3D Interstellar Neighborhood (0.48..0.74) -> Milky Way
//      Galaxy & Local Group (0.74..1.00), with 360° 1-finger/mouse orbit,
//      interactive clickable planet/star/galactic pins, and universal
//      "🚀 Fly Here" routing from ANY zoom level.
//   3. Harmless PowersOfTen compatibility stub (standalone Powers of Ten UI
//      & Z-key mode completely removed).
// ============================================================================

const INTERSTELLAR_NEIGHBOR_MAP = {
  alpha_cen: 'proxima',
  barnards:  'barnards',
  sirius:    'sirius',
  eps_eri:   'eps_eri',
  tau_ceti:  'tau_ceti'
};

const INTERSTELLAR_META = {
  alpha_cen:  { name: 'Alpha / Proxima Centauri', distLabel: '4.24 ly', color: 0xffeec2, hex: '#ffeec2', sysId: 'proxima' },
  proxima:    { name: 'Alpha / Proxima Centauri', distLabel: '4.24 ly', color: 0xffeec2, hex: '#ffeec2', sysId: 'proxima' },
  barnards:   { name: "Barnard's Star",           distLabel: '5.96 ly', color: 0xff8d5c, hex: '#ff9a68', sysId: 'barnards' },
  sirius:     { name: 'Sirius A & B',             distLabel: '8.60 ly', color: 0xb0e2ff, hex: '#b0e2ff', sysId: 'sirius' },
  eps_eri:    { name: 'Epsilon Eridani',          distLabel: '10.5 ly', color: 0xffcc78, hex: '#ffcc78', sysId: 'eps_eri' },
  tau_ceti:   { name: 'Tau Ceti',                 distLabel: '11.9 ly', color: 0xffe4aa, hex: '#ffe4aa', sysId: 'tau_ceti' },
  vega:       { name: 'Vega',                     distLabel: '25.0 ly', color: 0xaadfff, hex: '#aadfff', sysId: 'vega_system' },
  vega_system:{ name: 'Vega',                     distLabel: '25.0 ly', color: 0xaadfff, hex: '#aadfff', sysId: 'vega_system' },
  trappist1:  { name: 'TRAPPIST-1',               distLabel: '40.7 ly', color: 0xff6e52, hex: '#ff8a6b', sysId: 'trappist1' },
  pegasi51:   { name: '51 Pegasi',                distLabel: '50.9 ly', color: 0xffe094, hex: '#ffe094', sysId: 'pegasi51' },
  k2_18:      { name: 'K2-18 (Hycean)',           distLabel: '124 ly',  color: 0xff6b5c, hex: '#ff8678', sysId: 'k2_18' },
  hr_8799:    { name: 'HR 8799',                  distLabel: '133 ly',  color: 0xbce2ff, hex: '#bce2ff', sysId: 'hr_8799' },
  betelgeuse: { name: 'Betelgeuse',               distLabel: '548 ly',  color: 0xff6d3a, hex: '#ff8c54', sysId: 'betelgeuse' },
  kepler186:  { name: 'Kepler-186',               distLabel: '582 ly',  color: 0xff925c, hex: '#ffa678', sysId: 'kepler186' },
  psr_b1257:  { name: 'Lich Pulsar',              distLabel: '2,300 ly', color: 0xbda4ff, hex: '#c7b2ff', sysId: 'psr_b1257' }
};

function _v6Clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function _v6Lerp(a, b, t) { return a + (b - a) * t; }
function _v6Damp(a, b, lambda, dt) { return a + (b - a) * (1 - Math.exp(-lambda * dt)); }
function _v6ShortestAngle(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function _v6LerpAngle(a, b, t) { return a + _v6ShortestAngle(a, b) * t; }
function _v6Smoothstep(e0, e1, x) {
  const t = _v6Clamp((x - e0) / Math.max(1e-5, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
function _v6Esc(s) {
  if (typeof esc === 'function') return esc(s);
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function _v6El(id) { return typeof $ === 'function' ? $(id) : (typeof document !== 'undefined' ? document.getElementById(id) : null); }

function _v6AnyModalBlocking() {
  if (typeof G !== 'undefined' && (G.challengeOpen || G.starChartOpen)) return true;
  if (typeof LB !== 'undefined' && LB.open) return true;
  if (typeof launchSim !== 'undefined' && launchSim.pickerOpen) return true;
  if (typeof orbitalStation !== 'undefined' && orbitalStation.inspectMode) return true;
  const ids = ['station-modal', 'launch-picker', 'v52-quick-card', 'settings-modal'];
  for (let i = 0; i < ids.length; i++) {
    const el = _v6El(ids[i]);
    if (el && !el.classList.contains('hidden')) return true;
  }
  return false;
}

// ============================================================================
// 1. InterstellarJump — Relativistic Starbow Hyper-Warp & Neighbor Prompt
// ============================================================================
const InterstellarJump = {
  NEIGHBOR_MAP: INTERSTELLAR_NEIGHBOR_MAP,
  active: false,
  mode: null, // 'out' | 'return'
  t: 0,
  duration: 2.0,
  targetNeighborId: null,
  targetSysId: null,
  targetName: '',
  targetDist: '',
  targetHex: '#6ee7ff',
  focused: null,
  _jumpedOut: false,
  _shownId: null,
  _savedFov: 50,
  _lastTickMs: 0,
  _rafId: 0,
  _stylesInjected: false,
  _promptEl: null,
  _statusEl: null,
  _statusFillEl: null,
  _statusTxtEl: null,
  _canvas: null,
  _ctx: null,
  _cw: 0,
  _ch: 0,
  _rays: null,
  _hasTargetPos: false,
  _camDir: new THREE.Vector3(),
  _toNbr: new THREE.Vector3(),
  _targetPos: new THREE.Vector3(),

  _ensureUI() {
    if (this._stylesInjected || typeof document === 'undefined') return;
    this._stylesInjected = true;

    const st = document.createElement('style');
    st.id = 'v6-interstellar-styles';
    st.textContent = `
      #ij-prompt {
        position: fixed; left: 50%; bottom: calc(118px + var(--safe-b, 0px));
        transform: translateX(-50%) translateY(6px); z-index: 16;
        display: inline-flex; align-items: center; gap: 9px;
        padding: 9px 18px; border-radius: 999px; cursor: pointer;
        background: rgba(8, 14, 28, 0.88); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(110, 231, 255, 0.68); color: #eef8ff;
        font-family: inherit; font-size: 13px; font-weight: 600; letter-spacing: 0.25px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.58), 0 0 22px rgba(110, 231, 255, 0.28), inset 0 0 12px rgba(110, 231, 255, 0.10);
        opacity: 0; pointer-events: none; white-space: nowrap; max-width: calc(100vw - 24px);
        transition: opacity 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
      }
      #ij-prompt.show {
        opacity: 1; pointer-events: auto; transform: translateX(-50%) translateY(0);
      }
      #ij-prompt.hidden {
        display: none !important; opacity: 0 !important; pointer-events: none !important;
      }
      #ij-prompt:hover {
        border-color: #ffd166;
        box-shadow: 0 12px 34px rgba(0, 0, 0, 0.62), 0 0 28px rgba(110, 231, 255, 0.48), 0 0 14px rgba(255, 209, 102, 0.30);
        transform: translateX(-50%) translateY(-1px);
      }
      #ij-prompt:active { transform: translateX(-50%) scale(0.97); }
      .ij-star { font-size: 14px; color: #ffd166; text-shadow: 0 0 10px rgba(255, 209, 102, 0.78); }
      .ij-dist { font-family: var(--font-mono, ui-monospace, monospace); font-size: 11.5px; color: #8ad8ff; opacity: 0.92; }
      .ij-kbd {
        font-family: var(--font-mono, ui-monospace, monospace); font-size: 10.5px; font-weight: 700;
        padding: 2px 6px; border-radius: 5px;
        background: rgba(110, 231, 255, 0.16); border: 1px solid rgba(110, 231, 255, 0.52); color: #bff4ff;
      }
      body.touch-ui #ij-prompt .ij-kbd { display: none; }
      body.scz-active #ij-prompt { opacity: 0 !important; pointer-events: none !important; }
      body.ij-jumping #v56-overlook-banner,
      body.ij-jumping [data-overlook-banner],
      body.ij-jumping #banner {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      #ij-starbow {
        position: fixed; inset: 0; width: 100vw; height: 100vh;
        z-index: 44; pointer-events: none; mix-blend-mode: screen;
        opacity: 0; display: none;
      }
      #ij-starbow.on { display: block; opacity: 1; }

      #ij-status {
        position: fixed; left: 50%; top: calc(64px + var(--safe-t, 0px));
        transform: translateX(-50%) translateY(-6px); z-index: 46;
        pointer-events: none; opacity: 0;
        min-width: 260px; max-width: calc(100vw - 28px);
        background: rgba(8, 14, 28, 0.88); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(110, 231, 255, 0.62); border-radius: 999px;
        padding: 8px 20px 10px; text-align: center; color: #f0f9ff;
        box-shadow: 0 10px 32px rgba(0, 0, 0, 0.62), 0 0 26px rgba(110, 231, 255, 0.34);
        transition: opacity 0.18s ease, transform 0.18s ease;
        overflow: hidden;
      }
      #ij-status.on { opacity: 1; transform: translateX(-50%) translateY(0); }
      #ij-status.return { border-color: rgba(255, 209, 102, 0.72); box-shadow: 0 10px 32px rgba(0,0,0,0.62), 0 0 26px rgba(255,209,102,0.34); }
      .ij-st-txt {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 11.5px; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase;
        color: #dff7ff; text-shadow: 0 0 10px rgba(110, 231, 255, 0.55);
      }
      #ij-status.return .ij-st-txt { color: #fff5d6; text-shadow: 0 0 10px rgba(255, 209, 102, 0.55); }
      .ij-st-bar {
        position: absolute; left: 0; right: 0; bottom: 0; height: 2.5px;
        background: rgba(110, 231, 255, 0.14);
      }
      .ij-st-fill {
        height: 100%; width: 0%;
        background: linear-gradient(90deg, #6ee7ff, #ffffff, #ffd166);
        box-shadow: 0 0 10px rgba(110, 231, 255, 0.85);
      }
    `;
    document.head.appendChild(st);

    const prompt = document.createElement('button');
    prompt.id = 'ij-prompt';
    prompt.type = 'button';
    prompt.setAttribute('aria-label', 'Hyper-Jump to neighboring star system');
    prompt.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
    prompt.addEventListener('click', (e) => {
      e.stopPropagation();
      this.jumpFocused();
    });
    document.body.appendChild(prompt);
    this._promptEl = prompt;

    const cv = document.createElement('canvas');
    cv.id = 'ij-starbow';
    document.body.appendChild(cv);
    this._canvas = cv;
    this._ctx = cv.getContext('2d');

    const status = document.createElement('div');
    status.id = 'ij-status';
    status.innerHTML = `<div class="ij-st-txt" id="ij-st-txt"></div><div class="ij-st-bar"><div class="ij-st-fill" id="ij-st-fill"></div></div>`;
    document.body.appendChild(status);
    this._statusEl = status;
    this._statusTxtEl = status.querySelector('#ij-st-txt');
    this._statusFillEl = status.querySelector('#ij-st-fill');

    // Deterministic radial Doppler Starbow ray catalog (allocated once, zero GC!)
    const rays = [];
    let s = 918273;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 180; i++) {
      const ang = rnd() * Math.PI * 2;
      const band = rnd();
      let col;
      if (band < 0.36) col = '126,232,255';
      else if (band < 0.62) col = '224,248,255';
      else if (band < 0.80) col = '138,164,255';
      else if (band < 0.92) col = '255,216,128';
      else col = '255,148,108';
      rays.push({
        ang,
        cos: Math.cos(ang),
        sin: Math.sin(ang),
        phase: rnd(),
        speed: 0.72 + rnd() * 1.15,
        rMin: 0.04 + rnd() * 0.14,
        len: 0.12 + rnd() * 0.24,
        width: 0.8 + rnd() * 1.85,
        col,
        bright: 0.45 + rnd() * 0.55
      });
    }
    this._rays = rays;
  },

  _resizeCanvas() {
    if (!this._canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(2, Math.floor(window.innerWidth * dpr));
    const h = Math.max(2, Math.floor(window.innerHeight * dpr));
    if (this._cw !== w || this._ch !== h) {
      this._cw = w;
      this._ch = h;
      this._canvas.width = w;
      this._canvas.height = h;
    }
  },

  _resolveNeighbor(id) {
    if (!id) return null;
    if (INTERSTELLAR_NEIGHBOR_MAP[id]) {
      return { neighborId: id, sysId: INTERSTELLAR_NEIGHBOR_MAP[id] };
    }
    for (const nbrId of Object.keys(INTERSTELLAR_NEIGHBOR_MAP)) {
      if (INTERSTELLAR_NEIGHBOR_MAP[nbrId] === id) {
        return { neighborId: nbrId, sysId: id };
      }
    }
    if (INTERSTELLAR_META[id]) {
      return { neighborId: id, sysId: INTERSTELLAR_META[id].sysId || id };
    }
    if (typeof EXOPLANET_SYSTEMS !== 'undefined' && Array.isArray(EXOPLANET_SYSTEMS)) {
      const hit = EXOPLANET_SYSTEMS.find(e => e.id === id);
      if (hit) return { neighborId: id, sysId: hit.id };
    }
    return null;
  },

  _playJumpAudio(isReturn) {
    if (typeof audio === 'undefined' || !audio) return;
    audio.unlock?.();
    if (!audio.running || audio.muted) return;
    if (isReturn) {
      audio.tone(146.83, { type: 'sine', dur: 0.85, vol: 0.16, slide: 73.42, attack: 0.02, lp: 420, echo: true });
      audio.tone(587.33, { type: 'sine', dur: 0.85, vol: 0.085, slide: 440.0, attack: 0.03, lp: 2800, echo: true });
      audio.tone(880.00, { type: 'triangle', dur: 0.72, vol: 0.055, at: 0.08, slide: 587.33, attack: 0.04, lp: 3000, echo: true });
      audio.tone(1174.66, { type: 'sine', dur: 0.65, vol: 0.045, at: 0.18, lp: 3400, echo: true });
      audio.noise({ dur: 0.65, vol: 0.12, freq: 920, type: 'bandpass', q: 1.1 });
      return;
    }
    audio.tone(55.0,   { type: 'sawtooth', dur: 1.95, vol: 0.10, slide: 146.83, attack: 0.22, lp: 280, echo: true });
    audio.tone(146.83, { type: 'sine',     dur: 1.90, vol: 0.14, slide: 293.66, attack: 0.16, lp: 1100, echo: true });
    audio.tone(220.00, { type: 'triangle', dur: 1.80, vol: 0.08, at: 0.12, slide: 440.00, attack: 0.18, lp: 1800, echo: true });
    audio.tone(329.63, { type: 'sine',     dur: 1.65, vol: 0.065, at: 0.28, slide: 659.25, attack: 0.20, lp: 2600, echo: true });
    audio.tone(440.00, { type: 'sine',     dur: 1.35, vol: 0.055, at: 0.55, slide: 1174.66, attack: 0.18, lp: 3400, echo: true });
    audio.noise({ dur: 1.75, vol: 0.11, freq: 1150, type: 'bandpass', at: 0.12, q: 0.95 });
  },

  _startFallbackRaf() {
    if (this._rafId) return;
    let prev = performance.now();
    const step = (now) => {
      if (!this.active) { this._rafId = 0; return; }
      const dt = _v6Clamp((now - prev) * 0.001, 0.004, 0.05);
      prev = now;
      if (now - this._lastTickMs > 120) {
        this._advanceJump(
          dt,
          typeof world !== 'undefined' ? world : null,
          typeof G !== 'undefined' ? G : null,
          typeof camera !== 'undefined' ? camera : null
        );
      }
      if (this.active) this._rafId = requestAnimationFrame(step);
      else this._rafId = 0;
    };
    this._rafId = requestAnimationFrame(step);
  },

  _hideOverlookBanner() {
    if (typeof document !== 'undefined') {
      document.body.classList.add('ij-jumping');
      const ov = document.getElementById('v56-overlook-banner');
      if (ov) {
        ov.classList.add('hidden');
        ov.classList.remove('show', 'on');
      }
    }
    if (typeof hideBanner === 'function') hideBanner();
  },

  jumpToNeighbor(neighborId, opts = null) {
    const resolved = this._resolveNeighbor(neighborId);
    if (!resolved || this.active) return false;

    this._ensureUI();
    this._hideOverlookBanner();
    if (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active) {
      SeamlessCosmicZoom.exitToExternal();
    }

    if (typeof warpDrive !== 'undefined' && warpDrive?.active) warpDrive.cancel();
    if (typeof orbitPilot !== 'undefined' && orbitPilot?.active) orbitPilot.stop();
    if (typeof clearAutopilot === 'function') clearAutopilot();
    if (typeof clearTapFly === 'function') clearTapFly();
    if (typeof G !== 'undefined' && G.starChartOpen && typeof toggleStarChart === 'function') toggleStarChart(false);
    if (typeof orbitalStation !== 'undefined' && orbitalStation?.inspectMode) orbitalStation.exitFlyby?.(true);

    const nbrId = resolved.neighborId;
    const sysId = resolved.sysId;
    const liveNbr = typeof world !== 'undefined' && world?.neighborSystems
      ? world.neighborSystems.find(n => n.id === nbrId)
      : null;
    const meta = INTERSTELLAR_META[nbrId] || INTERSTELLAR_META[sysId] || { name: opts?.name || liveNbr?.name || sysId, distLabel: opts?.distLabel || liveNbr?.distLabel || '', hex: '#6ee7ff' };

    if (typeof hideBanner === 'function') hideBanner();
    this.active = true;
    this.mode = 'out';
    this.t = 0;
    this.duration = opts?.fast ? 1.25 : 2.0;
    this.targetNeighborId = nbrId;
    this.targetSysId = sysId;
    this.targetName = opts?.name || liveNbr?.name || meta.name;
    this.targetDist = opts?.distLabel || liveNbr?.distLabel || meta.distLabel;
    this.targetHex = meta.hex || '#6ee7ff';
    this._savedFov = (typeof camera !== 'undefined' && camera?.fov) ? camera.fov : 50;

    if (liveNbr?.pos) {
      this._targetPos.copy(liveNbr.pos);
      this._hasTargetPos = true;
    } else {
      this._hasTargetPos = false;
    }

    this._hidePrompt();

    if (this._statusEl) {
      this._statusEl.classList.remove('return');
      this._statusEl.classList.add('on');
    }
    if (this._statusTxtEl) {
      this._statusTxtEl.textContent = `HYPER-JUMP → ${this.targetName.toUpperCase()}${this.targetDist ? ' · ' + this.targetDist.toUpperCase() : ''}`;
    }
    if (this._statusFillEl) this._statusFillEl.style.width = '0%';
    if (this._canvas) {
      this._resizeCanvas();
      this._canvas.classList.add('on');
    }

    if (typeof composer !== 'undefined' && composer) {
      composer.flash = Math.max(composer.flash, 0.22);
    }
    try {
      if (typeof window !== 'undefined' && window.CosmicJournal && typeof window.CosmicJournal.record === 'function') {
        window.CosmicJournal.record({
          kind: 'interstellar',
          id: sysId,
          title: `Hyper-Jump to ${this.targetName}`,
          subtitle: this.targetDist ? `Crossed ${this.targetDist} of interstellar space` : 'Interstellar hyper-jump across the local bubble',
          worldId: sysId
        });
      }
    } catch {}
    this._playJumpAudio(false);
    this._startFallbackRaf();
    return true;
  },

  jumpToSystem(sysId, opts = null) {
    return this.jumpToNeighbor(sysId, { ...(opts || {}), fast: opts?.fast !== false });
  },

  returnToSol() {
    if (this.active && this.mode === 'return') return false;
    this._ensureUI();

    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) {
      galaxyExplorer.exit(false);
    }
    // Reset unified TRUE_SKY 3D stellar parallax cleanly back to Sol System (0, 0, 0 pc)
    this._jumpedOut = false;
    if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.resetObserverToSol === 'function') {
      window.TRUE_SKY.resetObserverToSol();
    }
    if (typeof flyToInterstellarVantage === 'function') {
      flyToInterstellarVantage();
    }
    this._hideOverlookBanner();

    if (typeof hideBanner === 'function') hideBanner();
    this.active = true;
    this.mode = 'return';
    this.t = 0;
    this.duration = 1.35;
    this.targetNeighborId = null;
    this.targetSysId = null;
    this.targetName = 'Sol System';
    this.targetDist = 'Interstellar Overlook';
    this.targetHex = '#ffd166';
    this._hasTargetPos = false;

    this._hidePrompt();

    if (this._statusEl) {
      this._statusEl.classList.add('return', 'on');
    }
    if (this._statusTxtEl) {
      this._statusTxtEl.textContent = 'RETURN JUMP → SOL SYSTEM · INTERSTELLAR OVERLOOK';
    }
    if (this._statusFillEl) this._statusFillEl.style.width = '100%';
    if (this._canvas) {
      this._resizeCanvas();
      this._canvas.classList.add('on');
    }

    if (typeof composer !== 'undefined' && composer) {
      composer.flash = Math.max(composer.flash, 0.72);
      composer.warpIntensity = Math.max(composer.warpIntensity || 0, 1.1);
    }
    if (typeof camera !== 'undefined' && camera) {
      const reduced = typeof PLATFORM !== 'undefined' && PLATFORM?.reducedMotion;
      camera.fov = reduced ? 56 : 72;
      camera.updateProjectionMatrix();
    }
    this._playJumpAudio(true);
    this._startFallbackRaf();
    return true;
  },

  cancel() {
    this.active = false;
    this.mode = null;
    this.t = 0;
    if (this._rafId) { cancelAnimationFrame(this._rafId); this._rafId = 0; }
    if (typeof document !== 'undefined') document.body.classList.remove('ij-jumping');
    if (this._statusEl) this._statusEl.classList.remove('on', 'return');
    if (this._canvas) {
      this._canvas.classList.remove('on');
      if (this._ctx) this._ctx.clearRect(0, 0, this._cw, this._ch);
    }
    if (typeof composer !== 'undefined' && composer) composer.warpIntensity = 0;
    if (typeof G !== 'undefined' && G) G.fovTarget = 50;
    if (typeof camera !== 'undefined' && camera && Math.abs(camera.fov - 50) > 0.05) {
      camera.fov = 50;
      camera.updateProjectionMatrix();
    }
  },

  _drawStarbow(u, isReturn) {
    if (!this._ctx || !this._canvas) return;
    this._resizeCanvas();
    const ctx = this._ctx;
    const w = this._cw, h = this._ch;
    ctx.clearRect(0, 0, w, h);

    const reduced = typeof PLATFORM !== 'undefined' && PLATFORM?.reducedMotion;
    const cx = w * 0.5, cy = h * 0.5;
    const diag = Math.hypot(cx, cy);
    const intensity = isReturn
      ? Math.pow(_v6Clamp(1 - u, 0, 1), 1.45)
      : _v6Clamp(Math.sin(_v6Clamp(u, 0, 1) * Math.PI * 0.78) * 1.18, 0, 1);

    if (intensity <= 0.005) return;

    const apexR = diag * (isReturn ? (0.28 + u * 0.24) : (0.14 + (1 - u) * 0.20));
    const grad = ctx.createRadialGradient(cx, cy, apexR * 0.06, cx, cy, apexR * 1.15);
    if (isReturn) {
      grad.addColorStop(0.0, `rgba(255,248,214,${(0.42 * intensity).toFixed(3)})`);
      grad.addColorStop(0.32, `rgba(255,209,102,${(0.24 * intensity).toFixed(3)})`);
      grad.addColorStop(0.68, `rgba(110,231,255,${(0.14 * intensity).toFixed(3)})`);
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0.0, `rgba(232,250,255,${(0.55 * intensity).toFixed(3)})`);
      grad.addColorStop(0.26, `rgba(110,231,255,${(0.32 * intensity).toFixed(3)})`);
      grad.addColorStop(0.58, `rgba(124,140,255,${(0.16 * intensity).toFixed(3)})`);
      grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (reduced) return;

    const rays = this._rays;
    const travel = this.t * (isReturn ? 1.35 : 2.15 + u * 1.65);
    ctx.lineCap = 'round';
    for (let i = 0; i < rays.length; i++) {
      const r = rays[i];
      let p = (r.phase + travel * r.speed) % 1;
      if (isReturn) p = 1 - p;
      const r0 = (r.rMin + p * p * 1.05) * diag;
      const streakLen = r.len * (0.45 + p * 1.75) * (0.55 + intensity * 0.85) * diag;
      const r1 = r0 + streakLen;
      const fade = Math.sin(p * Math.PI) * intensity * r.bright;
      if (fade < 0.02) continue;

      ctx.strokeStyle = `rgba(${isReturn && i % 3 === 0 ? '255,214,112' : r.col},${_v6Clamp(fade * 0.92, 0, 0.95).toFixed(3)})`;
      ctx.lineWidth = r.width * (0.65 + p * 1.25);
      ctx.beginPath();
      ctx.moveTo(cx + r.cos * r0, cy + r.sin * r0);
      ctx.lineTo(cx + r.cos * r1, cy + r.sin * r1);
      ctx.stroke();
    }
  },

  _advanceJump(dt, w, g, cam) {
    this.t += _v6Clamp(dt || 0.016, 0.001, 0.05);
    const u = _v6Clamp(this.t / Math.max(0.1, this.duration), 0, 1);
    const reduced = typeof PLATFORM !== 'undefined' && PLATFORM?.reducedMotion;

    if (this.mode === 'out') {
      if (this._hasTargetPos && g) {
        this._toNbr.subVectors(this._targetPos, g.pos);
        const dist = this._toNbr.length();
        if (dist > 1) {
          const aimHeading = Math.atan2(this._toNbr.x, this._toNbr.z);
          g.heading = _v6LerpAngle(g.heading, aimHeading, _v6Clamp(dt * 6.5, 0, 1));
          const aimCamAz = aimHeading + Math.PI;
          g.camAz = _v6LerpAngle(g.camAz, aimCamAz, _v6Clamp(dt * 6.2, 0, 1));
          const aimEl = _v6Clamp(-Math.asin(_v6Clamp(this._toNbr.y / dist, -0.85, 0.85)) + 0.14, -0.85, 0.85);
          g.camEl = _v6Damp(g.camEl, aimEl, 5.2, dt);
          g.camDist = _v6Damp(g.camDist, 5.8, 4.5, dt);
          g.speed = _v6Damp(g.speed, 420 * u, 4.0, dt);
        }
      }

      const ramp = u * u * (3 - 2 * u);
      const warpAmt = _v6Clamp(ramp * 1.38, 0, 1.4);
      const peakFov = reduced ? 58 : 78;
      const fovNow = _v6Lerp(50, peakFov, Math.pow(u, 0.82));

      if (g) g.fovTarget = fovNow;
      if (cam) {
        cam.fov = _v6Damp(cam.fov, fovNow, 9.5, dt);
        cam.updateProjectionMatrix();
      }
      if (typeof composer !== 'undefined' && composer) {
        composer.warpIntensity = warpAmt;
        if (u > 0.78) {
          composer.flash = Math.max(composer.flash, _v6Clamp((u - 0.78) / 0.22, 0, 1) * 0.88);
        }
      }
      if (typeof warpTunnel !== 'undefined' && warpTunnel && g) {
        warpTunnel.update(dt, g.pos, g.heading, _v6Clamp(warpAmt * 0.85, 0, 1.15), _v6Clamp(warpAmt * 0.9, 0, 1.0));
      }
      if (this._statusFillEl) this._statusFillEl.style.width = `${(u * 100).toFixed(1)}%`;
      this._drawStarbow(u, false);

      if (u >= 1) {
        const nbrId = this.targetNeighborId;
        const sysId = this.targetSysId;
        this.cancel();
        // Shift unified TRUE_SKY 3D parallax to the destination star (Sol emerges at mag +0.46 in Cassiopeia from Alpha Cen!)
        this._jumpedOut = true;
        if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.setObserverStar === 'function') {
          const skyKey = sysId === 'vega_system' ? 'vega' : (sysId || nbrId);
          window.TRUE_SKY.setObserverStar(skyKey);
        }
        if (typeof composer !== 'undefined' && composer) {
          composer.flash = 0.84;
          composer.warpIntensity = 0;
        }
        if (typeof audio !== 'undefined') audio?.warpExit?.();
        if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer) {
          if (typeof galaxyExplorer.enterSystemFromCosmicZoom === 'function') {
            galaxyExplorer.enterSystemFromCosmicZoom(sysId, { neighborId: nbrId, fromInterstellar: true });
          } else {
            galaxyExplorer.interstellarReturn = { neighborId: nbrId, sysId };
            galaxyExplorer.open('exoplanets', sysId);
            galaxyExplorer.startSystemFlight(sysId, { fromInterstellar: true, neighborId: nbrId });
          }
        }
      }
      return;
    }

    const inv = Math.pow(_v6Clamp(1 - u, 0, 1), 1.55);
    const fovNow = _v6Lerp(50, reduced ? 56 : 74, inv);
    if (g) g.fovTarget = fovNow;
    if (cam) {
      cam.fov = _v6Damp(cam.fov, fovNow, 10.5, dt);
      cam.updateProjectionMatrix();
    }
    if (typeof composer !== 'undefined' && composer) {
      composer.warpIntensity = inv * 1.15;
    }
    if (this._statusFillEl) this._statusFillEl.style.width = `${((1 - u) * 100).toFixed(1)}%`;
    this._drawStarbow(u, true);

    if (u >= 1) {
      this.cancel();
    }
  },

  _findBestNeighbor(w, g, cam) {
    const list = w?.neighborSystems;
    if (!list || !list.length || !g?.pos || !cam) return null;

    cam.getWorldDirection(this._camDir);
    let bestRay = null, bestDot = 0.90;
    let bestNear = null, bestDist = 24000;

    for (let i = 0; i < list.length; i++) {
      const nbr = list[i];
      if (!nbr?.pos || !INTERSTELLAR_NEIGHBOR_MAP[nbr.id]) continue;

      this._toNbr.subVectors(nbr.pos, cam.position);
      const camD = this._toNbr.length();
      if (camD > 1e-4) {
        const dot = this._toNbr.dot(this._camDir) / camD;
        if (dot > bestDot) {
          bestDot = dot;
          bestRay = nbr;
        }
      }

      const shipD = g.pos.distanceTo(nbr.pos);
      if (shipD < bestDist) {
        bestDist = shipD;
        bestNear = nbr;
      }
    }
    return bestRay || bestNear;
  },

  _hidePrompt() {
    this.focused = null;
    this._shownId = null;
    if (this._promptEl) {
      this._promptEl.classList.remove('show');
      this._promptEl.classList.add('hidden');
    }
  },

  jumpFocused() {
    if (this.active) return false;
    const g = typeof G !== 'undefined' ? G : null;
    const w = typeof world !== 'undefined' ? world : null;
    const cam = typeof camera !== 'undefined' ? camera : null;
    if (!g || g.state !== 'run' || g.phase !== 'roam') return false;
    if (g.pos.length() <= 7200) return false;
    if (_v6AnyModalBlocking()) return false;
    if (typeof warpDrive !== 'undefined' && warpDrive?.active) return false;
    if (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active) return false;

    const target = this.focused || this._findBestNeighbor(w, g, cam);
    if (!target) return false;
    return this.jumpToNeighbor(target.id);
  },

  update(dt, t, w, g, cam) {
    this._lastTickMs = performance.now();
    const _w = w || (typeof world !== 'undefined' ? world : null);
    const _g = g || (typeof G !== 'undefined' ? G : null);
    const _cam = cam || (typeof camera !== 'undefined' ? camera : null);

    // Ensure SeamlessCosmicZoom ticks cleanly every frame (idempotent per-frame guard on t)
    if (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active) {
      SeamlessCosmicZoom.update(dt, t);
    }

    // If the player exited an interstellar exoplanet system back to Sol roam, reset TRUE_SKY parallax once
    if (
      this._jumpedOut &&
      !this.active &&
      _g && _g.phase === 'roam' &&
      !(typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active)
    ) {
      this._jumpedOut = false;
      if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.resetObserverToSol === 'function') {
        window.TRUE_SKY.resetObserverToSol();
      }
    }

    if (this.active) {
      this._advanceJump(dt, _w, _g, _cam);
      return;
    }

    if (
      !_w || !_g || !_cam ||
      _g.state !== 'run' || _g.phase !== 'roam' ||
      _g.pos.length() <= 7200 ||
      _v6AnyModalBlocking() ||
      (typeof warpDrive !== 'undefined' && warpDrive?.active) ||
      (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom.active)
    ) {
      this._hidePrompt();
      return;
    }

    const best = this._findBestNeighbor(_w, _g, _cam);
    if (!best) {
      this._hidePrompt();
      return;
    }

    this.focused = best;
    this._ensureUI();
    if (this._shownId !== best.id && this._promptEl) {
      this._shownId = best.id;
      const meta = INTERSTELLAR_META[best.id] || {};
      const name = best.name || meta.name || best.id;
      const dist = best.distLabel || meta.distLabel || '';
      this._promptEl.innerHTML =
        `<span class="ij-star">✦</span>` +
        `<span>Jump to <b>${_v6Esc(name)}</b></span>` +
        (dist ? `<span class="ij-dist">· ${_v6Esc(dist)}</span>` : '') +
        `<span class="ij-kbd">J</span>`;
      this._promptEl.classList.remove('hidden');
      this._promptEl.classList.add('show');
    }
  }
};

const InterstellarJourney = InterstellarJump;
if (typeof window !== 'undefined') {
  window.InterstellarJump = InterstellarJump;
  window.InterstellarJourney = InterstellarJourney;
}

// ============================================================================
// 2. Harmless PowersOfTen Compatibility Stub (Standalone mode removed!)
// ============================================================================
const PowersOfTen = { active: false, open() {}, close() {}, toggle() {}, update() {} };
if (typeof window !== 'undefined') window.PowersOfTen = PowersOfTen;

// ============================================================================
// 3. SeamlessCosmicZoom — Continuous Logarithmic Zoom:
//      Ship (0.00) -> Solar System (0.01..0.24) -> Kuiper & Oort (0.24..0.48)
//      -> Interstellar Neighborhood (0.48..0.74) -> Milky Way Galaxy (0.74..1.00)
// ============================================================================

const SCZ_TIERS = [
  { id: 'flight',       label: 'Starship Flight',    min: 0.00, max: 0.01 },
  { id: 'solar',        label: 'Solar System',       min: 0.01, max: 0.24 },
  { id: 'kuiper_oort',  label: 'Kuiper & Oort',      min: 0.24, max: 0.48 },
  { id: 'interstellar', label: 'Interstellar',       min: 0.48, max: 0.74 },
  { id: 'milkyway',     label: 'Milky Way',          min: 0.74, max: 1.00 }
];

// Curated 3D Local Interstellar Neighborhood catalog (real Ecliptic-Scene bearings from TRUE_SKY when loaded!)
const SCZ_INTERSTELLAR_STARS = [
  { id: 'sol',        kind: 'sol',          name: 'Sol System',               distLabel: 'Home',     ly: 0,     pos: [0, 0, 0],             col: 0xffe49c, hex: '#ffd166', sz: 9.8,  priority: 10 },
  { id: 'proxima',    kind: 'exoplanet',    name: 'Alpha / Proxima Centauri', distLabel: '4.37 ly',  ly: 4.37,  pos: [6400, 1200, -4400],   col: 0xffeec2, hex: '#ffeec2', sz: 8.6,  priority: 9,  sysId: 'proxima' },
  { id: 'barnards',   kind: 'exoplanet',    name: "Barnard's Star",           distLabel: '5.96 ly',  ly: 5.96,  pos: [2400, -1400, -8200],  col: 0xff8d5c, hex: '#ff9a68', sz: 6.8,  priority: 7,  sysId: 'barnards' },
  { id: 'sirius',     kind: 'exoplanet',    name: 'Sirius A & B',             distLabel: '8.60 ly',  ly: 8.60,  pos: [-7800, -2400, 6800],  col: 0xb6e4ff, hex: '#b6e4ff', sz: 9.6,  priority: 9,  sysId: 'sirius' },
  { id: 'eps_eri',    kind: 'exoplanet',    name: 'Epsilon Eridani',          distLabel: '10.5 ly',  ly: 10.5,  pos: [8800, 3200, 7400],    col: 0xffcc78, hex: '#ffcc78', sz: 7.4,  priority: 6,  sysId: 'eps_eri' },
  { id: 'tau_ceti',   kind: 'exoplanet',    name: 'Tau Ceti',                 distLabel: '11.9 ly',  ly: 11.9,  pos: [-9600, 3800, -7200],  col: 0xffe4aa, hex: '#ffe4aa', sz: 7.6,  priority: 8,  sysId: 'tau_ceti' },
  { id: 'vega',       kind: 'exoplanet',    name: 'Vega',                     distLabel: '25.0 ly',  ly: 25.04, pos: [-3600, 9600, -11200], col: 0xaadfff, hex: '#aadfff', sz: 8.8,  priority: 7,  sysId: 'vega_system' },
  { id: 'trappist1',  kind: 'exoplanet',    name: 'TRAPPIST-1',               distLabel: '40.7 ly',  ly: 40.7,  pos: [-12600, -2800, 10800],col: 0xff6e52, hex: '#ff8a6b', sz: 8.4,  priority: 10, sysId: 'trappist1' },
  { id: 'pegasi51',   kind: 'exoplanet',    name: '51 Pegasi',                distLabel: '50.9 ly',  ly: 50.9,  pos: [13800, -4200, -9800], col: 0xffe094, hex: '#ffe094', sz: 7.8,  priority: 8,  sysId: 'pegasi51' },
  { id: 'k2_18',      kind: 'exoplanet',    name: 'K2-18 (Hycean)',           distLabel: '124 ly',   ly: 124,   pos: [-15800, 7600, -11400],col: 0xff7062, hex: '#ff8a7c', sz: 7.6,  priority: 6,  sysId: 'k2_18' },
  { id: 'hr_8799',    kind: 'exoplanet',    name: 'HR 8799',                  distLabel: '133 ly',   ly: 133,   pos: [16400, -7800, 11800], col: 0xbce2ff, hex: '#bce2ff', sz: 8.0,  priority: 6,  sysId: 'hr_8799' },
  { id: 'pleiades',   kind: 'star_cluster', name: 'Pleiades (M45)',           distLabel: '444 ly',   ly: 444,   pos: [15200, 9800, 14600],  col: 0x8cd2ff, hex: '#8cd2ff', sz: 9.2,  priority: 8 },
  { id: 'betelgeuse', kind: 'exoplanet',    name: 'Betelgeuse',               distLabel: '548 ly',   ly: 548,   pos: [-18400, -5400, -16200],col: 0xff6d3a, hex: '#ff8c54', sz: 10.4, priority: 9, sysId: 'betelgeuse' },
  { id: 'kepler186',  kind: 'exoplanet',    name: 'Kepler-186',               distLabel: '582 ly',   ly: 582,   pos: [19200, 6200, -15800], col: 0xff925c, hex: '#ffa678', sz: 7.8,  priority: 8,  sysId: 'kepler186' },
  { id: 'psr_b1257',  kind: 'exoplanet',    name: 'Lich Pulsar',              distLabel: '2,300 ly', ly: 2300,  pos: [-21000, 11200, 14400],col: 0xc2a6ff, hex: '#c7b2ff', sz: 8.2,  priority: 6,  sysId: 'psr_b1257' }
];

// Align SCZ_INTERSTELLAR_STARS to exact real J2000 Ecliptic-Scene directions from TRUE_SKY!
(function _alignSczStarsToTrueSky() {
  const ts = typeof window !== 'undefined' ? window.TRUE_SKY : null;
  if (!ts || !ts.HERO_STARS || typeof ts.raDecToEclScene !== 'function') return;
  const deg = Math.PI / 180;
  const dir = new THREE.Vector3();
  for (let i = 0; i < SCZ_INTERSTELLAR_STARS.length; i++) {
    const st = SCZ_INTERSTELLAR_STARS[i];
    if (st.id === 'sol' || !(st.ly > 0)) continue;
    const hero = ts.HERO_STARS[st.id];
    if (!hero) continue;
    ts.raDecToEclScene(hero.raDeg * deg, hero.decDeg * deg, dir).normalize();
    const r = 2500 + 7000 * Math.log10(1 + st.ly);
    st.pos = [Math.round(dir.x * r), Math.round(dir.y * r), Math.round(dir.z * r)];
  }
})();

// Curated Galactic Landmarks (local coordinates inside mwGroup / lgGroup)
const SCZ_GALAXY_LANDMARKS = [
  { id: 'sol',       kind: 'sol',      name: 'Sol (Orion Spur)',   distLabel: '26,670 ly', localPos: [7200, 320, 3200],   hex: '#ffd166', priority: 10, group: 'mwDisc' },
  { id: 'sgr_a',     kind: 'wonder',   name: 'Sagittarius A*',     distLabel: '26,000 ly', localPos: [0, 400, 0],         hex: '#ffba66', priority: 10, wonderId: 'sgr_a', group: 'mwDisc' },
  { id: 'orion_neb', kind: 'wonder',   name: 'Orion Nebula (M42)', distLabel: '1,344 ly',  localPos: [8400, -280, 4800],  hex: '#ff8ac8', priority: 8,  wonderId: 'orion_neb', group: 'mwDisc' },
  { id: 'trappist1', kind: 'exoplanet',name: 'TRAPPIST-1',         distLabel: '40.7 ly',   localPos: [6400, 120, 4100],   hex: '#ff9070', priority: 7,  sysId: 'trappist1', group: 'mwDisc' },
  { id: 'andromeda', kind: 'wonder',   name: 'Andromeda (M31)',    distLabel: '2.54M ly',  localPos: [0, 2600, 0],        hex: '#a8dcff', priority: 9,  wonderId: 'andromeda', group: 'm31' }
];

// Curated Solar System body metadata for crisp pins & distance readouts
const SCZ_SOLAR_PIN_META = {
  sun:     { name: 'The Sun',  distLabel: '0 AU',     hex: '#ffd978', priority: 8,  minScale: 0.03, maxScale: 0.49 },
  mercury: { name: 'Mercury',  distLabel: '0.39 AU',  hex: '#cbd5e1', priority: 5,  minScale: 0.03, maxScale: 0.25 },
  venus:   { name: 'Venus',    distLabel: '0.72 AU',  hex: '#fcd34d', priority: 6,  minScale: 0.03, maxScale: 0.28 },
  earth:   { name: 'Earth',    distLabel: '1.0 AU',   hex: '#6ee7ff', priority: 10, minScale: 0.02, maxScale: 0.44 },
  moon:    { name: 'The Moon', distLabel: '384k km',  hex: '#e2e8f0', priority: 4,  minScale: 0.01, maxScale: 0.14 },
  mars:    { name: 'Mars',     distLabel: '1.52 AU',  hex: '#fb923c', priority: 7,  minScale: 0.03, maxScale: 0.34 },
  ceres:   { name: 'Ceres',    distLabel: '2.77 AU',  hex: '#cbd5e1', priority: 4,  minScale: 0.10, maxScale: 0.28 },
  jupiter: { name: 'Jupiter',  distLabel: '5.2 AU',   hex: '#fdba74', priority: 9,  minScale: 0.08, maxScale: 0.48 },
  saturn:  { name: 'Saturn',   distLabel: '9.5 AU',   hex: '#fde68a', priority: 9,  minScale: 0.14, maxScale: 0.49 },
  uranus:  { name: 'Uranus',   distLabel: '19.2 AU',  hex: '#7dd3fc', priority: 7,  minScale: 0.20, maxScale: 0.49 },
  neptune: { name: 'Neptune',  distLabel: '30.1 AU',  hex: '#60a5fa', priority: 8,  minScale: 0.22, maxScale: 0.49 },
  pluto:   { name: 'Pluto',    distLabel: '39.5 AU',  hex: '#cbd5e1', priority: 7,  minScale: 0.26, maxScale: 0.49 },
  eris:    { name: 'Eris',     distLabel: '68 AU',    hex: '#bae6fd', priority: 5,  minScale: 0.30, maxScale: 0.49 },
  comet:   { name: 'Halley',   distLabel: 'Comet',    hex: '#a5f3fc', priority: 5,  minScale: 0.16, maxScale: 0.46 }
};

const SCZ_MAX_FLIGHT_CAM_DIST = 32.0;

const SeamlessCosmicZoom = {
  TIERS: SCZ_TIERS,
  INTERSTELLAR_STARS: SCZ_INTERSTELLAR_STARS,
  GALAXY_LANDMARKS: SCZ_GALAXY_LANDMARKS,
  MAX_FLIGHT_CAM_DIST: SCZ_MAX_FLIGHT_CAM_DIST,

  active: false,
  scale: 0,
  targetScale: 0,
  selected: null,        // { id, kind: 'solar'|'exoplanet'|'wonder'|'sol'|'milkyway', name, distLabel, sysId?, wonderId?, bodyId?, hex? }
  _plungeToShip: false,
  _saved: null,
  _savedSky: null,
  _savedSolVis: null,
  _solHidden: false,
  _flareHooked: false,
  _voidBgCol: new THREE.Color(0x010206),
  _cosmicGroup: null,
  _layers: null,
  _glowTex: null,
  _stylesInjected: false,
  _keysWired: false,
  _barEl: null,
  _badgeEl: null,
  _selEl: null,
  _flyBtn: null,
  _sliderEl: null,
  _pinsHost: null,
  _pinPool: [],
  _projectedPins: [],    // live frame projected pin list for canvas tap hit-test
  _lastBadgeTxt: '',
  _lastSelTxt: '',
  _lastSliderInt: -1,
  _lastTierId: '',
  _lastT: -1,
  _recordedGalaxy: false,
  // Reusable scratch vectors (zero per-frame allocations!)
  _vPivot: new THREE.Vector3(),
  _vOrigin: new THREE.Vector3(0, 0, 0),
  _vTmp: new THREE.Vector3(),
  _vProj: new THREE.Vector3(),

  // --- Pure Helpers (exported & unit-tested in Node!) ----------------------
  getTierForScale(s) {
    const x = _v6Clamp(Number(s) || 0, 0, 1);
    if (x < 0.01) return SCZ_TIERS[0];
    if (x < 0.24) return SCZ_TIERS[1];
    if (x < 0.48) return SCZ_TIERS[2];
    if (x < 0.74) return SCZ_TIERS[3];
    return SCZ_TIERS[4];
  },

  computeOrbitDistForScale(s) {
    const x = _v6Clamp(Number(s) || 0, 0, 1);
    if (x <= 0.0001) return SCZ_MAX_FLIGHT_CAM_DIST;
    if (x < 0.24) {
      // Logarithmic pullout: 32 u -> 2,400 u (local planet -> Inner Solar System)
      const u = _v6Clamp((x - 0.005) / 0.235, 0, 1);
      return Math.exp(_v6Lerp(Math.log(SCZ_MAX_FLIGHT_CAM_DIST), Math.log(2400), u));
    }
    if (x < 0.48) {
      // Logarithmic pullout: 2,400 u -> 17,800 u (Outer Solar System -> Kuiper -> Oort Cloud)
      const u = (x - 0.24) / 0.24;
      return Math.exp(_v6Lerp(Math.log(2400), Math.log(17800), u));
    }
    if (x < 0.74) {
      // Interstellar neighborhood vantage: 17,800 u -> 22,200 u
      const u = (x - 0.48) / 0.26;
      return Math.exp(_v6Lerp(Math.log(17800), Math.log(22200), u));
    }
    // Milky Way Galaxy & Local Group vantage: 22,200 u -> 26,800 u
    const u = (x - 0.74) / 0.26;
    return Math.exp(_v6Lerp(Math.log(22200), Math.log(26800), u));
  },

  formatScaleReadout(s) {
    const x = _v6Clamp(Number(s) || 0, 0, 1);
    if (x < 0.01) return 'Starship · Local Orbit';
    if (x < 0.24) {
      const u = (x - 0.01) / 0.23;
      if (u < 0.22) {
        const km = Math.round(Math.exp(_v6Lerp(Math.log(24000), Math.log(950000), u / 0.22)));
        return `Local Orbit · ${km >= 100000 ? (km / 1000).toFixed(0) + 'k' : km.toLocaleString()} km`;
      }
      const au = Math.exp(_v6Lerp(Math.log(0.15), Math.log(6.2), (u - 0.22) / 0.78));
      return `Solar System · ${au < 1 ? au.toFixed(2) : au.toFixed(1)} AU`;
    }
    if (x < 0.48) {
      const u = (x - 0.24) / 0.24;
      const au = Math.exp(_v6Lerp(Math.log(6.2), Math.log(28000), u));
      if (au < 42) return `Outer Solar System · ${au.toFixed(1)} AU`;
      if (au < 160) return `Kuiper Belt · ${Math.round(au)} AU`;
      return `Kuiper & Oort · ${Math.round(au).toLocaleString()} AU`;
    }
    if (x < 0.74) {
      const u = (x - 0.48) / 0.26;
      const ly = Math.exp(_v6Lerp(Math.log(1.2), Math.log(1400), u));
      return `Interstellar · ${ly < 10 ? ly.toFixed(1) : Math.round(ly).toLocaleString()} ly`;
    }
    const u = (x - 0.74) / 0.26;
    if (u < 0.84) {
      const ly = Math.exp(_v6Lerp(Math.log(1500), Math.log(105000), u / 0.84));
      return `Milky Way · ${Math.round(ly / 100) * 100 >= 1000 ? (Math.round(ly / 1000)).toLocaleString() + ',000' : Math.round(ly)} ly`;
    }
    const mly = _v6Lerp(0.15, 2.54, (u - 0.84) / 0.16);
    return `Milky Way & Local Group · ${mly.toFixed(2)}M ly`;
  },

  resolveFlyHereAction(dest, scale = 0) {
    const s = _v6Clamp(Number(scale) || 0, 0, 1);
    if (dest && dest.kind === 'solar' && (dest.bodyId || dest.id)) {
      return { action: 'warp_solar', id: dest.bodyId || dest.id, label: dest.name || dest.id };
    }
    if (dest && dest.kind === 'exoplanet' && (dest.sysId || dest.id)) {
      return { action: 'exoplanet_flight', id: dest.sysId || dest.id, sourceId: dest.id, label: dest.name || dest.sysId || dest.id };
    }
    if (dest && dest.kind === 'star_cluster' && dest.id) {
      return { action: 'stargaze_target', id: dest.id, label: dest.name || dest.id };
    }
    if (dest && dest.kind === 'wonder' && (dest.wonderId || dest.id)) {
      return { action: 'galaxy_wonder', id: dest.wonderId || dest.id, label: dest.name || dest.id };
    }
    if (dest && dest.kind === 'sol') {
      return { action: 'return_ship', id: 'sol', label: 'Sol System' };
    }
    if (dest && dest.kind === 'milkyway') {
      return { action: 'galaxy_milkyway', id: 'milkyway', label: 'Milky Way' };
    }
    // Smart scale-aware defaults when nothing specific is tapped yet
    if (s >= 0.74) return { action: 'galaxy_milkyway', id: 'milkyway', label: 'Milky Way' };
    if (s >= 0.48) return { action: 'exoplanet_flight', id: 'proxima', sourceId: 'proxima', label: 'Alpha / Proxima Centauri' };
    if (s >= 0.34) return { action: 'interstellar_overlook', id: 'overlook', label: 'Oort Overlook' };
    return { action: 'return_ship', id: 'sol', label: 'Starship' };
  },

  // --- UI Construction (sleek translucent glass pill + floating pins) ------
  _ensureUI() {
    if (this._stylesInjected || typeof document === 'undefined') return;
    this._stylesInjected = true;

    const st = document.createElement('style');
    st.id = 'v6-scz-styles';
    st.textContent = `
      body.scz-active #ship-hud,
      body.scz-active #v7-firstlight-pill,
      body.scz-active #eve-overview,
      body.scz-active #btn-ov-open,
      body.scz-active #land-prompt,
      body.scz-active #tactical-brackets,
      body.scz-active #sig-card,
      body.scz-active #cockpit-tour-hud,
      body.scz-active #v7-target-chip,
      body.scz-active #vstick,
      body.scz-active #touch-dpad,
      body.scz-active #btn-pad-toggle,
      body.scz-active #space-touch-btns {
        opacity: 0 !important;
        pointer-events: none !important;
        transition: opacity 0.2s ease;
      }
      body.scz-active #banner,
      body.scz-active #autopilot-hud,
      body.scz-active #v6-comet-pill,
      body.scz-active #v56-overlook-banner,
      body.scz-active [data-overlook-banner] {
        opacity: 0 !important;
        pointer-events: none !important;
        visibility: hidden !important;
      }

      #scz-pins {
        position: fixed; inset: 0; z-index: 28;
        pointer-events: none; overflow: hidden;
        display: none;
      }
      #scz-pins.on { display: block; }
      .scz-pin {
        position: fixed; left: 0; top: 0;
        transform: translate3d(-9999px, -9999px, 0);
        pointer-events: auto; cursor: pointer;
        display: inline-flex; align-items: center; gap: 6px;
        padding: 5px 10px; border-radius: 999px;
        background: rgba(6, 13, 28, 0.72);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(110, 231, 255, 0.34);
        color: #eaf6ff; font-family: inherit; font-size: 11.5px; font-weight: 600;
        white-space: nowrap; user-select: none; touch-action: none;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
        transition: border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
      }
      .scz-pin::before {
        content: ''; position: absolute; inset: -8px; border-radius: 999px;
      }
      body.touch-ui .scz-pin {
        min-height: 32px; padding: 6px 11px; font-size: 12px;
      }
      .scz-pin:hover {
        border-color: rgba(110, 231, 255, 0.85);
        background: rgba(12, 26, 52, 0.88);
      }
      .scz-pin.sel {
        border-color: #ffd166;
        background: rgba(20, 34, 62, 0.92);
        color: #fff9e6;
        box-shadow: 0 0 18px rgba(255, 209, 102, 0.48), 0 6px 20px rgba(0, 0, 0, 0.55);
        z-index: 30;
      }
      .scz-pin-dot {
        width: 7px; height: 7px; border-radius: 50%; flex: none;
        box-shadow: 0 0 8px currentColor;
      }
      .scz-pin-dist {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 10px; color: #9ad8f8; opacity: 0.9;
      }
      .scz-pin.sel .scz-pin-dist { color: #ffe39b; }

      #scz-bar {
        position: fixed; left: 50%; bottom: calc(16px + var(--safe-b, 0px));
        transform: translateX(-50%) translateY(14px); z-index: 36;
        width: min(680px, calc(100vw - 22px));
        background: rgba(7, 14, 28, 0.84);
        backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(110, 231, 255, 0.42); border-radius: 18px;
        padding: 10px 14px 9px; color: #eef7ff;
        box-shadow: 0 16px 42px rgba(0, 0, 0, 0.65), 0 0 24px rgba(110, 231, 255, 0.14);
        opacity: 0; pointer-events: none; display: none;
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      #scz-bar.on {
        display: block; opacity: 1; pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      .scz-row {
        display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
        margin-bottom: 7px;
      }
      .scz-badge {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 11.5px; font-weight: 800; letter-spacing: 0.3px;
        padding: 4px 10px; border-radius: 999px;
        background: rgba(110, 231, 255, 0.15); border: 1px solid rgba(110, 231, 255, 0.52);
        color: #82f0ff; white-space: nowrap;
      }
      .scz-sel {
        font-size: 12px; font-weight: 600; color: #dceeff;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        max-width: 240px;
      }
      .scz-sel b { color: #ffe49c; font-weight: 700; }
      .scz-acts {
        display: flex; align-items: center; gap: 6px; margin-left: auto;
      }
      .scz-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        padding: 6px 12px; min-height: 36px; border-radius: 999px;
        font-family: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
        background: rgba(16, 32, 60, 0.86); border: 1px solid rgba(110, 231, 255, 0.38);
        color: #e4f5ff; white-space: nowrap; user-select: none;
        transition: background 0.14s, border-color 0.14s, transform 0.1s, box-shadow 0.14s;
      }
      .scz-btn:hover { border-color: #6ee7ff; background: rgba(28, 62, 108, 0.92); color: #fff; }
      .scz-btn:active { transform: scale(0.96); }
      .scz-btn.nudge { min-width: 36px; padding: 6px 10px; font-size: 15px; line-height: 1; }
      .scz-btn.fly {
        min-height: 44px; padding: 8px 16px; font-size: 13px;
        background: linear-gradient(135deg, rgba(16, 185, 129, 0.34), rgba(56, 189, 248, 0.38), rgba(255, 209, 102, 0.28));
        border: 1.5px solid rgba(255, 209, 102, 0.82); color: #fffaf0;
        box-shadow: 0 0 18px rgba(110, 231, 255, 0.32), 0 0 10px rgba(255, 209, 102, 0.25);
      }
      .scz-btn.fly:hover {
        border-color: #ffd166;
        box-shadow: 0 0 24px rgba(255, 209, 102, 0.55), 0 0 14px rgba(110, 231, 255, 0.45);
      }
      .scz-btn.ret {
        border-color: rgba(165, 200, 235, 0.36); color: #cfe6fb;
      }
      body.touch-ui .scz-btn { min-height: 44px; min-width: 44px; padding: 8px 14px; }
      body.touch-ui .scz-btn.fly { padding: 9px 18px; }
      .scz-scrub-wrap { display: flex; flex-direction: column; gap: 3px; }
      #scz-slider {
        width: 100%; height: 6px; margin: 0; cursor: pointer; accent-color: #6ee7ff;
      }
      body.touch-ui #scz-slider {
        height: 44px; padding: 17px 0; box-sizing: border-box;
      }
      @media (pointer: coarse) {
        #scz-slider { height: 44px; padding: 17px 0; box-sizing: border-box; }
      }
      .scz-stops {
        display: flex; justify-content: space-between; align-items: center; gap: 4px;
      }
      .scz-stop {
        background: transparent; border: none; padding: 2px 6px; border-radius: 6px;
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 10px; font-weight: 700; color: #8cb2d4; cursor: pointer;
        transition: color 0.12s, background 0.12s;
      }
      .scz-stop:hover, .scz-stop.on { color: #7ef0ff; background: rgba(110, 231, 255, 0.14); }
      body.touch-ui .scz-stop {
        min-height: 44px; min-width: 44px; padding: 6px 8px;
        display: inline-flex; align-items: center; justify-content: center; font-size: 11px;
      }
      @media (pointer: coarse) {
        .scz-stop {
          min-height: 44px; min-width: 44px; padding: 6px 8px;
          display: inline-flex; align-items: center; justify-content: center; font-size: 11px;
        }
      }
      @media (max-width: 640px) {
        #scz-bar { padding: 9px 11px 8px; }
        .scz-sel { max-width: 165px; font-size: 11.5px; }
        .scz-btn.nudge { display: none; }
      }
    `;
    document.head.appendChild(st);

    const pinsHost = document.createElement('div');
    pinsHost.id = 'scz-pins';
    document.body.appendChild(pinsHost);
    this._pinsHost = pinsHost;
    pinsHost.addEventListener('wheel', e => {
      e.preventDefault();
      e.stopPropagation();
      const delta = _v6Clamp(e.deltaY, -120, 120) * 0.00032;
      this.nudgeZoom(delta, { source: 'pins' });
    }, { passive: false });

    // Pre-allocate a clean pool of 14 interactive pin buttons (zero per-frame DOM thrash!)
    this._pinPool = [];
    for (let i = 0; i < 14; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scz-pin';
      btn.style.display = 'none';
      btn.innerHTML = '<span class="scz-pin-dot"></span><span class="scz-pin-name"></span><span class="scz-pin-dist"></span>';
      btn.addEventListener('pointerdown', e => { e.stopPropagation(); });
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const data = btn._sczData;
        if (!data) return;
        const already = this.selected && this.selected.id === data.id && this.selected.kind === data.kind;
        const now = performance.now();
        if (already && (now - (btn._lastClickMs || 0)) < 480) {
          this.flyHere(data);
          return;
        }
        btn._lastClickMs = now;
        this.selectDestination(data);
      });
      pinsHost.appendChild(btn);
      this._pinPool.push({
        el: btn,
        dot: btn.querySelector('.scz-pin-dot'),
        name: btn.querySelector('.scz-pin-name'),
        dist: btn.querySelector('.scz-pin-dist'),
        lastText: ''
      });
    }

    const bar = document.createElement('div');
    bar.id = 'scz-bar';
    bar.innerHTML = `
      <div class="scz-row">
        <span class="scz-badge" id="scz-badge">Solar System · 1.0 AU</span>
        <span class="scz-sel" id="scz-sel">Tap any planet, star, or galaxy</span>
        <div class="scz-acts">
          <button type="button" class="scz-btn nudge" id="scz-zoom-in" title="Zoom In (+)" aria-label="Zoom In">+</button>
          <button type="button" class="scz-btn nudge" id="scz-zoom-out" title="Zoom Out (-)" aria-label="Zoom Out">−</button>
          <button type="button" class="scz-btn fly" id="scz-fly">🚀 Fly Here</button>
          <button type="button" class="scz-btn ret" id="scz-ret" title="Return to Ship (Esc)">✕ Return to Ship</button>
        </div>
      </div>
      <div class="scz-scrub-wrap">
        <input type="range" id="scz-slider" min="0" max="1000" step="1" value="0" aria-label="Cosmic zoom scale" />
        <div class="scz-stops">
          <button type="button" class="scz-stop" data-scz="0.00">Ship</button>
          <button type="button" class="scz-stop" data-scz="0.14">Solar System</button>
          <button type="button" class="scz-stop" data-scz="0.38">Kuiper &amp; Oort</button>
          <button type="button" class="scz-stop" data-scz="0.60">Interstellar</button>
          <button type="button" class="scz-stop" data-scz="0.88">Milky Way</button>
        </div>
      </div>
    `;
    document.body.appendChild(bar);
    this._barEl = bar;
    this._badgeEl = bar.querySelector('#scz-badge');
    this._selEl = bar.querySelector('#scz-sel');
    this._flyBtn = bar.querySelector('#scz-fly');
    this._sliderEl = bar.querySelector('#scz-slider');

    bar.addEventListener('pointerdown', e => { e.stopPropagation(); });
    bar.addEventListener('wheel', e => {
      e.preventDefault();
      e.stopPropagation();
      const delta = _v6Clamp(e.deltaY, -120, 120) * 0.00032;
      this.nudgeZoom(delta, { source: 'bar' });
    }, { passive: false });

    this._sliderEl.addEventListener('input', () => {
      const val = parseFloat(this._sliderEl.value) / 1000;
      this._plungeToShip = false;
      if (val <= 0.005) {
        this.returnToShip();
      } else {
        this.setScale(val);
      }
    });
    bar.querySelector('#scz-zoom-in').addEventListener('click', e => {
      e.stopPropagation();
      this._plungeToShip = false;
      this.nudgeZoom(-0.11, { source: 'button' });
    });
    bar.querySelector('#scz-zoom-out').addEventListener('click', e => {
      e.stopPropagation();
      this._plungeToShip = false;
      this.nudgeZoom(0.11, { source: 'button' });
    });
    this._flyBtn.addEventListener('click', e => {
      e.stopPropagation();
      this.flyHere();
    });
    bar.querySelector('#scz-ret').addEventListener('click', e => {
      e.stopPropagation();
      this.returnToShip();
    });
    bar.querySelectorAll('[data-scz]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const v = parseFloat(btn.dataset.scz);
        this._plungeToShip = false;
        if (v <= 0.005) this.returnToShip();
        else this.setScale(v);
        if (typeof audio !== 'undefined') audio?.tick?.();
      });
    });

    if (!this._keysWired) {
      this._keysWired = true;
      window.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
        if (this.active && e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.returnToShip();
          return;
        }
        if (this.active && (e.key === 'Enter')) {
          e.preventDefault();
          this.flyHere();
          return;
        }
        // '-' / '_' zooms OUT seamlessly into cosmic zoom; '=' / '+' zooms IN!
        if ((e.key === '-' || e.key === '_') && typeof G !== 'undefined' && G.state === 'run' && G.phase === 'roam' && !_v6AnyModalBlocking()) {
          if (typeof warpDrive !== 'undefined' && warpDrive?.active) return;
          e.preventDefault();
          this._plungeToShip = false;
          if (!this.active) {
            if ((G.camDist || 5.4) < SCZ_MAX_FLIGHT_CAM_DIST * 0.94) {
              G.camDist = Math.min(SCZ_MAX_FLIGHT_CAM_DIST, (G.camDist || 5.4) * 1.45);
            } else {
              this.nudgeZoom(0.09, { source: 'key' });
            }
          } else {
            this.nudgeZoom(0.09, { source: 'key' });
          }
        } else if ((e.key === '=' || e.key === '+') && typeof G !== 'undefined' && G.state === 'run' && G.phase === 'roam' && !_v6AnyModalBlocking()) {
          e.preventDefault();
          // If the player exited an interstellar exoplanet system back to Sol roam, reset TRUE_SKY parallax once
    if (
      this._jumpedOut &&
      !this.active &&
      _g && _g.phase === 'roam' &&
      !(typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active)
    ) {
      this._jumpedOut = false;
      if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.resetObserverToSol === 'function') {
        window.TRUE_SKY.resetObserverToSol();
      }
    }

    if (this.active) {
            this._plungeToShip = false;
            this.nudgeZoom(-0.09, { source: 'key' });
          } else {
            G.camDist = _v6Clamp((G.camDist || 5.4) * 0.72, 2.2, SCZ_MAX_FLIGHT_CAM_DIST);
          }
        }
      }, true);
    }
  },

  // --- Volumetric 3D Cosmic Layers (Local Stars, Milky Way, LMC/SMC, M31) --
  _makeGlowTex() {
    if (this._glowTex) return this._glowTex;
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0.00, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.18, 'rgba(255,248,232,0.85)');
    g.addColorStop(0.45, 'rgba(220,240,255,0.28)');
    g.addColorStop(1.00, 'rgba(0,0,0,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    this._glowTex = tex;
    return tex;
  },

  _makeCosmicPointMat(distScale, minPx, maxPx) {
    const dpr = Math.min(typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1, 2);
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uOpacity: { value: 0 },
        uDpr: { value: dpr },
        uScale: { value: distScale },
        uMinPx: { value: minPx },
        uMaxPx: { value: maxPx }
      },
      vertexShader: `
        attribute float aSize;
        attribute vec3 color;
        uniform float uDpr;
        uniform float uScale;
        uniform float uMinPx;
        uniform float uMaxPx;
        varying vec3 vCol;
        void main() {
          vCol = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1500.0, -mv.z);
          gl_PointSize = clamp(aSize * (uScale / dist) * uDpr, uMinPx * uDpr, uMaxPx * uDpr);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vCol;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          float halo = exp(-r2 * 14.0);
          float core = exp(-r2 * 48.0);
          float a = (halo * 0.72 + core * 0.55) * uOpacity;
          if (a < 0.004) discard;
          vec3 col = vCol * halo + vec3(1.0, 0.99, 0.96) * core * 0.45;
          gl_FragColor = vec4(col * uOpacity, clamp(a, 0.0, 1.0));
        }`
    });
  },

  _ensureCosmicGroup() {
    if (this._cosmicGroup) return this._cosmicGroup;
    const sc = typeof scene !== 'undefined' ? scene : (typeof world !== 'undefined' && world?.scene ? world.scene : null);
    if (!sc) return null;

    let seed = 48151623;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    const root = new THREE.Group();
    root.name = 'scz-cosmic-scale';
    root.visible = false;
    const glowTex = this._makeGlowTex();

    // Layer 0: Deep Intergalactic Obsidian Void Dome + Distant Deep-Field Specks
    const voidMat = new THREE.MeshBasicMaterial({
      color: 0x010206, side: THREE.BackSide, transparent: true, opacity: 0,
      depthWrite: false, depthTest: false, fog: false
    });
    const voidDome = new THREE.Mesh(new THREE.SphereGeometry(102000, 28, 18), voidMat);
    voidDome.visible = false;
    voidDome.frustumCulled = false;
    voidDome.renderOrder = 1;
    root.add(voidDome);

    const speckCount = 360;
    const spPos = new Float32Array(speckCount * 3);
    const spCol = new Float32Array(speckCount * 3);
    const spSz = new Float32Array(speckCount);
    const spPal = [new THREE.Color(0x9ab8e8), new THREE.Color(0xdbe8ff), new THREE.Color(0xf6dfb8), new THREE.Color(0xc4b5e6)];
    const tmpC = new THREE.Color();
    for (let i = 0; i < speckCount; i++) {
      const u = rnd() * 2 - 1;
      const th = rnd() * Math.PI * 2;
      const rr = 88000;
      const sr = Math.sqrt(Math.max(0, 1 - u * u)) * rr;
      spPos[i * 3] = Math.cos(th) * sr;
      spPos[i * 3 + 1] = u * rr;
      spPos[i * 3 + 2] = Math.sin(th) * sr;
      const br = 0.22 + Math.pow(rnd(), 2.8) * 0.48;
      tmpC.copy(spPal[Math.floor(rnd() * spPal.length)]).multiplyScalar(br);
      spCol[i * 3] = tmpC.r; spCol[i * 3 + 1] = tmpC.g; spCol[i * 3 + 2] = tmpC.b;
      spSz[i] = 1.1 + Math.pow(rnd(), 2.6) * 2.1;
    }
    const speckGeo = new THREE.BufferGeometry();
    speckGeo.setAttribute('position', new THREE.Float32BufferAttribute(spPos, 3));
    speckGeo.setAttribute('color', new THREE.Float32BufferAttribute(spCol, 3));
    speckGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(spSz, 1));
    const speckMat = this._makeCosmicPointMat(90000, 1.0, 3.6);
    speckMat.depthTest = false;
    const voidSpecks = new THREE.Points(speckGeo, speckMat);
    voidSpecks.visible = false;
    voidSpecks.frustumCulled = false;
    voidSpecks.renderOrder = 2;
    root.add(voidSpecks);

    // Layer 1: 3D Interstellar Neighborhood (Real Catalog Stars + 300 Local Bubble Stars + Distance Guide Rings)
    const localGroup = new THREE.Group();
    const localCount = 300 + SCZ_INTERSTELLAR_STARS.length;
    const lPos = new Float32Array(localCount * 3);
    const lCol = new Float32Array(localCount * 3);
    const lSz = new Float32Array(localCount);
    const specPal = [
      new THREE.Color(0xa6d8ff),
      new THREE.Color(0xeef6ff),
      new THREE.Color(0xffecc2),
      new THREE.Color(0xffc074),
      new THREE.Color(0xff8e64),
      new THREE.Color(0xff7458)
    ];
    const localSprites = [];

    // Subtle concentric galactic-plane reference rings (10 ly & 100 ly visual parallax anchors)
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0x6ee7ff, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const ring1 = new THREE.Mesh(new THREE.RingGeometry(9400, 9560, 72), ringMat1);
    ring1.rotation.x = Math.PI * 0.5;
    ring1.renderOrder = 4;
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xffd166, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(16800, 16980, 96), ringMat2);
    ring2.rotation.x = Math.PI * 0.5;
    ring2.renderOrder = 4;
    localGroup.add(ring1, ring2);

    for (let i = 0; i < localCount; i++) {
      if (i < SCZ_INTERSTELLAR_STARS.length) {
        const star = SCZ_INTERSTELLAR_STARS[i];
        lPos[i * 3] = star.pos[0]; lPos[i * 3 + 1] = star.pos[1]; lPos[i * 3 + 2] = star.pos[2];
        tmpC.setHex(star.col);
        lCol[i * 3] = tmpC.r * 1.28; lCol[i * 3 + 1] = tmpC.g * 1.28; lCol[i * 3 + 2] = tmpC.b * 1.28;
        lSz[i] = star.sz;
        const sm = new THREE.SpriteMaterial({
          map: glowTex, color: star.col, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        });
        const sp = new THREE.Sprite(sm);
        sp.position.set(star.pos[0], star.pos[1], star.pos[2]);
        sp.scale.setScalar(star.sz * 240);
        sp.frustumCulled = false;
        sp.renderOrder = 5;
        localGroup.add(sp);
        localSprites.push({ mat: sm, baseOp: star.id === 'sol' ? 0.96 : 0.85, starId: star.id, sprite: sp });
      } else {
        const u = rnd() * 2 - 1;
        const th = rnd() * Math.PI * 2;
        const rad = 5200 + Math.pow(rnd(), 0.58) * 24500;
        const sr = Math.sqrt(Math.max(0, 1 - u * u)) * rad;
        lPos[i * 3] = Math.cos(th) * sr;
        lPos[i * 3 + 1] = u * rad * 0.68;
        lPos[i * 3 + 2] = Math.sin(th) * sr;
        const palIdx = Math.min(specPal.length - 1, Math.floor(Math.pow(rnd(), 0.65) * specPal.length));
        const br = 0.55 + Math.pow(rnd(), 1.8) * 0.65;
        tmpC.copy(specPal[palIdx]).multiplyScalar(br);
        lCol[i * 3] = tmpC.r; lCol[i * 3 + 1] = tmpC.g; lCol[i * 3 + 2] = tmpC.b;
        lSz[i] = 2.2 + Math.pow(rnd(), 2.2) * 4.2;
      }
    }
    const localGeo = new THREE.BufferGeometry();
    localGeo.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
    localGeo.setAttribute('color', new THREE.Float32BufferAttribute(lCol, 3));
    localGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(lSz, 1));
    const localMat = this._makeCosmicPointMat(26000, 1.8, 22.0);
    const localPts = new THREE.Points(localGeo, localMat);
    localPts.frustumCulled = false;
    localPts.renderOrder = 5;
    localGroup.add(localPts);
    root.add(localGroup);

    // Layer 2: 4-Arm Barred-Spiral Milky Way (~6,500 GPU stars + Sgr A* + Orion Spur Sol Pin + Magellanic Clouds)
    const mwGroup = new THREE.Group();
    const mwDisc = new THREE.Group();
    mwGroup.add(mwDisc);

    const mwCount = 6500;
    const mwPos = new Float32Array(mwCount * 3);
    const mwCol = new Float32Array(mwCount * 3);
    const mwSz = new Float32Array(mwCount);
    const cCore = new THREE.Color(0xfff7dc);
    const cGold = new THREE.Color(0xffc96b);
    const cWarm = new THREE.Color(0xe69448);
    const cCyan = new THREE.Color(0x52c8ff);
    const cIce  = new THREE.Color(0xdcf3ff);
    const cHii  = new THREE.Color(0xff62b0);
    const cHalo = new THREE.Color(0x9cb8e2);
    const barCos = Math.cos(0.46), barSin = Math.sin(0.46);

    for (let i = 0; i < mwCount; i++) {
      let x = 0, y = 0, z = 0, s = 2.0;
      if (i < 1450) {
        const t = Math.pow(rnd(), 1.75);
        const bx = (rnd() + rnd() - 1) * (4200 * (0.25 + 0.75 * t));
        const bz = (rnd() + rnd() - 1) * (1650 * (0.35 + 0.65 * t));
        x = bx * barCos - bz * barSin;
        z = bx * barSin + bz * barCos;
        y = (rnd() + rnd() - 1) * 1050 * (1 - t * 0.55);
        tmpC.copy(cCore).lerp(cGold, _v6Clamp(t * 1.15, 0, 1)).lerp(cWarm, Math.max(0, t - 0.55));
        tmpC.multiplyScalar(0.68 + Math.pow(rnd(), 1.9) * 0.62);
        s = 1.8 + Math.pow(rnd(), 2.2) * 3.4;
      } else if (i < 5700) {
        const isSpur = i >= 5320;
        const arm = i % 4;
        const t = isSpur ? (0.38 + rnd() * 0.24) : Math.pow(rnd(), 0.76);
        const r = 1800 + t * 13400;
        const twist = Math.log(1 + r / 1850) * 2.52;
        const baseA = isSpur ? (0.42 + (t - 0.48) * 1.65) : (arm * (Math.PI * 0.5) + twist);
        const spread = (rnd() + rnd() - 1) * (isSpur ? 0.14 : (0.17 + t * 0.28));
        const ang = baseA + spread;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        y = (rnd() + rnd() - 1) * (620 * (1 - t * 0.55));
        if (rnd() < 0.22) tmpC.copy(cIce).lerp(cCyan, 0.35 + rnd() * 0.55);
        else tmpC.copy(cCyan).lerp(cGold, _v6Clamp((1 - t) * 0.68, 0, 0.72));
        tmpC.multiplyScalar(0.50 + Math.pow(rnd(), 1.9) * 0.75);
        s = 1.45 + Math.pow(rnd(), 2.2) * 2.8;
      } else if (i < 6180) {
        const arm = i % 4;
        const t = 0.14 + Math.pow(rnd(), 0.85) * 0.76;
        const r = 2400 + t * 12000;
        const ang = arm * (Math.PI * 0.5) + Math.log(1 + r / 1850) * 2.52 + (rnd() - 0.5) * 0.16;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        y = (rnd() - 0.5) * 320;
        tmpC.copy(cHii).lerp(cIce, rnd() * 0.28).multiplyScalar(0.85 + rnd() * 0.45);
        s = 2.6 + Math.pow(rnd(), 1.8) * 3.4;
      } else {
        const r = 4000 + rnd() * 13500;
        const ang = rnd() * Math.PI * 2;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        y = (rnd() + rnd() - 1) * 3200;
        tmpC.copy(cHalo).multiplyScalar(0.45 + rnd() * 0.42);
        s = 1.4 + rnd() * 1.8;
      }
      mwPos[i * 3] = x; mwPos[i * 3 + 1] = y; mwPos[i * 3 + 2] = z;
      mwCol[i * 3] = tmpC.r; mwCol[i * 3 + 1] = tmpC.g; mwCol[i * 3 + 2] = tmpC.b;
      mwSz[i] = s;
    }
    const mwGeo = new THREE.BufferGeometry();
    mwGeo.setAttribute('position', new THREE.Float32BufferAttribute(mwPos, 3));
    mwGeo.setAttribute('color', new THREE.Float32BufferAttribute(mwCol, 3));
    mwGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(mwSz, 1));
    const mwMat = this._makeCosmicPointMat(30000, 1.35, 16.0);
    const mwPts = new THREE.Points(mwGeo, mwMat);
    mwPts.frustumCulled = false;
    mwPts.renderOrder = 5;
    mwDisc.add(mwPts);

    const mwCoreMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffd584, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const mwCoreSprite = new THREE.Sprite(mwCoreMat);
    mwCoreSprite.scale.set(11200, 6800, 1);
    mwCoreSprite.frustumCulled = false;
    mwCoreSprite.renderOrder = 5;
    mwDisc.add(mwCoreSprite);

    const solLocalPos = new THREE.Vector3(7200, 0, 3200);
    const solRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd166, transparent: true, opacity: 0, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const solRing = new THREE.Mesh(new THREE.TorusGeometry(680, 52, 10, 48), solRingMat);
    solRing.rotation.x = Math.PI * 0.5;
    solRing.position.copy(solLocalPos);
    solRing.frustumCulled = false;
    solRing.renderOrder = 5;
    const solDotMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xfff5c0, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const solDot = new THREE.Sprite(solDotMat);
    solDot.position.copy(solLocalPos);
    solDot.scale.setScalar(1350);
    solDot.frustumCulled = false;
    solDot.renderOrder = 5;
    mwDisc.add(solRing, solDot);

    // Magellanic Clouds (LMC & SMC) orbiting beneath the southern halo
    const magCount = 340;
    const magPos = new Float32Array(magCount * 3);
    const magCol = new Float32Array(magCount * 3);
    const magSz = new Float32Array(magCount);
    for (let i = 0; i < magCount; i++) {
      const isLmc = i < 230;
      const cx = isLmc ? -6200 : -9200;
      const cy = isLmc ? -5200 : -6400;
      const cz = isLmc ?  5400 :  3400;
      const spread = isLmc ? 2200 : 1350;
      const a = rnd() * Math.PI * 2;
      const rr = Math.pow(rnd(), 0.72) * spread;
      magPos[i * 3]     = cx + Math.cos(a) * rr * (isLmc ? 1.35 : 1.0);
      magPos[i * 3 + 1] = cy + (rnd() - 0.5) * spread * 0.55;
      magPos[i * 3 + 2] = cz + Math.sin(a) * rr * 0.85;
      if (rnd() < 0.16) tmpC.copy(cHii);
      else tmpC.copy(cIce).lerp(cCyan, rnd() * 0.55);
      tmpC.multiplyScalar(0.65 + rnd() * 0.55);
      magCol[i * 3] = tmpC.r; magCol[i * 3 + 1] = tmpC.g; magCol[i * 3 + 2] = tmpC.b;
      magSz[i] = 1.6 + rnd() * 2.4;
    }
    const magGeo = new THREE.BufferGeometry();
    magGeo.setAttribute('position', new THREE.Float32BufferAttribute(magPos, 3));
    magGeo.setAttribute('color', new THREE.Float32BufferAttribute(magCol, 3));
    magGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(magSz, 1));
    const magMat = this._makeCosmicPointMat(28000, 1.3, 14.0);
    const magPts = new THREE.Points(magGeo, magMat);
    magPts.frustumCulled = false;
    magPts.renderOrder = 5;
    mwGroup.add(magPts);
    root.add(mwGroup);

    // Layer 3: Andromeda M31 & Triangulum M33 in the deep Local Group background
    const lgGroup = new THREE.Group();
    const m31Pos = new THREE.Vector3(24500, 13800, -28500);
    const m33Pos = new THREE.Vector3(33800, 8200, -23400);

    const m31Tilt = new THREE.Group();
    m31Tilt.position.copy(m31Pos);
    m31Tilt.rotation.set(0.38, 0.42, -0.34);
    const m31Spin = new THREE.Group();
    m31Tilt.add(m31Spin);

    const m31Count = 3800;
    const aPos = new Float32Array(m31Count * 3);
    const aCol = new Float32Array(m31Count * 3);
    const aSz = new Float32Array(m31Count);
    for (let i = 0; i < m31Count; i++) {
      let x = 0, y = 0, z = 0, s = 2.0;
      if (i < 950) {
        const t = Math.pow(rnd(), 1.85);
        const r = t * 2400;
        const a = rnd() * Math.PI * 2;
        const u = rnd() * 2 - 1;
        const sr = Math.sqrt(Math.max(0, 1 - u * u)) * r;
        x = Math.cos(a) * sr * 1.28;
        z = Math.sin(a) * sr * 0.90;
        y = u * r * 0.42;
        tmpC.copy(cCore).lerp(cGold, _v6Clamp(t * 1.15, 0, 1)).multiplyScalar(0.74 + rnd() * 0.56);
        s = 2.1 + Math.pow(rnd(), 2.2) * 3.5;
      } else {
        const arm = i % 2;
        const t = Math.pow(rnd(), 0.78);
        const r = 1100 + t * 6200;
        const twist = Math.log(1 + r / 980) * 3.10;
        const spread = (rnd() + rnd() - 1) * (0.20 + t * 0.28);
        const ang = arm * Math.PI + twist + spread;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        y = (rnd() + rnd() - 1) * 320 * (1 - t * 0.55);
        if (rnd() < 0.09 && t > 0.16) tmpC.copy(cHii).multiplyScalar(0.95);
        else tmpC.copy(cIce).lerp(cCyan, 0.34 + t * 0.46).lerp(cGold, (1 - t) * 0.36);
        tmpC.multiplyScalar(0.58 + Math.pow(rnd(), 1.8) * 0.72);
        s = 1.65 + Math.pow(rnd(), 2.2) * 3.0;
      }
      aPos[i * 3] = x; aPos[i * 3 + 1] = y; aPos[i * 3 + 2] = z;
      aCol[i * 3] = tmpC.r; aCol[i * 3 + 1] = tmpC.g; aCol[i * 3 + 2] = tmpC.b;
      aSz[i] = s;
    }
    const m31Geo = new THREE.BufferGeometry();
    m31Geo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
    m31Geo.setAttribute('color', new THREE.Float32BufferAttribute(aCol, 3));
    m31Geo.setAttribute('aSize', new THREE.Float32BufferAttribute(aSz, 1));
    const m31Mat = this._makeCosmicPointMat(42000, 1.45, 16.5);
    const m31Pts = new THREE.Points(m31Geo, m31Mat);
    m31Pts.frustumCulled = false;
    m31Pts.renderOrder = 5;
    m31Spin.add(m31Pts);

    const m31CoreMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffe4aa, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const m31Core = new THREE.Sprite(m31CoreMat);
    m31Core.scale.set(5800, 3800, 1);
    m31Core.frustumCulled = false;
    m31Core.renderOrder = 5;
    m31Spin.add(m31Core);
    lgGroup.add(m31Tilt);

    const m33Grp = new THREE.Group();
    m33Grp.position.copy(m33Pos);
    m33Grp.rotation.set(0.32, -0.40, 0.18);
    const m33Count = 560;
    const tPos = new Float32Array(m33Count * 3);
    const tCol = new Float32Array(m33Count * 3);
    const tSz = new Float32Array(m33Count);
    for (let i = 0; i < m33Count; i++) {
      const arm = i % 2;
      const t = Math.pow(rnd(), 0.80);
      const r = 280 + t * 2500;
      const ang = arm * Math.PI + Math.log(1 + r / 520) * 2.25 + (rnd() - 0.5) * 0.42;
      tPos[i * 3] = Math.cos(ang) * r;
      tPos[i * 3 + 1] = (rnd() - 0.5) * 180;
      tPos[i * 3 + 2] = Math.sin(ang) * r;
      if (rnd() < 0.12) tmpC.copy(cHii);
      else tmpC.copy(cCyan).lerp(cIce, 0.45 + rnd() * 0.4);
      tmpC.multiplyScalar(0.58 + rnd() * 0.65);
      tCol[i * 3] = tmpC.r; tCol[i * 3 + 1] = tmpC.g; tCol[i * 3 + 2] = tmpC.b;
      tSz[i] = 1.45 + rnd() * 2.3;
    }
    const m33Geo = new THREE.BufferGeometry();
    m33Geo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    m33Geo.setAttribute('color', new THREE.Float32BufferAttribute(tCol, 3));
    m33Geo.setAttribute('aSize', new THREE.Float32BufferAttribute(tSz, 1));
    const m33Mat = this._makeCosmicPointMat(40000, 1.35, 14.0);
    const m33Pts = new THREE.Points(m33Geo, m33Mat);
    m33Pts.frustumCulled = false;
    m33Pts.renderOrder = 5;
    m33Grp.add(m33Pts);
    lgGroup.add(m33Grp);
    root.add(lgGroup);

    sc.add(root);
    this._cosmicGroup = root;
    this._layers = {
      voidDome, voidMat, voidSpecks, speckMat,
      localGroup, localMat, localSprites, ringMat1, ringMat2,
      mwGroup, mwDisc, mwMat, mwCoreMat, solRingMat, solDotMat, solLocalPos, magMat,
      lgGroup, m31Tilt, m31Spin, m31Mat, m31CoreMat, m33Grp, m33Mat
    };
    return root;
  },

  _disposeCosmicGroup() {
    const grp = this._cosmicGroup;
    if (!grp) return;
    const sharedGlow = this._glowTex;
    grp.traverse(obj => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') obj.geometry.dispose();
      const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m) continue;
        if (m.map && m.map !== sharedGlow && typeof m.map.dispose === 'function') m.map.dispose();
        if (typeof m.dispose === 'function') m.dispose();
      }
    });
    if (grp.parent) grp.parent.remove(grp);
    if (sharedGlow && typeof sharedGlow.dispose === 'function') sharedGlow.dispose();
    this._glowTex = null;
    this._cosmicGroup = null;
    this._layers = null;
  },

  _installFlareSuppressHook() {
    if (this._flareHooked || typeof composer === 'undefined' || !composer || typeof composer.render !== 'function') return;
    this._flareHooked = true;
    const orig = composer.render;
    composer.render = function sczFlareSuppressRender(scn, cam) {
      if (SeamlessCosmicZoom.active) {
        if (SeamlessCosmicZoom.scale >= 0.48) {
          this.flare = 0;
          this.sunVis = 0;
          if (typeof this.setSunBlocked === 'function') this.setSunBlocked(1.0);
          else this.sunBlocked = 1.0;
        }
        // Project interactive pins with exact post-updateSpaceCamera matrix for 0-px lag
        if (cam) SeamlessCosmicZoom._updateInteractivePins(cam);
      }
      return orig.call(this, scn, cam);
    };
  },

  _setCosmicShipAlpha(alpha) {
    if (typeof window !== 'undefined' && window.CameraDirector && typeof window.CameraDirector.setShipAlpha === 'function') {
      window.CameraDirector.setShipAlpha(alpha);
      return;
    }
    if (typeof ship !== 'undefined' && ship && ship.root) {
      const vis = alpha > 0.02;
      ship.root.visible = vis;
      if (ship.shipBody) ship.shipBody.visible = vis;
    }
  },

  _saveSkyOnce() {
    if (this._savedSky) return;
    const w = typeof world !== 'undefined' ? world : null;
    const sc = typeof scene !== 'undefined' ? scene : w?.scene || null;
    this._savedSky = {
      nebulaVis: w?.nebulaDome ? w.nebulaDome.visible : null,
      skyDomeVis: w?.skyDome ? w.skyDome.visible : null,
      skyDomeOp: w?.skyDome?.material && typeof w.skyDome.material.opacity === 'number' ? w.skyDome.material.opacity : null,
      starsVis: w?.stars ? w.stars.visible : null,
      bg: sc?.background?.isColor ? sc.background.clone() : null,
      fogCol: sc?.fog?.color?.isColor ? sc.fog.color.clone() : null
    };
  },

  _restoreSavedSky() {
    const sk = this._savedSky;
    if (!sk) return;
    const w = typeof world !== 'undefined' ? world : null;
    const sc = typeof scene !== 'undefined' ? scene : w?.scene || null;
    if (w?.nebulaDome && sk.nebulaVis !== null) w.nebulaDome.visible = sk.nebulaVis;
    if (w?.skyDome && sk.skyDomeVis !== null) w.skyDome.visible = sk.skyDomeVis;
    if (w?.skyDome?.material && sk.skyDomeOp !== null) w.skyDome.material.opacity = sk.skyDomeOp;
    if (w?.stars && sk.starsVis !== null) w.stars.visible = sk.starsVis;
    if (sc?.background?.isColor && sk.bg) sc.background.copy(sk.bg);
    if (sc?.fog?.color?.isColor && sk.fogCol) sc.fog.color.copy(sk.fogCol);
  },

  _setSolObjectsHidden(hide) {
    const w = typeof world !== 'undefined' ? world : null;
    if (!w) return;
    if (hide && !this._solHidden) {
      this._solHidden = true;
      this._savedSolVis = [];
      const seen = new Set();
      const stash = (obj) => {
        if (!obj || seen.has(obj)) return;
        seen.add(obj);
        this._savedSolVis.push({ obj, vis: obj.visible });
        obj.visible = false;
      };
      stash(w.oortShell);
      stash(w.oortGlints);
      stash(w.oortCloud && w.oortCloud.inst ? w.oortCloud.inst : w.oortCloud);
      stash(w.oortHills && w.oortHills.inst ? w.oortHills.inst : w.oortHills);
      stash(w.sunCorona);
      stash(w.sunHalo);
      stash(w.mainBelt && w.mainBelt.inst ? w.mainBelt.inst : w.mainBelt);
      stash(w.mainBeltCore && w.mainBeltCore.inst ? w.mainBeltCore.inst : w.mainBeltCore);
      stash(w.mainBeltBand);
      stash(w.kuiperBelt && w.kuiperBelt.inst ? w.kuiperBelt.inst : w.kuiperBelt);
      stash(w.kuiperCore && w.kuiperCore.inst ? w.kuiperCore.inst : w.kuiperCore);
      stash(w.kuiperBand);
      stash(w.trojanL4);
      stash(w.trojanL5);
      stash(w.nepTrojanL4);
      stash(w.nepTrojanL5);
      stash(w.neighborGlints);
      stash(w.neighborGroup);
      stash(w.dynamicGroup);
      stash(w.orbitLines);
      if (w.bodies) w.bodies.forEach(rec => { if (rec && rec.group) stash(rec.group); });
      if (Array.isArray(w.orbitRings)) w.orbitRings.forEach(r => stash(r));
      if (Array.isArray(w.moonOrbitRings)) w.moonOrbitRings.forEach(r => stash(r));
      if (Array.isArray(w.neighborSystems)) w.neighborSystems.forEach(n => { if (n && n.group) stash(n.group); });
      if (typeof signatures !== 'undefined' && signatures) {
        stash(signatures.group);
        stash(signatures.pulseGroup);
      }
      if (typeof orbitalStation !== 'undefined' && orbitalStation?.root) stash(orbitalStation.root);
      if (typeof G !== 'undefined' && Array.isArray(G.bases)) G.bases.forEach(b => { if (b && b.root) stash(b.root); });
      if (typeof waypointRing !== 'undefined') stash(waypointRing);
      if (typeof constellationSky !== 'undefined' && constellationSky?.group) stash(constellationSky.group);
      if (typeof solarExtras !== 'undefined' && solarExtras?.lagGroup) stash(solarExtras.lagGroup);
      if (typeof tacticalOverlay !== 'undefined' && tacticalOverlay?.root) stash(tacticalOverlay.root);
      if (typeof orbitPilot !== 'undefined' && orbitPilot?.orbRing) stash(orbitPilot.orbRing);
      if (typeof LivingCosmos !== 'undefined' && LivingCosmos) {
        stash(LivingCosmos.cmeShell);
        stash(LivingCosmos.cmeArcGroup);
        stash(LivingCosmos.flareFlash);
      }
    } else if (!hide && this._solHidden) {
      this._solHidden = false;
      if (Array.isArray(this._savedSolVis)) {
        for (let i = 0; i < this._savedSolVis.length; i++) {
          const item = this._savedSolVis[i];
          if (item && item.obj) item.obj.visible = item.vis;
        }
      }
      this._savedSolVis = null;
    }
  },

  // --- Lifecycle: Seamless Enter / Nudge / Return / Exit -------------------
  enter(initialScale = 0.02) {
    // If the player exited an interstellar exoplanet system back to Sol roam, reset TRUE_SKY parallax once
    if (
      this._jumpedOut &&
      !this.active &&
      _g && _g.phase === 'roam' &&
      !(typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active)
    ) {
      this._jumpedOut = false;
      if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.resetObserverToSol === 'function') {
        window.TRUE_SKY.resetObserverToSol();
      }
    }

    if (this.active) {
      if (typeof initialScale === 'number') this.setScale(initialScale);
      return true;
    }
    const g = typeof G !== 'undefined' ? G : null;
    const w = typeof world !== 'undefined' ? world : null;
    if (g && (g.state !== 'run' || g.phase !== 'roam')) return false;
    if (_v6AnyModalBlocking()) return false;
    if (typeof warpDrive !== 'undefined' && warpDrive?.active) return false;
    if (typeof InterstellarJump !== 'undefined' && InterstellarJump.active) return false;

    this._ensureUI();
    if (typeof window !== 'undefined' && window.CameraDirector?.busy) {
      window.CameraDirector.release?.({ reason: 'cosmic_zoom' });
    }
    if (typeof clearAutopilot === 'function') clearAutopilot();
    if (typeof clearTapFly === 'function') clearTapFly();
    if (typeof orbitPilot !== 'undefined' && orbitPilot?.active) orbitPilot.stop();
    if (typeof hideBanner === 'function') hideBanner();

    this._saved = {
      pos: g ? g.pos.clone() : new THREE.Vector3(814, 0, 0),
      heading: g ? g.heading : 0,
      alt: g ? g.alt : 0,
      camAz: g ? g.camAz : 0,
      camEl: g ? g.camEl : 0.24,
      camDist: g ? g.camDist : SCZ_MAX_FLIGHT_CAM_DIST,
      fovTarget: g ? g.fovTarget : 50,
      orbitsOn: w ? w.orbitsEnabled : true
    };

    if (w && typeof w.setOrbitsEnabled === 'function') {
      w.setOrbitsEnabled(true);
    }

    const startS = _v6Clamp(Number(initialScale) || 0.02, 0.01, 1);
    this.active = true;
    this.scale = 0.01;
    this.targetScale = startS;
    this._plungeToShip = false;
    this.selected = null;
    this._lastBadgeTxt = '';
    this._lastSelTxt = '';
    this._lastSliderInt = -1;
    this._lastTierId = '';
    this._lastT = -1;
    this._recordedGalaxy = false;

    this._saveSkyOnce();
    this._installFlareSuppressHook();
    this._ensureCosmicGroup();

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('scz-active');
    }
    if (this._pinsHost) this._pinsHost.classList.add('on');
    if (typeof pointer !== 'undefined') pointer?.syncControlsVisibility?.();

    this._syncBarUI();
    return true;
  },

  setScale(s) {
    const clamped = _v6Clamp(Number(s) || 0, 0, 1);
    if (!this.active && clamped > 0.005) {
      this.enter(clamped);
      return;
    }
    this.targetScale = clamped;
    this._syncBarUI();
  },

  // Driven naturally by mouse wheel, iPad 2-finger pinch, or +/- keys
  nudgeZoom(delta, opts = null) {
    const d = Number(delta) || 0;
    if (Math.abs(d) < 1e-6) return { active: this.active, scale: this.scale, exitedToFlight: false, residualZoom: 1 };

    this._plungeToShip = false;
    if (!this.active) {
      if (d > 0) {
        const startS = _v6Clamp(0.012 + d * 0.85, 0.012, 0.14);
        this.enter(startS);
        return { active: this.active, scale: this.scale, targetScale: this.targetScale, exitedToFlight: false, residualZoom: 1 };
      }
      return { active: false, scale: 0, exitedToFlight: false, residualZoom: 1 };
    }

    const nextTarget = this.targetScale + d;
    // Smooth handoff back to starship chase camera the moment zooming IN crosses <= 0.005!
    if (nextTarget <= 0.005 && d < 0) {
      const overshoot = Math.max(0, 0.005 - nextTarget);
      const residualZoom = _v6Clamp(Math.exp(-overshoot * 3.8), 0.72, 1.0);
      this.close({ restoreShip: true, camDist: SCZ_MAX_FLIGHT_CAM_DIST * 0.92, silent: true });
      return { active: false, scale: 0, exitedToFlight: true, residualZoom };
    }

    this.targetScale = _v6Clamp(nextTarget, 0.006, 1.0);
    return { active: true, scale: this.scale, targetScale: this.targetScale, exitedToFlight: false, residualZoom: 1 };
  },

  returnToShip({ instant = false } = {}) {
    if (!this.active) return;
    if (instant) {
      this.close({ restoreShip: true, camDist: this._saved?.camDist ? Math.min(this._saved.camDist, 12.0) : 6.4 });
      return;
    }
    this._plungeToShip = true;
    this.targetScale = 0;
    if (typeof audio !== 'undefined') audio?.tone?.(420, { type: 'sine', dur: 0.22, vol: 0.07, slide: 280 });
  },

  // Cleanly tear down cosmic layers & restore Sol state before entering Galaxy Explorer / exoplanet flight
  exitToExternal() {
    this.close({ restoreShip: true, silent: true, preserveExternalPhase: true });
  },

  close({ restoreShip = true, camDist = null, silent = false, preserveExternalPhase = false } = {}) {
    const wasActive = this.active;
    this.active = false;
    this._plungeToShip = false;
    this.scale = 0;
    this.targetScale = 0;
    this.selected = null;
    this._projectedPins = [];

    this._setSolObjectsHidden(false);
    this._restoreSavedSky();
    this._savedSky = null;
    this._disposeCosmicGroup();
    this._setCosmicShipAlpha(1);

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('scz-active');
    }
    if (this._barEl) this._barEl.classList.remove('on');
    if (this._pinsHost) this._pinsHost.classList.remove('on');
    for (let i = 0; i < this._pinPool.length; i++) {
      this._pinPool[i].el.style.display = 'none';
      this._pinPool[i].el._sczData = null;
    }

    const g = typeof G !== 'undefined' ? G : null;
    const w = typeof world !== 'undefined' ? world : null;
    const saved = this._saved;

    if (saved && w && typeof w.setOrbitsEnabled === 'function') {
      w.setOrbitsEnabled(saved.orbitsOn !== false);
    }

    if (restoreShip && saved && g) {
      g.pos.copy(saved.pos);
      g.alt = saved.alt;
      g.heading = saved.heading;
      g.speed = 0;
      g.yawVel = 0;
      if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
        V5Flight.vel3.set(0, 0, 0);
        V5Flight.climbRate = 0;
      }
      g.camDist = camDist !== null ? camDist : _v6Clamp(saved.camDist || 6.0, 2.2, SCZ_MAX_FLIGHT_CAM_DIST);
      g.fovTarget = saved.fovTarget || 50;
      // Only snap camera when returning from deep scale or external restore; smooth pinch exit keeps continuity!
      if (!silent) g.camReady = false;
      if (typeof ship !== 'undefined' && ship?.root) {
        ship.root.position.copy(g.pos);
        ship.root.rotation.set(0, g.heading, 0);
      }
    }
    this._saved = null;

    if (wasActive && !preserveExternalPhase) {
      if (typeof pointer !== 'undefined') pointer?.syncControlsVisibility?.();
      if (typeof updateControlVisibility === 'function') updateControlVisibility();
      if (!silent && typeof audio !== 'undefined') audio?.tick?.();
    }
  },

  // --- Interactive Selection & Universal "🚀 Fly Here" Routing -------------
  selectDestination(dest) {
    if (!dest) return;
    this.selected = dest;
    this._lastSelTxt = '';
    this._syncBarUI();
    if (typeof audio !== 'undefined') audio?.tick?.();
  },

  handleTap(x, y) {
    if (!this.active) return false;
    let best = null;
    let bestD = 46;
    for (let i = 0; i < this._projectedPins.length; i++) {
      const p = this._projectedPins[i];
      const d = Math.hypot(x - p.sx, y - p.sy);
      if (d < bestD) {
        bestD = d;
        best = p.data;
      }
    }
    if (best) {
      this.selectDestination(best);
      return true;
    }
    // Swallow stray taps while zoomed out so ship tap-to-fly never fires under cosmic view
    return true;
  },

  handleDoubleTap(x, y) {
    if (!this.active) return false;
    let best = null;
    let bestD = 52;
    for (let i = 0; i < this._projectedPins.length; i++) {
      const p = this._projectedPins[i];
      const d = Math.hypot(x - p.sx, y - p.sy);
      if (d < bestD) {
        bestD = d;
        best = p.data;
      }
    }
    if (best) {
      this.selectDestination(best);
      this.flyHere(best);
      return true;
    }
    return false;
  },

  flyHere(destOverride = null) {
    const dest = destOverride || this.selected;
    const plan = this.resolveFlyHereAction(dest, this.scale);

    if (plan.action === 'warp_solar') {
      if (InterstellarJump._jumpedOut) {
        InterstellarJump._jumpedOut = false;
        window.TRUE_SKY?.resetObserverToSol?.();
      }
      this.close({ restoreShip: true, camDist: 5.8, silent: false });
      if (typeof selectTarget === 'function') selectTarget('world', plan.id, true);
      if (typeof beginWarpTo === 'function') {
        beginWarpTo({ kind: 'world', id: plan.id }, { autoLand: false, autoOrbit: true });
      }
      return plan;
    }

    if (plan.action === 'exoplanet_flight') {
      const sysId = plan.id;
      const destLabel = plan.label;
      // Shift unified TRUE_SKY 3D parallax to the destination star!
      InterstellarJump._jumpedOut = true;
      if (typeof window !== 'undefined' && window.TRUE_SKY && typeof window.TRUE_SKY.setObserverStar === 'function') {
        const skyKey = sysId === 'vega_system' ? 'vega' : (plan.sourceId || sysId);
        window.TRUE_SKY.setObserverStar(skyKey);
      }
      if (typeof galaxyExplorer !== 'undefined' && typeof galaxyExplorer.enterSystemFromCosmicZoom === 'function') {
        galaxyExplorer.enterSystemFromCosmicZoom(sysId, { fromCosmicZoom: true, label: destLabel });
      } else if (typeof InterstellarJump !== 'undefined' && typeof InterstellarJump.jumpToSystem === 'function') {
        InterstellarJump.jumpToSystem(sysId, { name: destLabel });
      } else if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer) {
        this.exitToExternal();
        galaxyExplorer.startSystemFlight(sysId, { fromInterstellar: true, neighborId: sysId });
      }
      return plan;
    }

    if (plan.action === 'stargaze_target') {
      // Open cluster / deep-sky star cluster (e.g. Pleiades M45): view in Earth Stargaze Observatory, never misroute to HR 8799!
      this.exitToExternal();
      if (InterstellarJump._jumpedOut) {
        InterstellarJump._jumpedOut = false;
        window.TRUE_SKY?.resetObserverToSol?.();
      }
      if (typeof StargazeMode !== 'undefined' && StargazeMode && typeof StargazeMode.enter === 'function') {
        StargazeMode.enter({ returnTo: 'roam', mode: 'free' });
        if (typeof StargazeMode.openTarget === 'function') {
          StargazeMode.openTarget(plan.id);
        }
      } else if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer) {
        galaxyExplorer.open('milkyway');
      }
      return plan;
    }

    if (plan.action === 'galaxy_wonder') {
      this.exitToExternal();
      if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer) {
        galaxyExplorer.open('wonders', plan.id);
      }
      return plan;
    }

    if (plan.action === 'galaxy_milkyway') {
      this.exitToExternal();
      if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer) {
        galaxyExplorer.open('milkyway');
      }
      return plan;
    }

    if (plan.action === 'interstellar_overlook') {
      this.close({ restoreShip: true, camDist: 5.8, silent: false });
      if (typeof flyToInterstellarVantage === 'function') {
        flyToInterstellarVantage();
      }
      return plan;
    }

    // Default: smooth plunge straight back to ship in Sol System
    this.returnToShip();
    return plan;
  },

  // --- Per-Frame Visual Cross-Fade, Camera Framing & Interactive Pins ------
  _updateLayers(s, dt) {
    const shipAlpha = s < 0.06 ? 1 : s >= 0.14 ? 0 : 1 - (s - 0.06) / 0.08;
    this._setCosmicShipAlpha(shipAlpha);

    // Hide Sol planets/Oort smoothly as Solar System contracts into the golden Sol beacon
    if (s >= 0.54) this._setSolObjectsHidden(true);
    else if (s <= 0.50) this._setSolObjectsHidden(false);

    // Smoothly darken Sol's bright in-system nebula skybox to crisp deep-space obsidian
    const voidFade = _v6Smoothstep(0.46, 0.62, s);
    const w = typeof world !== 'undefined' ? world : null;
    const sc = typeof scene !== 'undefined' ? scene : w?.scene || null;
    const sk = this._savedSky;
    if (sk) {
      if (voidFade <= 0.004) {
        this._restoreSavedSky();
      } else {
        if (sc?.background?.isColor && sk.bg) sc.background.copy(sk.bg).lerp(this._voidBgCol, voidFade);
        if (sc?.fog?.color?.isColor && sk.fogCol) sc.fog.color.copy(sk.fogCol).lerp(this._voidBgCol, voidFade);
        const hideSky = voidFade >= 0.96;
        if (w?.nebulaDome && sk.nebulaVis !== null) w.nebulaDome.visible = hideSky ? false : sk.nebulaVis;
        if (w?.skyDome && sk.skyDomeVis !== null) {
          w.skyDome.visible = hideSky ? false : sk.skyDomeVis;
          if (w.skyDome.material && sk.skyDomeOp !== null) {
            w.skyDome.material.opacity = sk.skyDomeOp * (1 - voidFade);
          }
        }
        if (w?.stars && sk.starsVis !== null) w.stars.visible = hideSky ? false : sk.starsVis;
      }
    }

    const grp = this._cosmicGroup;
    const L = this._layers;
    if (!grp || !L) return;

    const anchorPos = (typeof camera !== 'undefined' && camera?.position)
      ? camera.position
      : (typeof G !== 'undefined' && G?.pos ? G.pos : null);
    if (anchorPos) {
      L.voidDome.position.copy(anchorPos);
      L.voidSpecks.position.copy(anchorPos);
    }
    L.voidDome.visible = voidFade > 0.004;
    L.voidMat.opacity = voidFade;
    L.voidSpecks.visible = voidFade > 0.01;
    L.speckMat.uniforms.uOpacity.value = voidFade * 0.52;

    if (s < 0.43 && voidFade <= 0.004) {
      grp.visible = false;
      return;
    }
    grp.visible = true;

    // Layer 1: 3D Interstellar Neighborhood (fades in 0.45..0.56, fades out 0.71..0.80)
    const locIn = _v6Smoothstep(0.45, 0.56, s);
    const locOut = 1 - _v6Smoothstep(0.71, 0.80, s);
    const locOp = locIn * locOut;
    L.localGroup.visible = locOp > 0.005;
    if (L.localGroup.visible) {
      const locScale = _v6Lerp(1.38, 0.46, _v6Smoothstep(0.48, 0.78, s));
      L.localGroup.scale.setScalar(locScale);
      L.localMat.uniforms.uOpacity.value = locOp;
      L.ringMat1.opacity = locOp * 0.14;
      L.ringMat2.opacity = locOp * 0.11;
      for (let i = 0; i < L.localSprites.length; i++) {
        const it = L.localSprites[i];
        const selBoost = (this.selected && this.selected.id === it.starId) ? 1.35 : 1.0;
        it.mat.opacity = _v6Clamp(locOp * it.baseOp * selBoost, 0, 1);
      }
    }

    // Layer 2: Volumetric 4-Arm Barred-Spiral Milky Way (fades in 0.70..0.80, full through 1.00)
    const mwIn = _v6Smoothstep(0.70, 0.80, s);
    L.mwGroup.visible = mwIn > 0.005;
    if (L.mwGroup.visible) {
      const uMw = _v6Smoothstep(0.72, 0.88, s);
      const uLg = _v6Smoothstep(0.88, 1.00, s);
      const mwScale = _v6Lerp(_v6Lerp(1.42, 0.96, uMw), 0.76, uLg);
      L.mwGroup.scale.setScalar(mwScale);
      // Anchor Orion Spur (Sol) at origin as Milky Way blooms, then glide galactic core cleanly to center!
      const solShift = 1 - uMw;
      L.mwGroup.position.set(
        -L.solLocalPos.x * mwScale * solShift,
        0,
        -L.solLocalPos.z * mwScale * solShift
      );
      L.mwDisc.rotation.y += dt * 0.020;
      L.mwMat.uniforms.uOpacity.value = mwIn;
      L.mwCoreMat.opacity = mwIn * 0.68;
      L.solRingMat.opacity = mwIn * 0.92;
      L.solDotMat.opacity = mwIn * 0.95;
      L.magMat.uniforms.uOpacity.value = _v6Smoothstep(0.79, 0.88, s);
    }

    // Layer 3: Andromeda M31 & Triangulum M33 gleaming in the deep background (0.82..1.00)
    const m31Op = _v6Smoothstep(0.82, 0.94, s);
    L.lgGroup.visible = m31Op > 0.005;
    if (L.lgGroup.visible) {
      L.m31Spin.rotation.y += dt * 0.016;
      L.m33Grp.rotation.y -= dt * 0.020;
      L.m31Mat.uniforms.uOpacity.value = m31Op;
      L.m31CoreMat.opacity = m31Op * 0.68;
      L.m33Mat.uniforms.uOpacity.value = m31Op * 0.92;
    }

    if (s >= 0.86 && !this._recordedGalaxy) {
      this._recordedGalaxy = true;
      try {
        window.CosmicJournal?.record?.({
          kind: 'milestone',
          id: 'cosmic_zoom_galaxy',
          title: 'Seamless Cosmic Zoom · Milky Way',
          subtitle: 'Zoomed continuously from starship flight to the Milky Way & Andromeda',
          worldId: 'earth'
        });
      } catch {}
    }
  },

  _updateInteractivePins(camArg = null) {
    const cam = camArg || (typeof camera !== 'undefined' ? camera : null);
    if (!this._pinsHost || !cam) return;
    const s = this.scale;
    const showPins = this.active && s > 0.035;
    if (!showPins) {
      for (let i = 0; i < this._pinPool.length; i++) this._pinPool[i].el.style.display = 'none';
      this._projectedPins = [];
      return;
    }

    const W = window.innerWidth || 1280;
    const H = window.innerHeight || 720;
    const candidates = [];

    // Collect scale-appropriate 3D targets
    if (s < 0.50) {
      const w = typeof world !== 'undefined' ? world : null;
      if (w?.bodies) {
        for (const [id, meta] of Object.entries(SCZ_SOLAR_PIN_META)) {
          if (s < meta.minScale || s > meta.maxScale) continue;
          const rec = w.bodies.get(id);
          if (!rec?.worldPos) continue;
          candidates.push({
            worldPos: rec.worldPos,
            priority: meta.priority + (this.selected?.id === id && this.selected?.kind === 'solar' ? 20 : 0),
            data: { id, bodyId: id, kind: 'solar', name: meta.name, distLabel: meta.distLabel, hex: meta.hex }
          });
        }
      }
    } else if (s < 0.76) {
      const locGrp = this._layers?.localGroup;
      if (locGrp) {
        locGrp.updateMatrixWorld(true);
        for (let i = 0; i < SCZ_INTERSTELLAR_STARS.length; i++) {
          const st = SCZ_INTERSTELLAR_STARS[i];
          // Progressive reveal: inner neighbors at 0.50+, deep stars at 0.58+
          if (st.ly > 100 && s < 0.56) continue;
          const wp = new THREE.Vector3(st.pos[0], st.pos[1], st.pos[2]).applyMatrix4(locGrp.matrixWorld);
          candidates.push({
            worldPos: wp,
            priority: st.priority + (this.selected?.id === st.id ? 20 : 0),
            data: {
              id: st.id, kind: st.kind, name: st.name, distLabel: st.distLabel,
              sysId: st.sysId, hex: st.hex
            }
          });
        }
      }
    } else {
      const L = this._layers;
      if (L) {
        L.mwDisc.updateMatrixWorld(true);
        L.m31Tilt.updateMatrixWorld(true);
        for (let i = 0; i < SCZ_GALAXY_LANDMARKS.length; i++) {
          const lm = SCZ_GALAXY_LANDMARKS[i];
          if (lm.group === 'm31' && s < 0.84) continue;
          const grp = lm.group === 'm31' ? L.m31Tilt : L.mwDisc;
          const wp = new THREE.Vector3(lm.localPos[0], lm.localPos[1], lm.localPos[2]).applyMatrix4(grp.matrixWorld);
          candidates.push({
            worldPos: wp,
            priority: lm.priority + (this.selected?.id === lm.id ? 20 : 0),
            data: {
              id: lm.id, kind: lm.kind, name: lm.name, distLabel: lm.distLabel,
              sysId: lm.sysId, wonderId: lm.wonderId, hex: lm.hex
            }
          });
        }
      }
    }

    // Project to screen & declutter cleanly (zero overlapping pins!)
    candidates.sort((a, b) => b.priority - a.priority);
    cam.updateMatrixWorld();
    const placed = [];
    const topSafe = 68;
    const botSafe = H - 148;
    const sideSafe = 54;

    for (let i = 0; i < candidates.length && placed.length < this._pinPool.length; i++) {
      const c = candidates[i];
      this._vProj.copy(c.worldPos).project(cam);
      if (this._vProj.z < -1 || this._vProj.z > 1) continue;
      const sx = (this._vProj.x * 0.5 + 0.5) * W;
      const sy = (-this._vProj.y * 0.5 + 0.5) * H;
      if (sx < sideSafe || sx > W - sideSafe || sy < topSafe || sy > botSafe) continue;

      let overlaps = false;
      for (let j = 0; j < placed.length; j++) {
        const q = placed[j];
        if (Math.abs(sx - q.sx) < 116 && Math.abs(sy - q.sy) < 34) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;
      placed.push({ sx, sy, data: c.data });
    }

    this._projectedPins = placed;
    for (let i = 0; i < this._pinPool.length; i++) {
      const slot = this._pinPool[i];
      const p = placed[i];
      if (!p) {
        slot.el.style.display = 'none';
        slot.el._sczData = null;
        continue;
      }
      const d = p.data;
      slot.el._sczData = d;
      slot.el.style.display = 'inline-flex';
      slot.el.style.transform = `translate3d(${Math.round(p.sx)}px, ${Math.round(p.sy - 20)}px, 0) translate(-50%, -50%)`;
      const isSel = !!(this.selected && this.selected.id === d.id && this.selected.kind === d.kind);
      slot.el.classList.toggle('sel', isSel);
      const txtKey = `${d.name}|${d.distLabel}|${d.hex}`;
      if (slot.lastText !== txtKey) {
        slot.lastText = txtKey;
        slot.dot.style.background = d.hex || '#6ee7ff';
        slot.dot.style.color = d.hex || '#6ee7ff';
        slot.name.textContent = d.name;
        slot.dist.textContent = d.distLabel ? `· ${d.distLabel}` : '';
      }
    }
  },

  _syncBarUI() {
    if (!this._barEl) return;
    const showBar = this.active && this.scale > 0.04;
    this._barEl.classList.toggle('on', showBar);
    if (!showBar) return;

    const badgeTxt = this.formatScaleReadout(this.scale);
    if (this._lastBadgeTxt !== badgeTxt) {
      this._lastBadgeTxt = badgeTxt;
      if (this._badgeEl) this._badgeEl.textContent = badgeTxt;
    }

    const plan = this.resolveFlyHereAction(this.selected, this.scale);
    const selTxt = this.selected
      ? `Selected: <b>${_v6Esc(this.selected.name)}</b>${this.selected.distLabel ? ' · ' + _v6Esc(this.selected.distLabel) : ''}`
      : `Tap any ${this.scale < 0.48 ? 'planet' : this.scale < 0.74 ? 'star system' : 'galactic landmark'}`;
    if (this._lastSelTxt !== selTxt) {
      this._lastSelTxt = selTxt;
      if (this._selEl) this._selEl.innerHTML = selTxt;
      if (this._flyBtn) {
        this._flyBtn.textContent = this.selected
          ? `🚀 Fly to ${this.selected.name}`
          : (plan.action === 'return_ship' ? '🚀 Fly Here' : `🚀 Fly to ${plan.label}`);
      }
    }

    const tier = this.getTierForScale(this.scale);
    if (this._lastTierId !== tier.id) {
      this._lastTierId = tier.id;
      const tierMap = { flight: 0.0, solar: 0.14, kuiper_oort: 0.38, interstellar: 0.60, milkyway: 0.88 };
      const curStop = tierMap[tier.id] ?? 0;
      this._barEl.querySelectorAll('.scz-stop').forEach(btn => {
        const v = parseFloat(btn.dataset.scz);
        btn.classList.toggle('on', Math.abs(v - curStop) < 0.02);
      });
    }

    const sliderInt = Math.round(this.targetScale * 1000);
    if (this._lastSliderInt !== sliderInt && this._sliderEl) {
      this._lastSliderInt = sliderInt;
      if (document.activeElement !== this._sliderEl) {
        this._sliderEl.value = String(sliderInt);
      }
    }
  },

  update(dt, t) {
    if (!this.active) return;
    if (t !== undefined && this._lastT === t) return;
    this._lastT = t;

    const stepDt = _v6Clamp(dt || 0.016, 0.001, 0.05);
    const dampRate = this._plungeToShip ? 9.5 : 8.2;
    this.scale = _v6Damp(this.scale, this.targetScale, dampRate, stepDt);
    if (Math.abs(this.scale - this.targetScale) < 0.0005) this.scale = this.targetScale;

    if (this.scale >= 0.80 && typeof SAVE !== 'undefined' && !SAVE.cosmicMilkyWayVisited) {
      SAVE.cosmicMilkyWayVisited = true;
      if (typeof persistSave === 'function') persistSave();
      try {
        window.CosmicJournal?.record?.({
          kind: 'milestone', key: 'milestone:cosmic_zoom_mw',
          title: 'Zoomed Seamlessly to the Milky Way',
          subtitle: 'Pulled back continuously from Earth orbit across the Oort Cloud and local stars to the 4-arm Milky Way.'
        });
      } catch {}
    }

    // Auto-complete return-to-ship plunge once smoothly descended back to starship
    if (this.scale <= 0.005 && this.targetScale <= 0.005) {
      this.close({
        restoreShip: true,
        camDist: this._plungeToShip ? Math.min(this._saved?.camDist || 6.0, 9.0) : SCZ_MAX_FLIGHT_CAM_DIST * 0.92,
        silent: !this._plungeToShip
      });
      return;
    }

    const g = typeof G !== 'undefined' ? G : null;
    if (g && this._saved) {
      // Blend focus pivot seamlessly from parked starship -> Solar System / Galactic origin (0,0,0)
      const pivotBlend = _v6Smoothstep(0.01, 0.14, this.scale);
      this._vPivot.copy(this._saved.pos).lerp(this._vOrigin, pivotBlend);
      g.pos.copy(this._vPivot);
      g.alt = g.pos.y;
      g.speed = 0;
      g.yawVel = 0;
      g.bank = 0;
      g.pitch = 0;
      g.targetPos = null;
      g.tapFlyActive = false;
      if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
        V5Flight.vel3.set(0, 0, 0);
        V5Flight.climbRate = 0;
      }

      // Logarithmic orbit distance driven continuously by scale (1-finger/mouse drag freely rotates G.camAz / G.camEl!)
      g.camDist = this.computeOrbitDistForScale(this.scale);
      g.fovTarget = _v6Lerp(50, 54, _v6Smoothstep(0.45, 0.95, this.scale));

      // Gently lift elevation toward a scenic oblique vantage when first pulling out (never fights manual drag!)
      const userDragging = typeof pointer !== 'undefined' && pointer?.dragging;
      if (!userDragging && this.scale > 0.02 && this.scale < 0.28 && g.camEl < 0.42) {
        const goalEl = _v6Lerp(0.24, 0.56, _v6Smoothstep(0.02, 0.24, this.scale));
        if (g.camEl < goalEl) g.camEl = _v6Damp(g.camEl, goalEl, 2.2, stepDt);
      }

      // Keep the real frigate mesh parked where you left it until it fades out smoothly!
      if (typeof ship !== 'undefined' && ship?.root) {
        ship.root.position.copy(this._saved.pos);
        ship.root.rotation.set(0, this._saved.heading, 0);
      }
    }

    this._updateLayers(this.scale, stepDt);
    if (!this._flareHooked) this._updateInteractivePins();
    this._syncBarUI();
  }
};

if (typeof window !== 'undefined') {
  window.SeamlessCosmicZoom = SeamlessCosmicZoom;
}
