// ============================================================================
// 02c-platform.js — Device detection, GPU resource disposal, adaptive quality
// tiers and robust viewport / orientation handling (iPad-first).
// ============================================================================

// --- Device & preference detection --------------------------------------
const PLATFORM = (() => {
  const ua = navigator.userAgent || '';
  const mm = q => { try { return window.matchMedia(q).matches; } catch { return false; } };
  const iPadOS = /iPad/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  const iOS = iPadOS || /iPhone|iPod/.test(ua);
  const coarse = mm('(pointer: coarse)');
  const fine = mm('(pointer: fine)');
  const touchCapable = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
  const params = new URLSearchParams(location.search || '');
  return {
    iOS, iPadOS,
    touchPrimary: coarse || (touchCapable && !fine),
    touchCapable,
    reducedMotion: mm('(prefers-reduced-motion: reduce)'),
    dpr: window.devicePixelRatio || 1,
    params
  };
})();

// --- Shared GPU resource registry + safe disposal ---------------------------
// Anything registered here (shared primitive geometries, cached materials,
// cached planet textures, particle sprites) is never disposed by disposeTree.
const SHARED_GPU = new WeakSet();
function markShared(...objs) {
  for (const o of objs) if (o) SHARED_GPU.add(o);
  return objs[0];
}

function disposeTexture(tex) {
  if (tex && tex.isTexture && !SHARED_GPU.has(tex)) tex.dispose();
}

function disposeMaterial(m) {
  if (!m || SHARED_GPU.has(m)) return;
  if (m.map) disposeTexture(m.map);
  if (m.uniforms) {
    for (const u of Object.values(m.uniforms)) {
      if (u && u.value && u.value.isTexture) disposeTexture(u.value);
    }
  }
  m.dispose();
}

function disposeTree(root) {
  if (!root) return;
  root.traverse(o => {
    if (o.geometry && !SHARED_GPU.has(o.geometry)) o.geometry.dispose();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach(disposeMaterial);
      else disposeMaterial(o.material);
    }
    if (o.isInstancedMesh) o.dispose();
  });
}

// Dispose and detach every child of a group (the group itself stays alive).
function disposeChildren(group) {
  for (const c of [...group.children]) disposeTree(c);
  group.clear();
}

// --- Adaptive quality tiers ---------------------------------------------
// The scene is always rendered into an offscreen target and composited, so
// MSAA must live on that target (renderer-level antialias is useless here).
const QUALITY_TIERS = [
  { id: 'low', dpr: 1.0, msaa: 0, bloomScale: 0.25, blurIters: 1, particles: 0.5 },
  { id: 'medium', dpr: 1.5, msaa: 2, bloomScale: 0.25, blurIters: 1, particles: 0.8 },
  { id: 'high', dpr: 2.0, msaa: 4, bloomScale: 0.5, blurIters: 2, particles: 1.0 }
];

class QualityManager {
  constructor({ forced = null, onChange }) {
    this.onChange = onChange;
    this.forced = forced && QUALITY_TIERS.findIndex(t => t.id === forced) >= 0 ? forced : null;
    // Tablets/phones start at medium, desktops at high. Auto-tuning adjusts from there.
    const start = this.forced || (PLATFORM.touchPrimary || PLATFORM.iOS ? 'medium' : 'high');
    this.idx = QUALITY_TIERS.findIndex(t => t.id === start);
    this.samples = [];
    this.slowFor = 0;
    this.fastFor = 0;
    this.cooldown = 2.5;
    this.downgrades = 0;
    this.lastNow = 0;
  }

  get tier() { return QUALITY_TIERS[this.idx]; }

  // Feed real wall-clock frame time (not the clamped sim dt).
  frame(now) {
    if (!this.lastNow) { this.lastNow = now; return; }
    const ms = now - this.lastNow;
    this.lastNow = now;
    if (this.forced || document.hidden || ms > 250) return; // tab switches / stalls are not perf data
    this.samples.push(ms);
    if (this.samples.length > 45) this.samples.shift();
    if (this.cooldown > 0) { this.cooldown -= ms / 1000; return; }
    if (this.samples.length < 30) return;
    const avg = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    if (avg > 21.5) { this.slowFor += ms / 1000; this.fastFor = 0; }
    else if (avg < 17.6) { this.fastFor += ms / 1000; this.slowFor = 0; }
    else { this.slowFor = 0; this.fastFor = 0; }

    if (this.slowFor > 1.2 && this.idx > 0) {
      this.downgrades++;
      this.set(this.idx - 1);
    } else if (this.fastFor > 9 && this.idx < QUALITY_TIERS.length - 1 && this.downgrades < 2) {
      // Only climb back if we have not repeatedly failed at the higher tier.
      this.set(this.idx + 1);
    }
  }

  set(idx) {
    this.idx = clamp(idx, 0, QUALITY_TIERS.length - 1);
    this.samples.length = 0;
    this.slowFor = this.fastFor = 0;
    this.cooldown = 2.5;
    this.onChange?.(this.tier);
  }
}

// --- Viewport / orientation ------------------------------------------------
// iOS fires `resize` before the final size during rotation; re-measure on the
// next frames and again after a short delay so the canvas never lags a turn.
function watchViewport(apply) {
  let raf = 0;
  const schedule = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => apply(window.innerWidth, window.innerHeight));
  };
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', () => { schedule(); setTimeout(schedule, 350); });
  window.visualViewport?.addEventListener('resize', schedule);
  return schedule;
}
