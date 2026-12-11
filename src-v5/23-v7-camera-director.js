// ============================================================================
// 23-v7-camera-director.js — Solar System Odyssey v6.5 Hero Framing Director
// Smooth cinematic showcase framing (eclipses, CME auroras, cosmic events)
// with leak-free ship hiding/ghosting, zero-jump flight handback, and minimal
// bottom-center caption bar.
// ============================================================================

const CameraDirector = (() => {
  const MOVE_KEYS = ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

  let _busy = false, _shot = null, _shipOverride = null, _shipAlpha = 1, _savedFov = 50, _lastTickMs = 0;
  let _stylesInjected = false, _keysWired = false, _renderHooked = false;
  let _barEl = null, _capEl = null, _subEl = null, _progEl = null;

  // Save each material's original transparency/opacity ONCE (never permanently corrupted!)
  const _matOrig = new WeakMap();
  const _ghostedMats = new Set();

  // Reusable scratch vectors (zero per-frame heap allocations)
  const _curPos = new THREE.Vector3(), _curLook = new THREE.Vector3();
  const _goalPos = new THREE.Vector3(), _goalLook = new THREE.Vector3(), _tmpDir = new THREE.Vector3();

  const _clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const _isCockpit = () =>
    typeof V5Flight !== 'undefined' && V5Flight?.camMode === 'cockpit' &&
    typeof G !== 'undefined' && G?.state === 'run' && G.phase === 'roam';

  const _resolveShip = () =>
    _shipOverride || (typeof window !== 'undefined' && window.__cosmicGame?.ship) || (typeof ship !== 'undefined' ? ship : null);
  const _resolveCam = (c) =>
    c || (typeof window !== 'undefined' && window.__cosmicGame?.camera) || (typeof camera !== 'undefined' ? camera : null);
  const _resolveG = (g) =>
    g || (typeof window !== 'undefined' && window.__cosmicGame?.G) || (typeof G !== 'undefined' ? G : null);

  function _restoreGhostedMats() {
    if (!_ghostedMats.size) return;
    _ghostedMats.forEach((mat) => {
      const orig = _matOrig.get(mat);
      if (!orig) return;
      if (mat.transparent !== orig.transparent) { mat.transparent = orig.transparent; mat.needsUpdate = true; }
      mat.depthWrite = orig.depthWrite;
      if (orig.hasUOp && mat.uniforms?.uOpacity) mat.uniforms.uOpacity.value = orig.uOpacity;
      else if (typeof mat.opacity === 'number') mat.opacity = orig.opacity;
    });
    _ghostedMats.clear();
  }

  function _applyShipAlpha(alpha) {
    const s = _resolveShip();
    const root = s ? (s.root || (s.isObject3D ? s : null)) : null;
    const body = s?.shipBody || null;
    if (!root) return;

    if (alpha <= 0.02) {
      _restoreGhostedMats();
      root.visible = false;
      if (body) body.visible = false;
      return;
    }
    if (alpha >= 0.99) {
      _restoreGhostedMats();
      if (body) body.visible = true;
      const photoHiding = typeof PhotoStudio !== 'undefined' && PhotoStudio?.active && PhotoStudio.shipVisible === false;
      root.visible = !_isCockpit() && !photoHiding;
      return;
    }

    // Translucent ghosting (0.02 < alpha < 0.99)
    if (body) body.visible = true;
    root.visible = !_isCockpit();
    root.traverse((obj) => {
      if (!obj?.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < mats.length; i++) {
        const mat = mats[i];
        if (!mat) continue;
        let orig = _matOrig.get(mat);
        if (!orig) {
          const hasUOp = !!(mat.uniforms?.uOpacity && typeof mat.uniforms.uOpacity.value === 'number');
          orig = {
            opacity: typeof mat.opacity === 'number' ? mat.opacity : 1,
            transparent: !!mat.transparent,
            depthWrite: mat.depthWrite !== false,
            hasUOp,
            uOpacity: hasUOp ? mat.uniforms.uOpacity.value : 1
          };
          _matOrig.set(mat, orig);
        }
        if (!mat.transparent) { mat.transparent = true; mat.needsUpdate = true; }
        mat.depthWrite = false;
        if (orig.hasUOp && mat.uniforms?.uOpacity) mat.uniforms.uOpacity.value = orig.uOpacity * alpha;
        else if (typeof mat.opacity === 'number') mat.opacity = orig.opacity * alpha;
        _ghostedMats.add(mat);
      }
    });
  }

  function setShipAlpha(alpha) {
    _shipAlpha = _clamp(Number.isFinite(Number(alpha)) ? Number(alpha) : 1, 0, 1);
    _applyShipAlpha(_shipAlpha);
    return _shipAlpha;
  }

  function _evalVec(src, out, elapsed, dt) {
    const v = typeof src === 'function' ? src(elapsed, dt) : src;
    if (v && typeof v.x === 'number' && typeof v.y === 'number' && typeof v.z === 'number') {
      out.set(v.x, v.y, v.z);
      return true;
    }
    return false;
  }

  function _ensureUI() {
    if (_stylesInjected || typeof document === 'undefined') return;
    _stylesInjected = true;
    const st = document.createElement('style');
    st.id = 'v7-camera-director-styles';
    st.textContent = [
      'body.v7-director-active #land-prompt,body.v7-director-active #ij-prompt{opacity:0!important;pointer-events:none!important}',
      '#v7-director-bar{position:fixed;left:50%;bottom:calc(22px + var(--safe-b,0px));transform:translateX(-50%) translateY(12px);z-index:34;display:flex;align-items:center;gap:14px;max-width:min(560px,calc(100vw - 24px));padding:10px 14px 12px 18px;border-radius:999px;background:rgba(7,13,26,0.84);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(110,231,255,0.42);box-shadow:0 14px 36px rgba(0,0,0,0.62),0 0 22px rgba(110,231,255,0.16);color:#eef7ff;overflow:hidden;opacity:0;pointer-events:none;visibility:hidden;transition:opacity .22s ease,transform .22s ease,visibility .22s ease}',
      '#v7-director-bar.on{opacity:1;pointer-events:auto;visibility:visible;transform:translateX(-50%) translateY(0)}',
      '.v7d-text{display:flex;flex-direction:column;min-width:0;gap:1px}',
      '.v7d-cap{font-size:13px;font-weight:700;letter-spacing:.2px;color:#f4faff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.v7d-sub{font-size:11px;color:#9fc7e8;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.v7d-sub:empty{display:none}',
      '#v7-director-fly{flex-shrink:0;padding:6px 13px;border-radius:999px;cursor:pointer;background:rgba(110,231,255,0.14);border:1px solid rgba(110,231,255,0.56);color:#dff7ff;font-family:inherit;font-size:11.5px;font-weight:700;letter-spacing:.25px;white-space:nowrap;transition:background .14s,border-color .14s,transform .1s}',
      '#v7-director-fly:hover{background:rgba(110,231,255,0.26);border-color:#ffd166;color:#fff}#v7-director-fly:active{transform:scale(0.96)}',
      '.v7d-prog-track{position:absolute;left:16px;right:16px;bottom:0;height:2px;background:rgba(110,231,255,0.14)}',
      '.v7d-prog-fill{height:100%;width:0%;background:linear-gradient(90deg,#6ee7ff,#ffd166)}',
      '@media(max-width:520px){#v7-director-bar{border-radius:18px;gap:10px;padding:9px 12px 11px 14px}.v7d-cap,.v7d-sub{white-space:normal}}'
    ].join('\n');
    document.head.appendChild(st);

    const bar = document.createElement('div');
    bar.id = 'v7-director-bar';
    bar.setAttribute('role', 'status');
    bar.innerHTML =
      '<div class="v7d-text"><span class="v7d-cap" id="v7d-cap"></span><span class="v7d-sub" id="v7d-sub"></span></div>' +
      '<button type="button" id="v7-director-fly" aria-label="Return to flight controls">Fly [Space]</button>' +
      '<div class="v7d-prog-track"><div class="v7d-prog-fill" id="v7d-prog"></div></div>';
    document.body.appendChild(bar);
    _barEl = bar;
    _capEl = bar.querySelector('#v7d-cap');
    _subEl = bar.querySelector('#v7d-sub');
    _progEl = bar.querySelector('#v7d-prog');

    bar.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
    bar.querySelector('#v7-director-fly').addEventListener('click', (e) => {
      e.stopPropagation();
      release({ reason: 'button' });
    });

    if (!_keysWired) {
      _keysWired = true;
      window.addEventListener('keydown', (e) => {
        if (!_busy || !_shot || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if ((k === ' ' || k === 'Escape') && !e.repeat && _shot.elapsed > 0.12) {
          e.preventDefault();
          e.stopImmediatePropagation();
          release({ reason: k === 'Escape' ? 'escape' : 'space' });
        } else if (MOVE_KEYS.includes(k) && _shot.elapsed > 0.12) {
          release({ reason: 'move' });
        }
      }, true);
    }
  }

  function _installRenderHook() {
    if (_renderHooked || typeof composer === 'undefined' || !composer || typeof composer.render !== 'function') return;
    _renderHooked = true;
    const orig = composer.render;
    composer.render = function v7DirectorComposerRender(scn, cam) {
      if (_shipAlpha <= 0.02) _applyShipAlpha(_shipAlpha);
      if (_busy && _shot && cam) {
        if (performance.now() - _lastTickMs > 80) update(0.016, cam, _resolveG());
        if (_busy && _shot) {
          cam.position.copy(_curPos);
          cam.lookAt(_curLook);
          if (typeof world !== 'undefined' && world?.followSky) world.followSky(cam.position);
          if (typeof constellationSky !== 'undefined' && constellationSky?.follow) constellationSky.follow(cam.position);
        }
      }
      return orig.call(this, scn, cam);
    };
  }

  function init(shipMesh) {
    if (shipMesh) _shipOverride = shipMesh;
    _installRenderHook();
    return api;
  }

  function frame(opts = {}) {
    if (_busy) release({ reason: 'replaced', silent: true });
    _ensureUI();
    _installRenderHook();
    try { window.__collapseActiveTriviaToPill?.(); } catch {}
    try { if (typeof hideBanner === 'function') hideBanner(); } catch {}

    const cam = _resolveCam(), g = _resolveG();
    const okP = _evalVec(opts.camPos, _goalPos, 0, 0);
    const okL = _evalVec(opts.lookAt, _goalLook, 0, 0);
    if (cam && (!okP || cam.position.distanceTo(_goalPos) < 95)) {
      _savedFov = (g && typeof g.fovTarget === 'number') ? g.fovTarget : (cam.fov || 50);
      _curPos.copy(cam.position);
      if (g?.camLook && g.camReady) _curLook.copy(g.camLook);
      else { cam.getWorldDirection(_tmpDir); _curLook.copy(cam.position).addScaledVector(_tmpDir, 40); }
    } else {
      _savedFov = (g && typeof g.fovTarget === 'number') ? g.fovTarget : (cam?.fov || 50);
      if (okP) _curPos.copy(_goalPos);
      if (okL) _curLook.copy(_goalLook);
      if (cam && okP && okL) { cam.position.copy(_curPos); cam.lookAt(_curLook); }
    }

    const shipAlpha = opts.shipAlpha !== undefined ? opts.shipAlpha : 0;
    _shot = {
      camPos: opts.camPos,
      lookAt: opts.lookAt,
      shipAlpha,
      caption: String(opts.caption || ''),
      sub: String(opts.sub || ''),
      duration: opts.duration !== undefined ? Number(opts.duration) : 7.5,
      fov: typeof opts.fov === 'number' ? opts.fov : null,
      onUpdate: typeof opts.onUpdate === 'function' ? opts.onUpdate : null,
      onRelease: typeof opts.onRelease === 'function' ? opts.onRelease : null,
      elapsed: 0
    };
    _busy = true;
    _lastTickMs = performance.now();
    setShipAlpha(shipAlpha);

    if (_barEl) {
      if (_capEl) _capEl.textContent = _shot.caption || 'Cinematic View';
      if (_subEl) _subEl.textContent = _shot.sub;
      if (_progEl) _progEl.style.width = '0%';
      _barEl.classList.add('on');
    }
    if (typeof document !== 'undefined') document.body.classList.add('v7-director-active');
    return true;
  }

  function release(opts = {}) {
    if (!_busy) {
      if (opts?.forceShipRestore) setShipAlpha(1);
      return false;
    }
    const prev = _shot;
    _busy = false;
    _shot = null;
    if (_barEl) _barEl.classList.remove('on');
    if (typeof document !== 'undefined') document.body.classList.remove('v7-director-active');
    setShipAlpha(1);

    const g = _resolveG(), cam = _resolveCam();
    if (g) {
      if (g.camPos) g.camPos.copy(_curPos);
      if (g.camLook) g.camLook.copy(_curLook);
      g.fovTarget = _savedFov;
      if (g.pos && g.camRelPos && g.camRelLook) {
        g.camRelPos.copy(_curPos).sub(g.pos);
        g.camRelLook.copy(_curLook).sub(g.pos);
        g.camRelMode = 'roam:ship';
        g.camReady = true;
        const dx = _curPos.x - g.pos.x, dy = _curPos.y - g.pos.y, dz = _curPos.z - g.pos.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 1.8 && dist <= 120) {
          g.camAz = Math.atan2(dx, dz);
          g.camEl = _clamp(Math.atan2(dy, Math.max(0.001, Math.hypot(dx, dz))), -1.1, 1.1);
          g.camDist = _clamp(dist, 4.2, 18.0);
        } else {
          const lx = _curPos.x - _curLook.x, ly = _curPos.y - _curLook.y, lz = _curPos.z - _curLook.z;
          g.camAz = Math.atan2(lx, lz);
          g.camEl = _clamp(Math.atan2(ly, Math.max(0.001, Math.hypot(lx, lz))), -0.9, 0.9);
        }
        g.camAzVel = 0; g.camElVel = 0;
      }
    }
    if (cam && Math.abs(cam.fov - _savedFov) > 0.05) { cam.fov = _savedFov; cam.updateProjectionMatrix(); }
    if (prev?.onRelease) { try { prev.onRelease(opts); } catch {} }
    return true;
  }

  function update(dt, camArg, gArg) {
    _lastTickMs = performance.now();
    if (_shipAlpha <= 0.02) _applyShipAlpha(_shipAlpha);
    if (!_busy || !_shot) return false;

    const g = _resolveG(gArg), cam = _resolveCam(camArg);
    const safeDt = _clamp(Number(dt) || 0.016, 0.001, 0.08);
    if (
      (g && (g.state !== 'run' || g.phase !== 'roam')) ||
      (typeof warpDrive !== 'undefined' && warpDrive?.active) ||
      (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom?.active)
    ) { release({ reason: 'phase' }); return false; }

    if (_shot.elapsed > 0.16) {
      const hasMove = typeof keysDown !== 'undefined' && keysDown && MOVE_KEYS.some((k) => keysDown.has(k));
      const hasTouch = typeof pointer !== 'undefined' && pointer?.move?.mag > 0.18;
      if (hasMove || hasTouch) { release({ reason: 'input' }); return false; }
    }

    _shot.elapsed += safeDt;
    if (_shot.duration > 0 && _shot.elapsed >= _shot.duration) { release({ reason: 'complete' }); return false; }

    if (_evalVec(_shot.camPos, _goalPos, _shot.elapsed, safeDt)) _curPos.lerp(_goalPos, 1 - Math.exp(-4.6 * safeDt));
    if (_evalVec(_shot.lookAt, _goalLook, _shot.elapsed, safeDt)) _curLook.lerp(_goalLook, 1 - Math.exp(-5.4 * safeDt));

    if (cam) {
      cam.position.copy(_curPos);
      cam.lookAt(_curLook);
      if (_shot.fov !== null && !(typeof PhotoStudio !== 'undefined' && PhotoStudio?.active)) {
        cam.fov += (_shot.fov - cam.fov) * (1 - Math.exp(-4.8 * safeDt));
        cam.updateProjectionMatrix();
      }
    }
    if (g) {
      if (g.camPos) g.camPos.copy(_curPos);
      if (g.camLook) g.camLook.copy(_curLook);
    }
    if (_progEl && _shot.duration > 0) _progEl.style.width = `${(_clamp(_shot.elapsed / _shot.duration, 0, 1) * 100).toFixed(1)}%`;
    if (_shot.onUpdate) { try { _shot.onUpdate(safeDt, _shot.elapsed, cam, g); } catch {} }
    return true;
  }

  const api = {
    get busy() { return _busy; },
    get active() { return _busy; },
    get shipAlpha() { return _shipAlpha; },
    init, setShipAlpha, frame, release, update
  };
  if (typeof window !== 'undefined') window.CameraDirector = api;
  return api;
})();
