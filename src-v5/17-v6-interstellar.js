// ============================================================================
// 17-v6-interstellar.js — Solar System Odyssey v6.0
//   1. InterstellarJump — Relativistic Starbow Hyper-Warp from outside Sol's
//      Oort Cloud into all 5 neighboring flyable star systems (Alpha Centauri,
//      Barnard's Star, Sirius A & B, Epsilon Eridani, Tau Ceti) + 1-click
//      return jump straight back to Sol's Interstellar Overlook.
//   2. PowersOfTen      — Continuous 11-stop "Powers of Ten" Cosmic Zoom
//      (10^0 m Frigate -> 10^15 m 3D Oort Cloud -> 10^17 m Local Stars ->
//      10^21 m Milky Way -> 10^22 m Local Group & Andromeda M31).
// ============================================================================

const INTERSTELLAR_NEIGHBOR_MAP = {
  alpha_cen: 'proxima',
  barnards:  'barnards',
  sirius:    'sirius',
  eps_eri:   'eps_eri',
  tau_ceti:  'tau_ceti'
};

const INTERSTELLAR_META = {
  alpha_cen: { name: 'Alpha Centauri',  distLabel: '4.37 ly', color: 0xffeec2, hex: '#ffeec2' },
  barnards:  { name: "Barnard's Star",  distLabel: '5.96 ly', color: 0xff8d5c, hex: '#ff9a68' },
  sirius:    { name: 'Sirius A & B',    distLabel: '8.60 ly', color: 0xb0e2ff, hex: '#b0e2ff' },
  eps_eri:   { name: 'Epsilon Eridani', distLabel: '10.5 ly', color: 0xffcc78, hex: '#ffcc78' },
  tau_ceti:  { name: 'Tau Ceti',        distLabel: '11.9 ly', color: 0xffe4aa, hex: '#ffe4aa' }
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
function _v6Esc(s) {
  if (typeof esc === 'function') return esc(s);
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function _v6El(id) { return typeof $ === 'function' ? $(id) : document.getElementById(id); }

const _V6_SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', '.': '·' };
function _v6Sup(n) {
  return String(n).split('').map(ch => _V6_SUP[ch] || ch).join('');
}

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
      body.p10-active #ij-prompt { opacity: 0 !important; pointer-events: none !important; }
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
      // Relativistic aberration starbow palette: blue-violet core -> crisp cyan-white mid -> subtle gold/amber rim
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
    // Also accept mapped exoplanet system id (e.g. 'proxima' -> 'alpha_cen')
    for (const nbrId of Object.keys(INTERSTELLAR_NEIGHBOR_MAP)) {
      if (INTERSTELLAR_NEIGHBOR_MAP[nbrId] === id) {
        return { neighborId: nbrId, sysId: id };
      }
    }
    return null;
  },

  _playJumpAudio(isReturn) {
    if (typeof audio === 'undefined' || !audio) return;
    audio.unlock?.();
    if (!audio.running || audio.muted) return;
    if (isReturn) {
      // Crisp 1.2s homeward resolving Lydian shimmer + soft drop whoosh
      audio.tone(146.83, { type: 'sine', dur: 0.85, vol: 0.16, slide: 73.42, attack: 0.02, lp: 420, echo: true });
      audio.tone(587.33, { type: 'sine', dur: 0.85, vol: 0.085, slide: 440.0, attack: 0.03, lp: 2800, echo: true });
      audio.tone(880.00, { type: 'triangle', dur: 0.72, vol: 0.055, at: 0.08, slide: 587.33, attack: 0.04, lp: 3000, echo: true });
      audio.tone(1174.66, { type: 'sine', dur: 0.65, vol: 0.045, at: 0.18, lp: 3400, echo: true });
      audio.noise({ dur: 0.65, vol: 0.12, freq: 920, type: 'bandpass', q: 1.1 });
      return;
    }
    // 2.0s ascending relativistic harmonic chord (D Lydian octaves & fifths + slipstream swell)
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
      // Only drive from fallback if main loop hasn't ticked InterstellarJump.update() recently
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

  jumpToNeighbor(neighborId) {
    const resolved = this._resolveNeighbor(neighborId);
    if (!resolved || this.active) return false;

    this._ensureUI();
    this._hideOverlookBanner();
    if (typeof PowersOfTen !== 'undefined' && PowersOfTen.active) {
      PowersOfTen.close(true);
    }

    // Cleanly stop active flight automation / overlays before hyper-jump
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
    const meta = INTERSTELLAR_META[nbrId] || { name: liveNbr?.name || sysId, distLabel: liveNbr?.distLabel || '', hex: '#6ee7ff' };

    if (typeof hideBanner === 'function') hideBanner();
    this.active = true;
    this.mode = 'out';
    this.t = 0;
    this.duration = 2.0;
    this.targetNeighborId = nbrId;
    this.targetSysId = sysId;
    this.targetName = liveNbr?.name || meta.name;
    this.targetDist = liveNbr?.distLabel || meta.distLabel;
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

  returnToSol() {
    if (this.active && this.mode === 'return') return false;
    this._ensureUI();

    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) {
      galaxyExplorer.exit(false);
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

    // Relativistic blueshift starbow apex ring glow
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

    // 180 converging Doppler Starbow radial star streaks
    const rays = this._rays;
    const travel = this.t * (isReturn ? 1.35 : 2.15 + u * 1.65);
    ctx.lineCap = 'round';
    for (let i = 0; i < rays.length; i++) {
      const r = rays[i];
      let p = (r.phase + travel * r.speed) % 1;
      if (isReturn) p = 1 - p;
      // Exponential radial depth perspective (stars crowd tightly toward forward apex)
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
      // Smoothly swing ship & camera directly toward target neighbor star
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
        if (typeof composer !== 'undefined' && composer) {
          composer.flash = 0.84;
          composer.warpIntensity = 0;
        }
        if (typeof audio !== 'undefined') audio?.warpExit?.();
        if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer) {
          galaxyExplorer.interstellarReturn = { neighborId: nbrId, sysId };
          galaxyExplorer.open('exoplanets', sysId);
          galaxyExplorer.startSystemFlight(sysId, { fromInterstellar: true, neighborId: nbrId });
        }
      }
      return;
    }

    // mode === 'return': crisp 1.35s starbow deceleration into Sol's Interstellar Overlook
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
    if (typeof PowersOfTen !== 'undefined' && PowersOfTen.active) return false;

    const target = this.focused || this._findBestNeighbor(w, g, cam);
    if (!target) return false;
    return this.jumpToNeighbor(target.id);
  },

  update(dt, t, w, g, cam) {
    this._lastTickMs = performance.now();
    const _w = w || (typeof world !== 'undefined' ? world : null);
    const _g = g || (typeof G !== 'undefined' ? G : null);
    const _cam = cam || (typeof camera !== 'undefined' ? camera : null);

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
      (typeof PowersOfTen !== 'undefined' && PowersOfTen.active)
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

// ============================================================================
// 2. PowersOfTen — Continuous 11-Stop Cosmic Scale Zoom (10^0 m -> 10^22 m)
// ============================================================================
const POWERS_OF_TEN_STOPS = [
  {
    exp: 0, expStr: '10⁰ m', title: 'Explorer & Frigate', sub: 'Beside Earth',
    caption: 'Your Exploration Frigate gleaming beside sunlit Earth — starting point of our cosmic scale journey.',
    mode: 'sol'
  },
  {
    exp: 5, expStr: '10⁵ m', title: 'Low Earth Orbit & ISS', sub: '100 km',
    caption: 'Low Earth Orbit — where the International Space Station races at 28,000 km/h above blue cloud tops.',
    mode: 'sol'
  },
  {
    exp: 8, expStr: '10⁸ m', title: 'Earth & The Moon', sub: '384,400 km',
    caption: '384,400 km apart in reality (30 Earth widths — closer here so both globes stay visible).',
    mode: 'sol'
  },
  {
    exp: 11, expStr: '10¹¹ m', title: 'Inner Rocky Planets', sub: '1 AU',
    caption: 'The blazing Sun circled by Mercury, Venus, Earth, and Mars — our four compact rocky inner worlds.',
    mode: 'sol'
  },
  {
    exp: 12, expStr: '10¹² m', title: 'Inner & Middle Solar System', sub: '10¹² m · 6.7 AU span',
    caption: '10¹² m spans 6.7 AU — from the Sun across the Asteroid Belt (2.77 AU) past Jupiter (5.2 AU).',
    mode: 'sol'
  },
  {
    exp: 13, expStr: '10¹³ m', title: 'Outer Gas & Ice Giants', sub: '30 AU',
    caption: 'Jupiter, Saturn, Uranus, and Neptune — colossal gas and ice giants ruling the outer Solar System.',
    mode: 'sol'
  },
  {
    exp: 14, expStr: '10¹⁴ m', title: 'Kuiper Belt', sub: '50 AU',
    caption: 'The frozen Kuiper Belt — home to Pluto, Eris, Haumea, Makemake, and billions of ancient icy worlds.',
    mode: 'sol'
  },
  {
    exp: 15, expStr: '10¹⁵ m', title: "Sol's 3D Spherical Oort Cloud", sub: '10,000 AU',
    caption: "Sol's spherical Oort Cloud — a translucent shell of trillions of frozen comets enclosing our Solar System.",
    mode: 'sol'
  },
  {
    exp: 17, expStr: '10¹⁷ m', title: 'Alpha Centauri & Local Stars', sub: '4.4 ly',
    caption: "Interstellar space — looking beyond Sol's Oort Cloud toward Alpha Centauri, Barnard's Star, and Sirius.",
    mode: 'sol'
  },
  {
    exp: 21, expStr: '10²¹ m', title: 'Milky Way Galaxy', sub: '100,000 ly',
    caption: 'The Milky Way — our barred spiral home of 200 billion stars, with Sol tucked 26,670 ly out on the Orion Spur.',
    mode: 'milkyway'
  },
  {
    exp: 22, expStr: '10²² m', title: 'Local Group & Andromeda M31', sub: '2.5M ly',
    caption: 'The Local Group — Andromeda (M31), our 1-trillion-star spiral neighbor 2.54 million light-years away.',
    mode: 'andromeda'
  }
];

// Curated polar-cylindrical outer Solar System -> Local Group pull-out rail (Stops 3..10)
// All stops stay strictly inside WORLD_EDGE (<= 25,200 u) so continuous zoom never fights sandbox clamps or fog!
const _P10_SOL_RAIL = [
  null, null, null,
  { r: 1120,  y: 980,   azFrac: 0.08, camDist: 13.5, elBias: 0.00 }, // 3: Inner Rocky Planets (10^11 m)
  { r: 1450,  y: 1550,  azFrac: 0.22, camDist: 15.0, elBias: 0.00 }, // 4: Inner & Middle Solar System — Asteroid Belt to Jupiter (10^12 m)
  { r: 5400,  y: 4400,  azFrac: 0.42, camDist: 18.0, elBias: 0.00 }, // 5: Outer Gas & Ice Giants
  { r: 8400,  y: 6600,  azFrac: 0.64, camDist: 16.0, elBias: 0.00 }, // 6: Kuiper Belt
  { r: 12600, y: 9000,  azFrac: 0.84, camDist: 12.0, elBias: -0.04 }, // 7: Sol's 3D Oort Cloud
  { r: 18721, y: 11200, azFrac: 1.00, thOff: 0.00, camDist: 8.5, elBias: -0.06 }, // 8: Local Stellar Neighborhood (10^17 m)
  { r: 15800, y: 18600, azFrac: 1.00, thOff: 0.03, camDist: 8.5, elBias: 0.00 },  // 9: Milky Way Galaxy (10^21 m)
  { r: 17600, y: 17800, azFrac: 1.00, thOff: 0.06, camDist: 8.5, elBias: 0.00 }   // 10: Local Group & Andromeda M31 (10^22 m)
];
const _P10_OVERLOOK_THETA = Math.atan2(14200, -12200);

const _P10_NAMED_LOCAL_STARS = [
  { name: 'ALPHA CEN · 4.4 LY', pos: [11200,  1600, -6800], col: 0xffeec2, sz: 8.4, label: true },
  { name: "BARNARD'S STAR",     pos: [ 3400, -1400,-13800], col: 0xff8d5c, sz: 6.4, label: true },
  { name: 'WOLF 359',           pos: [-6800,  3400,-12400], col: 0xff7050, sz: 5.2, label: false },
  { name: 'LALANDE 21185',      pos: [-12200, 4800, -6600], col: 0xff9268, sz: 5.6, label: false },
  { name: 'SIRIUS · 8.6 LY',    pos: [-13600,-3400, 12200], col: 0xb6e4ff, sz: 9.2, label: true },
  { name: 'ROSS 154',           pos: [ 9200, -5200,-13200], col: 0xff8462, sz: 5.0, label: false },
  { name: 'EPS ERIDANI',        pos: [14800,  4600, 12600], col: 0xffcc78, sz: 7.0, label: true },
  { name: 'LACAILLE 9352',      pos: [15400, -6400,  4200], col: 0xff9f74, sz: 5.2, label: false },
  { name: 'PROCYON · 11.5 LY',  pos: [-16800, 2200, 11400], col: 0xeef6ff, sz: 7.8, label: true },
  { name: '61 CYGNI',           pos: [ 6200,  9400,-16600], col: 0xffba6e, sz: 6.0, label: false },
  { name: 'TAU CETI',           pos: [-15600, 5600,-11800], col: 0xffe4aa, sz: 7.2, label: true },
  { name: 'ALTAIR · 16.7 LY',   pos: [18200,  8600,-12400], col: 0xd8ecff, sz: 7.4, label: false },
  { name: 'FOMALHAUT · 25 LY',  pos: [14200, -9800, 18400], col: 0xc8e6ff, sz: 7.6, label: false },
  { name: 'VEGA · 25 LY',       pos: [-4800, 14600,-19200], col: 0xaadfff, sz: 8.6, label: true }
];

const PowersOfTen = {
  STOPS: POWERS_OF_TEN_STOPS,
  active: false,
  playing: false,
  level: 0,
  targetLevel: 0,
  stopIndex: 0,
  _sceneMode: 'sol',
  _saved: null,
  _savedSolVis: null,
  _savedSky: null,
  _solHidden: false,
  _flareHooked: false,
  _voidBgCol: new THREE.Color(0x010206),
  _cosmicScaleGroup: null,
  _cosmicLayers: null,
  _glowTex: null,
  _recordedM31: false,
  _stylesInjected: false,
  _keysWired: false,
  _barEl: null,
  _scaleEl: null,
  _titleEl: null,
  _subEl: null,
  _capEl: null,
  _sliderEl: null,
  _playBtn: null,
  _flyBtn: null,
  _lastStopUi: -1,
  _lastExpUi: '',
  _lastSliderInt: -1,
  _lastT: -1,
  _userAz: 0,
  _userEl: 0,
  _lastSetAz: null,
  _lastSetEl: null,
  // Reusable scratch vectors (zero per-frame allocations!)
  _vEarth: new THREE.Vector3(),
  _vMoon: new THREE.Vector3(),
  _vSt: new THREE.Vector3(),
  _vDir: new THREE.Vector3(),
  _vMid: new THREE.Vector3(),
  _vPerp: new THREE.Vector3(),
  _vPosA: new THREE.Vector3(),
  _vPosB: new THREE.Vector3(),
  _vOutPos: new THREE.Vector3(),
  _vLookA: new THREE.Vector3(),
  _vLookB: new THREE.Vector3(),
  _vOutLook: new THREE.Vector3(),

  _ensureUI() {
    if (this._stylesInjected || typeof document === 'undefined') return;
    this._stylesInjected = true;

    const st = document.createElement('style');
    st.id = 'v6-p10-styles';
    st.textContent = `
      body.p10-active #ship-hud,
      body.p10-active #eve-overview,
      body.p10-active #btn-ov-open,
      body.p10-active #land-prompt,
      body.p10-active #tactical-brackets,
      body.p10-active #galaxy-hud,
      body.p10-active #sig-card,
      body.p10-active #cockpit-tour-hud {
        opacity: 0 !important;
        pointer-events: none !important;
        transition: opacity 0.2s ease;
      }
      body.p10-active #banner,
      body.p10-active #autopilot-hud,
      body.p10-active #v6-comet-pill,
      body.p10-active #v56-overlook-banner,
      body.p10-active [data-overlook-banner] {
        opacity: 0 !important;
        pointer-events: none !important;
        visibility: hidden !important;
      }

      #p10-bar {
        position: fixed; left: 50%; bottom: calc(16px + var(--safe-b, 0px));
        transform: translateX(-50%) translateY(14px); z-index: 36;
        width: min(720px, calc(100vw - 24px));
        background: rgba(8, 14, 28, 0.86); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(110, 231, 255, 0.44); border-radius: 14px;
        padding: 11px 16px 10px; color: #eef7ff;
        box-shadow: 0 16px 42px rgba(0, 0, 0, 0.68), 0 0 24px rgba(110, 231, 255, 0.16);
        opacity: 0; pointer-events: none; display: none;
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      #p10-bar.on {
        display: block; opacity: 1; pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      .p10-top {
        display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
        margin-bottom: 4px;
      }
      .p10-scale {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 13px; font-weight: 800; letter-spacing: 0.4px;
        padding: 2px 9px; border-radius: 999px;
        background: rgba(110, 231, 255, 0.16); border: 1px solid rgba(110, 231, 255, 0.56);
        color: #7ef0ff; white-space: nowrap;
      }
      .p10-title { font-size: 13.5px; font-weight: 700; color: #f4faff; }
      .p10-sub {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 11px; color: #ffd166; opacity: 0.92;
      }
      .p10-acts { display: flex; align-items: center; gap: 6px; margin-left: auto; }
      .p10-btn {
        padding: 4px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 700; cursor: pointer;
        background: rgba(18, 34, 62, 0.84); border: 1px solid rgba(110, 231, 255, 0.36); color: #dff3ff;
        transition: background 0.14s, border-color 0.14s, transform 0.1s;
        white-space: nowrap;
      }
      .p10-btn:hover { border-color: #6ee7ff; background: rgba(34, 72, 118, 0.92); color: #fff; }
      .p10-btn:active { transform: scale(0.96); }
      .p10-btn.play.on {
        border-color: #ffd166; color: #fff6d4;
        background: rgba(255, 209, 102, 0.20); box-shadow: 0 0 12px rgba(255, 209, 102, 0.32);
      }
      .p10-btn.fly {
        border-color: rgba(255, 209, 102, 0.55); color: #ffe7a8;
        background: rgba(255, 209, 102, 0.12);
      }
      .p10-btn.fly:hover { border-color: #ffd166; background: rgba(255, 209, 102, 0.24); color: #fff; }
      .p10-btn.done {
        border-color: rgba(160, 195, 230, 0.34); color: #cde2f7;
      }
      .p10-cap {
        margin: 0 0 8px; font-size: 11.5px; line-height: 1.35; color: #bdd8f0;
        white-space: normal; overflow-wrap: break-word;
      }
      @media (max-width: 620px) {
        .p10-cap { white-space: normal; font-size: 11px; }
        #p10-bar { padding: 10px 12px 9px; }
      }
      .p10-slider-wrap { display: flex; flex-direction: column; gap: 4px; }
      #p10-slider {
        width: 100%; height: 6px; margin: 0; cursor: pointer;
        accent-color: #6ee7ff;
      }
      .p10-ticks {
        display: flex; justify-content: space-between; align-items: center;
        padding: 0 1px;
      }
      .p10-tick {
        background: transparent; border: none; padding: 1px 4px; border-radius: 4px;
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 10px; color: #8cb2d4; cursor: pointer;
        transition: color 0.12s, background 0.12s;
      }
      .p10-tick:hover, .p10-tick.on { color: #6ee7ff; background: rgba(110, 231, 255, 0.14); }
    `;
    document.head.appendChild(st);

    const bar = document.createElement('div');
    bar.id = 'p10-bar';
    bar.innerHTML = `
      <div class="p10-top">
        <span class="p10-scale" id="p10-scale">10⁰ m</span>
        <span class="p10-title" id="p10-title">Explorer &amp; Frigate</span>
        <span class="p10-sub" id="p10-sub">· Beside Earth</span>
        <div class="p10-acts">
          <button type="button" class="p10-btn play" id="p10-play">▶ Auto-Zoom</button>
          <button type="button" class="p10-btn fly" id="p10-fly">🚀 Fly Here</button>
          <button type="button" class="p10-btn done" id="p10-close" title="Close (Esc)">✕ Done</button>
        </div>
      </div>
      <p class="p10-cap" id="p10-cap"></p>
      <div class="p10-slider-wrap">
        <input type="range" id="p10-slider" min="0" max="1000" step="1" value="0" aria-label="Powers of Ten cosmic scale" />
        <div class="p10-ticks">
          <button type="button" class="p10-tick" data-p10="0">10⁰</button>
          <button type="button" class="p10-tick" data-p10="0.2">10⁸</button>
          <button type="button" class="p10-tick" data-p10="0.4">10¹²</button>
          <button type="button" class="p10-tick" data-p10="0.6">10¹⁴</button>
          <button type="button" class="p10-tick" data-p10="0.7">10¹⁵ Oort</button>
          <button type="button" class="p10-tick" data-p10="0.8">10¹⁷ Stars</button>
          <button type="button" class="p10-tick" data-p10="0.9">10²¹ Galaxy</button>
          <button type="button" class="p10-tick" data-p10="1.0">10²² M31</button>
        </div>
      </div>
    `;
    document.body.appendChild(bar);
    this._barEl = bar;
    this._scaleEl = bar.querySelector('#p10-scale');
    this._titleEl = bar.querySelector('#p10-title');
    this._subEl = bar.querySelector('#p10-sub');
    this._capEl = bar.querySelector('#p10-cap');
    this._sliderEl = bar.querySelector('#p10-slider');
    this._playBtn = bar.querySelector('#p10-play');
    this._flyBtn = bar.querySelector('#p10-fly');

    bar.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
    bar.addEventListener('wheel', (e) => { e.stopPropagation(); }, { passive: true });

    this._sliderEl.addEventListener('input', () => {
      this.playing = false;
      this._syncPlayBtn();
      this.setLevel(parseFloat(this._sliderEl.value) / 1000, false);
    });
    this._playBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setPlaying(!this.playing);
    });
    this._flyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close(true);
    });
    bar.querySelector('#p10-close').addEventListener('click', (e) => {
      e.stopPropagation();
      this.close(false);
    });
    bar.querySelectorAll('[data-p10]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.playing = false;
        this._syncPlayBtn();
        this.setLevel(parseFloat(btn.dataset.p10), false);
      });
    });

    if (!this._keysWired) {
      this._keysWired = true;
      window.addEventListener('keydown', (e) => {
        if (!this.active) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.close(false);
        } else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.setPlaying(!this.playing);
        }
      }, true);
    }
  },

  _syncPlayBtn() {
    if (!this._playBtn) return;
    this._playBtn.classList.toggle('on', this.playing);
    this._playBtn.textContent = this.playing ? '⏸ Pause' : (this.level >= 0.995 ? '↻ Replay' : '▶ Auto-Zoom');
  },

  setPlaying(on) {
    if (!this.active) return;
    this.playing = !!on;
    if (this.playing && this.targetLevel >= 0.99) {
      this.targetLevel = 0;
      this.level = 0;
      this._userAz = 0;
      this._userEl = 0;
    }
    this._syncPlayBtn();
    if (typeof audio !== 'undefined') audio?.tick?.();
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

  _makeLabelSprite(text, colorHex = '#dff6ff', sx = 5400, sy = 1100) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 96;
    const ctx = cv.getContext('2d');
    ctx.font = '700 30px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = Math.min(460, ctx.measureText(text).width + 44);
    const rx = (512 - tw) * 0.5;
    ctx.fillStyle = 'rgba(6, 14, 30, 0.72)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(rx, 20, tw, 56, 28) : ctx.fillRect(rx, 20, tw, 56);
    ctx.fill();
    ctx.strokeStyle = colorHex;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = colorHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 49);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(sx, sy, 1);
    sp.frustumCulled = false;
    sp.renderOrder = 14;
    return { sprite: sp, mat };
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

  _ensureCosmicScaleGroup() {
    if (this._cosmicScaleGroup) return this._cosmicScaleGroup;
    const sc = typeof scene !== 'undefined' ? scene : (typeof world !== 'undefined' && world?.scene ? world.scene : null);
    if (!sc) return null;

    let seed = 48151623;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    const root = new THREE.Group();
    root.name = 'p10-cosmic-scale';
    root.visible = false;
    const glowTex = this._makeGlowTex();

    // ----------------------------------------------------------------------
    // Layer 0: Deep Intergalactic Obsidian Void Dome + Faint Deep-Field Specks
    // Smoothly fades out Sol's bright in-galaxy nebula skybox above stop 7.2!
    // ----------------------------------------------------------------------
    const voidMat = new THREE.MeshBasicMaterial({
      color: 0x010206, side: THREE.BackSide, transparent: true, opacity: 0,
      depthWrite: false, depthTest: false, fog: false
    });
    const voidDome = new THREE.Mesh(new THREE.SphereGeometry(102000, 28, 18), voidMat);
    voidDome.visible = false;
    voidDome.frustumCulled = false;
    voidDome.renderOrder = 1;
    root.add(voidDome);

    const speckCount = 340;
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

    // ----------------------------------------------------------------------
    // Layer 1: Local Stellar Neighborhood (~280 nearby stars within 35 ly)
    // ----------------------------------------------------------------------
    const localGroup = new THREE.Group();
    const localCount = 280;
    const lPos = new Float32Array(localCount * 3);
    const lCol = new Float32Array(localCount * 3);
    const lSz = new Float32Array(localCount);
    const specPal = [
      new THREE.Color(0xa6d8ff), // A blue-white
      new THREE.Color(0xeef6ff), // F crisp white
      new THREE.Color(0xffecc2), // G golden Sol-like
      new THREE.Color(0xffc074), // K warm orange
      new THREE.Color(0xff8e64), // M red-orange dwarf
      new THREE.Color(0xff7458)  // M cool ruby dwarf
    ];
    const localSprites = [];
    const localLabels = [];

    // Crisp golden pinpoint Sol star at the center of the local stellar neighborhood (10^17 m)
    const solLocMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffe49c, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const solLocSp = new THREE.Sprite(solLocMat);
    solLocSp.position.set(0, 0, 0);
    solLocSp.scale.setScalar(1850);
    solLocSp.frustumCulled = false;
    solLocSp.renderOrder = 5;
    localGroup.add(solLocSp);
    localSprites.push({ mat: solLocMat, baseOp: 0.92 });
    const solLocLbl = this._makeLabelSprite('☀ SOL', '#ffd166', 3600, 720);
    solLocLbl.sprite.position.set(0, 1450, 0);
    localGroup.add(solLocLbl.sprite);
    localLabels.push(solLocLbl);

    for (let i = 0; i < localCount; i++) {
      if (i < _P10_NAMED_LOCAL_STARS.length) {
        const st = _P10_NAMED_LOCAL_STARS[i];
        lPos[i * 3] = st.pos[0]; lPos[i * 3 + 1] = st.pos[1]; lPos[i * 3 + 2] = st.pos[2];
        tmpC.setHex(st.col);
        lCol[i * 3] = tmpC.r * 1.25; lCol[i * 3 + 1] = tmpC.g * 1.25; lCol[i * 3 + 2] = tmpC.b * 1.25;
        lSz[i] = st.sz;
        const sm = new THREE.SpriteMaterial({
          map: glowTex, color: st.col, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false
        });
        const sp = new THREE.Sprite(sm);
        sp.position.set(st.pos[0], st.pos[1], st.pos[2]);
        sp.scale.setScalar(st.sz * 240);
        sp.frustumCulled = false;
        sp.renderOrder = 5;
        localGroup.add(sp);
        localSprites.push({ mat: sm, baseOp: 0.82 });
        if (st.label) {
          const hex = '#' + (st.col & 0xffffff).toString(16).padStart(6, '0');
          const lbl = this._makeLabelSprite(st.name, hex, 4600, 880);
          lbl.sprite.position.set(st.pos[0], st.pos[1] + st.sz * 155 + 520, st.pos[2]);
          localGroup.add(lbl.sprite);
          localLabels.push(lbl);
        }
      } else {
        // Uniform 3D spherical local bubble (7,000 -> 28,500 u ~ 3 -> 35 ly)
        const u = rnd() * 2 - 1;
        const th = rnd() * Math.PI * 2;
        const rad = 7400 + Math.pow(rnd(), 0.55) * 21500;
        const sr = Math.sqrt(Math.max(0, 1 - u * u)) * rad;
        lPos[i * 3] = Math.cos(th) * sr;
        lPos[i * 3 + 1] = u * rad * 0.72;
        lPos[i * 3 + 2] = Math.sin(th) * sr;
        const palIdx = Math.min(specPal.length - 1, Math.floor(Math.pow(rnd(), 0.65) * specPal.length));
        const br = 0.58 + Math.pow(rnd(), 1.8) * 0.65;
        tmpC.copy(specPal[palIdx]).multiplyScalar(br);
        lCol[i * 3] = tmpC.r; lCol[i * 3 + 1] = tmpC.g; lCol[i * 3 + 2] = tmpC.b;
        lSz[i] = 2.4 + Math.pow(rnd(), 2.2) * 4.4;
      }
    }
    const localGeo = new THREE.BufferGeometry();
    localGeo.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
    localGeo.setAttribute('color', new THREE.Float32BufferAttribute(lCol, 3));
    localGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(lSz, 1));
    const localMat = this._makeCosmicPointMat(24000, 1.8, 22.0);
    const localPts = new THREE.Points(localGeo, localMat);
    localPts.frustumCulled = false;
    localPts.renderOrder = 5;
    localGroup.add(localPts);
    root.add(localGroup);

    // ----------------------------------------------------------------------
    // Layer 2: 4-Arm Logarithmic Spiral Milky Way (~6,500 GPU particles)
    //          + Golden Central Bar + Cyan/Blue Arms + Pink H-II Knots
    //          + Crisp ☀ SOL (Orion Spur) Ring + Magellanic Clouds (LMC/SMC)
    // ----------------------------------------------------------------------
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
        // Glowing golden central galactic bar & elliptical bulge
        const t = Math.pow(rnd(), 1.75);
        const bx = (rnd() + rnd() - 1) * (4200 * (0.25 + 0.75 * t));
        const bz = (rnd() + rnd() - 1) * (1650 * (0.35 + 0.65 * t));
        x = bx * barCos - bz * barSin;
        z = bx * barSin + bz * barCos;
        y = (rnd() + rnd() - 1) * 1050 * (1 - t * 0.55);
        tmpC.copy(cCore).lerp(cGold, _v6Clamp(t * 1.15, 0, 1)).lerp(cWarm, Math.max(0, t - 0.55));
        const br = 0.68 + Math.pow(rnd(), 1.9) * 0.62;
        tmpC.multiplyScalar(br);
        s = 1.8 + Math.pow(rnd(), 2.2) * 3.4;
      } else if (i < 5700) {
        // 4 logarithmic spiral arms + Orion Spur local filament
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
        const br = 0.50 + Math.pow(rnd(), 1.9) * 0.75;
        tmpC.multiplyScalar(br);
        s = 1.45 + Math.pow(rnd(), 2.2) * 2.8;
      } else if (i < 6180) {
        // 480 rose-pink H-II star-forming nebular knots beaded along the 4 arms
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
        // Outer halo & globular clusters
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
    const mwMat = this._makeCosmicPointMat(28000, 1.35, 16.0);
    const mwPts = new THREE.Points(mwGeo, mwMat);
    mwPts.frustumCulled = false;
    mwPts.renderOrder = 5;
    mwDisc.add(mwPts);

    // Warm golden galactic core glow sprite
    const mwCoreMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffd584, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const mwCoreSprite = new THREE.Sprite(mwCoreMat);
    mwCoreSprite.scale.set(11200, 6800, 1);
    mwCoreSprite.frustumCulled = false;
    mwCoreSprite.renderOrder = 5;
    mwDisc.add(mwCoreSprite);

    // Crisp ☀ SOL (Orion Spur) marker ring & label at 26,670 ly out on Orion Spur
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
    const solLabel = this._makeLabelSprite('☀ SOL (ORION SPUR)', '#ffd166', 6200, 1120);
    solLabel.sprite.position.set(solLocalPos.x, 1550, solLocalPos.z);
    mwDisc.add(solRing, solDot, solLabel.sprite);

    const mwLabel = this._makeLabelSprite('MILKY WAY · 100,000 LY', '#7ee8ff', 6800, 1220);
    mwLabel.sprite.position.set(0, 6200, 0);
    mwGroup.add(mwLabel.sprite);

    // Magellanic Clouds (LMC & SMC) orbiting beneath the Milky Way's southern halo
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
    const magLabel = this._makeLabelSprite('LMC / SMC', '#a6d8ff', 4200, 780);
    magLabel.sprite.position.set(-7200, -7600, 4800);
    mwGroup.add(magPts, magLabel.sprite);
    root.add(mwGroup);

    // ----------------------------------------------------------------------
    // Layer 3: True-Scale Local Group — Andromeda M31 (1.45x Milky Way!) + M33
    // Framed obliquely across ~4.07x Milky Way diameters of obsidian void:
    //   • Milky Way (lower-left third, scaled 0.20x => radius 3,040 u, diam 6,080 u)
    //   • Andromeda M31 (upper-right third, radius 4,408 u = 1.45x MW, 24,723 u away!)
    //   • Triangulum M33 (upper-far-right beside M31, radius ~1,800 u)
    // ----------------------------------------------------------------------
    const th10 = _P10_OVERLOOK_THETA + 0.06;
    const cam10 = new THREE.Vector3(Math.cos(th10) * 17600, 17800, Math.sin(th10) * 17600);
    const f10 = cam10.clone().negate().normalize();
    const r10 = new THREE.Vector3().crossVectors(f10, new THREE.Vector3(0, 1, 0)).normalize();
    const u10 = new THREE.Vector3().crossVectors(r10, f10).normalize();
    const pMid = f10.clone().multiplyScalar(5000);
    const mwLgPos = pMid.clone().addScaledVector(r10, -11600).addScaledVector(u10, -3600).addScaledVector(f10, 1400);
    const m31Pos  = pMid.clone().addScaledVector(r10,  11600).addScaledVector(u10,  4600).addScaledVector(f10, -1000);
    const m33Pos  = m31Pos.clone().addScaledVector(r10, 5200).addScaledVector(u10, -2600).addScaledVector(f10, 1800);

    const lgGroup = new THREE.Group();
    const m31Tilt = new THREE.Group();
    m31Tilt.position.copy(m31Pos);
    m31Tilt.rotation.set(0.32, 0.28, -0.36);
    const m31Spin = new THREE.Group();
    m31Tilt.add(m31Spin);

    // True 1.45x Milky Way scale: MW at Stop 10 has R = 3,040 u -> M31 spans R = 4,408 u!
    const m31Count = 4200;
    const aPos = new Float32Array(m31Count * 3);
    const aCol = new Float32Array(m31Count * 3);
    const aSz = new Float32Array(m31Count);
    for (let i = 0; i < m31Count; i++) {
      let x = 0, y = 0, z = 0, s = 2.0;
      if (i < 1050) {
        // Warm luminous golden-cream elliptical Andromeda bulge
        const t = Math.pow(rnd(), 1.85);
        const r = t * 1480;
        const a = rnd() * Math.PI * 2;
        const u = rnd() * 2 - 1;
        const sr = Math.sqrt(Math.max(0, 1 - u * u)) * r;
        x = Math.cos(a) * sr * 1.28;
        z = Math.sin(a) * sr * 0.90;
        y = u * r * 0.42;
        tmpC.copy(cCore).lerp(cGold, _v6Clamp(t * 1.15, 0, 1)).multiplyScalar(0.74 + rnd() * 0.56);
        s = 1.95 + Math.pow(rnd(), 2.2) * 3.4;
      } else {
        // Two sweeping grand-design spiral arms extending to true 1.45x MW radius (4,408 u)
        const arm = i % 2;
        const t = Math.pow(rnd(), 0.78);
        const r = 680 + t * 3728;
        const twist = Math.log(1 + r / 600) * 3.10;
        const spread = (rnd() + rnd() - 1) * (0.20 + t * 0.28);
        const ang = arm * Math.PI + twist + spread;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        y = (rnd() + rnd() - 1) * 210 * (1 - t * 0.55);
        if (rnd() < 0.09 && t > 0.16) tmpC.copy(cHii).multiplyScalar(0.95);
        else tmpC.copy(cIce).lerp(cCyan, 0.34 + t * 0.46).lerp(cGold, (1 - t) * 0.36);
        tmpC.multiplyScalar(0.58 + Math.pow(rnd(), 1.8) * 0.72);
        s = 1.55 + Math.pow(rnd(), 2.2) * 2.9;
      }
      aPos[i * 3] = x; aPos[i * 3 + 1] = y; aPos[i * 3 + 2] = z;
      aCol[i * 3] = tmpC.r; aCol[i * 3 + 1] = tmpC.g; aCol[i * 3 + 2] = tmpC.b;
      aSz[i] = s;
    }
    const m31Geo = new THREE.BufferGeometry();
    m31Geo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
    m31Geo.setAttribute('color', new THREE.Float32BufferAttribute(aCol, 3));
    m31Geo.setAttribute('aSize', new THREE.Float32BufferAttribute(aSz, 1));
    const m31Mat = this._makeCosmicPointMat(34000, 1.45, 16.5);
    const m31Pts = new THREE.Points(m31Geo, m31Mat);
    m31Pts.frustumCulled = false;
    m31Pts.renderOrder = 5;
    m31Spin.add(m31Pts);

    const m31CoreMat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffe4aa, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const m31Core = new THREE.Sprite(m31CoreMat);
    m31Core.scale.set(3600, 2400, 1);
    m31Core.frustumCulled = false;
    m31Core.renderOrder = 5;
    // Companion dwarfs M32 & M110 beside Andromeda
    const m32Mat = new THREE.SpriteMaterial({
      map: glowTex, color: 0xffebc2, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    const m32 = new THREE.Sprite(m32Mat);
    m32.position.set(1450, 720, 1550);
    m32.scale.setScalar(1150);
    m32.renderOrder = 5;
    const m110 = new THREE.Sprite(m32Mat);
    m110.position.set(-2400, -1050, -1900);
    m110.scale.setScalar(1600);
    m110.renderOrder = 5;
    m31Spin.add(m31Core, m32, m110);
    lgGroup.add(m31Tilt);

    // Triangulum Galaxy (M33 — ~60,000 ly diameter, ~0.60x Milky Way)
    const m33Grp = new THREE.Group();
    m33Grp.position.copy(m33Pos);
    m33Grp.rotation.set(0.32, -0.40, 0.18);
    const m33Count = 680;
    const tPos = new Float32Array(m33Count * 3);
    const tCol = new Float32Array(m33Count * 3);
    const tSz = new Float32Array(m33Count);
    for (let i = 0; i < m33Count; i++) {
      const arm = i % 2;
      const t = Math.pow(rnd(), 0.80);
      const r = 180 + t * 1640;
      const ang = arm * Math.PI + Math.log(1 + r / 340) * 2.25 + (rnd() - 0.5) * 0.42;
      tPos[i * 3] = Math.cos(ang) * r;
      tPos[i * 3 + 1] = (rnd() - 0.5) * 130;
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
    const m33Mat = this._makeCosmicPointMat(32000, 1.35, 14.0);
    const m33Pts = new THREE.Points(m33Geo, m33Mat);
    m33Pts.frustumCulled = false;
    m33Pts.renderOrder = 5;
    m33Grp.add(m33Pts);
    lgGroup.add(m33Grp);

    // Subtle intergalactic distance span line & clear "2.54 Million ly" caption between MW and M31
    const spanDir = m31Pos.clone().sub(mwLgPos).normalize();
    const spanStart = mwLgPos.clone().addScaledVector(spanDir, 3900);
    const spanEnd = m31Pos.clone().addScaledVector(spanDir, -5300);
    const spanPts = [];
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      spanPts.push(new THREE.Vector3().lerpVectors(spanStart, spanEnd, i / segs));
    }
    const spanGeo = new THREE.BufferGeometry().setFromPoints(spanPts);
    const spanMat = new THREE.PointsMaterial({
      color: 0x8ad8ff, size: 360, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: false
    });
    const spanLine = new THREE.Points(spanGeo, spanMat);
    spanLine.frustumCulled = false;
    spanLine.renderOrder = 5;
    lgGroup.add(spanLine);

    const distMid = spanStart.clone().lerp(spanEnd, 0.5).addScaledVector(u10, 1300);
    const distLabel = this._makeLabelSprite('← 2.54 Million ly →', '#9ef0ff', 7200, 1260);
    distLabel.sprite.position.copy(distMid);
    const m31Label = this._makeLabelSprite('ANDROMEDA · M31 (152k LY)', '#ffe2a4', 8600, 1380);
    m31Label.sprite.position.copy(m31Pos).addScaledVector(u10, 3900);
    const m33Label = this._makeLabelSprite('TRIANGULUM · M33', '#9ae4ff', 5800, 1020);
    m33Label.sprite.position.copy(m33Pos).addScaledVector(u10, -2300);
    lgGroup.add(distLabel.sprite, m31Label.sprite, m33Label.sprite);
    root.add(lgGroup);

    sc.add(root);
    this._cosmicScaleGroup = root;
    this._cosmicLayers = {
      voidDome, voidMat, voidSpecks, speckMat,
      localGroup, localMat, localSprites, localLabels,
      mwGroup, mwDisc, mwMat, mwCoreMat, solRingMat, solDotMat, solLabel, mwLabel, solLocalPos,
      mwLgPos, u10,
      magMat, magLabel,
      lgGroup, m31Spin, m31Mat, m31CoreMat, m32Mat, m33Grp, m33Mat, spanMat, distLabel, m31Label, m33Label
    };
    return root;
  },

  _installFlareSuppressHook() {
    if (this._flareHooked || typeof composer === 'undefined' || !composer || typeof composer.render !== 'function') return;
    this._flareHooked = true;
    const orig = composer.render;
    composer.render = function p10FlareSuppressRender(scn, cam) {
      if (PowersOfTen.active) {
        const stopF = (PowersOfTen.level || 0) * 10;
        if (stopF >= 7.2 || (PowersOfTen.level || 0) >= 7.2) {
          this.flare = 0;
          this.sunVis = 0;
          if (typeof this.setSunBlocked === 'function') this.setSunBlocked(1.0);
          else this.sunBlocked = 1.0;
        }
      }
      return orig.call(this, scn, cam);
    };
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

  _disposeCosmicScaleGroup() {
    const grp = this._cosmicScaleGroup;
    if (!grp) return;
    const sharedGlow = this._glowTex;
    grp.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m) continue;
        if (m.map && m.map !== sharedGlow && typeof m.map.dispose === 'function') {
          m.map.dispose();
        }
        if (typeof m.dispose === 'function') m.dispose();
      }
    });
    if (grp.parent) grp.parent.remove(grp);
    if (sharedGlow && typeof sharedGlow.dispose === 'function') sharedGlow.dispose();
    this._glowTex = null;
    this._cosmicScaleGroup = null;
    this._cosmicLayers = null;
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
      if (w.bodies) w.bodies.forEach((rec) => { if (rec && rec.group) stash(rec.group); });
      if (Array.isArray(w.orbitRings)) w.orbitRings.forEach((r) => stash(r));
      if (Array.isArray(w.moonOrbitRings)) w.moonOrbitRings.forEach((r) => stash(r));
      if (Array.isArray(w.neighborSystems)) w.neighborSystems.forEach((n) => { if (n && n.group) stash(n.group); });
      if (typeof signatures !== 'undefined' && signatures) {
        stash(signatures.group);
        stash(signatures.pulseGroup);
      }
      if (typeof orbitalStation !== 'undefined' && orbitalStation?.root) stash(orbitalStation.root);
      if (typeof G !== 'undefined' && Array.isArray(G.bases)) G.bases.forEach((b) => { if (b && b.root) stash(b.root); });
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

  _smoothstep(e0, e1, x) {
    const t = _v6Clamp((x - e0) / Math.max(1e-5, e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  },

  _getContinuousExp(lvl) {
    const stopF = _v6Clamp(lvl * (POWERS_OF_TEN_STOPS.length - 1), 0, POWERS_OF_TEN_STOPS.length - 1);
    const i0 = Math.floor(stopF);
    const i1 = Math.min(POWERS_OF_TEN_STOPS.length - 1, i0 + 1);
    const frac = stopF - i0;
    return _v6Lerp(POWERS_OF_TEN_STOPS[i0].exp, POWERS_OF_TEN_STOPS[i1].exp, frac);
  },

  _updateCosmicScale(lvl, dt) {
    const stopF = _v6Clamp(lvl * 10, 0, 10);
    // Hide player ship cleanly at all cosmic scales >= 10^8 m (Stop 2+), restore at Astronaut/LEO!
    const shipAlpha = stopF < 1.55 ? 1 : stopF >= 1.85 ? 0 : 1 - (stopF - 1.55) / 0.30;
    this._setCosmicShipAlpha(shipAlpha);

    const expF = this._getContinuousExp(lvl);
    // Clean intergalactic transition: hide Sol clutter above stop 7.2, restore cleanly below 7.05 (Stop 7 Oort)!
    if (stopF >= 7.2) {
      this._setSolObjectsHidden(true);
    } else if (stopF <= 7.05) {
      this._setSolObjectsHidden(false);
    }

    // Smoothly fade Sol's in-galaxy nebula skybox down to deep intergalactic obsidian void black (0x010206)
    const voidFade = this._smoothstep(7.2, 8.5, stopF);
    const w = typeof world !== 'undefined' ? world : null;
    const sc = typeof scene !== 'undefined' ? scene : w?.scene || null;
    const sk = this._savedSky;
    if (sk) {
      if (voidFade <= 0.004) {
        this._restoreSavedSky();
      } else {
        if (sc?.background?.isColor && sk.bg) {
          sc.background.copy(sk.bg).lerp(this._voidBgCol, voidFade);
        }
        if (sc?.fog?.color?.isColor && sk.fogCol) {
          sc.fog.color.copy(sk.fogCol).lerp(this._voidBgCol, voidFade);
        }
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

    const grp = this._cosmicScaleGroup;
    const L = this._cosmicLayers;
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
    L.speckMat.uniforms.uOpacity.value = voidFade * 0.48;

    if (expF < 15.2 && voidFade <= 0.004) {
      grp.visible = false;
      return;
    }
    grp.visible = true;

    // Layer 1: Local Stellar Neighborhood (fades in 10^15.5..10^16.8 m, fades out 10^18.2..10^19.4 m)
    const locIn = this._smoothstep(15.5, 16.8, expF);
    const locOut = 1 - this._smoothstep(18.2, 19.4, expF);
    const locOp = locIn * locOut;
    L.localGroup.visible = locOp > 0.005;
    if (L.localGroup.visible) {
      const locScale = _v6Lerp(1.22, 0.34, this._smoothstep(16.0, 19.2, expF));
      L.localGroup.scale.setScalar(locScale);
      L.localMat.uniforms.uOpacity.value = locOp;
      for (let i = 0; i < L.localSprites.length; i++) {
        L.localSprites[i].mat.opacity = locOp * L.localSprites[i].baseOp;
      }
      const lblOp = locOp * this._smoothstep(16.2, 17.0, expF);
      for (let i = 0; i < L.localLabels.length; i++) {
        L.localLabels[i].mat.opacity = lblOp * 0.92;
      }
    }

    // Layer 2: 4-Arm Logarithmic Spiral Milky Way (fades in 10^18.0..10^19.4 m -> full at 10^19..10^21 m -> contracts to 0.20x at 10^22 m)
    const mwIn = this._smoothstep(18.0, 19.4, expF);
    L.mwGroup.visible = mwIn > 0.005;
    if (L.mwGroup.visible) {
      const uMw = this._smoothstep(18.5, 21.0, expF);
      const uLg = this._smoothstep(21.05, 22.0, expF);
      const baseScale = _v6Lerp(1.55, 1.0, uMw);
      const finalScale = _v6Lerp(baseScale, 0.20, uLg);
      L.mwGroup.scale.setScalar(finalScale);

      // Anchor Sol at (0,0,0) as Milky Way blooms around it, center galaxy at 10^21 m, then glide cleanly to lower-left third at 10^22 m
      const solShift = 1 - uMw;
      const sx = -L.solLocalPos.x * finalScale * solShift;
      const sz = -L.solLocalPos.z * finalScale * solShift;
      L.mwGroup.position.set(
        _v6Lerp(sx, L.mwLgPos.x, uLg),
        _v6Lerp(0, L.mwLgPos.y, uLg),
        _v6Lerp(sz, L.mwLgPos.z, uLg)
      );
      L.mwDisc.rotation.y += dt * 0.024;
      L.mwMat.uniforms.uOpacity.value = mwIn;
      L.mwCoreMat.opacity = mwIn * 0.62;

      const solRingOp = mwIn * (1 - uLg * 0.95);
      L.solRingMat.opacity = solRingOp * 0.92;
      L.solDotMat.opacity = solRingOp * 0.95;
      L.solLabel.mat.opacity = solRingOp * 0.94;
      const invS = 1 / Math.max(0.18, finalScale);
      const mwLblW = _v6Lerp(6400, 7400, uLg);
      const mwLblH = _v6Lerp(1140, 1260, uLg);
      L.mwLabel.sprite.scale.set(mwLblW * invS, mwLblH * invS, 1);
      L.mwLabel.sprite.position.set(
        _v6Lerp(0, L.u10.x * 3200 * invS, uLg),
        _v6Lerp(4600 * invS, L.u10.y * 3200 * invS, uLg),
        _v6Lerp(0, L.u10.z * 3200 * invS, uLg)
      );
      L.mwLabel.mat.opacity = this._smoothstep(20.4, 21.2, expF) * 0.94;

      // Magellanic Clouds (LMC / SMC) appear at 10^21.1..10^22 m
      const magOp = this._smoothstep(21.1, 21.75, expF);
      L.magMat.uniforms.uOpacity.value = magOp;
      L.magLabel.sprite.scale.set(3600 * invS, 680 * invS, 1);
      L.magLabel.mat.opacity = magOp * 0.82;
    }

    // Layer 3: True-Scale Local Group — Majestic Andromeda M31 (1.45x MW!) + Triangulum M33 (10^21.15..10^22 m)
    const m31Op = this._smoothstep(21.15, 21.85, expF);
    L.lgGroup.visible = m31Op > 0.005;
    if (L.lgGroup.visible) {
      L.m31Spin.rotation.y += dt * 0.018;
      L.m33Grp.rotation.y -= dt * 0.022;
      L.m31Mat.uniforms.uOpacity.value = m31Op;
      L.m31CoreMat.opacity = m31Op * 0.68;
      L.m32Mat.opacity = m31Op * 0.56;
      L.m33Mat.uniforms.uOpacity.value = m31Op * 0.95;
      L.spanMat.opacity = m31Op * 0.34;
      L.distLabel.mat.opacity = m31Op * 0.94;
      L.m31Label.mat.opacity = m31Op * 0.96;
      L.m33Label.mat.opacity = m31Op * 0.88;
    }

    if (expF >= 21.8 && !this._recordedM31) {
      this._recordedM31 = true;
      try {
        window.CosmicJournal?.record?.({
          kind: 'milestone',
          id: 'powers10',
          title: 'Powers of Ten · 10⁰ to 10²² m',
          subtitle: 'Zoomed continuously from Earth to the Milky Way & Andromeda M31',
          worldId: 'earth'
        });
      } catch {}
    }
  },

  open(initialLevel = 0) {
    if (typeof hideBanner === 'function') hideBanner();
    if (this.active) {
      if (typeof initialLevel === 'number') this.setLevel(initialLevel, false);
      return;
    }
    this._ensureUI();

    if (typeof window !== 'undefined' && window.CameraDirector && window.CameraDirector.busy) {
      window.CameraDirector.release({ reason: 'powers10' });
    }
    if (typeof InterstellarJump !== 'undefined' && InterstellarJump.active) {
      InterstellarJump.cancel();
    }
    if (typeof G !== 'undefined' && G.state !== 'run' && typeof startVoyage === 'function') {
      startVoyage(G.diff || 'medium');
    }
    if (typeof G !== 'undefined' && G.phase === 'surface' && typeof leaveSurfaceToSpace === 'function') {
      leaveSurfaceToSpace(true);
    }
    if (typeof launchSim !== 'undefined' && launchSim?.active) launchSim.exit(true);
    if (typeof G !== 'undefined' && G.phase === 'stargaze' && typeof StargazeMode !== 'undefined') {
      StargazeMode.exit?.();
    }
    if (typeof G !== 'undefined' && G.starChartOpen && typeof toggleStarChart === 'function') {
      toggleStarChart(false);
    }
    if (typeof warpDrive !== 'undefined' && warpDrive?.active) warpDrive.cancel();
    if (typeof orbitPilot !== 'undefined' && orbitPilot?.active) orbitPilot.stop();
    if (typeof clearAutopilot === 'function') clearAutopilot();
    if (typeof clearTapFly === 'function') clearTapFly();
    if (typeof orbitalStation !== 'undefined' && orbitalStation?.inspectMode) orbitalStation.exitFlyby?.(true);

    const g = typeof G !== 'undefined' ? G : null;
    const w = typeof world !== 'undefined' ? world : null;
    const gx = typeof galaxyExplorer !== 'undefined' ? galaxyExplorer : null;

    this._saved = {
      pos: g ? g.pos.clone() : new THREE.Vector3(64, 0, -48),
      heading: g ? g.heading : 0,
      alt: g ? g.alt : 0,
      camAz: g ? g.camAz : 0,
      camEl: g ? g.camEl : 0.22,
      camDist: g ? g.camDist : 5.4,
      fovTarget: g ? g.fovTarget : 50,
      camMode: typeof V5Flight !== 'undefined' ? V5Flight.camMode : null,
      orbitsOn: w ? w.orbitsEnabled : true,
      wasGalaxy: !!(gx && gx.active),
      galaxyView: gx ? gx.view : 'milkyway',
      galaxySubId: gx ? gx.subId : null
    };

    if (typeof V5Flight !== 'undefined' && V5Flight.camMode === 'cockpit') {
      V5Flight.camMode = 'chase';
      if (typeof CockpitRide !== 'undefined' && CockpitRide?.rig?.hide) CockpitRide.rig.hide();
    }
    if (w && typeof w.setOrbitsEnabled === 'function') {
      w.setOrbitsEnabled(true);
    }
    // Always stay in ONE seamless continuous main-scene zoom (zero hard-cut to Galaxy Explorer!)
    if (gx && gx.active) {
      gx.exit(true);
      if (g) { g.phase = 'roam'; g.phaseT = 0; }
    }

    const startLvl = _v6Clamp(Number(initialLevel) || 0, 0, 1);
    if (typeof hideBanner === 'function') hideBanner();
    this.active = true;
    this.playing = false;
    this.level = startLvl;
    this.targetLevel = startLvl;
    this._sceneMode = 'sol';
    this._recordedM31 = false;
    this._userAz = 0;
    this._userEl = 0;
    this._lastSetAz = null;
    this._lastSetEl = null;
    this._lastStopUi = -1;
    this._lastExpUi = '';
    this._lastSliderInt = -1;
    this._lastT = -1;

    this._saveSkyOnce();
    this._installFlareSuppressHook();
    this._ensureCosmicScaleGroup();

    document.body.classList.add('p10-active');
    if (this._barEl) this._barEl.classList.add('on');
    this._syncPlayBtn();
    this._syncHud();

    if (g) {
      g.camReady = false;
      this._applySolPose(this.level, 0.016, true);
    }
    this._updateCosmicScale(this.level, 0.016);

    if (typeof audio !== 'undefined') {
      audio?.unlock?.();
      audio?.tone?.(330, { type: 'sine', dur: 0.28, vol: 0.08, slide: 494, echo: true });
    }
  },

  exit(keepCurrent = false) {
    return this.close(keepCurrent);
  },

  close(keepCurrent = false) {
    if (!this.active) {
      this._setSolObjectsHidden(false);
      this._restoreSavedSky();
      this._savedSky = null;
      this._disposeCosmicScaleGroup();
      return;
    }
    const exitStop = this.stopIndex;
    this.active = false;
    this.playing = false;
    this._lastSetAz = null;
    this._lastSetEl = null;

    // Zero GPU leaks: restore Sol objects, skybox/void, ship visibility, and dispose _cosmicScaleGroup cleanly!
    this._setSolObjectsHidden(false);
    this._restoreSavedSky();
    this._savedSky = null;
    this._disposeCosmicScaleGroup();
    this._setCosmicShipAlpha(1);

    document.body.classList.remove('p10-active');
    if (this._barEl) this._barEl.classList.remove('on');

    const g = typeof G !== 'undefined' ? G : null;
    const w = typeof world !== 'undefined' ? world : null;
    const gx = typeof galaxyExplorer !== 'undefined' ? galaxyExplorer : null;
    const saved = this._saved;

    if (saved && w && typeof w.setOrbitsEnabled === 'function') {
      w.setOrbitsEnabled(saved.orbitsOn !== false);
    }
    if (saved && saved.camMode && typeof V5Flight !== 'undefined') {
      V5Flight.camMode = saved.camMode;
    }

    if (keepCurrent) {
      // Explicit "Fly Here / Explore Here" click: launch Milky Way / Andromeda explorer if at Stops 9-10, else fly freely in Sol!
      if (exitStop >= 9 && gx) {
        if (exitStop === 9) gx.open('milkyway');
        else gx.open('wonders', 'andromeda');
      } else if (g) {
        if (gx && gx.active) gx.exit(false);
        const rNow = g.pos.length();
        const maxR = (typeof WORLD_EDGE !== 'undefined' ? WORLD_EDGE : 26000) - 250;
        if (rNow > maxR) g.pos.multiplyScalar(maxR / rNow);
        g.alt = g.pos.y;
        g.speed = 0;
        g.yawVel = 0;
        if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
          V5Flight.vel3.set(0, 0, 0);
          V5Flight.climbRate = 0;
        }
        g.camDist = _v6Clamp(g.camDist, 4.2, 12.0);
        g.fovTarget = 50;
        if (typeof updateControlVisibility === 'function') updateControlVisibility();
        const st = POWERS_OF_TEN_STOPS[exitStop];
        if (typeof showBanner === 'function' && st) {
          showBanner(`<b>Powers of Ten · ${_v6Esc(st.expStr)}</b> · Now flying freely at ${_v6Esc(st.title)}!`, 3.6);
        }
      }
      if (typeof audio !== 'undefined') audio?.tone?.(520, { type: 'sine', dur: 0.2, vol: 0.08, slide: 740 });
    } else {
      if (gx && gx.active && !(saved && saved.wasGalaxy)) {
        gx.exit(false);
      }
      if (saved && g) {
        g.pos.copy(saved.pos);
        g.alt = saved.alt;
        g.heading = saved.heading;
        g.speed = 0;
        g.yawVel = 0;
        g.camAz = saved.camAz;
        g.camEl = saved.camEl;
        g.camDist = saved.camDist;
        g.fovTarget = saved.fovTarget || 50;
        g.camReady = false;
        if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
          V5Flight.vel3.set(0, 0, 0);
          V5Flight.climbRate = 0;
        }
        if (typeof ship !== 'undefined' && ship?.root) {
          ship.root.position.copy(g.pos);
          ship.root.rotation.set(0, g.heading, 0);
        }
      }
      if (saved && saved.wasGalaxy && gx) {
        gx.open(saved.galaxyView || 'milkyway', saved.galaxySubId || null);
      } else if (typeof updateControlVisibility === 'function') {
        updateControlVisibility();
      }
      if (typeof audio !== 'undefined') audio?.tick?.();
    }
    this._saved = null;
  },

  toggle() {
    if (this.active) this.close(false);
    else this.open(0);
  },

  setLevel(t01, snap = false) {
    this.targetLevel = _v6Clamp(Number(t01) || 0, 0, 1);
    if (snap) this.level = this.targetLevel;
    this._syncHud();
  },

  // Computes exact live 3D framing for any Sol stop k in [0..8] into (outPos, outLook), returns { camDist, elBias }
  _evalSolStop(k, w, outPos, outLook) {
    const earthRec = w?.bodies?.get?.('earth');
    const rE = earthRec?.radius || 12.07;
    if (w?.getBodyWorldPos) w.getBodyWorldPos('earth', this._vEarth);
    else this._vEarth.set(814, 0, 0);

    // Direction anchored cleanly to Earth's live orbital station (ISS) when present
    if (typeof orbitalStation !== 'undefined' && orbitalStation?.worldPos && orbitalStation.worldPos.lengthSq() > 1) {
      this._vSt.copy(orbitalStation.worldPos);
      this._vDir.subVectors(this._vSt, this._vEarth);
      if (this._vDir.lengthSq() < 1e-4) this._vDir.set(1, 0.15, 0);
      this._vDir.normalize();
    } else {
      this._vDir.copy(this._vEarth).normalize();
      this._vSt.copy(this._vEarth).addScaledVector(this._vDir, rE + 4.8);
      this._vSt.y += 2.4;
    }

    if (k === 0) {
      // 10^0 m: Close-up on Frigate gleaming beside sunlit Earth
      outPos.copy(this._vEarth).addScaledVector(this._vDir, rE + 6.2);
      outPos.y += 1.8;
      outLook.copy(this._vEarth);
      return { camDist: 2.6, elBias: 0.08 };
    }
    if (k === 1) {
      // 10^5 m: Low Earth Orbit & ISS
      outPos.copy(this._vSt).addScaledVector(this._vDir, 5.8);
      outPos.y += 2.2;
      outLook.copy(this._vEarth).lerp(this._vSt, 0.35);
      return { camDist: 7.4, elBias: 0.12 };
    }
    if (k === 2) {
      // 10^8 m: Earth & The Moon (384,000 km) — sunward oblique flank looking OUTWARD away from the Sun
      // so Earth + the Moon's entire orbit fill the frame cleanly with ZERO Sun photobombing!
      if (w?.getBodyWorldPos) w.getBodyWorldPos('moon', this._vMoon);
      else this._vMoon.copy(this._vEarth).add(this._vPerp.set(63, 0, 0));
      this._vMid.copy(this._vEarth).lerp(this._vMoon, 0.32);
      const ex = this._vEarth.x, ez = this._vEarth.z;
      const elen = Math.hypot(ex, ez) || 1;
      const rx = ex / elen, rz = ez / elen;
      const tx = -rz, tz = rx;
      // Camera on sunward oblique side (-rx, +tx) looking outward (+rx, -tx) -> Sun is ~147 deg behind camera!
      const sx = -rx * 0.84 + tx * 0.54;
      const sz = -rz * 0.84 + tz * 0.54;
      outPos.set(this._vMid.x + sx * 132, this._vMid.y + 52, this._vMid.z + sz * 132);
      outLook.copy(this._vMid);
      return { camDist: 14.5, elBias: 0.03 };
    }

    // Stops 3..10: Continuous logarithmic spiral rising smoothly from Inner Planets -> Oort -> Local Stars -> Milky Way -> Local Group M31
    const rail = _P10_SOL_RAIL[_v6Clamp(k, 3, 10)];
    const earthTheta = Math.atan2(this._vEarth.z, this._vEarth.x);
    const dTheta = _v6ShortestAngle(earthTheta, _P10_OVERLOOK_THETA);
    const th = earthTheta + dTheta * rail.azFrac + (rail.thOff || 0);
    outPos.set(Math.cos(th) * rail.r, rail.y, Math.sin(th) * rail.r);
    outLook.set(0, 0, 0);
    return { camDist: rail.camDist, elBias: rail.elBias };
  },

  _applySolPose(lvl, dt, snap) {
    const g = typeof G !== 'undefined' ? G : null;
    const w = typeof world !== 'undefined' ? world : null;
    if (!g || !w) return;

    // Preserve any subtle user drag-orbit while paused; recenter smoothly when scrubbing or playing
    if (!snap && this._lastSetAz !== null && this._lastSetEl !== null) {
      const dAz = _v6ShortestAngle(this._lastSetAz, g.camAz);
      const dEl = g.camEl - this._lastSetEl;
      if (Math.abs(dAz) > 1e-4) this._userAz += dAz;
      if (Math.abs(dEl) > 1e-4) this._userEl = _v6Clamp(this._userEl + dEl, -0.9, 0.9);
    }
    const moving = this.playing || Math.abs(this.level - this.targetLevel) > 0.0008;
    if (moving || snap) {
      this._userAz = snap ? 0 : _v6Damp(this._userAz, 0, 5.5, dt);
      this._userEl = snap ? 0 : _v6Damp(this._userEl, 0, 5.5, dt);
    }

    // Continuous smooth mapping across ALL 11 stops (0..10: 10^0 m Frigate -> 10^22 m Andromeda M31)
    const stopF = _v6Clamp(lvl * 10, 0, 10);
    const i0 = Math.min(9, Math.floor(stopF));
    const i1 = Math.min(10, i0 + 1);
    const frac = stopF - i0;
    const smooth = frac * frac * (3 - 2 * frac);

    const m0 = this._evalSolStop(i0, w, this._vPosA, this._vLookA);
    const m1 = this._evalSolStop(i1, w, this._vPosB, this._vLookB);

    if (i0 >= 3 && i1 <= 10) {
      // True logarithmic polar interpolation across Sol -> Oort -> Local Stars -> Milky Way -> Local Group!
      const r0 = Math.max(1, Math.hypot(this._vPosA.x, this._vPosA.z));
      const r1 = Math.max(1, Math.hypot(this._vPosB.x, this._vPosB.z));
      const th0 = Math.atan2(this._vPosA.z, this._vPosA.x);
      const th1 = Math.atan2(this._vPosB.z, this._vPosB.x);
      const r = Math.exp(_v6Lerp(Math.log(r0), Math.log(r1), smooth));
      const y = Math.exp(_v6Lerp(Math.log(Math.max(1, this._vPosA.y)), Math.log(Math.max(1, this._vPosB.y)), smooth));
      const th = _v6LerpAngle(th0, th1, smooth);
      this._vOutPos.set(Math.cos(th) * r, y, Math.sin(th) * r);
    } else if (i0 < 2 && i1 <= 2) {
      // Earth-anchored logarithmic radial pull-out (Frigate -> ISS -> Earth & Moon)
      const dA = this._vPosA.distanceTo(this._vEarth);
      const dB = this._vPosB.distanceTo(this._vEarth);
      this._vPosA.sub(this._vEarth).normalize();
      this._vPosB.sub(this._vEarth).normalize();
      this._vDir.copy(this._vPosA).lerp(this._vPosB, smooth);
      if (this._vDir.lengthSq() < 1e-4) this._vDir.set(0, 1, 0);
      else this._vDir.normalize();
      const rad = Math.exp(_v6Lerp(Math.log(Math.max(1, dA)), Math.log(Math.max(1, dB)), smooth));
      this._vOutPos.copy(this._vEarth).addScaledVector(this._vDir, rad);
    } else {
      // Stop 2 -> Stop 3: clean lift upward from Earth-Moon into Inner Rocky Planets vista
      this._vOutPos.lerpVectors(this._vPosA, this._vPosB, smooth);
    }

    this._vOutLook.lerpVectors(this._vLookA, this._vLookB, smooth);
    const camDist = Math.exp(_v6Lerp(Math.log(Math.max(1, m0.camDist)), Math.log(Math.max(1, m1.camDist)), smooth));
    const elBias = _v6Lerp(m0.elBias, m1.elBias, smooth);

    // Clamp cleanly inside interstellar sandbox boundary
    const rNow = this._vOutPos.length();
    const maxR = (typeof WORLD_EDGE !== 'undefined' ? WORLD_EDGE : 26000) - 200;
    if (rNow > maxR) this._vOutPos.multiplyScalar(maxR / rNow);

    g.pos.copy(this._vOutPos);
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

    // Compute camera behind ship along (pos - lookAt) so camera looks past frigate right onto the target
    this._vDir.subVectors(this._vOutPos, this._vOutLook);
    const hDist = Math.max(0.001, Math.hypot(this._vDir.x, this._vDir.z));
    const baseAz = Math.atan2(this._vDir.x, this._vDir.z);
    const baseEl = _v6Clamp(Math.atan2(this._vDir.y, hDist) + elBias, -1.12, 1.12);

    g.heading = baseAz + Math.PI;
    g.camAz = baseAz + this._userAz;
    g.camEl = _v6Clamp(baseEl + this._userEl, -1.14, 1.14);
    g.camDist = camDist;
    g.fovTarget = 50;
    this._lastSetAz = g.camAz;
    this._lastSetEl = g.camEl;

    if (typeof ship !== 'undefined' && ship?.root) {
      ship.root.position.copy(g.pos);
      ship.root.rotation.set(0, g.heading, 0);
    }
  },

  _syncHud() {
    if (!this._barEl) return;
    const stopF = _v6Clamp(this.level * (POWERS_OF_TEN_STOPS.length - 1), 0, POWERS_OF_TEN_STOPS.length - 1);
    const nearest = Math.round(stopF);
    const i0 = Math.floor(stopF);
    const i1 = Math.min(POWERS_OF_TEN_STOPS.length - 1, i0 + 1);
    const frac = stopF - i0;
    const expNow = Math.round(_v6Lerp(POWERS_OF_TEN_STOPS[i0].exp, POWERS_OF_TEN_STOPS[i1].exp, frac));
    const expTxt = `10${_v6Sup(expNow)} m`;

    this.stopIndex = nearest;
    if (this._lastExpUi !== expTxt) {
      this._lastExpUi = expTxt;
      if (this._scaleEl) this._scaleEl.textContent = expTxt;
    }
    if (this._lastStopUi !== nearest) {
      this._lastStopUi = nearest;
      const st = POWERS_OF_TEN_STOPS[nearest];
      if (this._titleEl) this._titleEl.textContent = st.title;
      if (this._subEl) this._subEl.textContent = `· ${st.sub}`;
      if (this._capEl) this._capEl.textContent = st.caption;
      if (this._flyBtn) {
        this._flyBtn.textContent = nearest <= 8 ? '🚀 Fly Here' : '✦ Explore Here';
      }
      this._barEl.querySelectorAll('.p10-tick').forEach(btn => {
        const v = parseFloat(btn.dataset.p10);
        btn.classList.toggle('on', Math.abs(v - nearest / 10) < 0.055);
      });
    }
    const sliderInt = Math.round(this.targetLevel * 1000);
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
    if (this.playing) {
      this.targetLevel = Math.min(1, this.targetLevel + stepDt * 0.042);
      if (this.targetLevel >= 1) {
        this.playing = false;
        this._syncPlayBtn();
      }
    }

    this.level = _v6Damp(this.level, this.targetLevel, 7.5, stepDt);
    if (Math.abs(this.level - this.targetLevel) < 0.00025) this.level = this.targetLevel;

    // Seamless continuous 10^0 -> 10^22 m zoom inside the main 3D scene (zero hard-cuts!)
    this._applySolPose(this.level, stepDt, false);
    this._updateCosmicScale(this.level, stepDt);
    this._syncHud();
  }
};
