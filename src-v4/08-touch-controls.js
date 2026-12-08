// ============================================================================
// 08-touch-controls.js — Unified pointer router for the 3D canvas.
//
//  - Touch, left 45% of the screen: floating virtual thumbstick (appears under
//    the thumb, analog with dead zone + response curve).
//  - Touch elsewhere / second finger: drag to orbit the camera, two fingers to
//    pinch-zoom.
//  - Mouse: drag to orbit, wheel to zoom.
//  - Any quick, short press (touch or mouse) is a tap (autopilot target in
//    space, walk-to on surfaces). Drags never fire taps, fixing v1's accidental
//    autopilot retargeting on every touch.
// ============================================================================
const STICK_RADIUS = 58;
const STICK_DEADZONE = 0.1;
const TAP_MS = 300;
const TAP_SLOP = 12;

class PointerRouter {
  constructor({ el, stickEl, knobEl, canUseStick, onTap }) {
    this.el = el;
    this.stickEl = stickEl;
    this.knobEl = knobEl;
    this.canUseStick = canUseStick;
    this.onTap = onTap;
    this.touchUI = false;
    this.autoTouch = true;  // settings can pin touch UI on/off

    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, mag: 0, t0: 0, moved: false };
    this.looks = new Map(); // pointerId -> { x, y, sx, sy, t0, moved, mouse }
    this.lookDX = 0;
    this.lookDY = 0;
    this.zoom = 1;          // multiplicative, consumed per frame
    this.lastLookAt = 0;
    this._pinchDist = 0;

    el.addEventListener('pointerdown', e => this._down(e));
    window.addEventListener('pointermove', e => this._move(e), { passive: true });
    window.addEventListener('pointerup', e => this._up(e));
    window.addEventListener('pointercancel', e => this._up(e, true));
    el.addEventListener('wheel', e => {
      e.preventDefault();
      this.zoom *= Math.exp(clamp(e.deltaY, -120, 120) * 0.0012);
    }, { passive: false });
    // Block iOS long-press callouts / double-tap zoom on the canvas.
    el.addEventListener('contextmenu', e => e.preventDefault());
    this.setTouchUI(false);
  }

  setTouchUI(on) {
    this.touchUI = on;
    document.body.classList.toggle('touch-ui', on);
    if (!on) this._releaseStick();
  }

  // Analog move vector in screen space: x right, y up. mag 0..1.
  get move() { return this.stick; }

  consumeLook() {
    const d = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = 0; this.lookDY = 0;
    return d;
  }
  consumeZoom() { const z = this.zoom; this.zoom = 1; return z; }
  get dragging() { return this.looks.size > 0; }
  get stickActive() { return this.stick.id !== null; }

  reset() {
    this._releaseStick();
    this.looks.clear();
    this.lookDX = this.lookDY = 0;
    this.zoom = 1;
  }

  _down(e) {
    const isTouch = e.pointerType === 'touch' || e.pointerType === 'pen';
    if (isTouch && !this.touchUI && this.autoTouch) this.setTouchUI(true); // auto-enable on first real touch
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { this.el.setPointerCapture(e.pointerId); } catch {}

    const allowStick = isTouch && this.touchUI && this.stick.id === null && this.canUseStick();
    if (allowStick && e.clientX < Math.min(window.innerWidth * 0.34, 340) && e.clientY > window.innerHeight * 0.36) {
      const m = 24 + STICK_RADIUS;
      const s = this.stick;
      s.id = e.pointerId;
      s.ox = clamp(e.clientX, m, window.innerWidth - m);
      s.oy = clamp(e.clientY, m, window.innerHeight - m);
      s.x = s.y = s.mag = 0;
      s.t0 = performance.now(); s.sx = e.clientX; s.sy = e.clientY; s.moved = false;
      this._drawStick(e.clientX, e.clientY);
      return;
    }
    this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: performance.now(), moved: false });
    if (this.looks.size === 2) this._pinchDist = this._pairDist();
  }

  _move(e) {
    const s = this.stick;
    if (e.pointerId === s.id) {
      if (Math.hypot(e.clientX - s.sx, e.clientY - s.sy) > TAP_SLOP) s.moved = true;
      this._drawStick(e.clientX, e.clientY);
      return;
    }
    const p = this.looks.get(e.pointerId);
    if (!p) return;
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > TAP_SLOP) p.moved = true;
    if (this.looks.size >= 2) {
      p.x = e.clientX; p.y = e.clientY;
      const d = this._pairDist();
      if (this._pinchDist > 0 && d > 0) this.zoom *= this._pinchDist / d;
      this._pinchDist = d;
      return;
    }
    const k = e.pointerType === 'mouse' ? 1 : 1.25; // touch needs a little more gain
    this.lookDX += (e.clientX - p.x) * k;
    this.lookDY += (e.clientY - p.y) * k;
    p.x = e.clientX; p.y = e.clientY;
    this.lastLookAt = performance.now();
  }

  _up(e, cancelled = false) {
    const s = this.stick;
    if (e.pointerId === s.id) {
      const tap = !cancelled && !s.moved && performance.now() - s.t0 < TAP_MS;
      this._releaseStick();
      if (tap) this.onTap(e.clientX, e.clientY);
      return;
    }
    const p = this.looks.get(e.pointerId);
    if (!p) return;
    this.looks.delete(e.pointerId);
    this._pinchDist = this.looks.size === 2 ? this._pairDist() : 0;
    if (!cancelled && !p.moved && performance.now() - p.t0 < TAP_MS && this.looks.size === 0) this.onTap(e.clientX, e.clientY);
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
    const mag = raw < STICK_DEADZONE ? 0 : Math.pow((raw - STICK_DEADZONE) / (1 - STICK_DEADZONE), 1.25);
    const clen = Math.hypot(dx, dy);
    s.mag = mag;
    if (clen < 0.001 || mag === 0) { s.x = 0; s.y = 0; }
    else { s.x = (dx / clen) * mag; s.y = (-dy / clen) * mag; }
    this.stickEl.classList.add('active');
    this.stickEl.style.transform = `translate(${s.ox}px, ${s.oy}px)`;
    this.knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  _releaseStick() {
    const s = this.stick;
    s.id = null; s.x = s.y = s.mag = 0;
    if (this.stickEl) {
      this.stickEl.classList.remove('active');
      this.stickEl.style.transform = '';
      this.knobEl.style.transform = '';
    }
  }
}
