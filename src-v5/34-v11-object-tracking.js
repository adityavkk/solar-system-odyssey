// ============================================================================
// 34-v11-object-tracking.js — Double-Click Object Tracking, Smart Auto-Approach
// & Responsive Pseudogravity Orbit Follow (v11 Navigation Engine)
//
// Prior-art synthesis:
//   - EVE Online: effortless double-click entity lock, distance-adaptive warp vs
//     sub-light intercept, crisp corner-bracket reticle & Overview row lock.
//   - Outer Wilds: co-moving target reference frame (exact body velocity carry)
//     so fast-orbiting moons, comets & stations never slip out from under hull.
//   - KSP / Elite Dangerous: softened inverse-square central pseudogravity well
//     (mu = v_orb^2 * r_ideal), tangential orbital insertion (never head-on),
//     live player agency (steer to tilt inclination / reverse orbit, throttle or
//     climb/dive to skim low or climb high), and Boost slingshot escape velocity.
// ============================================================================

const ObjectTracker = (() => {
  const _clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const _lerp = (a, b, t) => a + (b - a) * t;
  const _damp = (a, b, lambda, dt) => {
    const k = 1 - Math.exp(-Math.max(0, lambda) * Math.max(0, dt));
    return a + (b - a) * k;
  };
  const _esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;'
  ));

  // Minimal Vector3 fallback ONLY if THREE is unavailable; normally uses THREE.Vector3
  function _vec3(x = 0, y = 0, z = 0) {
    if (typeof THREE !== 'undefined' && THREE?.Vector3) return new THREE.Vector3(x, y, z);
    return {
      x, y, z,
      set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
      copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
      clone() { return _vec3(this.x, this.y, this.z); },
      add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
      sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; },
      subVectors(a, b) { this.x = a.x - b.x; this.y = a.y - b.y; this.z = a.z - b.z; return this; },
      addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; },
      multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; },
      lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; },
      length() { return Math.hypot(this.x, this.y, this.z); },
      distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); },
      distanceToSquared(v) { const dx = this.x - v.x, dy = this.y - v.y, dz = this.z - v.z; return dx * dx + dy * dy + dz * dz; },
      dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; },
      crossVectors(a, b) {
        const ax = a.x, ay = a.y, az = a.z, bx = b.x, by = b.y, bz = b.z;
        this.x = ay * bz - az * by;
        this.y = az * bx - ax * bz;
        this.z = ax * by - ay * bx;
        return this;
      },
      normalize() {
        const l = this.length();
        if (l > 1e-8) { this.x /= l; this.y /= l; this.z /= l; }
        return this;
      },
      lerp(v, t) {
        this.x += (v.x - this.x) * t;
        this.y += (v.y - this.y) * t;
        this.z += (v.z - this.z) * t;
        return this;
      }
    };
  }

  // Pre-allocated zero-GC scratch vectors
  const _tmpPos = _vec3();
  const _tmpCamPos = _vec3();
  const _tmpToP = _vec3();
  const _tmpProj = _vec3();
  const _tmpRayDir = _vec3();
  const _tmpRayNear = _vec3();
  const _tmpRVec = _vec3();
  const _tmpRHat = _vec3();
  const _tmpTHat = _vec3();
  const _tmpHHat = _vec3();
  const _tmpVRad = _vec3();
  const _tmpVTan = _vec3();
  const _tmpAcc = _vec3();
  const _tmpAim = _vec3();
  const _tmpDesVel = _vec3();
  const _tmpDBody = _vec3();
  const _tmpWorldVel = _vec3();
  const _tmpUp = _vec3(0, 1, 0);
  const _tmpCross = _vec3();
  const _tmpBodyOut = _vec3();

  // --- Safe Global Context Accessors -----------------------------------------
  function _getWorld(ctx) {
    return ctx?.world || (typeof world !== 'undefined' ? world : null);
  }
  function _getSigs(ctx) {
    return ctx?.sigs || ctx?.signatures || (typeof signatures !== 'undefined' ? signatures : null);
  }
  function _getStations(ctx, w) {
    const list = [];
    const seen = new Set();
    const pushSt = (st, fallbackId) => {
      if (!st || seen.has(st)) return;
      const p = st.worldPos || st.root?.position || st.pos;
      if (!p) return;
      seen.add(st);
      list.push({
        id: st.id || fallbackId || 'orbital_station',
        name: st.name || 'Odyssey Orbital Station',
        radius: st.radius || 2.2,
        pos: p,
        obj: st
      });
    };
    if (ctx?.station) pushSt(ctx.station, 'orbital_station');
    if (ctx?.orbitalStation) pushSt(ctx.orbitalStation, 'orbital_station');
    if (w?.station) pushSt(w.station, 'orbital_station');
    if (Array.isArray(w?.stations)) {
      for (let i = 0; i < w.stations.length; i++) pushSt(w.stations[i], `station_${i}`);
    }
    if (typeof orbitalStation !== 'undefined' && orbitalStation) {
      pushSt(orbitalStation, 'orbital_station');
    }
    return list;
  }
  function _iterBodies(w) {
    if (!w || !w.bodies) return [];
    if (typeof w.bodies.values === 'function') return [...w.bodies.values()];
    if (Array.isArray(w.bodies)) return w.bodies;
    if (typeof w.bodies === 'object') return Object.values(w.bodies);
    return [];
  }
  function _getBodyRecord(w, id) {
    if (!w || !w.bodies || !id) return null;
    if (typeof w.bodies.get === 'function') return w.bodies.get(id) || null;
    if (Array.isArray(w.bodies)) return w.bodies.find(b => b && b.id === id) || null;
    return w.bodies[id] || null;
  }
  function _getBodyPos(w, rec, out) {
    if (!rec) return null;
    if (w && typeof w.getBodyWorldPos === 'function' && rec.id) {
      const res = w.getBodyWorldPos(rec.id, out);
      if (res) return out.copy(res);
    }
    const p = rec.worldPos || rec.pos || rec.mesh?.position;
    return p ? out.copy(p) : null;
  }
  function _iterSigs(sigs) {
    if (!sigs) return [];
    if (Array.isArray(sigs.items)) return sigs.items;
    if (Array.isArray(sigs.list)) return sigs.list;
    if (Array.isArray(sigs)) return sigs;
    if (typeof sigs.values === 'function') return [...sigs.values()];
    return [];
  }
  function _getSigItem(sigs, id) {
    if (!sigs || !id) return null;
    if (typeof sigs.get === 'function') return sigs.get(id) || null;
    const arr = _iterSigs(sigs);
    return arr.find(it => it && (it.id === id || it.def?.id === id)) || null;
  }
  function _isTouchDevice(ctx) {
    const ptr = ctx?.pointer || (typeof pointer !== 'undefined' ? pointer : null);
    if (ptr && (ptr.touchUI || ptr.isTouchDevice)) return true;
    if (typeof document !== 'undefined' && document.body?.classList?.contains('touch-ui')) return true;
    if (typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0) return true;
    return false;
  }

  // --- Orbital Geometry & Pseudogravity Parameter Solver ---------------------
  function computeOrbitParams(radius, ringOuter = 0, kind = 'world', id = '', sigOrbitR = 0) {
    const r = Math.max(0.5, Number(radius) || 1);
    const hasRings = ringOuter > r * 1.05;
    let idealR, minR, maxR;

    if (kind === 'sig') {
      const baseR = sigOrbitR > 0 ? sigOrbitR * 1.2 : Math.max(6.5, r * 2.15 + 3.2);
      idealR = _clamp(baseR, 5.5, 16.0);
      minR = Math.max(3.2, idealR * 0.54);
      maxR = Math.max(idealR * 2.4, 18.0);
    } else if (kind === 'station') {
      idealR = _clamp(Math.max(7.2, r * 2.15 + 3.2), 6.5, 14.0);
      minR = Math.max(3.8, r + 2.2);
      maxR = Math.max(idealR * 2.4, 20.0);
    } else if (id === 'sun') {
      idealR = Math.max(r * 2.55, _clamp(r * 2.15 + 3.2, 6.5, r * 2.6 + 12));
      minR = r * 1.68 + 4.0;
      maxR = idealR * 2.4;
    } else if (hasRings) {
      minR = Math.max(r * 1.4 + 2.2, ringOuter + 6.5);
      idealR = Math.max(ringOuter + Math.max(14, r * 0.55), _clamp(r * 2.15 + 3.2, 6.5, r * 2.6 + 12));
      maxR = Math.max(idealR * 2.25, idealR + 36);
    } else {
      // Exact formula for planets, moons, dwarfs, asteroids & comets
      idealR = _clamp(r * 2.15 + 3.2, 6.5, r * 2.6 + 12);
      minR = Math.max(r * 1.32 + 2.1, r + 2.4);
      if (minR > idealR * 0.82) minR = idealR * 0.82;
      maxR = Math.max(idealR * 2.45, idealR + 18);
    }

    // Insertion standoff (grazing orbital entry point, never colliding head-on)
    const insertR = hasRings
      ? Math.max(idealR, ringOuter + 14)
      : Math.max(idealR, kind === 'world' ? r * 2.15 + 4.5 : idealR + 1.2);

    // Graceful Kepler-scaled visual orbital speed (14s small moons/probes -> 49s Saturn)
    const vOrbTarget = _clamp(0.88 * Math.pow(idealR, 0.62), 1.85, 16.0);
    const soft = (0.12 * idealR) * (0.12 * idealR);
    // Exact softened gravitational parameter mu so circular equilibrium holds at r = idealR:
    //   a_grav(idealR) = mu * idealR / (idealR^2 + soft) === vOrbTarget^2 / idealR
    const mu = (vOrbTarget * vOrbTarget * (idealR * idealR + soft)) / idealR;

    return { idealR, insertR, minR, maxR, vOrbTarget, soft, mu };
  }

  function resolveEntity(ref, ctx, outPos = _tmpBodyOut) {
    if (!ref || !ref.kind) return null;
    const w = _getWorld(ctx);
    const sigs = _getSigs(ctx);
    const findBase = ctx?.findBaseByBody || (typeof findBaseByBody === 'function' ? findBaseByBody : null);
    const bodyMetaFn = ctx?.getBodyMeta || (typeof getBodyMeta === 'function' ? getBodyMeta : null);

    if (ref.kind === 'world' || ref.kind === 'body') {
      const rec = _getBodyRecord(w, ref.id) || ref.entity || null;
      if (!rec) return null;
      if (!_getBodyPos(w, rec, outPos)) return null;
      const meta = bodyMetaFn ? bodyMetaFn(ref.id) : null;
      const name = rec.def?.name || meta?.name || ref.name || ref.id;
      const radius = rec.radius || 3;
      const ringOuter = rec.def?.rings?.outer || 0;
      const params = computeOrbitParams(radius, ringOuter, 'world', ref.id, 0);
      const landBodyId = findBase ? (findBase(ref.id) ? ref.id : null) : (ref.id !== 'comet' ? ref.id : null);
      const colHex = rec.def?.color || meta?.color || 0x6ee7ff;
      return {
        kind: 'world',
        id: ref.id,
        name,
        pos: outPos,
        radius,
        ringOuter,
        landBodyId,
        accentColor: '#' + (Number(colHex) || 0x6ee7ff).toString(16).padStart(6, '0'),
        rec,
        ...params
      };
    }

    if (ref.kind === 'sig') {
      const it = _getSigItem(sigs, ref.id) || ref.entity || null;
      if (!it || !it.worldPos) return null;
      outPos.copy(it.worldPos);
      const def = it.def || {};
      const name = def.shortName || def.name || ref.name || ref.id;
      const radius = Math.max(1.2, (def.orbitRadius || 4.5) * 0.42);
      const params = computeOrbitParams(radius, 0, 'sig', ref.id, def.orbitRadius || 4.8);
      const linked = def.linkedBody || null;
      const landBodyId = linked && (!findBase || findBase(linked)) ? linked : null;
      const colHex = def.color || 0xffd166;
      return {
        kind: 'sig',
        id: ref.id,
        name,
        pos: outPos,
        radius,
        ringOuter: 0,
        landBodyId,
        accentColor: '#' + (Number(colHex) || 0xffd166).toString(16).padStart(6, '0'),
        rec: it,
        ...params
      };
    }

    if (ref.kind === 'station') {
      const stations = _getStations(ctx, w);
      const st = stations.find(s => s.id === ref.id) || stations[0] || null;
      if (!st) return null;
      outPos.copy(st.pos);
      const params = computeOrbitParams(st.radius, 0, 'station', st.id, 0);
      return {
        kind: 'station',
        id: st.id,
        name: st.name,
        pos: outPos,
        radius: st.radius,
        ringOuter: 0,
        landBodyId: null,
        accentColor: '#6ee7ff',
        rec: st.obj,
        ...params
      };
    }

    return null;
  }

  // --- Diegetic Reticle + Minimal Tracking Chip DOM Manager ------------------
  let _uiInit = false;
  let _retEl = null;
  let _retBox = null;
  let _retStatus = null;
  let _retMeta = null;
  let _chipEl = null;
  let _chipLabel = null;
  let _chipLandBtn = null;
  let _chipUnlockBtn = null;
  let _lastRetVis = false;
  let _lastChipVis = false;
  let _lastLandId = null;

  function _ensureUI(tracker) {
    if (_uiInit || typeof document === 'undefined' || !document.body) return;
    _uiInit = true;

    if (!document.getElementById('v11-object-tracker-css')) {
      const st = document.createElement('style');
      st.id = 'v11-object-tracker-css';
      st.textContent = `
        #ot-reticle {
          position: fixed;
          left: 0;
          top: 0;
          z-index: 6;
          pointer-events: none;
          will-change: transform;
          user-select: none;
        }
        #ot-reticle.hidden { display: none !important; }
        .ot-ret-box {
          position: relative;
          width: 56px;
          height: 56px;
          transform: translate(-50%, -50%);
          transition: width 0.14s ease-out, height 0.14s ease-out;
        }
        .ot-ret-corners {
          position: absolute;
          inset: 0;
          border-radius: 3px;
          background:
            linear-gradient(#6ee7ff, #6ee7ff) 0 0 / 11px 1.8px no-repeat,
            linear-gradient(#6ee7ff, #6ee7ff) 0 0 / 1.8px 11px no-repeat,
            linear-gradient(#6ee7ff, #6ee7ff) 100% 0 / 11px 1.8px no-repeat,
            linear-gradient(#6ee7ff, #6ee7ff) 100% 0 / 1.8px 11px no-repeat,
            linear-gradient(#6ee7ff, #6ee7ff) 0 100% / 11px 1.8px no-repeat,
            linear-gradient(#6ee7ff, #6ee7ff) 0 100% / 1.8px 11px no-repeat,
            linear-gradient(#6ee7ff, #6ee7ff) 100% 100% / 11px 1.8px no-repeat,
            linear-gradient(#6ee7ff, #6ee7ff) 100% 100% / 1.8px 11px no-repeat;
          filter: drop-shadow(0 0 6px rgba(110, 231, 255, 0.72));
        }
        #ot-reticle.approaching .ot-ret-corners {
          animation: otLockPulse 1.15s ease-in-out infinite alternate;
        }
        #ot-reticle.orbiting .ot-ret-corners {
          background:
            linear-gradient(#6ee7ff, #ffd166) 0 0 / 12px 1.8px no-repeat,
            linear-gradient(#6ee7ff, #ffd166) 0 0 / 1.8px 12px no-repeat,
            linear-gradient(#ffd166, #6ee7ff) 100% 0 / 12px 1.8px no-repeat,
            linear-gradient(#ffd166, #6ee7ff) 100% 0 / 1.8px 12px no-repeat,
            linear-gradient(#ffd166, #6ee7ff) 0 100% / 12px 1.8px no-repeat,
            linear-gradient(#ffd166, #6ee7ff) 0 100% / 1.8px 12px no-repeat,
            linear-gradient(#6ee7ff, #ffd166) 100% 100% / 12px 1.8px no-repeat,
            linear-gradient(#6ee7ff, #ffd166) 100% 100% / 1.8px 12px no-repeat;
          filter: drop-shadow(0 0 8px rgba(255, 209, 102, 0.55));
        }
        .ot-ret-ring {
          position: absolute;
          inset: -6px;
          border-radius: 50%;
          border: 1px dashed rgba(255, 209, 102, 0.55);
          opacity: 0;
          transition: opacity 0.25s ease;
        }
        #ot-reticle.orbiting .ot-ret-ring {
          opacity: 0.75;
          animation: otSpin 14s linear infinite;
        }
        #ot-reticle.escaping .ot-ret-ring {
          border-color: rgba(255, 214, 102, 0.95);
          animation: otSpin 2.6s linear infinite;
        }
        .ot-ret-tag {
          position: absolute;
          left: calc(100% + 10px);
          top: 50%;
          transform: translateY(-50%);
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding: 4px 8px;
          border-radius: 6px;
          background: rgba(4, 10, 22, 0.78);
          border: 1px solid rgba(110, 231, 255, 0.36);
          border-left: 2px solid #ffd166;
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.52);
          white-space: nowrap;
        }
        #ot-reticle.flip-left .ot-ret-tag {
          left: auto;
          right: calc(100% + 10px);
          border-left: 1px solid rgba(110, 231, 255, 0.36);
          border-right: 2px solid #ffd166;
          align-items: flex-end;
        }
        .ot-ret-status {
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 9px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: #ffd166;
          line-height: 1.15;
        }
        #ot-reticle.approaching .ot-ret-status { color: #7ef0ff; }
        .ot-ret-meta {
          font-family: var(--font-mono, ui-monospace, monospace);
          font-size: 10.5px;
          font-weight: 600;
          letter-spacing: 0.03em;
          color: #eef8ff;
          line-height: 1.2;
        }
        @keyframes otLockPulse {
          from { transform: scale(1.0); opacity: 0.82; }
          to   { transform: scale(1.08); opacity: 1.0; }
        }
        @keyframes otSpin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }

        #ot-chip {
          position: fixed;
          left: 50%;
          top: calc(50px + var(--safe-t, env(safe-area-inset-top, 0px)));
          transform: translateX(-50%);
          z-index: 12;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 4px 6px 4px 11px;
          border-radius: 999px;
          background: rgba(5, 12, 26, 0.84);
          border: 1px solid rgba(110, 231, 255, 0.42);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5), 0 0 16px rgba(110, 231, 255, 0.16);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          color: #e6f5ff;
          font-family: var(--font-ui, system-ui, sans-serif);
          font-size: 11.5px;
          font-weight: 600;
          white-space: nowrap;
          max-width: calc(100vw - 24px);
          pointer-events: auto;
          transition: opacity 0.2s ease, border-color 0.2s ease;
        }
        body.touch-ui #ot-chip {
          top: calc(58px + var(--safe-t, env(safe-area-inset-top, 0px)));
        }
        /* Keep transient orbit-lock banners & toasts cleanly separated from #ot-chip (zero overlap on desktop & iPad) */
        body.ot-chip-visible #banner,
        body:has(#ot-chip:not(.hidden)) #banner {
          top: calc(100px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
        }
        body.touch-ui.ot-chip-visible #banner,
        body.touch-ui:has(#ot-chip:not(.hidden)) #banner {
          top: calc(122px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
        }
        body.ot-chip-visible #v11-levelup-toast {
          margin-top: 6px;
        }
        #ot-chip.hidden { display: none !important; }
        #ot-chip.orbiting {
          border-color: rgba(255, 209, 102, 0.52);
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.52), 0 0 16px rgba(255, 209, 102, 0.18);
        }
        .ot-chip-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #6ee7ff;
          box-shadow: 0 0 8px #6ee7ff;
          flex: none;
        }
        #ot-chip.orbiting .ot-chip-dot {
          background: #ffd166;
          box-shadow: 0 0 9px #ffd166;
        }
        #ot-chip-label {
          overflow: hidden;
          text-overflow: ellipsis;
          letter-spacing: 0.015em;
        }
        .ot-chip-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          min-height: 28px;
          padding: 0 10px;
          border-radius: 999px;
          border: 1px solid rgba(110, 231, 255, 0.34);
          background: rgba(14, 30, 56, 0.72);
          color: #d8f2ff;
          font: 700 11px/1 var(--font-ui, system-ui, sans-serif);
          cursor: pointer;
          transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
        }
        .ot-chip-btn:hover {
          background: rgba(24, 52, 92, 0.9);
          border-color: #6ee7ff;
          color: #ffffff;
        }
        .ot-chip-btn.land {
          border-color: rgba(255, 209, 102, 0.56);
          background: rgba(68, 48, 12, 0.72);
          color: #ffe7a8;
        }
        .ot-chip-btn.land:hover {
          background: rgba(102, 72, 16, 0.92);
          border-color: #ffd166;
          color: #fff8de;
        }
        .ot-chip-btn.hidden { display: none !important; }
        body.touch-ui .ot-chip-btn {
          min-height: 44px;
          min-width: 44px;
          padding: 0 14px;
          font-size: 12.5px;
        }
        @media (pointer: coarse) {
          #ot-chip {
            top: calc(58px + var(--safe-t, env(safe-area-inset-top, 0px)));
          }
          body.ot-chip-visible #banner,
          body:has(#ot-chip:not(.hidden)) #banner {
            top: calc(122px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
          .ot-chip-btn {
            min-height: 44px;
            min-width: 44px;
            padding: 0 14px;
            font-size: 12.5px;
          }
        }
        @media (max-width: 1180px) {
          body:has(#v10-engine-config:not(.hidden)) #ot-chip {
            left: calc((100vw - min(352px, 34.4vw) - 8px) / 2) !important;
            max-width: calc(100vw - min(352px, 34.4vw) - 24px) !important;
          }
        }
        @media (min-width: 681px) and (max-width: 880px) {
          body.phase-roam:not(:has(#v10-engine-config:not(.hidden))) #ot-chip {
            top: calc(56px + var(--safe-t, env(safe-area-inset-top, 0px)));
            max-width: min(460px, calc(100vw - 248px));
          }
          body.phase-roam:not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker:not(.hidden):not(.mt-collapsed)) #ot-chip {
            top: calc(126px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
            max-width: calc(100vw - 24px) !important;
          }
          body.phase-roam:not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker.lead-only:not(.hidden):not(.mt-collapsed)) #ot-chip {
            top: calc(156px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
          body.phase-roam:not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker.has-lead:not(.lead-only):not(.hidden):not(.mt-collapsed)) #ot-chip {
            top: calc(206px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
          body.phase-roam:not(.ov-collapsed):not(:has(#v10-engine-config:not(.hidden))) #ot-chip {
            left: calc(12px + var(--safe-l, env(safe-area-inset-left, 0px))) !important;
            transform: none !important;
            top: calc(108px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
            max-width: calc(100vw - 316px) !important;
          }
          body.phase-roam:not(.ov-collapsed):not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker:not(.hidden):not(.mt-collapsed)) #ot-chip {
            top: calc(126px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
          body.phase-roam:not(.ov-collapsed):not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker.lead-only:not(.hidden):not(.mt-collapsed)) #ot-chip {
            top: calc(156px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
          body.phase-roam:not(.ov-collapsed):not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker.has-lead:not(.lead-only):not(.hidden):not(.mt-collapsed)) #ot-chip {
            top: calc(206px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
          body.phase-roam:not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker:not(.hidden):not(.mt-collapsed)):has(#ot-chip:not(.hidden)) #banner {
            top: calc(188px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
          body.phase-roam:not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker.lead-only:not(.hidden):not(.mt-collapsed)):has(#ot-chip:not(.hidden)) #banner {
            top: calc(218px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
          body.phase-roam:not(:has(#v10-engine-config:not(.hidden))):has(#mission-tracker.has-lead:not(.lead-only):not(.hidden):not(.mt-collapsed)):has(#ot-chip:not(.hidden)) #banner {
            top: calc(268px + var(--safe-t, env(safe-area-inset-top, 0px))) !important;
          }
        }
        body.v6-studio-on #ot-reticle,
        body.v6-studio-on #ot-chip,
        body.v12-tour-active #ot-reticle,
        body.v12-tour-active #ot-chip,
        body.hud-hidden #ot-reticle,
        body.hud-hidden #ot-chip {
          display: none !important;
        }
        .ot-lock-burst {
          position: fixed;
          z-index: 11;
          pointer-events: none;
          width: 52px;
          height: 52px;
          margin: -26px 0 0 -26px;
          border-radius: 50%;
          border: 2px solid #ffd166;
          box-shadow: 0 0 18px rgba(110, 231, 255, 0.8), inset 0 0 10px rgba(255, 209, 102, 0.45);
          animation: otBurst 0.52s cubic-bezier(.16,.84,.3,1) forwards;
        }
        @keyframes otBurst {
          0% { transform: scale(1.45); opacity: 0.95; }
          45% { transform: scale(0.86); opacity: 1; }
          100% { transform: scale(1.7); opacity: 0; }
        }
      `;
      document.head.appendChild(st);
    }

    _retEl = document.createElement('div');
    _retEl.id = 'ot-reticle';
    _retEl.className = 'hidden';
    _retEl.setAttribute('aria-hidden', 'true');
    _retEl.innerHTML =
      `<div class="ot-ret-box">` +
        `<div class="ot-ret-ring"></div>` +
        `<div class="ot-ret-corners"></div>` +
        `<div class="ot-ret-tag">` +
          `<span class="ot-ret-status">LOCKED · APPROACHING</span>` +
          `<span class="ot-ret-meta"></span>` +
        `</div>` +
      `</div>`;
    document.body.appendChild(_retEl);
    _retBox = _retEl.querySelector('.ot-ret-box');
    _retStatus = _retEl.querySelector('.ot-ret-status');
    _retMeta = _retEl.querySelector('.ot-ret-meta');

    _chipEl = document.createElement('div');
    _chipEl.id = 'ot-chip';
    _chipEl.className = 'hidden';
    _chipEl.setAttribute('role', 'status');
    _chipEl.innerHTML =
      `<span class="ot-chip-dot"></span>` +
      `<span id="ot-chip-label">◎ Tracking</span>` +
      `<button type="button" class="ot-chip-btn land hidden" id="ot-chip-land">🚀 Land</button>` +
      `<button type="button" class="ot-chip-btn" id="ot-chip-unlock" aria-label="Unlock tracking">✕ Unlock</button>`;
    _chipEl.addEventListener('pointerdown', e => e.stopPropagation());
    _chipEl.addEventListener('click', e => e.stopPropagation());
    document.body.appendChild(_chipEl);

    _chipLabel = _chipEl.querySelector('#ot-chip-label');
    _chipLandBtn = _chipEl.querySelector('#ot-chip-land');
    _chipUnlockBtn = _chipEl.querySelector('#ot-chip-unlock');

    _chipLandBtn.addEventListener('click', e => {
      e.stopPropagation();
      const bid = _lastLandId || tracker.target?.landBodyId || (tracker.target?.kind === 'world' ? tracker.target.id : null);
      if (!bid) return;
      tracker.release({ reason: 'land', silent: true });
      if (typeof triggerLandTarget === 'function') triggerLandTarget(bid);
      else if (typeof beginAtmosphericDescent === 'function' && typeof findBaseByBody === 'function') {
        const b = findBaseByBody(bid);
        if (b) beginAtmosphericDescent(b);
      }
    });
    _chipUnlockBtn.addEventListener('click', e => {
      e.stopPropagation();
      tracker.release({ reason: 'unlock' });
    });
  }

  function _setChipVisible(vis) {
    const on = !!vis;
    if (_chipEl) _chipEl.classList.toggle('hidden', !on);
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('ot-chip-visible', on);
    }
    _lastChipVis = on;
  }

  function _hideUI() {
    if (_retEl && _lastRetVis) {
      _retEl.classList.add('hidden');
      _lastRetVis = false;
    }
    if (_lastChipVis || (_chipEl && !_chipEl.classList.contains('hidden')) || (typeof document !== 'undefined' && document.body?.classList?.contains('ot-chip-visible'))) {
      _setChipVisible(false);
    }
  }

  function _spawnLockBurst(x, y) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const el = document.createElement('div');
    el.className = 'ot-lock-burst';
    el.style.left = `${x.toFixed(0)}px`;
    el.style.top = `${y.toFixed(0)}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 540);
  }

  // --- Core ObjectTracker State Machine & Pseudogravity Engine ---------------
  const tracker = {
    active: false,
    phase: 'idle',        // 'idle' | 'approaching' | 'orbiting'
    target: null,         // { kind, id, name, landBodyId }
    viaWarp: false,

    // Live orbital parameters (also readable by HUD / tests)
    rIdeal: 12,
    rInsert: 14,
    rMin: 6,
    rMax: 32,
    desiredR: 12,
    currentR: 12,
    mu: 40,
    soft: 1,
    vOrbTarget: 4,
    speedRatio: 1,        // current relative speed / local circular speed
    orbitDir: 1,          // +1 CCW, -1 CW
    incline: 0.09,

    // Internal kinematics in co-moving body frame
    _relPos: _vec3(),
    _relVel: _vec3(),
    _orbitPlaneN: _vec3(0, 1, 0),
    _prevBodyPos: _vec3(),
    _bodyVel: _vec3(),
    _hasPrevBodyPos: false,
    _escapeHoldT: 0,
    _lockT: 0,
    _approachT: 0,
    _syncedThisFrame: false,
    _lastAudioLockAt: 0,

    // ---- 1. Universal Forgiving Entity Picker -------------------------------
    pickAtScreen(clientX, clientY, cameraArg, worldArg, sigsArg, rendererDom) {
      const cam = cameraArg || (typeof camera !== 'undefined' ? camera : null);
      const w = worldArg || (typeof world !== 'undefined' ? world : null);
      const sigs = sigsArg || (typeof signatures !== 'undefined' ? signatures : null);
      if (!cam || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;

      const dom = rendererDom || (typeof renderer !== 'undefined' ? renderer?.domElement : null);
      const rect = dom?.getBoundingClientRect
        ? dom.getBoundingClientRect()
        : {
            left: 0,
            top: 0,
            width: (typeof window !== 'undefined' ? window.innerWidth : 1280) || 1280,
            height: (typeof window !== 'undefined' ? window.innerHeight : 720) || 720
          };
      const rw = Math.max(1, rect.width);
      const rh = Math.max(1, rect.height);
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      if (sx < -40 || sy < -40 || sx > rw + 40 || sy > rh + 40) return null;

      cam.updateMatrixWorld?.(true);
      const camP = cam.getWorldPosition ? cam.getWorldPosition(_tmpCamPos) : _tmpCamPos.copy(cam.position);
      const fovRad = ((cam.fov || 50) * Math.PI) / 180;
      const fy = (rh * 0.5) / Math.max(0.05, Math.tan(fovRad * 0.5));

      // Construct world view ray from screen tap for direct 3D ray-sphere bonus
      const nx = (sx / rw) * 2 - 1;
      const ny = -(sy / rh) * 2 + 1;
      let hasRay = false;
      if (typeof _tmpRayNear.unproject === 'function' && cam.projectionMatrixInverse) {
        _tmpRayNear.set(nx, ny, 0.5).unproject(cam);
        _tmpRayDir.subVectors(_tmpRayNear, camP);
        if (_tmpRayDir.lengthSq() > 1e-8) {
          _tmpRayDir.normalize();
          hasRay = true;
        }
      }

      const isTouch = _isTouchDevice();
      const minHitPx = isTouch ? 48 : 34;

      const candidates = [];
      const evalCandidate = (kind, id, name, pos, visRadius, entity) => {
        if (!pos) return;
        _tmpToP.subVectors(pos, camP);
        const dist = _tmpToP.length();
        if (dist < 0.05) return;

        // Project into NDC
        _tmpProj.copy(pos);
        if (typeof _tmpProj.project === 'function') {
          _tmpProj.project(cam);
        } else {
          return;
        }
        if (_tmpProj.z < -1 || _tmpProj.z > 1) return;

        const px = (_tmpProj.x * 0.5 + 0.5) * rw;
        const py = (-_tmpProj.y * 0.5 + 0.5) * rh;
        const pixDist = Math.hypot(px - sx, py - sy);

        const projPxR = dist <= visRadius ? rh : (visRadius / dist) * fy;
        const hitPx = Math.max(projPxR * 1.35, minHitPx);

        let directRayHit = false;
        if (hasRay) {
          const tProj = _tmpToP.dot(_tmpRayDir);
          if (tProj > 0) {
            const perpSq = Math.max(0, dist * dist - tProj * tProj);
            const rRay = visRadius * 1.2;
            directRayHit = perpSq <= rRay * rRay;
          }
        }

        if (pixDist > hitPx && !directRayHit) return;

        const directDisc = directRayHit || pixDist <= Math.max(projPxR * 1.08, 12);
        const foregroundBias = pixDist <= Math.max(projPxR * 1.35, isTouch ? 34 : 24);
        candidates.push({
          kind,
          id,
          name,
          worldPos: pos.clone ? pos.clone() : _vec3(pos.x, pos.y, pos.z),
          radius: visRadius,
          dist,
          screenX: px + rect.left,
          screenY: py + rect.top,
          projPxR,
          pixDist,
          hitPx,
          normErr: pixDist / Math.max(1, hitPx),
          directDisc,
          foregroundBias,
          entity
        });
      };

      // A. All 40+ Solar System bodies (Sun, planets, moons, dwarfs, asteroids, comets)
      const bodies = _iterBodies(w);
      for (let i = 0; i < bodies.length; i++) {
        const rec = bodies[i];
        if (!rec || !rec.id) continue;
        if (!_getBodyPos(w, rec, _tmpPos)) continue;
        const rBase = rec.radius || 2;
        const rRing = rec.def?.rings?.outer ? rec.def.rings.outer * 0.72 : 0;
        const visR = Math.max(rBase, rRing);
        const nm = rec.def?.name || (typeof getBodyMeta === 'function' ? getBodyMeta(rec.id)?.name : null) || rec.id;
        evalCandidate('world', rec.id, nm, _tmpPos, visR, rec);
      }

      // B. All 32 Cosmic Signatures (when visible/discovered or near)
      const sigArr = _iterSigs(sigs);
      for (let i = 0; i < sigArr.length; i++) {
        const it = sigArr[i];
        if (!it || !it.worldPos) continue;
        const sid = it.id || it.def?.id;
        if (!sid) continue;
        const dCam = camP.distanceTo(it.worldPos);
        const disc = typeof sigs?.isDiscovered === 'function'
          ? sigs.isDiscovered(sid)
          : (it.discovered !== false);
        const vis = it.group ? !!it.group.visible : true;
        if (!disc && !vis && dCam > 180) continue;
        const visR = Math.max(1.4, (it.def?.orbitRadius || 4.5) * 0.45);
        const nm = it.def?.shortName || it.def?.name || sid;
        evalCandidate('sig', sid, nm, it.worldPos, visR, it);
      }

      // C. Active Orbital Stations (world.station / world.stations / global orbitalStation)
      const stations = _getStations(null, w);
      for (let i = 0; i < stations.length; i++) {
        const st = stations[i];
        evalCandidate('station', st.id, st.name, st.pos, st.radius, st.obj);
      }

      if (!candidates.length) return null;

      // Sort: prefer foreground direct/tight hits (closest along view ray),
      // then best screen-centered entity inside forgiving halo.
      candidates.sort((a, b) => {
        // If one is clearly in front of the other and tightly under cursor, foreground wins (e.g. moon/station over planet)
        if (a.foregroundBias && b.foregroundBias) {
          if (a.dist < b.dist * 0.85) return -1;
          if (b.dist < a.dist * 0.85) return 1;
        }
        if (a.directDisc !== b.directDisc) return a.directDisc ? -1 : 1;
        if (a.directDisc && b.directDisc) {
          const dRatio = a.dist / Math.max(0.01, b.dist);
          if (dRatio < 0.92) return -1;
          if (dRatio > 1.08) return 1;
          return a.pixDist - b.pixDist;
        }
        const sa = a.normErr + 0.08 * Math.log10(1 + a.dist);
        const sb = b.normErr + 0.08 * Math.log10(1 + b.dist);
        return sa - sb;
      });

      return candidates[0];
    },

    // ---- 2. Unified Canvas / Touch Double-Tap Entry Point -------------------
    handleDoubleTap(clientX, clientY, ctx = {}) {
      const g = ctx.G || (typeof G !== 'undefined' ? G : null);
      if (g) {
        if (g.state !== 'run' || g.phase !== 'roam') return null;
        if (g.starChartOpen || g.challengeOpen) return null;
      }
      if (typeof LB !== 'undefined' && LB?.open) return null;
      if (typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) return null;
      if (typeof window !== 'undefined' && (window.HUDFocus?.modesOpen || window.HUDFocus?.legendOpen)) return null;

      const dom = ctx.rendererDom || ctx.renderer?.domElement || (typeof renderer !== 'undefined' ? renderer?.domElement : null);
      if (typeof document !== 'undefined' && dom && typeof document.elementFromPoint === 'function') {
        const topEl = document.elementFromPoint(clientX, clientY);
        if (topEl && topEl !== dom && !topEl.closest?.('#game')) return null;
      }

      let hit = this.pickAtScreen(
        clientX,
        clientY,
        ctx.camera || (typeof camera !== 'undefined' ? camera : null),
        _getWorld(ctx),
        _getSigs(ctx),
        dom
      );
      const pref = ctx.preferredHit || null;
      if (pref && (!hit || (hit.id !== pref.id && (pref.pixRadius >= 8 || (hit.dist > 120 && pref.dist < hit.dist * 0.35))))) {
        hit = pref;
      }
      if (!hit) return null;
      const sx = Number.isFinite(hit.screenX) ? hit.screenX : clientX;
      const sy = Number.isFinite(hit.screenY) ? hit.screenY : clientY;

      const ok = this.lockAndTrack({ kind: hit.kind, id: hit.id, name: hit.name, entity: hit.entity }, ctx);
      if (!ok) return null;
      _spawnLockBurst(sx, sy);
      return hit;
    },

    // ---- 3. Lock & Smart Distance-Adaptive Approach -------------------------
    lockAndTrack(targetRef, ctx = {}) {
      const ent = resolveEntity(targetRef, ctx, _tmpBodyOut);
      if (!ent) return false;

      const g = ctx.G || (typeof G !== 'undefined' ? G : null);
      const w = _getWorld(ctx);
      const sigs = _getSigs(ctx);
      const aud = ctx.audio || (typeof audio !== 'undefined' ? audio : null);
      const selFn = ctx.selectTarget || (typeof selectTarget === 'function' ? selectTarget : null);
      const wd = ctx.warpDrive || (typeof warpDrive !== 'undefined' ? warpDrive : null);
      const op = ctx.orbitPilot || (typeof orbitPilot !== 'undefined' ? orbitPilot : null);
      const v5 = ctx.V5Flight || (typeof V5Flight !== 'undefined' ? V5Flight : null);
      const bannerFn = ctx.showBanner || (typeof showBanner === 'function' ? showBanner : null);
      const clrTap = ctx.clearTapFly || (typeof clearTapFly === 'function' ? clearTapFly : null);
      const clrAp = ctx.clearAutopilot || (typeof clearAutopilot === 'function' ? clearAutopilot : null);

      const shipPos = ctx.shipPos || g?.pos;
      if (!shipPos) return false;

      // Cancel any pending single-tap tap-to-fly timer so it can NEVER fire 230ms later and release this lock!
      if (typeof window !== 'undefined') window.__cosmicGame?.pointer?.cancelPendingTap?.();
      this._lastLockAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

      // Cleanly disengage competing autopilots/inspect modes
      if (op?.active) op.stop?.();
      if (clrTap) clrTap();
      else if (g) { g.tapFlyActive = false; g.tapFlyPos = null; }
      if (clrAp) clrAp();
      else if (g) { g.targetPos = null; g.targetBase = null; }
      if (typeof orbitalStation !== 'undefined' && orbitalStation?.inspectMode) {
        orbitalStation.exitFlyby?.(true);
      }
      if (typeof scope !== 'undefined' && scope?.state && scope.state !== 'idle') {
        scope.cancel?.();
        if (typeof showViewfinder === 'function') showViewfinder(false);
      }

      // Mark discovered if locking a nearby signature
      if (ent.kind === 'sig' && typeof SAVE !== 'undefined') {
        SAVE.discoveredSigs = SAVE.discoveredSigs || {};
        SAVE.discoveredSigs[ent.id] = SAVE.discoveredSigs[ent.id] || Date.now();
      }

      // Keep EVE Overview & Target Chip in perfect sync
      if (selFn && (ent.kind === 'world' || ent.kind === 'sig')) {
        selFn(ent.kind, ent.id, true);
      }

      // Crisp dual-harmonic tactile lock-on chime
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (aud && nowMs - this._lastAudioLockAt > 120) {
        this._lastAudioLockAt = nowMs;
        aud.tone?.(740, { type: 'sine', dur: 0.11, vol: 0.085, slide: 1110, lp: 3400 });
        aud.tone?.(1110, { type: 'triangle', dur: 0.16, vol: 0.055, at: 0.06, slide: 1480, lp: 3800, echo: true });
      }

      // Check if re-locking the exact same target already in orbit: refresh gracefully without jump
      const alreadySameOrbit = this.active && this.phase === 'orbiting'
        && this.target?.kind === ent.kind && this.target?.id === ent.id;
      if (alreadySameOrbit) {
        this.desiredR = ent.idealR;
        this._escapeHoldT = 0;
        bannerFn?.(`Orbit lock refreshed → <b>${_esc(ent.name)}</b>`, 2.0);
        return true;
      }

      this.active = true;
      this.target = {
        kind: ent.kind,
        id: ent.id,
        name: ent.name,
        landBodyId: ent.landBodyId,
        entity: targetRef.entity || null
      };
      this.rIdeal = ent.idealR;
      this.rInsert = ent.insertR;
      this.rMin = ent.minR;
      this.rMax = ent.maxR;
      this.desiredR = ent.idealR;
      this.mu = ent.mu;
      this.soft = ent.soft;
      this.vOrbTarget = ent.vOrbTarget;
      this.incline = ent.ringOuter > 0 ? 0.24 : 0.09;
      this._escapeHoldT = 0;
      this._lockT = 0;
      this._approachT = 0;
      this.viaWarp = false;
      this._syncedThisFrame = false;

      this._prevBodyPos.copy(ent.pos);
      this._hasPrevBodyPos = true;
      this._bodyVel.set(0, 0, 0);

      // Seed relative kinematics from current ship state
      this._relPos.subVectors(shipPos, ent.pos);
      const dist = this._relPos.length();
      this.currentR = dist;

      if (v5?.vel3) {
        this._relVel.copy(v5.vel3);
      } else if (g) {
        const spd = g.speed || 0;
        this._relVel.set(Math.sin(g.heading || 0) * spd, 0, Math.cos(g.heading || 0) * spd);
      } else {
        this._relVel.set(0, 0, 0);
      }

      // Infer natural orbital plane & direction from current angular momentum if moving tangentially
      this._orbitDir = 1;
      this._orbitPlaneN.set(0, 1, 0);
      if (dist > 0.5 && this._relVel.lengthSq() > 0.25) {
        _tmpCross.crossVectors(this._relPos, this._relVel);
        if (_tmpCross.lengthSq() > 0.05) {
          _tmpCross.normalize();
          if (_tmpCross.y < 0) {
            this._orbitDir = -1;
            _tmpCross.multiplyScalar(-1);
          }
          // Blend toward ecliptic normal so orbit stays gracefully readable
          this._orbitPlaneN.set(
            _lerp(_tmpCross.x, 0, 0.35),
            _lerp(_tmpCross.y, 1, 0.35),
            _lerp(_tmpCross.z, 0, 0.35)
          ).normalize();
        }
      }

      // Smart Distance-Adaptive Transit Decision:
      //  1) Already inside capture shell -> smooth immediate pseudogravity orbit lock
      //  2) Far target (> max(radius * 14, 150)) -> engage WarpDrive (autoOrbit: false)
      //     and catch smoothly into pseudogravity orbit on arrival
      //  3) Medium / close target -> powered tangential intercept curve
      const farThresh = Math.max(ent.radius * 14, ent.ringOuter ? ent.ringOuter * 3.2 : 0, 150);

      if (dist <= this.rInsert * 1.38 && dist >= this.rMin * 0.88) {
        if (wd?.active) wd.cancel?.();
        this._enterOrbitPhase(ent, ctx);
        return true;
      }

      const canWarp = !!(wd && typeof wd.begin === 'function' && (ent.kind === 'world' || ent.kind === 'sig') && ctx.allowWarp !== false);
      if (dist > farThresh && canWarp) {
        const heading = g ? (g.heading || 0) : 0;
        const res = wd.begin(
          { kind: ent.kind, id: ent.id },
          shipPos,
          heading,
          w,
          sigs,
          { autoLand: false, autoOrbit: false }
        );
        if (res) {
          this.phase = 'approaching';
          this.viaWarp = true;
          if (g && res === 'warp') {
            g.camFollowSoft = true;
            aud?.tone?.(220, { type: 'sine', dur: 0.22, vol: 0.08, slide: 330, echo: true });
            bannerFn?.(`Locked <b>${_esc(ent.name)}</b> · Warping to orbital intercept`, 2.6);
          } else {
            bannerFn?.(`Locked <b>${_esc(ent.name)}</b> · Closing to orbit`, 2.2);
          }
          return true;
        }
      }

      // Medium/close powered intercept
      if (wd?.active) wd.cancel?.();
      this.phase = 'approaching';
      this.viaWarp = false;
      if (typeof document !== 'undefined' && document.body && !document.body.classList.contains('v12-tour-active')) {
        document.body.classList.add('ot-chip-visible');
      }
      bannerFn?.(`Tracking <b>${_esc(ent.name)}</b> · Approaching orbital insertion`, 2.4);
      return true;
    },

    // ---- 4. Seamless Handoff from WarpDrive Exit -> Pseudogravity Orbit -----
    onWarpArrived(arrivedRef, ctx = {}) {
      if (!this.active || !this.viaWarp) return false;
      this.viaWarp = false;
      const ref = arrivedRef || this.target;
      const ent = resolveEntity(ref, ctx, _tmpBodyOut);
      if (!ent) {
        this.release({ reason: 'lost', silent: true });
        return false;
      }
      const g = ctx.G || (typeof G !== 'undefined' ? G : null);
      const shipPos = ctx.shipPos || g?.pos;
      if (!shipPos) return false;

      this._prevBodyPos.copy(ent.pos);
      this._hasPrevBodyPos = true;
      this._relPos.subVectors(shipPos, ent.pos);
      this.currentR = this._relPos.length();
      // Gently align orbit radius to arrival distance (within safe bounds) so there is zero snap!
      this.desiredR = _clamp(this.currentR, this.rMin, this.rMax);
      this._enterOrbitPhase(ent, ctx, { preserveRadius: true });

      if (g && typeof frameSpaceCameraOn === 'function' && !(typeof pointer !== 'undefined' && pointer.dragging)) {
        const distCam = typeof camDistFor === 'function' ? camDistFor(ref) : 5.4;
        frameSpaceCameraOn(ent.pos, distCam, ref.id === 'saturn' ? 0.30 : 0.22);
      }
      return true;
    },

    _enterOrbitPhase(ent, ctx = {}, opts = {}) {
      const g = ctx.G || (typeof G !== 'undefined' ? G : null);
      const aud = ctx.audio || (typeof audio !== 'undefined' ? audio : null);
      const bannerFn = ctx.showBanner || (typeof showBanner === 'function' ? showBanner : null);
      const missionFn = ctx.missionEvent || (typeof missionEvent === 'function' ? missionEvent : null);

      this.phase = 'orbiting';
      this.viaWarp = false;
      this._escapeHoldT = 0;

      const r = Math.max(0.5, this._relPos.length());
      this.currentR = r;
      if (opts.preserveRadius) {
        this.desiredR = _clamp(r, this.rMin, this.rMax);
      } else {
        this.desiredR = _clamp(this.rIdeal, this.rMin, this.rMax);
      }

      // Compute clean local tangent direction and circular speed for silky entry
      _tmpRHat.copy(this._relPos).multiplyScalar(1 / r);
      _tmpTHat.crossVectors(this._orbitPlaneN, _tmpRHat);
      if (_tmpTHat.lengthSq() < 1e-4) {
        _tmpTHat.set(-_tmpRHat.z, 0, _tmpRHat.x);
        if (_tmpTHat.lengthSq() < 1e-4) _tmpTHat.set(1, 0, 0);
      }
      _tmpTHat.normalize().multiplyScalar(this._orbitDir);

      // Compute local circular speed under softened gravity: v_c = sqrt(mu * r / (r^2 + soft))
      const vCirc = Math.sqrt((this.mu * r) / (r * r + this.soft));

      // Blend existing tangential velocity with vCirc so transition has zero kink
      const curVRad = this._relVel.dot(_tmpRHat);
      _tmpVTan.copy(this._relVel).addScaledVector(_tmpRHat, -curVRad);
      const curVTan = _tmpVTan.length();
      if (curVTan > vCirc * 0.25 && curVTan < vCirc * 1.45) {
        _tmpTHat.copy(_tmpVTan).multiplyScalar(1 / curVTan);
        this._relVel.copy(_tmpTHat).multiplyScalar(_lerp(curVTan, vCirc, 0.55));
        this._relVel.addScaledVector(_tmpRHat, curVRad * 0.35);
      } else {
        this._relVel.copy(_tmpTHat).multiplyScalar(vCirc);
      }

      // Update orbit plane normal from actual (r x v)
      _tmpCross.crossVectors(this._relPos, this._relVel);
      if (_tmpCross.lengthSq() > 1e-4) {
        this._orbitPlaneN.copy(_tmpCross).normalize();
      }

      if (g) {
        const tanSpd = Math.hypot(this._relVel.x, this._relVel.z);
        g.speed = tanSpd;
        g.camIdleT = Math.max(g.camIdleT || 0, 1.8);
      }

      aud?.orbitEngage?.();
      if (ent.kind === 'world' && missionFn) missionFn('orbit', { bodyId: ent.id });
      if (typeof document !== 'undefined' && document.body && !document.body.classList.contains('v12-tour-active')) {
        document.body.classList.add('ot-chip-visible');
      }
      const hint = _isTouchDevice(ctx)
        ? `Steer to tilt/skim · Hold <b>BOOST</b> to slingshot free`
        : `<b>WASD</b> adjust orbit · Hold <b>Shift</b> to slingshot free · <b>Esc</b> unlock`;
      bannerFn?.(`Orbit lock → <b>${_esc(ent.name)}</b> (μ-Grav) · ${hint}`, 3.8);
    },

    // ---- 5. Clean Release ---------------------------------------------------
    release(opts = {}) {
      if (!this.active) {
        _hideUI();
        return false;
      }
      const prevName = this.target?.name || '';
      const prevTarget = this.target;
      const wasWarp = this.viaWarp;
      const reason = opts.reason || 'manual';

      this.active = false;
      this.phase = 'idle';
      this.target = null;
      this.viaWarp = false;
      this._hasPrevBodyPos = false;
      this._escapeHoldT = 0;
      this.speedRatio = 0;

      if (wasWarp && reason !== 'warp' && reason !== 'warpCancel') {
        const wd = opts.warpDrive || (typeof warpDrive !== 'undefined' ? warpDrive : null);
        if (wd?.active) wd.cancel?.();
      }

      _hideUI();

      if (!opts.silent) {
        const aud = opts.audio || (typeof audio !== 'undefined' ? audio : null);
        const bannerFn = opts.showBanner || (typeof showBanner === 'function' ? showBanner : null);
        if (reason === 'escape') {
          (aud?.oberthSlingshot || aud?.slingshot || aud?.boost)?.call(aud);
          bannerFn?.(`<b>Escaped ${_esc(prevName)} Orbit</b> · Slingshot momentum carried`, 2.8);
        } else {
          aud?.tick?.();
          bannerFn?.(`Tracking released${prevName ? ` (${_esc(prevName)})` : ''} · Manual flight`, 1.8);
        }
      }

      // Sync Overview badges cleanly
      if (typeof eveHud !== 'undefined' && eveHud?.renderSelected) {
        eveHud.renderSelected(true);
      }
      return prevTarget;
    },

    // ---- 6. Per-Frame Physics Update (Approach + Pseudogravity Orbit) -------
    update(dtRaw, t, ctx = {}) {
      if (!this.active || !this.target) return false;
      const dt = _clamp(Number(dtRaw) || 0.016, 0.001, 0.05);
      this._lockT += dt;
      this._syncedThisFrame = false;

      // If warpDrive is carrying us toward a far target, let WarpDrive drive kinematics
      const wd = ctx.warpDrive || (typeof warpDrive !== 'undefined' ? warpDrive : null);
      if (this.viaWarp) {
        if (wd?.active) return true;
        // Warp ended without explicit onWarpArrived call -> check proximity
        const entCheck = resolveEntity(this.target, ctx, _tmpBodyOut);
        const spCheck = ctx.shipPos || ctx.G?.pos || (typeof G !== 'undefined' ? G.pos : null);
        if (entCheck && spCheck && spCheck.distanceTo(entCheck.pos) <= this.rInsert * 2.2) {
          this.onWarpArrived(this.target, ctx);
        } else {
          this.release({ reason: 'warpCancel', silent: true });
          return false;
        }
      }

      const ent = resolveEntity(this.target, ctx, _tmpBodyOut);
      if (!ent) {
        this.release({ reason: 'lost', silent: true });
        return false;
      }

      const g = ctx.G || (typeof G !== 'undefined' ? G : null);
      const shipPos = ctx.shipPos || g?.pos;
      if (!shipPos) return false;

      const v5 = ctx.V5Flight || (typeof V5Flight !== 'undefined' ? V5Flight : null);

      // Step 1: Co-moving body velocity frame carry (exact displacement when world moved
      // between calls — e.g. standalone sim OR before syncPostWorld).
      if (this._hasPrevBodyPos) {
        _tmpDBody.subVectors(ent.pos, this._prevBodyPos);
        const dSq = _tmpDBody.lengthSq();
        if (dSq > 1e-14 && dSq < 250000) {
          shipPos.add(_tmpDBody);
          const instVx = _tmpDBody.x / dt;
          const instVy = _tmpDBody.y / dt;
          const instVz = _tmpDBody.z / dt;
          const aVel = 1 - Math.exp(-14 * dt);
          this._bodyVel.x += (instVx - this._bodyVel.x) * aVel;
          this._bodyVel.y += (instVy - this._bodyVel.y) * aVel;
          this._bodyVel.z += (instVz - this._bodyVel.z) * aVel;
        } else if (dSq <= 1e-14) {
          this._bodyVel.multiplyScalar(Math.exp(-6 * dt));
        }
      }
      this._prevBodyPos.copy(ent.pos);
      this._hasPrevBodyPos = true;

      // Sync relative position from world position
      this._relPos.subVectors(shipPos, ent.pos);
      let dist = this._relPos.length();
      if (dist < 1e-4) {
        this._relPos.set(this.rIdeal, 0.5, 0);
        dist = this._relPos.length();
      }
      this.currentR = dist;

      // Read player input cleanly from ctx or global helpers
      const mv = ctx.mv || { x: 0, y: 0, mag: 0 };
      const climbIn = _clamp(Number(ctx.climbIn || 0), -1, 1);
      const boostActive = !!(ctx.boostHeld || ctx.boostActive);

      if (this.phase === 'approaching') {
        this._stepApproach(dt, ent, shipPos, g, v5, boostActive, ctx);
      } else if (this.phase === 'orbiting') {
        const escaped = this._stepPseudogravityOrbit(dt, ent, shipPos, g, v5, mv, climbIn, boostActive, ctx);
        if (escaped) return false;
      }

      // Sync V5Flight 3D velocity vector for seamless wake/streaks/manual handoff
      if (v5?.vel3) {
        v5.vel3.copy(this._relVel);
        v5.climbRate = this._relVel.y;
      }

      return true;
    },

    // ---- Powered Tangential Intercept Curve (Medium / Close Targets) --------
    _stepApproach(dt, ent, shipPos, g, v5, boostActive, ctx) {
      this._approachT += dt;
      const dist = Math.max(0.1, this._relPos.length());
      _tmpRHat.copy(this._relPos).multiplyScalar(1 / dist);

      // Tangent direction in orbital plane perpendicular to rHat
      _tmpTHat.crossVectors(this._orbitPlaneN, _tmpRHat);
      if (_tmpTHat.lengthSq() < 1e-4) {
        _tmpTHat.set(-_tmpRHat.z, 0, _tmpRHat.x);
        if (_tmpTHat.lengthSq() < 1e-4) _tmpTHat.set(1, 0, 0);
      }
      _tmpTHat.normalize().multiplyScalar(this._orbitDir);

      // Smooth spiral tangential orbital insertion in body-relative polar coordinates:
      // radially closes monotonically onto rInsert (zero head-on crash, zero stall outside shell!)
      // while smoothly building circular orbital velocity vCirc along tHat!
      const rIns = this.rInsert;
      const elevGoal = ent.ringOuter > 0
        ? Math.min(34, ent.ringOuter * 0.28)
        : _clamp(rIns * 0.12, 0.7, 10);

      const vCirc = Math.sqrt((this.mu * Math.max(dist, rIns)) / (Math.max(dist, rIns) * Math.max(dist, rIns) + this.soft));
      const maxCap = Math.min(320, Math.max(ctx.maxSpd || 95, 78) * (boostActive ? 1.45 : 1.0));
      const rErr = rIns - dist; // negative when outside rIns (must close inward)
      const gap = Math.max(0, dist - rIns);

      // Guaranteed inward closing velocity that brakes smoothly to 0 right at rIns
      let vRadGoal = rErr < 0
        ? -_clamp(gap * 1.45 + Math.sqrt(gap) * 1.8, 0.65, maxCap * 0.94)
        : _clamp(rErr * 2.4, 0, vCirc * 1.15);

      // Tangential velocity ramps smoothly up to exact vCirc as ship nears orbital shell
      const nearFrac = 1 - _clamp(gap / Math.max(14, rIns * 2.4), 0, 1);
      const smoothNear = nearFrac * nearFrac * (3 - 2 * nearFrac);
      const vTanGoal = _lerp(vCirc * 0.35, vCirc, smoothNear);

      // Gentle vertical alignment toward scenic inclination height
      const yErr = elevGoal - this._relPos.y;
      const vYBias = _clamp(yErr * 1.15, -vCirc * 0.65, vCirc * 0.65) * (1 - Math.abs(_tmpRHat.y) * 0.85);

      _tmpDesVel.set(
        _tmpRHat.x * vRadGoal + _tmpTHat.x * vTanGoal,
        _tmpRHat.y * vRadGoal + _tmpTHat.y * vTanGoal + vYBias,
        _tmpRHat.z * vRadGoal + _tmpTHat.z * vTanGoal
      );

      // Anti-collision radial cushion if approaching from inside rMin
      if (dist < this.rMin * 1.12) {
        const push = ((this.rMin * 1.12 - dist) * 4.8 + vCirc * 0.85);
        _tmpDesVel.addScaledVector(_tmpRHat, push);
      }

      // Smooth responsive thruster acceleration
      const accelK = boostActive ? 6.5 : 5.0;
      const alpha = 1 - Math.exp(-accelK * dt);
      this._relVel.lerp(_tmpDesVel, alpha);

      // Integrate relative position
      this._relPos.addScaledVector(this._relVel, dt);

      // Hard planetary/ring clearance guard
      const newDist = this._relPos.length();
      if (newDist < this.rMin * 0.96 && newDist > 1e-4) {
        const nx = this._relPos.x / newDist;
        const ny = this._relPos.y / newDist;
        const nz = this._relPos.z / newDist;
        this._relPos.set(nx * this.rMin * 0.96, ny * this.rMin * 0.96, nz * this.rMin * 0.96);
        const vn = this._relVel.x * nx + this._relVel.y * ny + this._relVel.z * nz;
        if (vn < 0) {
          this._relVel.x -= nx * vn;
          this._relVel.y -= ny * vn;
          this._relVel.z -= nz * vn;
        }
      }

      this.currentR = this._relPos.length();
      this.speedRatio = this._relVel.length() / Math.max(0.1, vCirc);
      shipPos.copy(ent.pos).add(this._relPos);

      // Update ship attitude: bank smoothly into intercept turn & align nose
      this._syncShipAttitude(dt, g, 0, true);

      // Capture into true pseudogravity orbit once within insertion envelope!
      const captureR = Math.max(rIns * 1.08, this.rIdeal * 1.12);
      if (this.currentR <= captureR && this.currentR >= this.rMin * 0.90) {
        this._enterOrbitPhase(ent, ctx, { preserveRadius: false });
      }
    },

    // ---- True-Feel Pseudogravity Orbit Follow -------------------------------
    _stepPseudogravityOrbit(dt, ent, shipPos, g, v5, mv, climbIn, boostActive, ctx) {
      const steerX = _clamp(Number(mv?.x || 0), -1, 1);
      const thrustY = _clamp(Number(mv?.y || 0), -1, 1);
      // Forward/Up raises orbital altitude, Back/Down lowers to thrilling atmospheric skim
      const altInput = boostActive ? 0 : _clamp(thrustY * 0.72 + climbIn * 0.85, -1, 1);

      if (Math.abs(altInput) > 0.08) {
        this.desiredR = _clamp(
          this.desiredR + altInput * (this.rIdeal * 0.58) * dt,
          this.rMin,
          this.rMax
        );
      }

      // Accumulate sustained escape boost timer
      if (boostActive) {
        this._escapeHoldT += dt;
      } else {
        this._escapeHoldT = Math.max(0, this._escapeHoldT - dt * 2.8);
      }

      // 2 symplectic sub-steps per frame for silky energy-conserving curved trajectories
      const subSteps = 2;
      const h = dt / subSteps;
      let escaped = false;
      let localVCirc = this.vOrbTarget;
      let vRadNow = 0;

      for (let s = 0; s < subSteps; s++) {
        let r = this._relPos.length();
        if (r < 1e-4) {
          this._relPos.set(this.rIdeal, 0, 0);
          r = this.rIdeal;
        }
        _tmpRHat.copy(this._relPos).multiplyScalar(1 / r);

        // 1) Genuine central inverse-square-softened pseudogravity: a_g = -mu * r_hat / (r^2 + soft)
        const gravMag = this.mu / (r * r + this.soft);
        _tmpAcc.copy(_tmpRHat).multiplyScalar(-gravMag);

        // Local exact circular orbital speed at instantaneous radius r
        localVCirc = Math.sqrt((this.mu * r) / (r * r + this.soft));

        // Decompose velocity into radial + tangential components
        vRadNow = this._relVel.dot(_tmpRHat);
        _tmpVRad.copy(_tmpRHat).multiplyScalar(vRadNow);
        _tmpVTan.copy(this._relVel).sub(_tmpVRad);
        const vTan = _tmpVTan.length();

        if (vTan > 1e-4) {
          _tmpTHat.copy(_tmpVTan).multiplyScalar(1 / vTan);
        } else {
          _tmpTHat.crossVectors(this._orbitPlaneN, _tmpRHat);
          if (_tmpTHat.lengthSq() < 1e-4) _tmpTHat.set(-_tmpRHat.z, 0, _tmpRHat.x);
          _tmpTHat.normalize().multiplyScalar(this._orbitDir);
        }

        // Instantaneous orbital plane normal hHat = normalize(rHat x tHat)
        _tmpHHat.crossVectors(_tmpRHat, _tmpTHat);
        if (_tmpHHat.lengthSq() > 1e-4) {
          _tmpHHat.normalize();
          this._orbitPlaneN.copy(_tmpHHat);
        } else {
          _tmpHHat.copy(this._orbitPlaneN);
        }

        if (boostActive) {
          // 2a) Escape Slingshot Burn: prograde + outward thrust breaking free of gravity well
          // Calibrated so a brief accidental tap (<0.25s) surges orbit without accidental break,
          // while holding Shift (~0.7-1.0s) surges past 1.55 * v_orb into a crisp slingshot escape!
          const pullAway = thrustY > 0.15 || climbIn > 0.15 ? 0.48 : 0.34;
          const boostAcc = localVCirc * 0.88;
          _tmpAcc.addScaledVector(_tmpTHat, boostAcc * 0.90);
          _tmpAcc.addScaledVector(_tmpRHat, boostAcc * pullAway);
          if (Math.abs(steerX) > 0.1) {
            _tmpAcc.addScaledVector(_tmpHHat, steerX * localVCirc * 0.85);
          }
        } else {
          // 2b) Gentle orbital stability + responsive player agency
          // Radial damping: critically damped when idle (zeta ~ 1.0 -> zero ringing or drift),
          // lighter & super responsive when player actively nudges orbital altitude!
          const kRad = Math.abs(altInput) > 0.08 ? 0.95 : 2.15;
          _tmpAcc.addScaledVector(_tmpRHat, -kRad * vRadNow);

          // Gentle altitude restoring bias toward desiredR + direct radial thrust on W/S/Up/Down
          const rErr = this.desiredR - r;
          const kAlt = Math.abs(altInput) > 0.08 ? 0.85 : 1.15;
          const holdAcc = _clamp(rErr * kAlt, -localVCirc * 0.95, localVCirc * 0.95);
          _tmpAcc.addScaledVector(_tmpRHat, holdAcc + altInput * localVCirc * 1.15);

          // Tangential velocity-keeping toward exact local Keplerian speed v_circ(r)
          const tanKeep = (localVCirc - vTan) * 2.4;
          _tmpAcc.addScaledVector(_tmpTHat, tanKeep);

          // Player Left/Right steer: graceful out-of-plane inclination tilt (pure torque around rHat!
          // Holding continuously smoothly tilts over the pole and reverses orbital direction!)
          if (Math.abs(steerX) > 0.08) {
            _tmpAcc.addScaledVector(_tmpHHat, steerX * localVCirc * 0.85);
          }
        }

        // Soft floor cushion above atmosphere / rings so player can skim closely without colliding
        if (r < this.rMin) {
          const pen = this.rMin - r;
          _tmpAcc.addScaledVector(_tmpRHat, pen * 12 + Math.max(0, -vRadNow) * 5.0);
        }

        // Semi-implicit (symplectic) Euler integration: v_{n+1} = v_n + a*h, x_{n+1} = x_n + v_{n+1}*h
        this._relVel.addScaledVector(_tmpAcc, h);
        this._relPos.addScaledVector(this._relVel, h);

        // Strict minimum clearance shell guard
        const rPost = this._relPos.length();
        const hardMin = this.rMin * 0.92;
        if (rPost < hardMin && rPost > 1e-4) {
          const invR = 1 / rPost;
          const nx = this._relPos.x * invR;
          const ny = this._relPos.y * invR;
          const nz = this._relPos.z * invR;
          this._relPos.set(nx * hardMin, ny * hardMin, nz * hardMin);
          const vn = this._relVel.x * nx + this._relVel.y * ny + this._relVel.z * nz;
          if (vn < 0) {
            this._relVel.x -= nx * vn;
            this._relVel.y -= ny * vn;
            this._relVel.z -= nz * vn;
          }
        }
      }

      // Check escape velocity / sustained boost slingshot break-free!
      const rNow = this._relPos.length();
      this.currentR = rNow;
      const vMag = this._relVel.length();
      this.speedRatio = vMag / Math.max(0.1, localVCirc);
      const pullingAway = vRadNow > localVCirc * 0.10 || thrustY > 0.12 || climbIn > 0.12;

      if (
        boostActive && (
          vMag > localVCirc * 1.55 ||
          (this._escapeHoldT > 1.0 && pullingAway) ||
          this._escapeHoldT > 1.32 ||
          (rNow > this.rMax * 1.25 && vRadNow > 0)
        )
      ) {
        escaped = true;
      }

      // Reconstruct world position
      shipPos.copy(ent.pos).add(this._relPos);

      // Update ship orientation, graceful orbital bank & RCS puffs on manual nudges
      this._syncShipAttitude(dt, g, steerX, false);
      if (v5?.emitRCS && (Math.abs(steerX) > 0.12 || Math.abs(altInput) > 0.12)) {
        v5.emitRCS(dt, -steerX * 0.85, altInput * 0.85, false);
      }

      if (escaped) {
        this._executeSlingshotEscape(ent, g, v5, ctx);
        return true;
      }
      return false;
    },

    _executeSlingshotEscape(ent, g, v5, ctx) {
      // Carry smooth tangential slingshot velocity straight into manual flight!
      const exitVel = _tmpWorldVel.copy(this._relVel);
      const mag = exitVel.length();
      const baseMax = ctx.baseMaxSpd || g?._lastBaseMaxSpd || 12;
      const carryMag = _clamp(mag * 1.22, Math.min(4.2, baseMax * 0.75), Math.max(baseMax * 1.35, 18));
      if (mag > 1e-4) exitVel.multiplyScalar(carryMag / mag);

      if (v5?.vel3) {
        v5.vel3.copy(exitVel);
        v5.climbRate = exitVel.y;
        v5._wThrottle = 0.85;
      }
      if (g) {
        const horizSpd = Math.hypot(exitVel.x, exitVel.z);
        g.speed = horizSpd;
        if (horizSpd > 0.1) g.heading = Math.atan2(exitVel.x, exitVel.z);
        // Prevent passive proximity auto-capture from immediately re-grabbing the ship!
        if (ent.kind === 'world') {
          g._captureReleaseBodyId = ent.id;
          g._captureReleaseUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 3400;
          g._captureDepartedBodyId = ent.id;
          g._slingshotDepartedBodyId = ent.id;
        }
        g._oberthT = Math.max(g._oberthT || 0, 0.85);
      }

      const fxSys = ctx.fx || (typeof fx !== 'undefined' ? fx : null);
      const shipObj = ctx.ship || (typeof ship !== 'undefined' ? ship : null);
      if (fxSys && shipObj?.getExhaustWorld) {
        fxSys.burst(shipObj.getExhaustWorld(), {
          count: 26, speed: 6.2, size: 0.24, life: 0.55,
          colors: [0x6ee7ff, 0xffd166, 0xffffff]
        });
      }

      this.release({
        reason: 'escape',
        audio: ctx.audio,
        showBanner: ctx.showBanner
      });
    },

    _syncShipAttitude(dt, g, steerX = 0, isApproaching = false) {
      if (!g) return;
      g.alt = g.pos.y;
      const horizSpd = Math.hypot(this._relVel.x, this._relVel.z);
      g.speed = horizSpd;
      if (horizSpd > 0.08) {
        const wantH = Math.atan2(this._relVel.x, this._relVel.z);
        let diff = wantH - (g.heading || 0);
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate = isApproaching ? 5.2 : 6.0;
        g.heading = (g.heading || 0) + _clamp(diff, -turnRate * dt, turnRate * dt);

        // Bank naturally toward the center of curvature (orbit) or intercept turn + manual inclination input
        let bankGoal = 0;
        if (isApproaching) {
          bankGoal = _clamp(-diff * 0.55, -0.48, 0.48);
        } else {
          // Cross product (forward x inward) gives natural inward orbital lean!
          const fx = Math.sin(g.heading), fz = Math.cos(g.heading);
          const invR = 1 / Math.max(0.5, this.currentR);
          const inX = -this._relPos.x * invR;
          const inZ = -this._relPos.z * invR;
          const sideSign = fx * inZ - fz * inX; // >0 if planet is to port, <0 to starboard
          bankGoal = _clamp(sideSign * 0.28 - steerX * 0.32, -0.52, 0.52);
        }
        g.bank = _damp(g.bank || 0, bankGoal, 5.2, dt);
      } else {
        g.bank = _damp(g.bank || 0, 0, 5.0, dt);
      }

      const spd3 = Math.max(1.5, this._relVel.length());
      const pitchGoal = _clamp(-this._relVel.y / spd3 * 0.42, -0.36, 0.36);
      g.pitch = _damp(g.pitch || 0, pitchGoal, 5.2, dt);
    },

    // ---- 7. Exact Post-World / Post-Signatures Same-Frame Sync --------------
    // Called after world.update(), signatures.update() & orbitalStation.update()
    // so ship stays locked to moving moons, comets, probes & stations with 0.00u lag!
    syncPostWorld(dtRaw, ctx = {}) {
      if (!this.active || this.viaWarp || !this.target) return false;
      const ent = resolveEntity(this.target, ctx, _tmpBodyOut);
      if (!ent) return false;
      const g = ctx.G || (typeof G !== 'undefined' ? G : null);
      const shipPos = ctx.shipPos || g?.pos;
      if (!shipPos) return false;

      const dt = _clamp(Number(dtRaw) || 0.016, 0.001, 0.05);
      if (this._hasPrevBodyPos) {
        _tmpDBody.subVectors(ent.pos, this._prevBodyPos);
        const dSq = _tmpDBody.lengthSq();
        if (dSq > 1e-14 && dSq < 250000) {
          const aVel = 1 - Math.exp(-14 * dt);
          this._bodyVel.x += (_tmpDBody.x / dt - this._bodyVel.x) * aVel;
          this._bodyVel.y += (_tmpDBody.y / dt - this._bodyVel.y) * aVel;
          this._bodyVel.z += (_tmpDBody.z / dt - this._bodyVel.z) * aVel;
        }
      }
      this._prevBodyPos.copy(ent.pos);
      this._hasPrevBodyPos = true;

      // Exact body-relative reconstruction eliminates frame-order drift & SOI double-carry
      shipPos.copy(ent.pos).add(this._relPos);
      if (g) g.alt = shipPos.y;
      const shipObj = ctx.ship || (typeof ship !== 'undefined' ? ship : null);
      if (shipObj?.root?.position) shipObj.root.position.copy(shipPos);
      this._syncedThisFrame = true;
      return true;
    },

    // ---- 8. Helper Accessors for HUD / Camera / Tactical Overlay ------------
    getTargetCenter(out = _tmpPos, ctx = {}) {
      if (!this.active || !this.target) return null;
      const ent = resolveEntity(this.target, ctx, out);
      return ent ? out : null;
    },

    getWorldVelocity(out = _tmpWorldVel) {
      return out.copy(this._relVel);
    },

    isTracking(kind, id) {
      return !!(this.active && this.target && this.target.kind === kind && this.target.id === id);
    },

    // ---- 9. Diegetic Reticle & Minimal Action Chip Update -------------------
    updateUI(dt, ctx = {}) {
      if (typeof document === 'undefined') return;
      const g = ctx.G || (typeof G !== 'undefined' ? G : null);
      const photoOn = !!(ctx.PhotoStudio?.active || (typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) || document.body?.classList?.contains('v6-studio-on'));
      const cinBusy = !!(
        ctx.CameraDirector?.busy || (typeof CameraDirector !== 'undefined' && CameraDirector?.busy) ||
        ctx.PowersOfTen?.active || (typeof PowersOfTen !== 'undefined' && PowersOfTen?.active)
      );
      const modalOpen = !!(g?.starChartOpen || g?.challengeOpen || ctx.LB?.open || (typeof LB !== 'undefined' && LB?.open));
      const inRoam = !g || (g.state === 'run' && g.phase === 'roam');

      // Auto-release if player transitioned to surface / title / non-roam mode
      if (this.active && g && (g.state !== 'run' || g.phase === 'surface' || g.phase === 'descent')) {
        this.release({ reason: 'phase', silent: true });
        return;
      }

      if (!this.active || !this.target || !inRoam || photoOn || cinBusy || modalOpen) {
        _hideUI();
        return;
      }

      _ensureUI(this);
      if (!_retEl || !_chipEl) return;

      const ent = resolveEntity(this.target, ctx, _tmpBodyOut);
      if (!ent) {
        _hideUI();
        return;
      }

      const cam = ctx.camera || (typeof camera !== 'undefined' ? camera : null);
      const wd = ctx.warpDrive || (typeof warpDrive !== 'undefined' ? warpDrive : null);
      const sc = ctx.scope || (typeof scope !== 'undefined' ? scope : null);
      const sigs = _getSigs(ctx);
      const hud = ctx.eveHud || (typeof eveHud !== 'undefined' ? eveHud : null);

      const inWarpTunnel = !!(wd?.active && (wd.stage === 'warp' || wd.stage === 'spool'));
      const scanning = !!((sc && sc.state !== 'idle') || sigs?.scanState);

      // Update compact unobtrusive Action Chip (hidden only while warpDrive owns #autopilot-hud)
      const tourOn = !!(typeof document !== 'undefined' && document.body?.classList?.contains('v12-tour-active'));
      const showChip = !(this.viaWarp && wd?.active) && !scanning && !tourOn;
      if (showChip) {
        const phaseTxt = this.phase === 'orbiting' ? 'Orbit' : 'Approaching';
        const txt = `◎ Tracking ${ent.name} · ${phaseTxt}`;
        if (_chipLabel && _chipLabel.textContent !== txt) _chipLabel.textContent = txt;
        _chipEl.classList.toggle('orbiting', this.phase === 'orbiting');

        _lastLandId = ent.landBodyId || null;
        if (_chipLandBtn) {
          _chipLandBtn.classList.toggle('hidden', !_lastLandId);
        }
        if (!_lastChipVis || !document.body.classList.contains('ot-chip-visible')) {
          _setChipVisible(true);
        }
      } else if (_lastChipVis || document.body.classList.contains('ot-chip-visible')) {
        _setChipVisible(false);
      }

      // Project diegetic corner-bracket reticle over locked entity in 3D screen space
      if (!cam || inWarpTunnel || scanning) {
        if (_lastRetVis) {
          _retEl.classList.add('hidden');
          _lastRetVis = false;
        }
        return;
      }

      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      _tmpProj.copy(ent.pos).project(cam);
      const inFront = _tmpProj.z >= -1 && _tmpProj.z <= 1;
      const px = (_tmpProj.x * 0.5 + 0.5) * w;
      const py = (-_tmpProj.y * 0.5 + 0.5) * h;
      const onScreen = inFront && px >= 16 && px <= w - 16 && py >= 48 && py <= h - 76;

      if (!onScreen) {
        if (_lastRetVis) {
          _retEl.classList.add('hidden');
          _lastRetVis = false;
        }
        return;
      }

      // Size corner bracket to gracefully frame the locked entity
      const camP = cam.getWorldPosition ? cam.getWorldPosition(_tmpCamPos) : _tmpCamPos.copy(cam.position);
      const camDist = Math.max(0.25, camP.distanceTo(ent.pos));
      const fy = (h * 0.5) / Math.max(0.05, Math.tan(((cam.fov || 50) * Math.PI) / 360));
      const visR = Math.max(ent.radius, ent.ringOuter * 0.65);
      const projDiam = (visR / camDist) * fy * 2.15;
      const boxPx = Math.round(_clamp(projDiam, 40, 146));

      _retEl.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      if (_retBox) {
        const s = `${boxPx}px`;
        if (_retBox.style.width !== s) {
          _retBox.style.width = s;
          _retBox.style.height = s;
        }
      }

      const escaping = this.phase === 'orbiting' && this._escapeHoldT > 0.2;
      _retEl.classList.toggle('approaching', this.phase === 'approaching');
      _retEl.classList.toggle('orbiting', this.phase === 'orbiting');
      _retEl.classList.toggle('escaping', escaping);
      _retEl.classList.toggle('flip-left', px > w * 0.68);

      const statusStr = escaping
        ? 'SLINGSHOT · ESCAPE BURN'
        : this.phase === 'orbiting'
          ? 'ORBIT LOCK · μ-GRAV'
          : 'LOCKED · APPROACHING';
      if (_retStatus && _retStatus.textContent !== statusStr) _retStatus.textContent = statusStr;

      // Format radial distance & truthful orbital speed
      const shipPos = ctx.shipPos || g?.pos;
      let distStr = '';
      if (shipPos) {
        if (typeof fmtSpaceGap === 'function') {
          distStr = fmtSpaceGap(shipPos, ent.pos, ent.kind === 'world' ? ent.radius : 0, ent.kind === 'world' ? ent.rec : null);
        } else {
          distStr = `${Math.max(0, shipPos.distanceTo(ent.pos) - ent.radius).toFixed(1)} u`;
        }
      }
      let spdStr = '';
      if (hud?._lastTrueSpeedFmt?.val) {
        spdStr = `${hud._lastTrueSpeedFmt.val} ${hud._lastTrueSpeedFmt.unit}`;
      } else if (typeof computeOrbitSpeedKmS === 'function' && shipPos && (ent.kind === 'world' || ent.kind === 'sig')) {
        const kms = computeOrbitSpeedKmS({ kind: ent.kind, id: ent.id }, shipPos, _getWorld(ctx), sigs, _clamp(this.speedRatio || 1, 0.4, 2.2));
        spdStr = typeof fmtTrueSpeed === 'function'
          ? (() => { const f = fmtTrueSpeed(kms); return `${f.val} ${f.unit}`; })()
          : `${kms.toFixed(1)} km/s`;
      } else {
        spdStr = `${this._relVel.length().toFixed(1)} u/s`;
      }

      const metaStr = `${ent.name.toUpperCase()} · ${distStr}${spdStr ? ` · ${spdStr}` : ''}`;
      if (_retMeta && _retMeta.textContent !== metaStr) _retMeta.textContent = metaStr;

      if (!_lastRetVis) {
        _retEl.classList.remove('hidden');
        _lastRetVis = true;
      }
    }
  };

  if (typeof window !== 'undefined') window.ObjectTracker = tracker;
  if (typeof globalThis !== 'undefined') globalThis.ObjectTracker = tracker;
  return tracker;
})();
