// ============================================================================
// 08-touch-controls.js — Unified pointer router for the 3D canvas (v5.2).
//
//  - Reliable iPad / iPadOS / tablet detection (maxTouchPoints, ontouchstart,
//    any-pointer: coarse, plus instant flip on first touch/pen pointerdown).
//  - touchMode: 'auto' | 'stick' | 'arrows' | 'off' (persisted to SAVE.touchMode).
//  - Visible resting semi-translucent virtual joystick in bottom-left safe area
//    that smoothly snaps under the thumb when dragging in the left 40% zone
//    and glides back on release. Quick taps (<300ms, <14px) anywhere on canvas
//    ALWAYS fire onTap(x, y) — even inside the left 40% zone!
//  - Ergonomic 4-way Arrow D-Pad (#touch-dpad) with smooth thumb-slide &
//    diagonal support, plus quick Joystick <-> Arrows pill (#btn-pad-toggle).
//  - Vertical flight / drone touch buttons (#space-touch-btns: #tb-up,
//    #tb-down, #tb-boost) exposing pointer.climbInput & pointer.boostHeld.
//  - Smooth two-finger pinch-to-zoom with lift-drift suppression.
// ============================================================================
const STICK_RADIUS = 58;
const STICK_DEADZONE = 0.08;
const STICK_ACTIVATE_SLOP = 10;
const TAP_MS = 300;
const TAP_SLOP = 14;

function detectTouchDevice() {
  try {
    if ((navigator.maxTouchPoints || 0) > 0) return true;
    if ('ontouchstart' in window) return true;
    if (window.matchMedia && window.matchMedia('(any-pointer: coarse)').matches) return true;
  } catch {}
  return false;
}

class PointerRouter {
  constructor({ el, stickEl, knobEl, canUseStick, onTap, onDown = null }) {
    this.el = el;
    this.stickEl = stickEl || $('vstick') || $('stick');
    this.knobEl = knobEl || $('vstick-knob') || $('knob');
    this.canUseStick = canUseStick;
    this.onTap = onTap;
    this.onDown = onDown;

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

    this.looks = new Map(); // pointerId -> { x, y, sx, sy, t0, moved, pinched }
    this.lookDX = 0;
    this.lookDY = 0;
    this.zoom = 1;          // multiplicative, consumed per frame
    this.lastLookAt = 0;
    this._pinchDist = 0;
    this._pinchReleaseUntil = 0;
    this._moveOut = { x: 0, y: 0, mag: 0 };

    this._ensureTouchDOM();
    this._bindCanvas();
    this._bindStickResting();
    this._bindDpad();
    this._bindPadToggle();
    this._bindFlightButtons();

    this.setTouchMode(typeof SAVE !== 'undefined' ? (SAVE.touchMode || 'auto') : 'auto', { persist: false });
  }

  // Provide clean fallback DOM + styles if template.html doesn't include them yet.
  _ensureTouchDOM() {
    const hasTemplateDpad = !!$('touch-dpad');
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
    this.dpadEl = $('touch-dpad');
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
    this.padToggleEl = $('btn-pad-toggle');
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
    this.flightBtnsEl = $('space-touch-btns');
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
    el.addEventListener('pointerdown', e => this._down(e));
    window.addEventListener('pointermove', e => this._move(e), { passive: true });
    window.addEventListener('pointerup', e => this._up(e));
    window.addEventListener('pointercancel', e => this._up(e, true));
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoom *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0012);
    }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  _bindStickResting() {
    if (!this.stickEl) return;
    this.stickEl.addEventListener('pointerdown', e => {
      if (!this.touchUI || this.padStyle !== 'stick' || !this.canUseStick()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      try { this.stickEl.setPointerCapture(e.pointerId); } catch {}
      const rect = this.stickEl.getBoundingClientRect();
      const s = this.stick;
      s.id = e.pointerId;
      s.ox = rect.left + rect.width * 0.5;
      s.oy = rect.top + rect.height * 0.5;
      s.sx = e.clientX; s.sy = e.clientY;
      s.t0 = performance.now();
      s.moved = true; // direct press on resting stick always steers immediately
      s.engaged = true;
      this._drawStick(e.clientX, e.clientY);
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
      if (!this.canUseStick()) return;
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
    const wireHold = (id, onDown, onUp) => {
      const el = $(id);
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
    document.body.classList.toggle('touch-ui', this.touchUI);
    if (!this.touchUI) {
      this._releaseStick();
      this._releaseDpad();
      this._releaseFlightBtns();
    }
    this._syncPadClasses();
  }

  _syncPadClasses() {
    const showStick = this.touchUI && this.padStyle === 'stick';
    const showArrows = this.touchUI && this.padStyle === 'arrows';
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
    const active = this.touchUI && this.canUseStick();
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
    if (this.dpad.mag > 0) {
      this._moveOut.x = this.dpad.x;
      this._moveOut.y = this.dpad.y;
      this._moveOut.mag = this.dpad.mag;
      return this._moveOut;
    }
    this._moveOut.x = this.stick.x;
    this._moveOut.y = this.stick.y;
    this._moveOut.mag = this.stick.mag;
    return this._moveOut;
  }

  consumeLook() {
    const d = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = 0; this.lookDY = 0;
    return d;
  }
  consumeZoom() { const z = this.zoom; this.zoom = 1; return z; }
  get dragging() { return this.looks.size > 0; }
  get stickActive() { return (this.stick.id !== null && this.stick.engaged) || this.dpad.id !== null; }

  reset() {
    this._releaseStick();
    this._releaseDpad();
    this._releaseFlightBtns();
    this.looks.clear();
    this.lookDX = this.lookDY = 0;
    this.zoom = 1;
    this._pinchDist = 0;
  }

  _down(e) {
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (isTouch) {
      this.isTouchDevice = true;
      if (!this.touchUI && this.autoTouch) {
        this.padStyle = 'stick';
        this.setTouchUI(true);
      }
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.el.setPointerCapture(e.pointerId); } catch {}
    if (this.looks.size === 0 && this.stick.id === null) {
      this.onDown?.(e.clientX, e.clientY);
    }

    // Left 40% movement zone: arm pending stick gesture (never eats quick taps!)
    const inLeftZone = e.clientX < Math.min(window.innerWidth * 0.40, 420) && e.clientY > window.innerHeight * 0.30;
    const allowStick = isTouch && this.touchUI && this.padStyle === 'stick' && this.stick.id === null && this.canUseStick();
    if (allowStick && inLeftZone) {
      const s = this.stick;
      s.id = e.pointerId;
      s.sx = e.clientX; s.sy = e.clientY;
      s.ox = e.clientX; s.oy = e.clientY;
      s.x = s.y = s.mag = 0;
      s.t0 = performance.now();
      s.moved = false;
      s.engaged = false; // wait until movement > STICK_ACTIVATE_SLOP before grabbing stick
      return;
    }

    this.looks.set(e.pointerId, {
      x: e.clientX, y: e.clientY,
      sx: e.clientX, sy: e.clientY,
      t0: performance.now(),
      moved: false,
      pinched: false
    });
    if (this.looks.size >= 2) {
      for (const lp of this.looks.values()) lp.pinched = true;
      this._pinchDist = this._pairDist();
    }
  }

  _move(e) {
    const s = this.stick;
    if (e.pointerId === s.id) {
      const dist = Math.hypot(e.clientX - s.sx, e.clientY - s.sy);
      if (dist > TAP_SLOP) s.moved = true;
      if (!s.engaged && dist > STICK_ACTIVATE_SLOP) {
        const m = 24 + STICK_RADIUS;
        s.ox = clamp(s.sx, m, window.innerWidth - m);
        s.oy = clamp(s.sy, m, window.innerHeight - m);
        s.engaged = true;
      }
      if (s.engaged) this._drawStick(e.clientX, e.clientY);
      return;
    }

    const p = this.looks.get(e.pointerId);
    if (!p) return;
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > TAP_SLOP) p.moved = true;
    if (this.looks.size >= 2) {
      p.pinched = true;
      p.x = e.clientX; p.y = e.clientY;
      const d = this._pairDist();
      if (this._pinchDist > 4 && d > 4) {
        const ratio = clamp(this._pinchDist / d, 0.85, 1.18);
        this.zoom *= ratio;
      }
      this._pinchDist = d;
      return;
    }
    // Suppress accidental single-finger camera drift right after lifting one pinch finger
    if (performance.now() < this._pinchReleaseUntil) {
      p.x = e.clientX; p.y = e.clientY;
      return;
    }
    const k = e.pointerType === 'mouse' ? 1 : 1.25;
    this.lookDX += (e.clientX - p.x) * k;
    this.lookDY += (e.clientY - p.y) * k;
    p.x = e.clientX; p.y = e.clientY;
    this.lastLookAt = performance.now();
  }

  _up(e, cancelled = false) {
    const s = this.stick;
    if (e.pointerId === s.id) {
      const tap = !cancelled && !s.moved && !s.engaged && (performance.now() - s.t0 < TAP_MS);
      this._releaseStick();
      if (tap) this.onTap(e.clientX, e.clientY);
      return;
    }
    const p = this.looks.get(e.pointerId);
    if (!p) return;
    const wasPinch = this.looks.size >= 2 || p.pinched;
    this.looks.delete(e.pointerId);
    if (wasPinch) {
      this._pinchReleaseUntil = performance.now() + 140;
      this._pinchDist = this.looks.size >= 2 ? this._pairDist() : 0;
      return;
    }
    this._pinchDist = 0;
    if (!cancelled && !p.moved && (performance.now() - p.t0 < TAP_MS) && this.looks.size === 0) {
      this.onTap(e.clientX, e.clientY);
    }
  }

  _pairDist() {
    const [a, b] = [...this.looks.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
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
      this.stickEl.classList.toggle('resting', this.touchUI && this.padStyle === 'stick' && this.canUseStick());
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
    this._upHeld = false;
    this._downHeld = false;
    this.climbInput = 0;
    this.boostHeld = false;
    for (const id of ['tb-up', 'tb-down', 'tb-boost']) $(id)?.classList.remove('press');
  }
}
