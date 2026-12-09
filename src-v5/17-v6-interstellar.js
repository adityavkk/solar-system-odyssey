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

  jumpToNeighbor(neighborId) {
    const resolved = this._resolveNeighbor(neighborId);
    if (!resolved || this.active) return false;

    this._ensureUI();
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

    if (this._promptEl) this._promptEl.classList.remove('show');
    this._shownId = null;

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

    if (this._promptEl) this._promptEl.classList.remove('show');
    this._shownId = null;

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
    if (this._shownId !== null) {
      this._shownId = null;
      if (this._promptEl) this._promptEl.classList.remove('show');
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
    exp: 8, expStr: '10⁸ m', title: 'Earth & The Moon', sub: '384,000 km',
    caption: 'Earth and the Moon — 384,000 km apart, wide enough to line up every other planet side by side.',
    mode: 'sol'
  },
  {
    exp: 11, expStr: '10¹¹ m', title: 'Inner Rocky Planets', sub: '1 AU',
    caption: 'The blazing Sun circled by Mercury, Venus, Earth, and Mars — our four compact rocky inner worlds.',
    mode: 'sol'
  },
  {
    exp: 12, expStr: '10¹² m', title: 'Main Asteroid Belt', sub: '2.8 AU',
    caption: 'Millions of rocky asteroids and dwarf planet Ceres orbiting between Mars and giant Jupiter.',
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

// Curated polar-cylindrical outer Solar System pull-out rail (Stops 3..8 -> Interstellar Overlook)
const _P10_SOL_RAIL = [
  null, null, null,
  { r: 1480,  y: 1280,  azFrac: 0.08, camDist: 14.0, elBias: 0.00 }, // 3: Inner Rocky Planets
  { r: 2680,  y: 2280,  azFrac: 0.22, camDist: 16.0, elBias: 0.00 }, // 4: Main Asteroid Belt
  { r: 5400,  y: 4400,  azFrac: 0.42, camDist: 18.0, elBias: 0.00 }, // 5: Outer Gas & Ice Giants
  { r: 8400,  y: 6600,  azFrac: 0.64, camDist: 16.0, elBias: 0.00 }, // 6: Kuiper Belt
  { r: 12600, y: 9000,  azFrac: 0.84, camDist: 12.0, elBias: -0.04 }, // 7: Sol's 3D Oort Cloud
  { r: 18721, y: 11200, azFrac: 1.00, camDist: 6.5,  elBias: -0.20 }  // 8: Interstellar Overlook (-12200, 11200, 14200)
];
const _P10_OVERLOOK_THETA = Math.atan2(14200, -12200);

const PowersOfTen = {
  STOPS: POWERS_OF_TEN_STOPS,
  active: false,
  playing: false,
  level: 0,
  targetLevel: 0,
  stopIndex: 0,
  _sceneMode: 'sol', // 'sol' | 'milkyway' | 'andromeda'
  _saved: null,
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

      #p10-bar {
        position: fixed; left: 50%; bottom: calc(16px + var(--safe-b, 0px));
        transform: translateX(-50%) translateY(14px); z-index: 36;
        width: min(680px, calc(100vw - 24px));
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
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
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

  open(initialLevel = 0) {
    if (this.active) {
      if (typeof initialLevel === 'number') this.setLevel(initialLevel, false);
      return;
    }
    this._ensureUI();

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

    const startLvl = _v6Clamp(Number(initialLevel) || 0, 0, 1);
    if (gx && gx.active && startLvl < 0.855) {
      gx.exit(true);
      if (g) { g.phase = 'roam'; g.phaseT = 0; }
    }

    this.active = true;
    this.playing = false;
    this.level = startLvl;
    this.targetLevel = startLvl;
    this._sceneMode = startLvl >= 0.945 ? 'andromeda' : startLvl >= 0.855 ? 'milkyway' : 'sol';
    this._userAz = 0;
    this._userEl = 0;
    this._lastSetAz = null;
    this._lastSetEl = null;
    this._lastStopUi = -1;
    this._lastExpUi = '';
    this._lastSliderInt = -1;
    this._lastT = -1;

    document.body.classList.add('p10-active');
    if (this._barEl) this._barEl.classList.add('on');
    this._syncPlayBtn();
    this._syncHud();

    if (this._sceneMode === 'sol') {
      if (g) {
        g.camReady = false;
        this._applySolPose(this.level, 0.016, true);
      }
    } else if (gx) {
      if (this._sceneMode === 'milkyway') gx.open('milkyway');
      else gx.open('wonders', 'andromeda');
    }

    if (typeof audio !== 'undefined') {
      audio?.unlock?.();
      audio?.tone?.(330, { type: 'sine', dur: 0.28, vol: 0.08, slide: 494, echo: true });
    }
  },

  close(keepCurrent = false) {
    if (!this.active) return;
    this.active = false;
    this.playing = false;
    this._lastSetAz = null;
    this._lastSetEl = null;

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
      if (this._sceneMode !== 'sol' && gx && gx.active) {
        gx._renderHud?.();
      } else if (g) {
        if (gx && gx.active) gx.exit(false);
        g.speed = 0;
        g.yawVel = 0;
        if (typeof V5Flight !== 'undefined' && V5Flight.vel3) {
          V5Flight.vel3.set(0, 0, 0);
          V5Flight.climbRate = 0;
        }
        g.camDist = _v6Clamp(g.camDist, 4.2, 12.0);
        g.fovTarget = 50;
        if (typeof updateControlVisibility === 'function') updateControlVisibility();
        const st = POWERS_OF_TEN_STOPS[this.stopIndex];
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
      // 10^8 m: Earth & The Moon (384,000 km) — smooth sun-flank broadside vista (zero phase-flip!)
      if (w?.getBodyWorldPos) w.getBodyWorldPos('moon', this._vMoon);
      else this._vMoon.copy(this._vEarth).add(this._vPerp.set(63, 0, 0));
      this._vMid.addVectors(this._vEarth, this._vMoon).multiplyScalar(0.5);
      const ex = this._vEarth.x, ez = this._vEarth.z;
      const elen = Math.hypot(ex, ez) || 1;
      const rx = ex / elen, rz = ez / elen;
      const tx = -rz, tz = rx;
      const sx = rx * 0.72 + tx * 0.69;
      const sz = rz * 0.72 + tz * 0.69;
      outPos.set(this._vMid.x + sx * 126, this._vMid.y + 54, this._vMid.z + sz * 126);
      outLook.copy(this._vMid);
      return { camDist: 15.5, elBias: 0.04 };
    }

    // Stops 3..8: Sol-centered logarithmic spiral rising smoothly to Interstellar Overlook (-12200, 11200, 14200)
    const rail = _P10_SOL_RAIL[_v6Clamp(k, 3, 8)];
    const earthTheta = Math.atan2(this._vEarth.z, this._vEarth.x);
    const dTheta = _v6ShortestAngle(earthTheta, _P10_OVERLOOK_THETA);
    const th = earthTheta + dTheta * rail.azFrac;
    outPos.set(Math.cos(th) * rail.r, rail.y, Math.sin(th) * rail.r);
    if (k === 8) outLook.set(2200, 0, -1800);
    else outLook.set(0, 0, 0);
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

    // Map lvl in [0..0.855] smoothly across Stops 0..8 (and subtle extra drift past 0.80 -> 0.855 into Milky Way)
    const stopF = _v6Clamp(lvl * 10, 0, 8.55);
    let camDist = 6.5;
    let elBias = 0;

    if (stopF >= 8.0) {
      // Gentle continuation just past Interstellar Overlook before dissolving into Milky Way at 0.855
      const extra = _v6Clamp((stopF - 8.0) / 0.55, 0, 1);
      const m8 = this._evalSolStop(8, w, this._vPosA, this._vLookA);
      const scale = _v6Lerp(1.0, 1.16, extra);
      this._vOutPos.copy(this._vPosA).multiplyScalar(scale);
      this._vOutLook.copy(this._vLookA);
      camDist = m8.camDist;
      elBias = m8.elBias;
    } else {
      const i0 = Math.floor(stopF);
      const i1 = Math.min(8, i0 + 1);
      const frac = stopF - i0;
      const smooth = frac * frac * (3 - 2 * frac);

      const m0 = this._evalSolStop(i0, w, this._vPosA, this._vLookA);
      const m1 = this._evalSolStop(i1, w, this._vPosB, this._vLookB);

      if (i0 >= 3 && i1 <= 8) {
        // True logarithmic polar interpolation across Sol -> Oort Cloud -> Interstellar Overlook!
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
      camDist = Math.exp(_v6Lerp(Math.log(Math.max(1, m0.camDist)), Math.log(Math.max(1, m1.camDist)), smooth));
      elBias = _v6Lerp(m0.elBias, m1.elBias, smooth);
    }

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

    const wantMode = this.level >= 0.945 ? 'andromeda' : this.level >= 0.855 ? 'milkyway' : 'sol';
    const gx = typeof galaxyExplorer !== 'undefined' ? galaxyExplorer : null;
    const g = typeof G !== 'undefined' ? G : null;

    if (wantMode !== this._sceneMode) {
      this._sceneMode = wantMode;
      if (typeof composer !== 'undefined' && composer) {
        composer.flash = Math.max(composer.flash, 0.24);
      }
      if (typeof audio !== 'undefined') {
        audio?.tone?.(wantMode === 'sol' ? 330 : wantMode === 'milkyway' ? 440 : 554, {
          type: 'sine', dur: 0.30, vol: 0.065, slide: wantMode === 'sol' ? 246 : 660, echo: true
        });
      }
      if (wantMode === 'sol') {
        if (gx && gx.active) gx.exit(false);
        if (g) g.camReady = false;
        this._lastSetAz = null;
        this._lastSetEl = null;
        this._applySolPose(this.level, stepDt, true);
      } else if (wantMode === 'milkyway' && gx) {
        if (!gx.active) gx.open('milkyway');
        else gx.setView('milkyway');
      } else if (wantMode === 'andromeda' && gx) {
        if (!gx.active) gx.open('wonders', 'andromeda');
        else gx.setView('wonders', 'andromeda');
      }
    }

    if (this._sceneMode === 'sol') {
      this._applySolPose(this.level, stepDt, false);
    } else if (gx && gx.active) {
      if (this._sceneMode === 'milkyway') {
        const u = _v6Clamp((this.level - 0.855) / 0.09, 0, 1);
        gx.camDist = _v6Damp(gx.camDist, _v6Lerp(86, 174, u), 5.5, stepDt);
        gx.camEl = _v6Damp(gx.camEl, _v6Lerp(0.42, 0.62, u), 4.5, stepDt);
      } else if (this._sceneMode === 'andromeda') {
        const u = _v6Clamp((this.level - 0.945) / 0.055, 0, 1);
        gx.camDist = _v6Damp(gx.camDist, _v6Lerp(34, 58, u), 5.5, stepDt);
        gx.camEl = _v6Damp(gx.camEl, _v6Lerp(0.32, 0.48, u), 4.5, stepDt);
      }
    }

    this._syncHud();
  }
};
