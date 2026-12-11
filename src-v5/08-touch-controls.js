// ============================================================================
// 08-touch-controls.js — Unified pointer router for the 3D canvas (v6.5+).
//
//  - Reliable iPad / iPadOS / tablet detection (maxTouchPoints, ontouchstart,
//    any-pointer: coarse, plus instant flip on first touch/pen pointerdown).
//  - touchMode: 'auto' | 'stick' | 'arrows' | 'off' (persisted to SAVE.touchMode).
//  - Unified `_touches` Map across the entire canvas + resting stick so the
//    instant 2+ fingers touch ANYWHERE (including the left 40% zone), active
//    stick/look drags cancel cleanly with zero jump/drift and enter silky
//    logarithmic Apple Maps-style two-finger pinch zoom with subtle damping,
//    coasting inertia, and a 180ms post-pinch lift guard.
//  - Global document-level non-passive touch listener dispatching `sso:pinch`
//    over any zoomable 3D canvas/modal (`#v9-scale-canvas`, `#galaxy-hud`,
//    `#hangar`, main canvas) while preserving native scrolling in text panels.
//  - Clean double-tap detection (`onDoubleTap` callback + `sso:doubletap`
//    event, < 400ms and < 42px apart without pinching) for Object Tracking.
//  - Lightweight Gamepad / DualSense / Xbox controller polling (`pollGamepad`)
//    with 0.12 radial deadzone and smooth PointerRouter integration.
//  - Ergonomic 4-way Arrow D-Pad (#touch-dpad), quick Stick/Arrows pill, and
//    vertical flight/boost buttons (#space-touch-btns).
// ============================================================================
const STICK_RADIUS = 58;
const STICK_DEADZONE = 0.08;
const STICK_ACTIVATE_SLOP = 10;
const TAP_MS = 300;
const TAP_SLOP = 14;
const DOUBLE_TAP_MS = 400;
const DOUBLE_TAP_PX = 42;
const PINCH_RELEASE_GUARD_MS = 180;
const GAMEPAD_DEADZONE = 0.12;

function _ptClamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function detectTouchDevice() {
  try {
    if ((navigator.maxTouchPoints || 0) > 0) return true;
    if ('ontouchstart' in window) return true;
    if (window.matchMedia && window.matchMedia('(any-pointer: coarse)').matches) return true;
  } catch {}
  return false;
}

// Pure logarithmic pinch step helper (testable & reused across main + global pinch)
function computePinchStep(prevDist, curDist, prevSmoothLog = 0) {
  if (!(prevDist > 4) || !(curDist > 4)) {
    return { ratio: 1, scaleDelta: 0, smoothLog: 0 };
  }
  // Pinch fingers closer (curDist < prevDist) => ratio > 1 => zoom OUT
  // Spread fingers apart (curDist > prevDist) => ratio < 1 => zoom IN
  const rawRatio = prevDist / curDist;
  const rawLog = _ptClamp(Math.log(rawRatio), -0.24, 0.24);
  // Gentle 1-pole damping suppresses touch digitizer micro-jitter without lag
  const smoothLog = prevSmoothLog * 0.22 + rawLog * 0.78;
  return {
    ratio: Math.exp(smoothLog),
    scaleDelta: smoothLog,
    smoothLog
  };
}

function _gpApplyStickDeadzone(ax, ay, dz = GAMEPAD_DEADZONE) {
  const x = Number.isFinite(ax) ? ax : 0;
  const y = Number.isFinite(ay) ? ay : 0;
  const mag = Math.hypot(x, y);
  if (mag <= dz) return { x: 0, y: 0 };
  const norm = _ptClamp((mag - dz) / (1 - dz), 0, 1);
  const scale = norm / mag;
  return {
    x: _ptClamp(x * scale, -1, 1),
    y: _ptClamp(y * scale, -1, 1)
  };
}

/**
 * Lightweight, zero-error DualSense / Xbox / Standard Gamepad poller.
 * Returns normalized { moveX, moveY, lookX, lookY, boost, ascend, descend, action, zoomDelta }
 * with a 0.12 radial deadzone on analog sticks.
 */
function pollGamepad(dt = 0.016, opts = null) {
  const out = {
    connected: false,
    id: '',
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    boost: false,
    ascend: false,
    descend: false,
    action: false,
    zoomDelta: 0
  };
  let pad = null;
  try {
    if (opts && opts.gamepad) {
      pad = opts.gamepad.connected !== false ? opts.gamepad : null;
    } else {
      const pads = (opts && opts.pads)
        ? opts.pads
        : (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
            ? navigator.getGamepads()
            : null);
      if (pads && pads.length) {
        for (let i = 0; i < pads.length; i++) {
          const p = pads[i];
          if (p && p.connected !== false) { pad = p; break; }
        }
      }
    }
  } catch {
    return out;
  }
  if (!pad) return out;

  const axes = Array.isArray(pad.axes) ? pad.axes : (pad.axes || []);
  const btns = Array.isArray(pad.buttons) ? pad.buttons : (pad.buttons || []);
  const btnPressed = idx => {
    const b = btns[idx];
    if (!b) return false;
    return !!(b.pressed || (typeof b.value === 'number' && b.value > 0.25));
  };

  const left = _gpApplyStickDeadzone(Number(axes[0]) || 0, -(Number(axes[1]) || 0), GAMEPAD_DEADZONE);
  const right = _gpApplyStickDeadzone(Number(axes[2]) || 0, Number(axes[3]) || 0, GAMEPAD_DEADZONE);
  const stepDt = _ptClamp(Number.isFinite(dt) && dt > 0 ? dt : 0.016, 0.001, 0.1);
  const zoomDir = (btnPressed(13) ? 1 : 0) - (btnPressed(12) ? 1 : 0);

  out.connected = true;
  out.id = String(pad.id || '');
  out.moveX = left.x;
  out.moveY = left.y;
  out.lookX = right.x;
  out.lookY = right.y;
  out.boost = btnPressed(7);
  out.ascend = btnPressed(5);
  out.descend = btnPressed(4);
  out.action = btnPressed(0);
  out.zoomDelta = zoomDir !== 0 ? zoomDir * 1.4 * stepDt : 0;
  return out;
}
if (typeof window !== 'undefined') window.pollGamepad = pollGamepad;

class PointerRouter {
  constructor({ el, stickEl, knobEl, canUseStick, onTap, onDown = null, onDoubleTap = null }) {
    this.el = el;
    this.stickEl = stickEl || (typeof $ === 'function' ? ($('vstick') || $('stick')) : null);
    this.knobEl = knobEl || (typeof $ === 'function' ? ($('vstick-knob') || $('knob')) : null);
    this.canUseStick = canUseStick;
    this.onTap = onTap;
    this.onDown = onDown;
    this.onDoubleTap = onDoubleTap;

    this.isTouchDevice = detectTouchDevice();
    this.touchUI = false;
    this.touchMode = 'auto'; // 'auto' | 'stick' | 'arrows' | 'off'
    this.padStyle = 'stick'; // 'stick' | 'arrows' | 'off'
    this.autoTouch = true;

    this.stick = { id: null, ox: 0, oy: 0, sx: 0, sy: 0, x: 0, y: 0, mag: 0, t0: 0, moved: false, engaged: false };
    this.dpad = { id: null, x: 0, y: 0, mag: 0 };
    this.climbInput = 0;     // +1 climb, -1 dive, 0 neutral
    this.boostHeld = false;  // true while #tb-boost held
    this._upHeld = false;
    this._downHeld = false;

    // Unified active canvas touch tracker (pointerId -> { x, y, sx, sy, t0, pointerType })
    this._touches = new Map();
    this.looks = new Map();  // pointerId -> { x, y, sx, sy, t0, moved, pinched }
    this.lookDX = 0;
    this.lookDY = 0;
    this.zoom = 1;           // multiplicative, consumed per frame
    this.lastLookAt = 0;

    // Universal inertial pinch state
    this._pinchActive = false;
    this._pinchDist = 0;
    this._pinchSmoothLog = 0;
    this._pinchVel = 0;      // log-zoom units / sec for subtle post-pinch inertia
    this._pinchLastMs = 0;
    this._pinchConsumeMs = 0;
    this._pinchReleaseUntil = 0;
    this._pinchCenter = { x: 0, y: 0 };

    // Global secondary-canvas pinch tracking
    this._globalPinchDist = 0;
    this._globalPinchSmooth = 0;
    this._globalPinchTarget = null;

    // Double-tap tracker (for Object Tracking / instant Cosmic Zoom fly-here)
    this._lastTap = { x: 0, y: 0, t: 0, pick: null };
    this._pendingTapTimer = null;

    // Gamepad state (DualSense / Xbox / Standard controller)
    this.gamepad = pollGamepad(0);
    this._gpLastPollMs = 0;

    this._moveOut = { x: 0, y: 0, mag: 0 };

    this._ensureTouchDOM();
    this._bindCanvas();
    this._bindGlobalPinch();
    this._bindStickResting();
    this._bindDpad();
    this._bindPadToggle();
    this._bindFlightButtons();
    this._bindGamepadEvents();

    this.setTouchMode(typeof SAVE !== 'undefined' ? (SAVE.touchMode || 'auto') : 'auto', { persist: false });
  }

  _inCosmicZoom() {
    return typeof window !== 'undefined' && !!window.SeamlessCosmicZoom?.active;
  }

  // Provide clean fallback DOM + styles if template.html doesn't include them yet.
  _ensureTouchDOM() {
    if (typeof document === 'undefined') return;
    const _get = id => (typeof $ === 'function' ? $(id) : document.getElementById(id));
    const hasTemplateDpad = !!_get('touch-dpad');
    if (!document.getElementById('v52-tap-fx-css')) {
      const st = document.createElement('style');
      st.id = 'v52-tap-fx-css';
      st.textContent = `
        .v52-tap-ring {
          position: fixed; z-index: 9; pointer-events: none;
          width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%;
          border: 2px solid rgba(110,231,255,0.92); box-shadow: 0 0 14px rgba(110,231,255,0.55);
          animation: v52TapRing 0.55s cubic-bezier(.18,.82,.28,1) forwards;
        }
        @keyframes v52TapRing {
          0% { transform: scale(0.45); opacity: 0.95; }
          100% { transform: scale(1.65); opacity: 0; }
        }
        #tap-fly-reticle {
          position: fixed; left: 0; top: 0; z-index: 5; pointer-events: none;
          width: 30px; height: 30px; margin: -15px 0 0 -15px; border-radius: 50%;
          border: 1.5px dashed rgba(110,231,255,0.85);
          box-shadow: 0 0 10px rgba(110,231,255,0.35);
        }
      ` + (hasTemplateDpad ? '' : `
        #touch-dpad {
          position: fixed; z-index: 6; touch-action: none; user-select: none;
          left: calc(18px + env(safe-area-inset-left, 0px));
          bottom: calc(20px + env(safe-area-inset-bottom, 0px));
          width: 136px; height: 136px; border-radius: 50%;
          background: radial-gradient(circle, rgba(16,32,58,0.45), rgba(4,10,22,0.72));
          border: 1.5px solid rgba(110,231,255,0.36);
        }
        #touch-dpad.hidden, #btn-pad-toggle.hidden, #space-touch-btns.hidden { display: none !important; }
        #btn-pad-toggle {
          position: fixed; z-index: 7; left: calc(18px + env(safe-area-inset-left, 0px));
          bottom: calc(164px + env(safe-area-inset-bottom, 0px));
          padding: 5px 10px; border-radius: 99px; font-size: 11px; font-weight: 700;
          background: rgba(6,14,30,0.8); color: #cdefff; border: 1px solid rgba(110,231,255,0.38);
        }
        #space-touch-btns {
          position: fixed; z-index: 7; right: calc(16px + env(safe-area-inset-right, 0px));
          bottom: calc(118px + env(safe-area-inset-bottom, 0px));
          display: flex; flex-direction: column; gap: 8px;
        }
      `);
      document.head.appendChild(st);
    }

    // Add subtle directional chevrons inside resting joystick disc if missing
    if (this.stickEl && !this.stickEl.querySelector('.vs-ch, .vstick-chev')) {
      for (const [cls, ch] of [['n', '▲'], ['s', '▼'], ['w', '◀'], ['e', '▶']]) {
        const sp = document.createElement('span');
        sp.className = `vs-ch ${cls}`;
        sp.textContent = ch;
        this.stickEl.appendChild(sp);
      }
    }

    // Fallback 4-way Arrow D-Pad
    this.dpadEl = _get('touch-dpad');
    if (!this.dpadEl) {
      const d = document.createElement('div');
      d.id = 'touch-dpad';
      d.setAttribute('aria-label', 'Directional pad');
      d.innerHTML = `
        <button type="button" class="dp-btn" data-dir="up" aria-label="Forward">▲</button>
        <button type="button" class="dp-btn" data-dir="down" aria-label="Backward">▼</button>
        <button type="button" class="dp-btn" data-dir="left" aria-label="Left">◀</button>
        <button type="button" class="dp-btn" data-dir="right" aria-label="Right">▶</button>
      `;
      document.body.appendChild(d);
      this.dpadEl = d;
    }

    // Fallback quick Joystick <-> Arrows mode pill
    this.padToggleEl = _get('btn-pad-toggle');
    if (!this.padToggleEl) {
      const b = document.createElement('button');
      b.id = 'btn-pad-toggle';
      b.type = 'button';
      b.title = 'Switch between Joystick and Arrow Pad';
      b.textContent = '🕹 / ✚';
      document.body.appendChild(b);
      this.padToggleEl = b;
    }

    // Fallback vertical flight & boost touch buttons
    this.flightBtnsEl = _get('space-touch-btns');
    if (!this.flightBtnsEl) {
      const wrap = document.createElement('div');
      wrap.id = 'space-touch-btns';
      wrap.setAttribute('aria-label', 'Flight vertical & boost controls');
      wrap.innerHTML = `
        <button type="button" class="stb-btn" id="tb-up" aria-label="Climb">▲<span>UP</span></button>
        <button type="button" class="stb-btn" id="tb-down" aria-label="Dive">▼<span>DN</span></button>
        <button type="button" class="stb-btn boost" id="tb-boost" aria-label="Boost">⚡<span>BST</span></button>
      `;
      document.body.appendChild(wrap);
      this.flightBtnsEl = wrap;
    }
  }

  _bindCanvas() {
    const el = this.el;
    if (!el) return;
    el.addEventListener('pointerdown', e => this._down(e));
    window.addEventListener('pointermove', e => this._move(e), { passive: true });
    window.addEventListener('pointerup', e => this._up(e));
    window.addEventListener('pointercancel', e => this._up(e, true));
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoom *= Math.exp(_ptClamp(e.deltaY, -120, 120) * 0.0012);
    }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  // Distinguish zoomable 3D canvases/overlays from scrollable text/list panels so iPad
  // pinch NEVER hijacks text scroll and NEVER triggers unwanted Safari page zoom!
  _isScrollableTextPanel(node) {
    if (!node || !node.closest) return false;
    return !!node.closest(
      '.hangar-items, .codex-body, .starchart-body, .sc-list, .ov-list, ' +
      '.v9-modal-body, .v9-scroll, .v9-timeline-scroll, .v7-kl-grid, ' +
      '.v12-modal-body, #v12-profiles-modal, ' +
      '#codex, #settings-modal, #challenge-modal, textarea, select, input'
    );
  }

  _isZoomableTarget(node) {
    if (!node) return false;
    if (node === this.el) return true;
    if (node.tagName === 'CANVAS') return true;
    if (this._isScrollableTextPanel(node)) return false;
    if (!node.closest) return false;
    return !!node.closest('#game, #v9-scale-canvas, #galaxy-hud, #hangar, #scz-pins');
  }

  _dispatchPinchEvent(target, scaleDelta, ratio, centerX, centerY) {
    if (typeof CustomEvent === 'undefined') return;
    const detail = { scaleDelta, ratio, centerX, centerY, target };
    try {
      if (target && typeof target.dispatchEvent === 'function') {
        target.dispatchEvent(new CustomEvent('sso:pinch', { bubbles: true, detail }));
      }
      if (typeof window !== 'undefined' && target !== window) {
        window.dispatchEvent(new CustomEvent('sso:pinch', { detail }));
      }
    } catch {}
  }

  _bindGlobalPinch() {
    if (typeof document === 'undefined') return;
    const dist2 = (t0, t1) => Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
    const mid2 = (t0, t1) => ({ x: (t0.clientX + t1.clientX) * 0.5, y: (t0.clientY + t1.clientY) * 0.5 });

    document.addEventListener('touchstart', e => {
      if (e.touches.length < 2) return;
      const t0 = e.touches[0], t1 = e.touches[1];
      const tgt = t0.target || e.target;
      const z0 = this._isZoomableTarget(tgt);
      const z1 = this._isZoomableTarget(t1.target || tgt);
      if (!z0 && !z1) return;
      // Block unwanted iOS Safari browser zoom over any 3D canvas / zoomable HUD
      if (e.cancelable) e.preventDefault();
      // Main canvas pointer events already drive this.zoom — only track secondary targets here
      const onMainOnly = (tgt === this.el && (t1.target === this.el || !t1.target));
      if (onMainOnly) {
        this._globalPinchTarget = null;
        this._globalPinchDist = 0;
        return;
      }
      this._globalPinchTarget = z0 ? tgt : t1.target;
      this._globalPinchDist = dist2(t0, t1);
      this._globalPinchSmooth = 0;
    }, { passive: false });

    document.addEventListener('touchmove', e => {
      if (e.touches.length < 2) return;
      const t0 = e.touches[0], t1 = e.touches[1];
      const tgt = this._globalPinchTarget || t0.target || e.target;
      if (!this._isZoomableTarget(tgt)) return;
      if (e.cancelable) e.preventDefault();
      if (!this._globalPinchTarget) return;

      const d = dist2(t0, t1);
      if (this._globalPinchDist > 4 && d > 4) {
        const step = computePinchStep(this._globalPinchDist, d, this._globalPinchSmooth);
        this._globalPinchSmooth = step.smoothLog;
        const m = mid2(t0, t1);
        this._dispatchPinchEvent(this._globalPinchTarget, step.scaleDelta, step.ratio, m.x, m.y);
        // Also feed unified this.zoom when pinching over transparent 3D overlays (#galaxy-hud, #hangar, #scz-pins)
        if (this._globalPinchTarget.closest?.('#galaxy-hud, #hangar, #scz-pins, #game')) {
          this.zoom *= step.ratio;
          this._pinchReleaseUntil = performance.now() + PINCH_RELEASE_GUARD_MS;
        }
      }
      this._globalPinchDist = d;
    }, { passive: false });

    const endGlobal = e => {
      if (e.touches && e.touches.length >= 2) {
        this._globalPinchDist = dist2(e.touches[0], e.touches[1]);
        return;
      }
      if (this._globalPinchTarget) {
        this._pinchReleaseUntil = performance.now() + PINCH_RELEASE_GUARD_MS;
      }
      this._globalPinchTarget = null;
      this._globalPinchDist = 0;
      this._globalPinchSmooth = 0;
    };
    document.addEventListener('touchend', endGlobal, { passive: true });
    document.addEventListener('touchcancel', endGlobal, { passive: true });

    // Prevent Safari pinch-gesture browser viewport scale on zoomable 3D canvases only
    for (const evName of ['gesturestart', 'gesturechange']) {
      document.addEventListener(evName, e => {
        if (this._isZoomableTarget(e.target) && e.cancelable) e.preventDefault();
      }, { passive: false });
    }
  }

  _bindStickResting() {
    if (!this.stickEl) return;
    this.stickEl.addEventListener('pointerdown', e => {
      if (!this.touchUI || this.padStyle !== 'stick' || !this.canUseStick() || this._inCosmicZoom()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
      const now = performance.now();
      if (isTouch) {
        this._touches.set(e.pointerId, {
          x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: now, pointerType: e.pointerType
        });
        if (this._touches.size >= 2) {
          this._enterPinchMode();
          return;
        }
      }
      try { this.stickEl.setPointerCapture(e.pointerId); } catch {}
      const rect = this.stickEl.getBoundingClientRect();
      const s = this.stick;
      s.id = e.pointerId;
      s.ox = rect.left + rect.width * 0.5;
      s.oy = rect.top + rect.height * 0.5;
      s.sx = e.clientX; s.sy = e.clientY;
      s.t0 = now;
      s.moved = true; // direct press on resting stick always steers immediately
      s.engaged = true;
      this._drawStick(e.clientX, e.clientY);
    });
    this.stickEl.addEventListener('lostpointercapture', e => {
      if (this._pinchActive) return;
      if (this.stick.id === e.pointerId) this._releaseStick();
    });
  }

  _bindDpad() {
    const dp = this.dpadEl;
    if (!dp) return;
    const updateFromEvent = (e, explicitDir = null) => {
      const rect = dp.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      let vx = 0, vy = 0;
      if (len >= 10) {
        vx = dx / len;
        vy = -dy / len;
      } else if (explicitDir) {
        if (explicitDir === 'up') vy = 1;
        else if (explicitDir === 'down') vy = -1;
        else if (explicitDir === 'left') vx = -1;
        else if (explicitDir === 'right') vx = 1;
      }
      const mag = (Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01) ? 1 : 0;
      this.dpad.x = vx;
      this.dpad.y = vy;
      this.dpad.mag = mag;
      dp.querySelectorAll('[data-dir]').forEach(btn => {
        const dir = btn.dataset.dir;
        const on = mag > 0 && (
          (dir === 'up' && vy > 0.35) ||
          (dir === 'down' && vy < -0.35) ||
          (dir === 'right' && vx > 0.35) ||
          (dir === 'left' && vx < -0.35)
        );
        btn.classList.toggle('on', on);
      });
    };

    dp.addEventListener('pointerdown', e => {
      if (!this.canUseStick() || this._inCosmicZoom()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.dpad.id = e.pointerId;
      try { dp.setPointerCapture(e.pointerId); } catch {}
      const btn = e.target?.closest?.('[data-dir]');
      updateFromEvent(e, btn?.dataset?.dir || null);
    });
    dp.addEventListener('pointermove', e => {
      if (e.pointerId !== this.dpad.id) return;
      e.preventDefault();
      updateFromEvent(e, null);
    });
    const endDpad = e => {
      if (e && e.pointerId !== undefined && this.dpad.id !== null && e.pointerId !== this.dpad.id) return;
      this._releaseDpad();
    };
    dp.addEventListener('pointerup', endDpad);
    dp.addEventListener('pointercancel', endDpad);
    dp.addEventListener('lostpointercapture', endDpad);
  }

  _bindPadToggle() {
    const btn = this.padToggleEl;
    if (!btn) return;
    btn.addEventListener('pointerdown', e => { e.stopPropagation(); });
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const next = this.padStyle === 'arrows' ? 'stick' : 'arrows';
      this.setTouchMode(next, { persist: true });
      if (typeof audio !== 'undefined') audio?.tick?.();
      if (typeof syncSettingsUI === 'function') syncSettingsUI();
    });
  }

  _bindFlightButtons() {
    const _get = id => (typeof $ === 'function' ? $(id) : document.getElementById(id));
    const wireHold = (id, onDown, onUp) => {
      const el = _get(id);
      if (!el) return;
      el.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        try { el.setPointerCapture(e.pointerId); } catch {}
        el.classList.add('press');
        onDown();
      });
      const release = () => {
        if (el.classList.contains('press')) {
          el.classList.remove('press');
          onUp();
        }
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
    };
    const syncClimb = () => {
      this.climbInput = (this._upHeld ? 1 : 0) - (this._downHeld ? 1 : 0);
    };
    wireHold('tb-up', () => { this._upHeld = true; syncClimb(); }, () => { this._upHeld = false; syncClimb(); });
    wireHold('tb-down', () => { this._downHeld = true; syncClimb(); }, () => { this._downHeld = false; syncClimb(); });
    wireHold('tb-boost', () => {
      this.boostHeld = true;
      if (typeof G !== 'undefined' && G.phase === 'roam' && typeof triggerBoost === 'function') triggerBoost();
    }, () => {
      this.boostHeld = false;
    });
  }

  _bindGamepadEvents() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    window.addEventListener('gamepadconnected', () => {
      this.gamepad = pollGamepad(0.016);
    }, { passive: true });
    window.addEventListener('gamepaddisconnected', () => {
      this.gamepad = pollGamepad(0.016);
    }, { passive: true });
  }

  pollGamepad(dt = 0.016, opts = null) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this._gpLastPollMs = now;
    const gp = pollGamepad(dt, opts);
    this.gamepad = gp;
    if (gp.connected && (!opts || opts.apply !== false)) {
      if (Math.abs(gp.zoomDelta) > 1e-5) {
        this.zoom *= Math.exp(_ptClamp(gp.zoomDelta, -0.22, 0.22));
      }
      const v5HandlesLook = typeof V5Flight !== 'undefined' && !!V5Flight?.gp?.connected;
      if (!v5HandlesLook && (Math.abs(gp.lookX) > 0 || Math.abs(gp.lookY) > 0)) {
        const stepDt = _ptClamp(Number.isFinite(dt) && dt > 0 ? dt : 0.016, 0.001, 0.1);
        this.lookDX += gp.lookX * 300 * stepDt;
        this.lookDY += gp.lookY * 220 * stepDt;
        this.lastLookAt = now;
      }
    }
    return gp;
  }

  setTouchMode(mode, { persist = true } = {}) {
    // Normalize legacy 'on' -> 'stick'
    const norm = mode === 'on' ? 'stick' : (['auto', 'stick', 'arrows', 'off'].includes(mode) ? mode : 'auto');
    this.touchMode = norm;
    this.autoTouch = norm === 'auto';
    if (persist && typeof SAVE !== 'undefined') {
      SAVE.touchMode = norm;
      if (typeof persistSave === 'function') persistSave();
    }
    if (norm === 'off') {
      this.padStyle = 'off';
      this.setTouchUI(false);
    } else if (norm === 'stick') {
      this.padStyle = 'stick';
      this.setTouchUI(true);
    } else if (norm === 'arrows') {
      this.padStyle = 'arrows';
      this.setTouchUI(true);
    } else {
      // 'auto': show resting joystick on touch-capable devices, hide until touched on desktop
      this.padStyle = 'stick';
      this.setTouchUI(this.isTouchDevice || this.touchUI);
    }
    this._syncPadClasses();
  }

  setTouchUI(on) {
    this.touchUI = !!on;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('touch-ui', this.touchUI);
    }
    if (!this.touchUI) {
      this._releaseStick();
      this._releaseDpad();
      this._releaseFlightBtns();
    }
    this._syncPadClasses();
  }

  _syncPadClasses() {
    if (typeof document === 'undefined' || !document.body) return;
    const inCosmic = this._inCosmicZoom();
    const showStick = this.touchUI && this.padStyle === 'stick' && !inCosmic;
    const showArrows = this.touchUI && this.padStyle === 'arrows' && !inCosmic;
    document.body.classList.toggle('touch-mode-stick', showStick);
    document.body.classList.toggle('touch-mode-arrows', showArrows);
    document.body.classList.toggle('touch-pad-stick', showStick);
    document.body.classList.toggle('touch-pad-arrows', showArrows);
    document.body.dataset.touchMode = this.touchMode;
    if (this.stickEl) {
      this.stickEl.classList.toggle('resting', showStick && !this.stick.engaged);
    }
    if (this.padToggleEl) {
      this.padToggleEl.textContent = showArrows ? '🕹 Stick' : '✚ Arrows';
      this.padToggleEl.title = showArrows ? 'Switch to Virtual Joystick' : 'Switch to 4-Way Arrow Pad';
    }
    this.syncControlsVisibility();
  }

  syncControlsVisibility(isFlightOrDrone = null) {
    const inCosmic = this._inCosmicZoom();
    const active = this.touchUI && this.canUseStick() && !inCosmic;
    const showStick = active && this.padStyle === 'stick';
    const showArrows = active && this.padStyle === 'arrows';
    const inExoFly = typeof G !== 'undefined' && G.phase === 'galaxy' && typeof galaxyExplorer !== 'undefined' && !!galaxyExplorer?.flyMode;
    const inFlight = isFlightOrDrone !== null
      ? isFlightOrDrone
      : (typeof G !== 'undefined' && (G.phase === 'roam' || inExoFly || (G.phase === 'surface' && !!surface?.drone?.active)));
    if (this.stickEl) this.stickEl.classList.toggle('resting', showStick && !this.stick.engaged);
    if (this.dpadEl) this.dpadEl.classList.toggle('hidden', !showArrows);
    if (this.padToggleEl) this.padToggleEl.classList.toggle('hidden', !active);
    if (this.flightBtnsEl) this.flightBtnsEl.classList.toggle('hidden', !(active && inFlight));
  }

  // Unified analog move vector in screen space: x right, y up. mag 0..1.
  get move() {
    if (this._pinchActive || this._inCosmicZoom()) {
      this._moveOut.x = 0; this._moveOut.y = 0; this._moveOut.mag = 0;
      return this._moveOut;
    }
    if (this.dpad.mag > 0) {
      this._moveOut.x = this.dpad.x;
      this._moveOut.y = this.dpad.y;
      this._moveOut.mag = this.dpad.mag;
      return this._moveOut;
    }
    this._moveOut.x = this.stick.x;
    this._moveOut.y = this.stick.y;
    this._moveOut.mag = this.stick.mag;
    if (this._moveOut.mag === 0 && this.gamepad?.connected && !(typeof V5Flight !== 'undefined' && V5Flight?.gp?.connected)) {
      const gx = this.gamepad.moveX || 0;
      const gy = this.gamepad.moveY || 0;
      const gm = Math.min(1, Math.hypot(gx, gy));
      if (gm > 0) {
        this._moveOut.x = gx;
        this._moveOut.y = gy;
        this._moveOut.mag = gm;
      }
    }
    return this._moveOut;
  }

  consumeLook() {
    const d = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = 0; this.lookDY = 0;
    return d;
  }

  consumeZoom() {
    const now = performance.now();
    const prevMs = this._pinchConsumeMs || now;
    this._pinchConsumeMs = now;
    const dt = _ptClamp((now - prevMs) * 0.001, 0.004, 0.05);

    // Seamless DualSense / Xbox D-Pad zoom integration (never double-applies look/move)
    if (now - this._gpLastPollMs >= 8) {
      const gp = pollGamepad(dt);
      this.gamepad = gp;
      this._gpLastPollMs = now;
      if (gp.connected && Math.abs(gp.zoomDelta) > 1e-5) {
        this.zoom *= Math.exp(_ptClamp(gp.zoomDelta, -0.22, 0.22));
      }
    }

    // Subtle Apple Maps-style post-pinch coasting inertia (decays smoothly over ~160ms)
    if (!this._pinchActive && Math.abs(this._pinchVel) > 0.02) {
      const coastLog = _ptClamp(this._pinchVel * dt, -0.09, 0.09);
      this.zoom *= Math.exp(coastLog);
      this._pinchVel *= Math.exp(-13.5 * dt);
      if (Math.abs(this._pinchVel) <= 0.02) this._pinchVel = 0;
    } else if (this._pinchActive && now - this._pinchLastMs > 90) {
      this._pinchVel *= Math.exp(-14.0 * dt);
    }

    const z = this.zoom;
    this.zoom = 1;
    return z;
  }

  get dragging() { return this.looks.size > 0 || this._pinchActive; }
  get pinching() { return this._pinchActive; }
  get stickActive() { return !this._pinchActive && ((this.stick.id !== null && this.stick.engaged) || this.dpad.id !== null); }

  _cancelPendingTap() {
    if (this._pendingTapTimer) {
      clearTimeout(this._pendingTapTimer);
      this._pendingTapTimer = null;
    }
  }

  cancelPendingTap() {
    this._cancelPendingTap();
    this._lastTap = { x: 0, y: 0, t: 0, pick: null };
  }

  /**
   * Unifies taps on HTML tactical brackets (.tb-item) with canvas taps so:
   * - Bracket -> Canvas, Canvas -> Bracket, and Bracket -> Bracket double-taps
   *   all trigger native ObjectTracker locks (even on real iOS Safari without dblclick)
   * - Tap #2 on bare canvas NEVER schedules a deferred single-tap waypoint that cancels the lock!
   */
  recordExternalTap(x, y, ref = null) {
    const now = performance.now();
    this._cancelPendingTap();
    const isDouble = (now - this._lastTap.t) < DOUBLE_TAP_MS
      && Math.hypot(x - this._lastTap.x, y - this._lastTap.y) < DOUBLE_TAP_PX;
    const hitObj = (ref && ref.kind && ref.id)
      ? { kind: ref.kind, id: ref.id, pixRadius: 99, dist: 0, screenX: x, screenY: y }
      : (typeof window !== 'undefined' && typeof window.ObjectTracker?.pickAtScreen === 'function'
          ? (window.ObjectTracker.pickAtScreen(x, y) || null) : null);
    if (isDouble) {
      const firstPick = hitObj || this._lastTap.pick || null;
      this._lastTap = { x: 0, y: 0, t: 0, pick: null };
      if (firstPick && firstPick.kind && firstPick.id && typeof window !== 'undefined' && window.ObjectTracker?.lockAndTrack) {
        return !!window.ObjectTracker.lockAndTrack({ kind: firstPick.kind, id: firstPick.id });
      }
      if (typeof this.onDoubleTap === 'function') {
        return this.onDoubleTap(x, y, { firstPick }) === true;
      }
      return false;
    }
    this._lastTap = { x, y, t: now, pick: hitObj };
    return false;
  }

  reset() {
    this._cancelPendingTap();
    this._releaseStick();
    this._releaseDpad();
    this._releaseFlightBtns();
    this._touches.clear();
    this.looks.clear();
    this.lookDX = this.lookDY = 0;
    this.zoom = 1;
    this._pinchActive = false;
    this._pinchDist = 0;
    this._pinchSmoothLog = 0;
    this._pinchVel = 0;
    this._globalPinchTarget = null;
    this._globalPinchDist = 0;
    this._globalPinchSmooth = 0;
  }

  // Cleanly cancel stick + single-finger look the instant 2+ fingers land anywhere on canvas!
  _enterPinchMode() {
    if (this.stick.id !== null) {
      this._releaseStick();
    }
    this.lookDX = 0;
    this.lookDY = 0;
    for (const lp of this.looks.values()) {
      lp.pinched = true;
      lp.moved = true;
    }
    // Sync all active touches into looks with pinched=true so lifting one finger stays guarded cleanly
    for (const [id, pt] of this._touches.entries()) {
      if (!this.looks.has(id)) {
        this.looks.set(id, {
          x: pt.x, y: pt.y, sx: pt.sx, sy: pt.sy, t0: pt.t0, moved: true, pinched: true
        });
      }
    }
    this._pinchActive = true;
    this._pinchSmoothLog = 0;
    this._pinchVel = 0;
    this._cancelPendingTap();
    this._lastTap = { x: 0, y: 0, t: 0, pick: null };
    const pair = this._touchPairMetrics();
    this._pinchDist = pair.dist;
    this._pinchCenter.x = pair.cx;
    this._pinchCenter.y = pair.cy;
    this._pinchLastMs = performance.now();
  }

  _touchPairMetrics() {
    const src = this._touches.size >= 2 ? this._touches : this.looks;
    const it = src.values();
    const a = it.next().value;
    const b = it.next().value;
    if (!a || !b) return { dist: 0, cx: 0, cy: 0 };
    return {
      dist: Math.hypot(a.x - b.x, a.y - b.y),
      cx: (a.x + b.x) * 0.5,
      cy: (a.y + b.y) * 0.5
    };
  }

  _down(e) {
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    const now = performance.now();
    if (isTouch) {
      this.isTouchDevice = true;
      if (!this.touchUI && this.autoTouch) {
        this.padStyle = 'stick';
        this.setTouchUI(true);
      }
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.el.setPointerCapture(e.pointerId); } catch {}

    // Always track EVERY active canvas touch pointer (even in the left 40% zone!)
    if (isTouch) {
      this._touches.set(e.pointerId, {
        x: e.clientX, y: e.clientY,
        sx: e.clientX, sy: e.clientY,
        t0: now,
        pointerType: e.pointerType
      });
      // Instant universal 2-finger pinch takeover — cancels stick & look with zero drift!
      if (this._touches.size >= 2) {
        this._enterPinchMode();
        return;
      }
    }

    if (this.looks.size === 0 && this.stick.id === null) {
      this.onDown?.(e.clientX, e.clientY);
    }

    // Left 40% movement zone: arm pending stick gesture (never during Cosmic Zoom or 2-finger pinch!)
    const inLeftZone = e.clientX < Math.min(window.innerWidth * 0.40, 420) && e.clientY > window.innerHeight * 0.30;
    const allowStick = isTouch && this.touchUI && this.padStyle === 'stick' && this.stick.id === null && this.canUseStick() && !this._inCosmicZoom() && now >= this._pinchReleaseUntil;
    if (allowStick && inLeftZone) {
      const s = this.stick;
      s.id = e.pointerId;
      s.sx = e.clientX; s.sy = e.clientY;
      s.ox = e.clientX; s.oy = e.clientY;
      s.x = s.y = s.mag = 0;
      s.t0 = now;
      s.moved = false;
      s.engaged = false; // wait until movement > STICK_ACTIVATE_SLOP before grabbing stick
      return;
    }

    this.looks.set(e.pointerId, {
      x: e.clientX, y: e.clientY,
      sx: e.clientX, sy: e.clientY,
      t0: now,
      moved: false,
      pinched: false
    });
    if (this.looks.size >= 2) {
      this._enterPinchMode();
    }
  }

  _move(e) {
    const now = performance.now();
    const tRec = this._touches.get(e.pointerId);
    if (tRec) {
      tRec.x = e.clientX;
      tRec.y = e.clientY;
    }

    // Universal 2-finger pinch processing takes absolute priority over stick & look
    if (this._pinchActive || this._touches.size >= 2) {
      if (!this._pinchActive && this._touches.size >= 2) this._enterPinchMode();
      const lp = this.looks.get(e.pointerId);
      if (lp) {
        lp.x = e.clientX;
        lp.y = e.clientY;
        lp.pinched = true;
        lp.moved = true;
      }
      const pair = this._touchPairMetrics();
      if (this._pinchDist > 4 && pair.dist > 4) {
        const step = computePinchStep(this._pinchDist, pair.dist, this._pinchSmoothLog);
        this._pinchSmoothLog = step.smoothLog;
        this.zoom *= step.ratio;
        const dt = _ptClamp((now - (this._pinchLastMs || now)) * 0.001, 0.006, 0.06);
        const instVel = _ptClamp(step.scaleDelta / dt, -3.2, 3.2);
        this._pinchVel = this._pinchVel * 0.62 + instVel * 0.38;
        this._pinchLastMs = now;
        this._dispatchPinchEvent(this.el, step.scaleDelta, step.ratio, pair.cx, pair.cy);
      }
      this._pinchDist = pair.dist;
      this._pinchCenter.x = pair.cx;
      this._pinchCenter.y = pair.cy;
      return;
    }

    const s = this.stick;
    if (e.pointerId === s.id) {
      if (now < this._pinchReleaseUntil) return;
      const dist = Math.hypot(e.clientX - s.sx, e.clientY - s.sy);
      if (dist > TAP_SLOP) { s.moved = true; this._cancelPendingTap(); }
      if (!s.engaged && dist > STICK_ACTIVATE_SLOP) {
        const m = 24 + STICK_RADIUS;
        s.ox = _ptClamp(s.sx, m, window.innerWidth - m);
        s.oy = _ptClamp(s.sy, m, window.innerHeight - m);
        s.engaged = true;
      }
      if (s.engaged) this._drawStick(e.clientX, e.clientY);
      return;
    }

    const p = this.looks.get(e.pointerId);
    if (!p) return;
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > TAP_SLOP) { p.moved = true; this._cancelPendingTap(); }

    // 180ms post-pinch lift guard: lifting Finger 1 slightly before Finger 2 NEVER whips the camera!
    if (now < this._pinchReleaseUntil) {
      p.x = e.clientX;
      p.y = e.clientY;
      return;
    }

    const k = e.pointerType === 'mouse' ? 1 : 1.25;
    this.lookDX += (e.clientX - p.x) * k;
    this.lookDY += (e.clientY - p.y) * k;
    p.x = e.clientX;
    p.y = e.clientY;
    this.lastLookAt = now;
  }

  _emitCleanTap(x, y, now) {
    // Check double-tap (< 400ms and < 42px apart without pinching)
    const isDouble = (now - this._lastTap.t) < DOUBLE_TAP_MS
      && Math.hypot(x - this._lastTap.x, y - this._lastTap.y) < DOUBLE_TAP_PX;

    if (this._inCosmicZoom()) {
      const scz = window.SeamlessCosmicZoom;
      if (isDouble) {
        this._lastTap.t = 0;
        if (typeof scz.handleDoubleTap === 'function' && scz.handleDoubleTap(x, y)) return;
      } else {
        this._lastTap = { x, y, t: now };
      }
      if (typeof scz.handleTap === 'function' && scz.handleTap(x, y)) return;
    }

    if (isDouble) {
      this._cancelPendingTap();
      const firstPick = this._lastTap.pick || null;
      this._lastTap = { x: 0, y: 0, t: 0, pick: null };
      let consumed = false;
      if (typeof this.onDoubleTap === 'function') {
        consumed = this.onDoubleTap(x, y, { firstPick }) === true;
      }
      if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
        try { window.dispatchEvent(new CustomEvent('sso:doubletap', { detail: { x, y } })); } catch {}
      }
      if (consumed) return;
    } else {
      const inSpaceRoam = typeof window !== 'undefined'
        && window.__cosmicGame?.G?.state === 'run'
        && window.__cosmicGame?.G?.phase === 'roam'
        && !window.__cosmicGame?.G?.starChartOpen
        && !window.__cosmicGame?.G?.challengeOpen;
      const firstPick = (inSpaceRoam && typeof window.ObjectTracker?.pickAtScreen === 'function')
        ? (window.ObjectTracker.pickAtScreen(x, y) || null)
        : null;
      this._lastTap = { x, y, t: now, pick: firstPick };
      // During space roam, hold single-tap tap-to-fly briefly (~230ms) so Tap #1 of a
      // double-tap NEVER whips the camera off the targeted world before Tap #2 lands!
      if (inSpaceRoam && typeof this.onDoubleTap === 'function') {
        this._cancelPendingTap();
        this._pendingTapTimer = setTimeout(() => {
          this._pendingTapTimer = null;
          this.onTap?.(x, y);
        }, 230);
        return;
      }
    }

    this.onTap?.(x, y);
  }

  _up(e, cancelled = false) {
    const now = performance.now();
    this._touches.delete(e.pointerId);

    if (this._pinchActive) {
      this.looks.delete(e.pointerId);
      if (this.stick.id === e.pointerId) this._releaseStick();
      // Keep 180ms lift guard so remaining finger never whips camera
      this._pinchReleaseUntil = now + PINCH_RELEASE_GUARD_MS;
      if (this._touches.size >= 2) {
        const pair = this._touchPairMetrics();
        this._pinchDist = pair.dist;
        this._pinchCenter.x = pair.cx;
        this._pinchCenter.y = pair.cy;
      } else {
        this._pinchActive = false;
        this._pinchDist = 0;
        this._pinchSmoothLog = 0;
        // Re-anchor remaining finger position so it resumes gently after 180ms guard
        for (const [id, pt] of this._touches.entries()) {
          const lp = this.looks.get(id);
          if (lp) {
            lp.x = pt.x; lp.y = pt.y; lp.pinched = true; lp.moved = true;
          }
        }
      }
      return;
    }

    const s = this.stick;
    if (e.pointerId === s.id) {
      const tap = !cancelled && !s.moved && !s.engaged && (now - s.t0 < TAP_MS) && now >= this._pinchReleaseUntil;
      this._releaseStick();
      if (tap) this._emitCleanTap(e.clientX, e.clientY, now);
      return;
    }

    const p = this.looks.get(e.pointerId);
    if (!p) return;
    const wasPinch = this.looks.size >= 2 || p.pinched;
    this.looks.delete(e.pointerId);
    if (wasPinch) {
      this._pinchReleaseUntil = now + PINCH_RELEASE_GUARD_MS;
      this._pinchDist = this.looks.size >= 2 ? this._pairDist() : 0;
      return;
    }
    this._pinchDist = 0;
    if (!cancelled && !p.moved && (now - p.t0 < TAP_MS) && this.looks.size === 0 && now >= this._pinchReleaseUntil) {
      this._emitCleanTap(e.clientX, e.clientY, now);
    }
  }

  _pairDist() {
    return this._touchPairMetrics().dist;
  }

  _drawStick(px, py) {
    const s = this.stick;
    let dx = px - s.ox, dy = py - s.oy;
    const len = Math.hypot(dx, dy);
    if (len > STICK_RADIUS) { dx *= STICK_RADIUS / len; dy *= STICK_RADIUS / len; }
    const raw = Math.min(1, len / STICK_RADIUS);
    let mag = 0;
    if (raw >= STICK_DEADZONE) {
      const t = (raw - STICK_DEADZONE) / (1 - STICK_DEADZONE);
      // Gentle cubic-linear blend: fine walking precision + crisp full-speed run/fly
      mag = 0.45 * t + 0.55 * t * t * t;
    }
    const clen = Math.hypot(dx, dy);
    s.mag = mag;
    if (clen < 0.001 || mag === 0) { s.x = 0; s.y = 0; }
    else { s.x = (dx / clen) * mag; s.y = (-dy / clen) * mag; }
    if (this.stickEl) {
      this.stickEl.classList.remove('resting');
      this.stickEl.classList.add('active');
      this.stickEl.style.transform = `translate(${s.ox}px, ${s.oy}px)`;
    }
    if (this.knobEl) {
      this.knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  }

  _releaseStick() {
    const s = this.stick;
    s.id = null; s.x = s.y = s.mag = 0; s.engaged = false; s.moved = false;
    if (this.stickEl) {
      this.stickEl.classList.remove('active');
      this.stickEl.classList.toggle('resting', this.touchUI && this.padStyle === 'stick' && this.canUseStick() && !this._inCosmicZoom());
      this.stickEl.style.transform = '';
    }
    if (this.knobEl) {
      this.knobEl.style.transform = '';
    }
  }

  _releaseDpad() {
    this.dpad.id = null;
    this.dpad.x = this.dpad.y = this.dpad.mag = 0;
    this.dpadEl?.querySelectorAll('[data-dir]').forEach(b => b.classList.remove('on'));
  }

  _releaseFlightBtns() {
    const _get = id => (typeof $ === 'function' ? $(id) : document.getElementById(id));
    this._upHeld = false;
    this._downHeld = false;
    this.climbInput = 0;
    this.boostHeld = false;
    for (const id of ['tb-up', 'tb-down', 'tb-boost']) _get(id)?.classList.remove('press');
  }
}
