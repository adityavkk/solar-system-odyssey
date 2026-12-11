// ============================================================================
// 21-v6-photo-studio.js — Odyssey Mission Photo Studio
// HUD-Free NASA Mission Postcard Photo Studio (Spaceflight, Surface, Galaxy,
// Rocket Launch, and Earth Stargazing).
// Zero Three.js allocations, zero persistent HUD bloat when closed, and
// synchronous WebGL render-before-read capture (never blank with default
// preserveDrawingBuffer: false).
// ============================================================================

const PhotoStudio = (() => {
  const FOV_MIN = 24;
  const FOV_MAX = 68;
  const FOV_STEP = 4;
  const TOAST_MS = 7000;

  const STYLES = [
    { id: 'classic', label: 'NASA Classic' },
    { id: 'minimal', label: 'Minimal' },
    { id: 'clean', label: 'Clean Full-Bleed' }
  ];

  const ASPECTS = [
    { id: 'full', label: 'Full (16:9)', shortLabel: '16:9', tag: '16:9 FULL', ratio: 16 / 9 },
    { id: 'cinema', label: 'Cinema (2.39:1)', shortLabel: '2.39:1', tag: '2.39:1 CINEMA', ratio: 2.39 },
    { id: 'postcard', label: 'Postcard (4:3)', shortLabel: '4:3', tag: '4:3 POSTCARD', ratio: 4 / 3 }
  ];

  const ORBIT_SUBTITLES = {
    sun: 'SOLAR CORONA APPROACH',
    mercury: 'MESSENGER ORBIT',
    venus: 'CLOUD DECK ORBIT',
    earth: 'LOW EARTH ORBIT',
    moon: 'LUNAR TRANQUILITY ORBIT',
    mars: 'MARS RECONNAISSANCE ORBIT',
    jupiter: 'JUNO POLAR ORBIT',
    saturn: 'CASSINI ORBIT',
    uranus: 'VOYAGER 2 FLYBY',
    neptune: 'TRITON SYSTEM ORBIT',
    pluto: 'NEW HORIZONS FLYBY',
    ceres: 'DAWN ORBITAL SURVEY',
    vesta: 'DAWN ORBITAL SURVEY',
    europa: 'CLIPPER FLYBY',
    titan: 'HUYGENS APPROACH',
    enceladus: 'PLUME FLYBY',
    io: 'VOLCANIC ORBIT',
    ganymede: 'JUICE ORBIT',
    triton: 'CRYOVOLCANIC ORBIT'
  };

  let _active = false;
  let _mode = 'roam';
  let _gridOn = true;
  let _aspectId = 'full';
  let _styleIdx = 0;
  let _shipVisible = true;
  let _flyShipVisible = true;

  let _savedFov = 50;
  let _savedGFovTarget = null;
  let _savedSgCurFov = null;
  let _savedShipVisible = true;
  let _savedFlyShipVisible = null;

  let _curFov = 50;
  let _targetFov = 50;
  let _lastHookMs = 0;

  let _lastDataUrl = null;
  let _lastSlug = 'odyssey';
  let _toastTimer = null;
  let _flashTimer = null;

  let _stylesInjected = false;
  let _matteEl = null;
  let _vfEl = null;
  let _barEl = null;
  let _flashEl = null;
  let _toastEl = null;

  // Render-hook restore records (active only while Studio is open)
  let _composerHook = null;
  let _stargazeHook = null;

  function _clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function _slugify(str) {
    const clean = String(str || 'postcard')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 56);
    return clean || 'postcard';
  }

  function _getActiveMode() {
    if (typeof G !== 'undefined' && G) {
      if (G.state === 'run' && G.phase === 'stargaze' && typeof StargazeMode !== 'undefined' && StargazeMode && StargazeMode.active) {
        return 'stargaze';
      }
      if (G.state === 'run' && G.phase === 'launch' && typeof launchSim !== 'undefined' && launchSim && launchSim.scene) {
        return 'launch';
      }
      if (G.state === 'run' && G.phase === 'galaxy' && typeof galaxyExplorer !== 'undefined' && galaxyExplorer && galaxyExplorer.scene) {
        return 'galaxy';
      }
      if (G.state === 'run' && G.phase === 'surface' && typeof surface !== 'undefined' && surface && surface.scene) {
        return 'surface';
      }
    }
    if (typeof StargazeMode !== 'undefined' && StargazeMode && StargazeMode.active) {
      return 'stargaze';
    }
    return 'roam';
  }

  function _getActiveCamera(mode) {
    const m = mode || _getActiveMode();
    if (m === 'stargaze' && typeof StargazeMode !== 'undefined' && StargazeMode && StargazeMode.camera) {
      return StargazeMode.camera;
    }
    if (typeof camera !== 'undefined' && camera) return camera;
    return null;
  }

  function _canToggleShip(mode) {
    const m = mode || _getActiveMode();
    if (m === 'roam') return typeof ship !== 'undefined' && !!(ship && ship.root);
    if (m === 'galaxy') return typeof galaxyExplorer !== 'undefined' && !!(galaxyExplorer && galaxyExplorer.flyMode && galaxyExplorer._flyShip);
    return false;
  }

  function _applyOverrides(dt) {
    const mode = _getActiveMode();
    _mode = mode;

    // Smoothly approach target FOV while Studio is open
    if (dt > 0) {
      const k = 1 - Math.exp(-11 * dt);
      _curFov += (_targetFov - _curFov) * k;
      if (Math.abs(_targetFov - _curFov) < 0.04) _curFov = _targetFov;
    } else {
      _curFov = _targetFov;
    }

    if (mode === 'stargaze' && typeof StargazeMode !== 'undefined' && StargazeMode && StargazeMode.camera) {
      StargazeMode.curFov = _curFov;
      if (Math.abs(StargazeMode.camera.fov - _curFov) > 0.02) {
        StargazeMode.camera.fov = _curFov;
        StargazeMode.camera.updateProjectionMatrix();
      }
    } else if (typeof camera !== 'undefined' && camera) {
      if (Math.abs(camera.fov - _curFov) > 0.02) {
        camera.fov = _curFov;
        camera.updateProjectionMatrix();
      }
      if (mode === 'roam' && typeof G !== 'undefined' && G) {
        G.fovTarget = _curFov;
      }
    }

    if (mode === 'roam' && typeof ship !== 'undefined' && ship && ship.root) {
      ship.root.visible = _shipVisible;
    } else if (mode === 'galaxy' && typeof galaxyExplorer !== 'undefined' && galaxyExplorer && galaxyExplorer.flyMode && galaxyExplorer._flyShip) {
      galaxyExplorer._flyShip.visible = _flyShipVisible;
    }
  }

  function _installRenderHooks() {
    _lastHookMs = performance.now();

    if (!_composerHook && typeof composer !== 'undefined' && composer && typeof composer.render === 'function') {
      const hadOwn = Object.prototype.hasOwnProperty.call(composer, 'render');
      const orig = composer.render;
      _composerHook = { target: composer, hadOwn, orig };
      composer.render = function v6StudioComposerRender(scn, cam) {
        if (_active) {
          const now = performance.now();
          const dt = _clamp((now - _lastHookMs) / 1000, 0.001, 0.05);
          _lastHookMs = now;
          _applyOverrides(dt);
        }
        return orig.call(this, scn, cam);
      };
    }

    if (!_stargazeHook && typeof StargazeMode !== 'undefined' && StargazeMode && typeof StargazeMode.render === 'function') {
      const hadOwn = Object.prototype.hasOwnProperty.call(StargazeMode, 'render');
      const orig = StargazeMode.render;
      _stargazeHook = { target: StargazeMode, hadOwn, orig };
      StargazeMode.render = function v6StudioStargazeRender(r) {
        if (_active) {
          const now = performance.now();
          const dt = _clamp((now - _lastHookMs) / 1000, 0.001, 0.05);
          _lastHookMs = now;
          _applyOverrides(dt);
        }
        return orig.call(this, r);
      };
    }
  }

  function _uninstallRenderHooks() {
    if (_composerHook) {
      const { target, hadOwn, orig } = _composerHook;
      if (hadOwn) target.render = orig;
      else delete target.render;
      _composerHook = null;
    }
    if (_stargazeHook) {
      const { target, hadOwn, orig } = _stargazeHook;
      if (hadOwn) target.render = orig;
      else delete target.render;
      _stargazeHook = null;
    }
  }

  // --------------------------------------------------------------------------
  // Self-injected Scoped CSS (#v6-studio-style)
  // --------------------------------------------------------------------------
  function _injectStyles() {
    if (_stylesInjected || typeof document === 'undefined') return;
    if (document.getElementById('v6-studio-style')) {
      _stylesInjected = true;
      return;
    }
    const st = document.createElement('style');
    st.id = 'v6-studio-style';
    st.textContent = `
      /* Clean HUD-free isolation when Studio Mode is active */
      body.v6-studio-on #hud,
      body.v6-studio-on #eve-overview,
      body.v6-studio-on #btn-ov-open,
      body.v6-studio-on #ship-hud,
      body.v6-studio-on #mission-tracker,
      body.v6-studio-on #surface-hud,
      body.v6-studio-on #surface-controls,
      body.v6-studio-on #eva-tools,
      body.v6-studio-on #eva-lab-card,
      body.v6-studio-on #compass,
      body.v6-studio-on #autopilot-hud,
      body.v6-studio-on #galaxy-hud,
      body.v6-studio-on #launch-hud,
      body.v6-studio-on #banner,
      body.v6-studio-on #tactical-brackets,
      body.v6-studio-on #cockpit-tour-hud,
      body.v6-studio-on #cockpit-hud,
      body.v6-studio-on #cursor-reticle,
      body.v6-studio-on #vstick,
      body.v6-studio-on #touch-dpad,
      body.v6-studio-on #btn-pad-toggle,
      body.v6-studio-on #space-touch-btns,
      body.v6-studio-on #stick-hint,
      body.v6-studio-on #target-pip,
      body.v6-studio-on #viewfinder,
      body.v6-studio-on #land-prompt,
      body.v6-studio-on #surf-prompt,
      body.v6-studio-on #discovery-card,
      body.v6-studio-on #photo-card,
      body.v6-studio-on #sig-card,
      body.v6-studio-on #probe-hud,
      body.v6-studio-on #v52-quick-card,
      body.v6-studio-on #title,
      body.v6-studio-on #codex,
      body.v6-studio-on #hangar,
      body.v6-studio-on #diffpick,
      body.v6-studio-on #stargaze-hud > :not(#sg-stage) {
        display: none !important;
      }

      /* Subtle translucent cinema / postcard framing matte overlay (Studio only) */
      #v6-studio-matte {
        position: fixed;
        inset: 0;
        z-index: 31;
        pointer-events: none;
      }
      #v6-studio-matte.hidden { display: none !important; }
      .v6-matte-bar {
        position: absolute;
        background: rgba(3, 6, 13, 0.80);
        backdrop-filter: blur(2px);
        -webkit-backdrop-filter: blur(2px);
        transition: width 0.2s ease, height 0.2s ease;
      }
      .v6-matte-t { top: 0; left: 0; right: 0; height: 0; }
      .v6-matte-b { bottom: 0; left: 0; right: 0; height: 0; }
      .v6-matte-l { top: 0; bottom: 0; left: 0; width: 0; }
      .v6-matte-r { top: 0; bottom: 0; right: 0; width: 0; }
      .v6-matte-aperture {
        position: absolute;
        border: 1px solid rgba(172, 228, 255, 0.30);
        box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.35);
        box-sizing: border-box;
        transition: left 0.2s ease, top 0.2s ease, width 0.2s ease, height 0.2s ease;
      }
      .v6-matte-tag {
        position: absolute;
        top: 8px;
        right: 10px;
        font-family: var(--font-mono, ui-monospace, Menlo, Consolas, monospace);
        font-size: 9.5px;
        font-weight: 700;
        letter-spacing: 1.1px;
        color: rgba(186, 232, 255, 0.56);
        text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
      }

      /* Whisper-delicate optical rule-of-thirds viewfinder (never baked into PNG) */
      #v6-studio-vf {
        position: fixed;
        inset: 0;
        z-index: 32;
        pointer-events: none;
        opacity: 1;
        transition: opacity 0.2s ease;
      }
      #v6-studio-vf.hidden { display: none !important; }
      #v6-studio-vf.grid-off { opacity: 0; }

      .v6-vf-frame {
        position: absolute;
        inset: max(22px, env(safe-area-inset-top, 22px)) max(24px, env(safe-area-inset-right, 24px)) calc(78px + env(safe-area-inset-bottom, 0px)) max(24px, env(safe-area-inset-left, 24px));
        transition: left 0.2s ease, top 0.2s ease, width 0.2s ease, height 0.2s ease;
      }
      .v6-vf-line {
        position: absolute;
        background: rgba(196, 236, 255, 0.22);
        box-shadow: 0 0 1px rgba(0, 0, 0, 0.45);
      }
      .v6-vf-v1 { left: 33.3333%; top: 0; bottom: 0; width: 1px; }
      .v6-vf-v2 { left: 66.6666%; top: 0; bottom: 0; width: 1px; }
      .v6-vf-h1 { top: 33.3333%; left: 0; right: 0; height: 1px; }
      .v6-vf-h2 { top: 66.6666%; left: 0; right: 0; height: 1px; }

      .v6-vf-c {
        position: absolute;
        width: 18px;
        height: 18px;
        border-color: rgba(168, 228, 255, 0.42);
        border-style: solid;
        border-width: 0;
      }
      .v6-vf-c.tl { top: 0; left: 0; border-top-width: 1.5px; border-left-width: 1.5px; }
      .v6-vf-c.tr { top: 0; right: 0; border-top-width: 1.5px; border-right-width: 1.5px; }
      .v6-vf-c.bl { bottom: 0; left: 0; border-bottom-width: 1.5px; border-left-width: 1.5px; }
      .v6-vf-c.br { bottom: 0; right: 0; border-bottom-width: 1.5px; border-right-width: 1.5px; }

      .v6-vf-cross {
        position: absolute;
        left: 50%;
        top: 50%;
        width: 14px;
        height: 14px;
        transform: translate(-50%, -50%);
      }
      .v6-vf-cross::before,
      .v6-vf-cross::after {
        content: '';
        position: absolute;
        background: rgba(186, 232, 255, 0.30);
      }
      .v6-vf-cross::before { left: 6.5px; top: 0; width: 1px; height: 14px; }
      .v6-vf-cross::after { top: 6.5px; left: 0; height: 1px; width: 14px; }

      /* Sleek compact floating bottom studio toolbar */
      #v6-studio-bar {
        position: fixed;
        left: 50%;
        bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%);
        z-index: 34;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        max-width: calc(100vw - 20px);
        overflow-x: auto;
        scrollbar-width: none;
        background: rgba(5, 10, 20, 0.84);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(110, 231, 255, 0.28);
        border-radius: 999px;
        box-shadow: 0 12px 36px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.06);
        font-family: var(--font, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif);
        color: #eaf4ff;
        user-select: none;
        -webkit-user-select: none;
      }
      #v6-studio-bar::-webkit-scrollbar { display: none; }
      #v6-studio-bar.hidden { display: none !important; }

      .v6-st-btn {
        appearance: none;
        border: 1px solid rgba(132, 188, 226, 0.22);
        background: rgba(14, 26, 46, 0.72);
        color: #d6e9fb;
        height: 36px;
        padding: 0 11px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
        font-family: inherit;
        letter-spacing: 0.2px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease, transform 0.12s ease;
      }
      .v6-st-btn:hover {
        background: rgba(24, 46, 76, 0.88);
        border-color: rgba(110, 231, 255, 0.52);
        color: #ffffff;
      }
      .v6-st-btn:active { transform: scale(0.96); }
      .v6-st-btn.on {
        background: rgba(22, 62, 92, 0.82);
        border-color: rgba(110, 231, 255, 0.62);
        color: #9ceeff;
      }
      .v6-st-btn.hidden { display: none !important; }

      .v6-st-sep {
        width: 1px;
        height: 20px;
        background: rgba(132, 188, 226, 0.20);
        flex-shrink: 0;
      }

      .v6-st-aspect {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 2px;
        border-radius: 999px;
        background: rgba(10, 19, 36, 0.78);
        border: 1px solid rgba(132, 188, 226, 0.24);
        flex-shrink: 0;
      }
      .v6-st-asp {
        appearance: none;
        border: 1px solid transparent;
        background: transparent;
        color: #b7d3ec;
        height: 32px;
        padding: 0 9px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        font-family: inherit;
        letter-spacing: 0.2px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, transform 0.12s ease;
      }
      .v6-st-asp:hover {
        background: rgba(24, 48, 78, 0.75);
        color: #ffffff;
      }
      .v6-st-asp:active { transform: scale(0.96); }
      .v6-st-asp.on {
        background: rgba(24, 70, 106, 0.90);
        border-color: rgba(110, 231, 255, 0.68);
        color: #ffffff;
        box-shadow: 0 0 10px rgba(110, 231, 255, 0.18);
      }

      .v6-st-fov {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 0 3px;
        height: 36px;
        border-radius: 999px;
        background: rgba(12, 22, 40, 0.72);
        border: 1px solid rgba(132, 188, 226, 0.22);
        flex-shrink: 0;
      }
      .v6-st-fov button {
        appearance: none;
        border: none;
        background: transparent;
        color: #cfe8ff;
        width: 28px;
        height: 28px;
        border-radius: 999px;
        font-size: 15px;
        font-weight: 700;
        line-height: 1;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        transition: background 0.14s ease, color 0.14s ease;
      }
      .v6-st-fov button:hover {
        background: rgba(110, 231, 255, 0.18);
        color: #ffffff;
      }
      .v6-st-fov span {
        min-width: 34px;
        text-align: center;
        font-family: var(--font-mono, ui-monospace, Menlo, Consolas, monospace);
        font-size: 11px;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: #a9d9f8;
      }

      .v6-st-dots {
        display: inline-flex;
        gap: 3px;
        margin-left: 2px;
      }
      .v6-st-dots i {
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: rgba(160, 204, 238, 0.34);
        display: block;
      }
      .v6-st-dots i.on { background: #6ee7ff; }

      .v6-st-btn.primary {
        background: linear-gradient(135deg, rgba(46, 178, 224, 0.42), rgba(233, 180, 76, 0.44));
        border-color: rgba(233, 180, 76, 0.76);
        color: #fff9ea;
        padding: 0 14px;
        box-shadow: 0 0 18px rgba(110, 231, 255, 0.18), inset 0 1px 0 rgba(255, 250, 230, 0.24);
      }
      .v6-st-btn.primary:hover {
        background: linear-gradient(135deg, rgba(66, 202, 245, 0.56), rgba(245, 196, 81, 0.58));
        border-color: #f5c451;
        color: #ffffff;
      }

      .v6-st-btn.done {
        background: rgba(26, 34, 52, 0.78);
        border-color: rgba(160, 188, 220, 0.28);
        color: #d8e6f5;
      }

      /* Brief white camera shutter flash */
      #v6-studio-flash {
        position: fixed;
        inset: 0;
        z-index: 39;
        background: #ffffff;
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.24s ease-out;
      }
      #v6-studio-flash.active {
        opacity: 0.78;
        transition: none;
      }

      /* Compact Polaroid Preview Toast */
      #v6-studio-toast {
        position: fixed;
        right: calc(18px + env(safe-area-inset-right, 0px));
        bottom: calc(74px + env(safe-area-inset-bottom, 0px));
        z-index: 38;
        width: min(264px, calc(100vw - 28px));
        padding: 9px;
        border-radius: 12px;
        background: rgba(5, 10, 20, 0.92);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(110, 231, 255, 0.36);
        box-shadow: 0 16px 46px rgba(0, 0, 0, 0.72);
        color: #eef6ff;
        font-family: var(--font, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif);
        opacity: 0;
        transform: translateY(10px) scale(0.98);
        transition: opacity 0.22s ease, transform 0.22s ease;
      }
      #v6-studio-toast.hidden { display: none !important; }
      #v6-studio-toast.show {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
      #v6-studio-toast img {
        width: 100%;
        aspect-ratio: 16 / 10;
        object-fit: contain;
        display: block;
        border-radius: 7px;
        background: #04070f;
        border: 1px solid rgba(110, 231, 255, 0.18);
      }
      .v6-toast-meta {
        margin-top: 7px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }
      .v6-toast-title {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.4px;
        color: #bfeaff;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .v6-toast-acts {
        margin-top: 7px;
        display: flex;
        gap: 6px;
      }
      .v6-toast-dl {
        flex: 1;
        appearance: none;
        height: 34px;
        padding: 0 12px;
        border-radius: 8px;
        border: 1px solid rgba(110, 231, 255, 0.56);
        background: linear-gradient(135deg, rgba(32, 118, 168, 0.72), rgba(188, 138, 44, 0.52));
        color: #ffffff;
        font-size: 12px;
        font-weight: 700;
        font-family: inherit;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
      }
      .v6-toast-dl:hover {
        border-color: #f5c451;
        filter: brightness(1.1);
      }
      .v6-toast-x {
        appearance: none;
        width: 34px;
        height: 34px;
        border-radius: 8px;
        border: 1px solid rgba(132, 188, 226, 0.24);
        background: rgba(18, 28, 46, 0.78);
        color: #b7d2eb;
        font-size: 13px;
        cursor: pointer;
      }
      .v6-toast-x:hover {
        color: #ffffff;
        border-color: rgba(110, 231, 255, 0.48);
      }

      @media (max-width: 780px) {
        .v6-st-asp .v6-asp-word { display: none; }
      }
      @media (max-width: 640px) {
        #v6-studio-bar { gap: 4px; padding: 5px 6px; }
        .v6-st-btn { height: 34px; padding: 0 9px; font-size: 11.5px; }
        .v6-st-btn .v6-lbl-opt { display: none; }
        #v6-studio-toast { right: 50%; transform: translate(50%, 10px) scale(0.98); }
        #v6-studio-toast.show { transform: translate(50%, 0) scale(1); }
      }

      /* 44px touch targets inside Photo Studio drawer on touch viewports */
      body.touch-ui #v6-studio-bar .v6-st-btn,
      body.touch-ui #v6-studio-bar .v6-st-asp,
      body.touch-ui #v6-studio-bar .v6-st-fov,
      body.touch-ui #v6-studio-bar .v6-st-fov button,
      body.touch-ui #v6-studio-toast .v6-toast-dl,
      body.touch-ui #v6-studio-toast .v6-toast-x {
        min-height: 44px;
        height: 44px;
      }
      body.touch-ui #v6-studio-bar .v6-st-asp,
      body.touch-ui #v6-studio-bar .v6-st-fov button,
      body.touch-ui #v6-studio-toast .v6-toast-x {
        min-width: 44px;
      }
      @media (pointer: coarse) {
        #v6-studio-bar .v6-st-btn,
        #v6-studio-bar .v6-st-asp,
        #v6-studio-bar .v6-st-fov,
        #v6-studio-bar .v6-st-fov button,
        #v6-studio-toast .v6-toast-dl,
        #v6-studio-toast .v6-toast-x {
          min-height: 44px;
          height: 44px;
        }
        #v6-studio-bar .v6-st-asp,
        #v6-studio-bar .v6-st-fov button,
        #v6-studio-toast .v6-toast-x {
          min-width: 44px;
        }
      }
    `;
    document.head.appendChild(st);
    _stylesInjected = true;
  }

  function _stopEvt(e) {
    e.stopPropagation();
  }

  function _ensureDom() {
    if (typeof document === 'undefined') return;
    _injectStyles();

    if (!_matteEl || !_matteEl.isConnected) {
      _matteEl = document.getElementById('v6-studio-matte');
      if (!_matteEl) {
        _matteEl = document.createElement('div');
        _matteEl.id = 'v6-studio-matte';
        _matteEl.className = 'hidden';
        _matteEl.setAttribute('aria-hidden', 'true');
        _matteEl.innerHTML = `
          <div class="v6-matte-bar v6-matte-t"></div>
          <div class="v6-matte-bar v6-matte-b"></div>
          <div class="v6-matte-bar v6-matte-l"></div>
          <div class="v6-matte-bar v6-matte-r"></div>
          <div class="v6-matte-aperture"><span class="v6-matte-tag" id="v6-matte-tag"></span></div>
        `;
        document.body.appendChild(_matteEl);
      }
    }

    if (!_vfEl || !_vfEl.isConnected) {
      _vfEl = document.getElementById('v6-studio-vf');
      if (!_vfEl) {
        _vfEl = document.createElement('div');
        _vfEl.id = 'v6-studio-vf';
        _vfEl.className = 'hidden';
        _vfEl.setAttribute('aria-hidden', 'true');
        _vfEl.innerHTML = `
          <div class="v6-vf-frame">
            <div class="v6-vf-line v6-vf-v1"></div>
            <div class="v6-vf-line v6-vf-v2"></div>
            <div class="v6-vf-line v6-vf-h1"></div>
            <div class="v6-vf-line v6-vf-h2"></div>
            <i class="v6-vf-c tl"></i>
            <i class="v6-vf-c tr"></i>
            <i class="v6-vf-c bl"></i>
            <i class="v6-vf-c br"></i>
            <div class="v6-vf-cross"></div>
          </div>
        `;
        document.body.appendChild(_vfEl);
      }
    }

    if (!_barEl || !_barEl.isConnected) {
      _barEl = document.getElementById('v6-studio-bar');
      if (!_barEl) {
        _barEl = document.createElement('div');
        _barEl.id = 'v6-studio-bar';
        _barEl.className = 'hidden';
        _barEl.setAttribute('role', 'toolbar');
        _barEl.setAttribute('aria-label', 'NASA Mission Photo Studio Controls');
        _barEl.innerHTML = `
          <button type="button" class="v6-st-btn on" id="v6-st-grid" title="Toggle rule-of-thirds composition grid (viewfinder only)" aria-label="Toggle Rule-of-Thirds Grid" aria-pressed="true">
            <span>#</span><span>Grid</span>
          </button>
          <div class="v6-st-aspect" id="v6-st-aspect" role="group" aria-label="Framing Aspect Ratio">
            <button type="button" class="v6-st-asp on" data-aspect="full" title="Full viewport framing (16:9)" aria-pressed="true"><span class="v6-asp-word">Full&nbsp;</span>16:9</button>
            <button type="button" class="v6-st-asp" data-aspect="cinema" title="Anamorphic cinema letterbox framing (2.39:1)" aria-pressed="false"><span class="v6-asp-word">Cinema&nbsp;</span>2.39:1</button>
            <button type="button" class="v6-st-asp" data-aspect="postcard" title="Classic mission postcard framing (4:3)" aria-pressed="false"><span class="v6-asp-word">Postcard&nbsp;</span>4:3</button>
          </div>
          <button type="button" class="v6-st-btn on" id="v6-st-ship" title="Toggle player spacecraft visibility" aria-label="Toggle Ship Visibility">
            <span>🚀</span><span class="v6-lbl-opt">Ship</span>
          </button>
          <button type="button" class="v6-st-btn" id="v6-st-flare" title="Toggle cinematic lens flare" aria-label="Toggle Cinematic Flare">
            <span>✦</span><span class="v6-lbl-opt">Flare</span>
          </button>
          <span class="v6-st-sep" aria-hidden="true"></span>
          <div class="v6-st-fov" aria-label="Camera FOV and Zoom">
            <button type="button" id="v6-st-fov-out" title="Zoom out (wider FOV)" aria-label="Zoom out">−</button>
            <span id="v6-st-fov-val">50°</span>
            <button type="button" id="v6-st-fov-in" title="Zoom in (narrower FOV)" aria-label="Zoom in">+</button>
          </div>
          <span class="v6-st-sep" aria-hidden="true"></span>
          <button type="button" class="v6-st-btn" id="v6-st-style" title="Cycle postcard frame style">
            <span id="v6-st-style-lbl">NASA Classic</span>
            <span class="v6-st-dots" id="v6-st-style-dots" aria-hidden="true"><i class="on"></i><i></i><i></i></span>
          </button>
          <span class="v6-st-sep" aria-hidden="true"></span>
          <button type="button" class="v6-st-btn primary" id="v6-st-capture" title="Capture Odyssey mission postcard PNG">
            <span>📸 Save Postcard</span>
          </button>
          <button type="button" class="v6-st-btn done" id="v6-st-close" title="Exit Photo Studio (Esc)">
            <span>✕ Done</span>
          </button>
        `;
        _barEl.addEventListener('pointerdown', _stopEvt);
        _barEl.addEventListener('click', _stopEvt);
        document.body.appendChild(_barEl);

        _barEl.querySelector('#v6-st-grid').addEventListener('click', e => {
          e.stopPropagation();
          toggleGrid();
        });
        _barEl.querySelectorAll('#v6-st-aspect .v6-st-asp').forEach(btn => {
          btn.addEventListener('click', e => {
            e.stopPropagation();
            setAspect(btn.dataset.aspect);
          });
        });
        _barEl.querySelector('#v6-st-ship').addEventListener('click', e => {
          e.stopPropagation();
          toggleShip();
        });
        _barEl.querySelector('#v6-st-flare')?.addEventListener('click', e => {
          e.stopPropagation();
          const b = e.currentTarget;
          const next = !b.classList.contains('on');
          b.classList.toggle('on', next);
          if (typeof composer !== 'undefined' && composer?.setFlareBoost) composer.setFlareBoost(next ? 1 : 0);
          try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
        });
        _barEl.querySelector('#v6-st-fov-out').addEventListener('click', e => {
          e.stopPropagation();
          adjustFov(FOV_STEP);
        });
        _barEl.querySelector('#v6-st-fov-in').addEventListener('click', e => {
          e.stopPropagation();
          adjustFov(-FOV_STEP);
        });
        _barEl.querySelector('#v6-st-style').addEventListener('click', e => {
          e.stopPropagation();
          cycleStyle();
        });
        _barEl.querySelector('#v6-st-capture').addEventListener('click', e => {
          e.stopPropagation();
          capturePostcard();
        });
        _barEl.querySelector('#v6-st-close').addEventListener('click', e => {
          e.stopPropagation();
          close();
        });
      }
    }

    if (!_flashEl || !_flashEl.isConnected) {
      _flashEl = document.getElementById('v6-studio-flash');
      if (!_flashEl) {
        _flashEl = document.createElement('div');
        _flashEl.id = 'v6-studio-flash';
        _flashEl.setAttribute('aria-hidden', 'true');
        document.body.appendChild(_flashEl);
      }
    }

    if (!_toastEl || !_toastEl.isConnected) {
      _toastEl = document.getElementById('v6-studio-toast');
      if (!_toastEl) {
        _toastEl = document.createElement('div');
        _toastEl.id = 'v6-studio-toast';
        _toastEl.className = 'hidden';
        _toastEl.setAttribute('role', 'status');
        _toastEl.innerHTML = `
          <img id="v6-toast-img" alt="Captured mission postcard preview" />
          <div class="v6-toast-meta">
            <span class="v6-toast-title" id="v6-toast-title">POSTCARD SAVED</span>
          </div>
          <div class="v6-toast-acts">
            <button type="button" class="v6-toast-dl" id="v6-toast-dl">⬇ Download PNG</button>
            <button type="button" class="v6-toast-x" id="v6-toast-x" aria-label="Dismiss preview">✕</button>
          </div>
        `;
        _toastEl.addEventListener('pointerdown', _stopEvt);
        _toastEl.addEventListener('click', _stopEvt);
        document.body.appendChild(_toastEl);

        _toastEl.querySelector('#v6-toast-dl').addEventListener('click', e => {
          e.stopPropagation();
          downloadLast();
        });
        _toastEl.querySelector('#v6-toast-x').addEventListener('click', e => {
          e.stopPropagation();
          dismissToast();
        });
      }
    }
  }

  function _computeFrameRect(vw, vh, aspectId) {
    const w = Math.max(1, vw);
    const h = Math.max(1, vh);
    if (aspectId === 'full') return { x: 0, y: 0, w, h, masked: false };
    const asp = ASPECTS.find(a => a.id === aspectId);
    const target = asp ? asp.ratio : (w / h);
    const cur = w / h;
    if (Math.abs(cur - target) < 0.015) return { x: 0, y: 0, w, h, masked: false };
    if (cur < target) {
      const fh = Math.max(1, Math.round(w / target));
      const fy = Math.max(0, Math.round((h - fh) * 0.5));
      return { x: 0, y: fy, w, h: fh, masked: true };
    }
    const fw = Math.max(1, Math.round(h * target));
    const fx = Math.max(0, Math.round((w - fw) * 0.5));
    return { x: fx, y: 0, w: fw, h, masked: true };
  }

  function _layoutFramingOverlay() {
    if (!_vfEl || !_matteEl) return;
    const vfFrame = _vfEl.querySelector('.v6-vf-frame');
    if (!_active) {
      _matteEl.classList.add('hidden');
      _vfEl.classList.add('hidden');
      return;
    }

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    const rect = _computeFrameRect(vw, vh, _aspectId);
    const asp = ASPECTS.find(a => a.id === _aspectId) || ASPECTS[0];

    if (!rect.masked) {
      _matteEl.classList.add('hidden');
      if (vfFrame) {
        vfFrame.style.left = '';
        vfFrame.style.top = '';
        vfFrame.style.right = '';
        vfFrame.style.bottom = '';
        vfFrame.style.width = '';
        vfFrame.style.height = '';
      }
      return;
    }

    _matteEl.classList.remove('hidden');
    const barT = _matteEl.querySelector('.v6-matte-t');
    const barB = _matteEl.querySelector('.v6-matte-b');
    const barL = _matteEl.querySelector('.v6-matte-l');
    const barR = _matteEl.querySelector('.v6-matte-r');
    const aperture = _matteEl.querySelector('.v6-matte-aperture');
    const tag = _matteEl.querySelector('#v6-matte-tag');

    const topH = Math.max(0, rect.y);
    const botH = Math.max(0, vh - rect.y - rect.h);
    const leftW = Math.max(0, rect.x);
    const rightW = Math.max(0, vw - rect.x - rect.w);

    if (barT) barT.style.height = `${topH}px`;
    if (barB) barB.style.height = `${botH}px`;
    if (barL) barL.style.width = `${leftW}px`;
    if (barR) barR.style.width = `${rightW}px`;
    if (aperture) {
      aperture.style.left = `${rect.x}px`;
      aperture.style.top = `${rect.y}px`;
      aperture.style.width = `${rect.w}px`;
      aperture.style.height = `${rect.h}px`;
    }
    if (tag) tag.textContent = asp.tag;

    if (vfFrame) {
      vfFrame.style.left = `${rect.x}px`;
      vfFrame.style.top = `${rect.y}px`;
      vfFrame.style.right = 'auto';
      vfFrame.style.bottom = 'auto';
      vfFrame.style.width = `${rect.w}px`;
      vfFrame.style.height = `${rect.h}px`;
    }
  }

  function _onResize() {
    if (_active) _layoutFramingOverlay();
  }

  function _syncUi() {
    if (!_barEl || !_vfEl) return;
    const mode = _getActiveMode();
    _mode = mode;

    _vfEl.classList.toggle('hidden', !_active);
    _vfEl.classList.toggle('grid-off', !_gridOn);
    _barEl.classList.toggle('hidden', !_active);

    const gridBtn = _barEl.querySelector('#v6-st-grid');
    if (gridBtn) {
      gridBtn.classList.toggle('on', _gridOn);
      gridBtn.setAttribute('aria-pressed', _gridOn ? 'true' : 'false');
    }

    _barEl.querySelectorAll('#v6-st-aspect .v6-st-asp').forEach(btn => {
      const on = btn.dataset.aspect === _aspectId;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    _layoutFramingOverlay();

    const shipBtn = _barEl.querySelector('#v6-st-ship');
    if (shipBtn) {
      const canShip = _canToggleShip(mode);
      shipBtn.classList.toggle('hidden', !canShip);
      const vis = mode === 'galaxy' ? _flyShipVisible : _shipVisible;
      shipBtn.classList.toggle('on', vis);
    }

    const fovVal = _barEl.querySelector('#v6-st-fov-val');
    if (fovVal) fovVal.textContent = `${Math.round(_targetFov)}°`;

    const st = STYLES[_styleIdx] || STYLES[0];
    const stLbl = _barEl.querySelector('#v6-st-style-lbl');
    if (stLbl) stLbl.textContent = st.label;

    const dots = _barEl.querySelectorAll('#v6-st-style-dots i');
    dots.forEach((d, idx) => d.classList.toggle('on', idx === _styleIdx));
  }

  // --------------------------------------------------------------------------
  // Telemetry & Context Detection Across All 5 Modes
  // --------------------------------------------------------------------------
  function _formatAu(au) {
    if (!isFinite(au) || au < 0.01) return '0.01 AU';
    return au < 100 ? `${au.toFixed(2)} AU` : `${au.toFixed(1)} AU`;
  }

  function _bodyAu(bodyId) {
    if (typeof world !== 'undefined' && world && world.bodies && typeof sceneRadiusToRealAU === 'function') {
      const rec = world.bodies.get(bodyId);
      if (rec && rec.worldPos) {
        return sceneRadiusToRealAU(rec.worldPos.length());
      }
    }
    if (typeof getBodyMeta === 'function') {
      const meta = getBodyMeta(bodyId);
      if (meta && typeof meta.orbitR === 'number' && typeof sceneRadiusToRealAU === 'function' && typeof ORBIT_SCALE !== 'undefined') {
        return sceneRadiusToRealAU(meta.orbitR * ORBIT_SCALE);
      }
    }
    return 1.0;
  }

  function _getTelemetry() {
    const mode = _getActiveMode();
    const rawName = (typeof SAVE !== 'undefined' && SAVE && SAVE.name) ? String(SAVE.name).trim() : '';
    const captain = (rawName || 'EXPLORER').toUpperCase();

    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const activeCam = _getActiveCamera(mode);
    const fov = _active ? _targetFov : (activeCam ? activeCam.fov : 50);

    let title = 'SOL SYSTEM · DEEP SPACE';
    let shortTitle = 'SOL SYSTEM';
    let metric = '1.00 AU';
    let modeLabel = 'DEEP SPACE IMAGER';

    if (mode === 'stargaze') {
      modeLabel = 'EARTH NIGHT OBSERVATORY';
      const sg = typeof StargazeMode !== 'undefined' ? StargazeMode : null;
      const focusName = sg && sg.focusedTarget && sg.focusedTarget.name ? sg.focusedTarget.name.toUpperCase() : '';
      title = focusName ? `EARTH OBSERVATORY · ${focusName}` : 'EARTH OBSERVATORY · NIGHT SKY';
      shortTitle = focusName || 'EARTH OBSERVATORY';
      const az = sg && isFinite(sg.az) ? Math.round(((sg.az % 360) + 360) % 360) : 180;
      const el = sg && isFinite(sg.el) ? Math.round(sg.el) : 35;
      metric = `AZ ${az}° · EL ${el}°`;
    } else if (mode === 'launch') {
      modeLabel = 'LAUNCH TELEMETRY CAM';
      const ls = typeof launchSim !== 'undefined' ? launchSim : null;
      const mName = (ls && ls.mission && (ls.mission.name || ls.mission.rocket)) ? String(ls.mission.name || ls.mission.rocket).toUpperCase() : 'ORBITAL LAUNCH';
      const pName = (ls && ls.port && (ls.port.shortName || ls.port.name)) ? String(ls.port.shortName || ls.port.name).toUpperCase() : 'SPACEPORT';
      title = `${mName} · ${pName}`;
      shortTitle = mName;
      const alt = ls && isFinite(ls.altKm) ? Math.round(ls.altKm) : 0;
      metric = alt > 0 ? `ALT ${alt.toLocaleString()} KM` : 'LAUNCH PAD';
    } else if (mode === 'galaxy') {
      modeLabel = 'GALACTIC OBSERVATORY';
      const gx = typeof galaxyExplorer !== 'undefined' ? galaxyExplorer : null;
      const view = gx ? gx.view : 'milkyway';
      const subId = gx ? gx.subId : '';
      if (view === 'exoplanets') {
        const sys = (gx && gx._exoSys) ||
          (typeof EXOPLANET_SYSTEMS !== 'undefined' && Array.isArray(EXOPLANET_SYSTEMS)
            ? (EXOPLANET_SYSTEMS.find(e => e.id === subId) || EXOPLANET_SYSTEMS[0])
            : null);
        const sName = sys && sys.name ? sys.name.toUpperCase() : 'EXOPLANET';
        title = sName.includes('SYSTEM') ? sName : `${sName} SYSTEM`;
        shortTitle = sName;
        metric = sys && sys.dist ? String(sys.dist).toUpperCase() : (sys && sys.distLy ? `${sys.distLy} LY` : 'EXOPLANET SURVEY');
      } else if (view === 'wonders') {
        const w = (typeof DEEP_SKY_WONDERS !== 'undefined' && Array.isArray(DEEP_SKY_WONDERS))
          ? (DEEP_SKY_WONDERS.find(x => x.id === subId) || DEEP_SKY_WONDERS[0])
          : null;
        const wName = w && w.name ? w.name.toUpperCase() : 'DEEP SKY WONDER';
        title = `${wName} · DEEP SKY`;
        shortTitle = wName;
        metric = w && w.dist ? String(w.dist).toUpperCase() : 'DEEP SKY';
      } else if (view === 'constellations') {
        const c = (typeof CONSTELLATIONS !== 'undefined' && Array.isArray(CONSTELLATIONS))
          ? (CONSTELLATIONS.find(x => x.id === subId) || CONSTELLATIONS[0])
          : null;
        const cName = c && c.name ? c.name.toUpperCase() : 'ORION';
        title = `${cName} · 3D STARFIELD`;
        shortTitle = cName;
        metric = 'HIPPARCOS CATALOG';
      } else {
        title = 'MILKY WAY GALAXY · ORION SPUR';
        shortTitle = 'MILKY WAY';
        metric = '26,000 LY TO CORE';
      }
    } else if (mode === 'surface') {
      modeLabel = 'SURFACE EVA IMAGER';
      const srf = typeof surface !== 'undefined' ? surface : null;
      const bid = (srf && srf.bodyId) || 'mars';
      const meta = typeof getBodyMeta === 'function' ? getBodyMeta(bid) : null;
      const wName = (meta && meta.name ? meta.name : bid).toUpperCase();
      let landmark = '';
      if (srf && srf.nearFeature && srf.nearFeature.def && srf.nearFeature.def.name) {
        landmark = srf.nearFeature.def.name;
      } else if (srf && Array.isArray(srf.features) && srf.features.length) {
        let best = srf.features[0];
        let bestD = Infinity;
        if (srf.pos) {
          for (const f of srf.features) {
            if (!f || !f.pos) continue;
            const d = Math.hypot(f.pos.x - srf.pos.x, f.pos.z - srf.pos.z);
            if (d < bestD) { bestD = d; best = f; }
          }
        }
        landmark = (best && best.def && best.def.name) || '';
      }
      if (!landmark && meta && meta.landmark) landmark = meta.landmark;
      title = landmark ? `${wName} · ${String(landmark).toUpperCase()}` : `${wName} · SURFACE EVA`;
      shortTitle = wName;
      metric = _formatAu(_bodyAu(bid));
    } else {
      // Spaceflight ('roam') or showcase
      modeLabel = 'ORBITAL IMAGING DECK';
      const pos = (typeof G !== 'undefined' && G && G.pos) ? G.pos : (activeCam ? activeCam.position : null);
      const posLen = pos ? pos.length() : 0;
      const realAu = (typeof sceneRadiusToRealAU === 'function' && posLen > 0) ? sceneRadiusToRealAU(posLen) : 1.0;
      metric = _formatAu(realAu);

      let resolved = false;

      if (typeof orbitalStation !== 'undefined' && orbitalStation && orbitalStation.inspectMode) {
        title = 'EARTH · ODYSSEY ORBITAL STATION';
        shortTitle = 'EARTH ORBIT';
        metric = '1.00 AU';
        resolved = true;
      }

      // Active orbit target gets priority
      if (!resolved && typeof orbitPilot !== 'undefined' && orbitPilot && orbitPilot.active && orbitPilot.target) {
        const tgt = orbitPilot.target;
        if (tgt.kind === 'sig' && typeof signatures !== 'undefined' && signatures && Array.isArray(signatures.items)) {
          const item = signatures.items.find(x => x.id === tgt.id);
          if (item && item.def) {
            const sName = String(item.def.name || tgt.id).toUpperCase();
            title = `${sName} · DEEP SPACE RENDEZVOUS`;
            shortTitle = sName;
            resolved = true;
          }
        } else if (tgt.kind === 'world' && typeof getBodyMeta === 'function') {
          const meta = getBodyMeta(tgt.id);
          if (meta) {
            const bName = meta.name.toUpperCase();
            const sub = ORBIT_SUBTITLES[tgt.id] || (meta.parent ? `${String(meta.parent).toUpperCase()} SYSTEM ORBIT` : 'ORBITAL SURVEY');
            title = `${bName} · ${sub}`;
            shortTitle = bName;
            metric = _formatAu(_bodyAu(tgt.id));
            resolved = true;
          }
        }
      }

      // Check close proximity to any Cosmic Signature
      if (!resolved && pos && typeof signatures !== 'undefined' && signatures && Array.isArray(signatures.items)) {
        let bestSig = null;
        let bestD = 38;
        for (const it of signatures.items) {
          if (!it || !it.worldPos) continue;
          const d = pos.distanceTo(it.worldPos);
          if (d < bestD) { bestD = d; bestSig = it; }
        }
        if (bestSig && bestSig.def) {
          const sName = String(bestSig.def.name || bestSig.id).toUpperCase();
          title = `${sName} · COSMIC SIGNATURE`;
          shortTitle = sName;
          resolved = true;
        }
      }

      // Check proximity to nearest planet / moon / sun
      if (!resolved && pos && typeof world !== 'undefined' && world && world.bodies) {
        let bestRec = null;
        let bestNorm = Infinity;
        let bestDist = Infinity;
        for (const rec of world.bodies.values()) {
          if (!rec || !rec.worldPos) continue;
          const d = pos.distanceTo(rec.worldPos);
          const r = rec.radius || 4;
          const range = Math.max(r * 10, 95);
          if (d < range) {
            const norm = d / Math.max(1, r);
            if (norm < bestNorm) {
              bestNorm = norm;
              bestDist = d;
              bestRec = rec;
            }
          }
        }
        if (bestRec && bestDist < Infinity) {
          const meta = typeof getBodyMeta === 'function' ? getBodyMeta(bestRec.id) : null;
          const bName = (meta && meta.name ? meta.name : bestRec.id).toUpperCase();
          const sub = ORBIT_SUBTITLES[bestRec.id] || (meta && meta.parent ? `${String(meta.parent).toUpperCase()} SYSTEM ORBIT` : 'ORBITAL APPROACH');
          title = `${bName} · ${sub}`;
          shortTitle = bName;
          metric = _formatAu(bestRec.id === 'sun' ? realAu : _bodyAu(bestRec.id));
          resolved = true;
        }
      }

      // Open interplanetary / interstellar vantage
      if (!resolved) {
        if (realAu >= 50) {
          title = 'SOL SYSTEM · INTERSTELLAR OVERLOOK';
          shortTitle = 'INTERSTELLAR';
        } else if (realAu >= 30) {
          title = 'KUIPER BELT · OUTER HELIOSPHERE';
          shortTitle = 'KUIPER BELT';
        } else {
          title = 'SOL SYSTEM · HELIOCENTRIC CRUISE';
          shortTitle = 'SOL SYSTEM';
        }
      }
    }

    const rightLine = `${metric} · CAPT. ${captain} · ${dateStr}`;
    return {
      title,
      shortTitle,
      metric,
      captain,
      dateStr,
      rightLine,
      fov,
      mode,
      modeLabel,
      slug: _slugify(title)
    };
  }

  // --------------------------------------------------------------------------
  // Synchronous WebGL Scene Render (CRITICAL for preserveDrawingBuffer: false)
  // --------------------------------------------------------------------------
  function _renderActiveSceneSync() {
    if (typeof renderer === 'undefined' || !renderer) return false;
    const mode = _getActiveMode();

    if (_active) _applyOverrides(0);

    if (mode === 'stargaze' && typeof StargazeMode !== 'undefined' && StargazeMode && StargazeMode.active) {
      if (_stargazeHook) _stargazeHook.orig.call(StargazeMode, renderer);
      else StargazeMode.render(renderer);
      return true;
    }

    const renderWithComposer = (scn, cam) => {
      if (_composerHook) _composerHook.orig.call(composer, scn, cam);
      else composer.render(scn, cam);
    };

    if (typeof composer !== 'undefined' && composer && typeof camera !== 'undefined' && camera) {
      if (mode === 'launch' && typeof launchSim !== 'undefined' && launchSim && launchSim.scene) {
        renderWithComposer(launchSim.scene, camera);
        return true;
      }
      if (mode === 'galaxy' && typeof galaxyExplorer !== 'undefined' && galaxyExplorer && galaxyExplorer.scene) {
        renderWithComposer(galaxyExplorer.scene, camera);
        return true;
      }
      if (mode === 'surface' && typeof surface !== 'undefined' && surface && surface.scene) {
        renderWithComposer(surface.scene, camera);
        return true;
      }
      if (typeof scene !== 'undefined' && scene) {
        renderWithComposer(scene, camera);
        return true;
      }
    }

    if (typeof scene !== 'undefined' && scene && typeof camera !== 'undefined' && camera) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return true;
    }
    return false;
  }

  // --------------------------------------------------------------------------
  // Canvas 2D Postcard Compositing Helpers
  // --------------------------------------------------------------------------
  function _roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function _drawCrest(ctx, cx, cy, r) {
    ctx.save();
    // Dark obsidian medallion
    ctx.fillStyle = '#091326';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(110, 231, 255, 0.54)';
    ctx.lineWidth = Math.max(1, r * 0.085);
    ctx.stroke();

    // Tilted cyan orbital ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.36);
    ctx.strokeStyle = '#6ee7ff';
    ctx.lineWidth = Math.max(1.2, r * 0.11);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.84, r * 0.30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Golden solar/planetary sphere
    const g = ctx.createRadialGradient(cx - r * 0.16, cy - r * 0.18, r * 0.04, cx, cy, r * 0.44);
    g.addColorStop(0, '#fff7dc');
    g.addColorStop(0.45, '#f5c451');
    g.addColorStop(1, '#c87e22');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.40, 0, Math.PI * 2);
    ctx.fill();

    // Pinpoint mission star glint
    ctx.fillStyle = '#e0f7ff';
    ctx.beginPath();
    ctx.arc(cx + r * 0.46, cy - r * 0.44, Math.max(1.1, r * 0.09), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function _fitFont(ctx, text, weight, startPx, minPx, family, maxWidth) {
    let px = startPx;
    ctx.font = `${weight} ${px}px ${family}`;
    while (px > minPx && ctx.measureText(text).width > maxWidth) {
      px -= 1;
      ctx.font = `${weight} ${px}px ${family}`;
    }
    return px;
  }

  function _prepareFramedCanvas(srcCanvas, aspectId) {
    const srcW = Math.max(1, srcCanvas.width);
    const srcH = Math.max(1, srcCanvas.height);
    const srcAspect = srcW / srcH;

    if (aspectId === 'postcard') {
      const target = 4 / 3;
      let cropW = srcW, cropH = srcH, sx = 0, sy = 0;
      if (srcAspect > target) {
        cropW = Math.max(1, Math.round(srcH * target));
        sx = Math.max(0, Math.round((srcW - cropW) * 0.5));
      } else {
        cropH = Math.max(1, Math.round(srcW / target));
        sy = Math.max(0, Math.round((srcH - cropH) * 0.5));
      }
      const fc = document.createElement('canvas');
      fc.width = cropW;
      fc.height = cropH;
      const fctx = fc.getContext('2d');
      if (fctx) {
        fctx.imageSmoothingEnabled = true;
        fctx.imageSmoothingQuality = 'high';
        fctx.drawImage(srcCanvas, sx, sy, cropW, cropH, 0, 0, cropW, cropH);
      }
      return { canvas: fc, owned: true, aspectTag: '4:3 POSTCARD', barBot: 0 };
    }

    if (aspectId === 'cinema') {
      const CINE = 2.39;
      let outW = srcW;
      let outH = srcH;
      if (srcAspect < 1.5) {
        // On portrait phones or 4:3 tablets, frame the 2.39:1 cinema strip inside a balanced 16:9 letterbox
        outH = Math.max(1, Math.round(outW / (16 / 9)));
      }
      let winW = outW;
      let winH = Math.max(1, Math.round(outW / CINE));
      if (winH > outH * 0.88) {
        // Ensure authentic cinema letterbox matte bars even on ultra-wide displays
        winH = Math.max(1, Math.round(outH * 0.84));
        winW = Math.min(outW, Math.round(winH * CINE));
      }
      const dx = Math.max(0, Math.round((outW - winW) * 0.5));
      const dy = Math.max(0, Math.round((outH - winH) * 0.5));

      const winAspect = winW / winH;
      let scW = srcW, scH = srcH;
      if (srcAspect > winAspect) scW = Math.max(1, Math.round(srcH * winAspect));
      else scH = Math.max(1, Math.round(srcW / winAspect));
      const ssx = Math.max(0, Math.round((srcW - scW) * 0.5));
      const ssy = Math.max(0, Math.round((srcH - scH) * 0.5));

      const fc = document.createElement('canvas');
      fc.width = outW;
      fc.height = outH;
      const fctx = fc.getContext('2d');
      if (fctx) {
        fctx.fillStyle = '#03050b';
        fctx.fillRect(0, 0, outW, outH);
        fctx.imageSmoothingEnabled = true;
        fctx.imageSmoothingQuality = 'high';
        fctx.drawImage(srcCanvas, ssx, ssy, scW, scH, dx, dy, winW, winH);
        // Subtle 1px cinema aperture hairlines along matte seams
        fctx.fillStyle = 'rgba(156, 218, 255, 0.16)';
        if (dy > 0) fctx.fillRect(dx, dy - 1, winW, 1);
        if (dy + winH < outH) fctx.fillRect(dx, dy + winH, winW, 1);
      }
      return { canvas: fc, owned: true, aspectTag: '2.39:1 CINEMA', barBot: Math.max(0, outH - dy - winH) };
    }

    return { canvas: srcCanvas, owned: false, aspectTag: '16:9 FULL', barBot: 0 };
  }

  function _composePostcardCanvas(srcCanvas, styleId, tel, aspectId = 'full') {
    const framed = _prepareFramedCanvas(srcCanvas, aspectId);
    const frameSrc = framed.canvas;
    const srcW = Math.max(1, frameSrc.width);
    const srcH = Math.max(1, frameSrc.height);
    const aspect = srcW / srcH;

    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    if (!ctx) {
      if (framed.owned) { frameSrc.width = 0; frameSrc.height = 0; }
      return c;
    }

    const sansFamily = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', system-ui, sans-serif";
    const monoFamily = "'SF Mono', ui-monospace, 'Menlo', 'Consolas', monospace";

    if (styleId === 'clean') {
      const outW = Math.min(1920, srcW);
      const outH = Math.max(1, Math.round(outW / aspect));
      c.width = outW;
      c.height = outH;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(frameSrc, 0, 0, outW, outH);
      if (framed.owned) { frameSrc.width = 0; frameSrc.height = 0; }
      return c;
    }

    if (styleId === 'minimal') {
      const outW = Math.min(1920, srcW);
      const outH = Math.max(1, Math.round(outW / aspect));
      c.width = outW;
      c.height = outH;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(frameSrc, 0, 0, outW, outH);

      const s = _clamp(outW / 1920, 0.58, 1.0);
      const margin = Math.round(28 * s);
      const pillH = Math.round(36 * s);
      const padX = Math.round(14 * s);
      const caption = `${tel.shortTitle}  ·  ${tel.metric}  ·  CAPT. ${tel.captain}`;
      const maxTextW = Math.max(140, outW - margin * 2 - padX * 2 - Math.round(22 * s));
      _fitFont(ctx, caption, 600, Math.round(13.5 * s), 9, monoFamily, maxTextW);
      const tw = Math.min(maxTextW, ctx.measureText(caption).width);
      const dotSpace = Math.round(16 * s);
      const pillW = Math.min(outW - margin * 2, tw + padX * 2 + dotSpace);
      const px = margin;
      const scaledBarBot = framed.barBot > 0 ? Math.round(framed.barBot * (outH / srcH)) : 0;
      const py = scaledBarBot >= pillH + Math.round(14 * s)
        ? Math.round(outH - scaledBarBot * 0.5 - pillH * 0.5)
        : outH - margin - pillH;

      ctx.save();
      _roundRectPath(ctx, px, py, pillW, pillH, Math.round(8 * s));
      ctx.fillStyle = 'rgba(4, 8, 18, 0.58)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 231, 255, 0.28)';
      ctx.lineWidth = Math.max(1, s);
      ctx.stroke();

      // Tiny cyan-gold accent dot
      ctx.fillStyle = '#6ee7ff';
      ctx.beginPath();
      ctx.arc(px + padX + Math.round(3 * s), py + pillH * 0.5, Math.max(2.2, 3.2 * s), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(234, 245, 255, 0.92)';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(caption, px + padX + dotSpace, py + pillH * 0.5 + 0.5, maxTextW);
      ctx.restore();
      if (framed.owned) { frameSrc.width = 0; frameSrc.height = 0; }
      return c;
    }

    // Default: 'classic' — NASA Classic Obsidian Gallery Frame
    // Exact 32px sides/top & 88px bottom telemetry footer at 1920px width,
    // scaled gracefully on smaller viewports while matching framed aspect.
    const maxImgW = 1920 - 64;
    const imgW = Math.min(maxImgW, srcW);
    const s = _clamp(imgW / maxImgW, 0.58, 1.0);
    const sidePad = Math.round(32 * s);
    const topPad = Math.round(32 * s);
    const botPad = Math.round(88 * s);
    const outW = imgW + sidePad * 2;
    const imgH = Math.max(1, Math.round(imgW / aspect));
    const outH = topPad + imgH + botPad;

    c.width = outW;
    c.height = outH;

    // Deep obsidian gallery backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, outH);
    bg.addColorStop(0, '#070c18');
    bg.addColorStop(0.7, '#050811');
    bg.addColorStop(1, '#04060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, outW, outH);

    // Draw high-resolution framed 3D scene viewport
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(frameSrc, sidePad, topPad, imgW, imgH);
    if (framed.owned) { frameSrc.width = 0; frameSrc.height = 0; }

    // Subtle hairline mat frame around viewport
    ctx.strokeStyle = 'rgba(110, 231, 255, 0.24)';
    ctx.lineWidth = Math.max(1, Math.round(s));
    ctx.strokeRect(sidePad - 0.5, topPad - 0.5, imgW + 1, imgH + 1);

    // Delicate corner registration ticks on mat border
    const tick = Math.round(10 * s);
    ctx.strokeStyle = 'rgba(110, 231, 255, 0.45)';
    ctx.lineWidth = Math.max(1, 1.2 * s);
    ctx.beginPath();
    // Top-left
    ctx.moveTo(sidePad - 4, topPad + tick); ctx.lineTo(sidePad - 4, topPad - 4); ctx.lineTo(sidePad + tick, topPad - 4);
    // Top-right
    ctx.moveTo(sidePad + imgW - tick, topPad - 4); ctx.lineTo(sidePad + imgW + 4, topPad - 4); ctx.lineTo(sidePad + imgW + 4, topPad + tick);
    // Bottom-left
    ctx.moveTo(sidePad - 4, topPad + imgH - tick); ctx.lineTo(sidePad - 4, topPad + imgH + 4); ctx.lineTo(sidePad + tick, topPad + imgH + 4);
    // Bottom-right
    ctx.moveTo(sidePad + imgW - tick, topPad + imgH + 4); ctx.lineTo(sidePad + imgW + 4, topPad + imgH + 4); ctx.lineTo(sidePad + imgW + 4, topPad + imgH - tick);
    ctx.stroke();

    // Hairline cyan-to-gold accent rule above telemetry footer
    const ruleY = topPad + imgH + Math.round(13 * s);
    const ruleGrad = ctx.createLinearGradient(sidePad, ruleY, sidePad + imgW, ruleY);
    ruleGrad.addColorStop(0, 'rgba(110, 231, 255, 0.72)');
    ruleGrad.addColorStop(0.55, 'rgba(110, 231, 255, 0.22)');
    ruleGrad.addColorStop(1, 'rgba(245, 196, 81, 0.56)');
    ctx.fillStyle = ruleGrad;
    ctx.fillRect(sidePad, ruleY, imgW, Math.max(1, Math.round(1.5 * s)));

    const footerContentTop = ruleY + Math.round(8 * s);
    const footerContentH = outH - footerContentTop - Math.round(10 * s);
    const footerMidY = footerContentTop + footerContentH * 0.5;

    // Left: Odyssey Mission Crest Badge
    const crestR = Math.round(17 * s);
    const crestCx = sidePad + crestR + Math.round(2 * s);
    _drawCrest(ctx, crestCx, footerMidY, crestR);

    const leftTextX = crestCx + crestR + Math.round(14 * s);
    const rightEdge = sidePad + imgW;
    const availW = Math.max(160, rightEdge - leftTextX);
    const maxLeftW = Math.round(availW * 0.56);
    const maxRightW = Math.round(availW * 0.41);

    // Left Eyebrow: Mission Crest Label
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const eyebrowText = 'ODYSSEY  ·  MISSION ARCHIVE';
    _fitFont(ctx, eyebrowText, 600, Math.round(10.5 * s), 8, monoFamily, maxLeftW);
    ctx.fillStyle = 'rgba(110, 231, 255, 0.80)';
    ctx.fillText(eyebrowText, leftTextX, footerMidY - Math.round(6 * s), maxLeftW);

    // Left Primary Bold Uppercase Location Title
    _fitFont(ctx, tel.title, 700, Math.round(21 * s), 11, sansFamily, maxLeftW);
    ctx.fillStyle = '#f4f9ff';
    ctx.fillText(tel.title, leftTextX, footerMidY + Math.round(16 * s), maxLeftW);

    // Right Primary Telemetry Line
    ctx.textAlign = 'right';
    _fitFont(ctx, tel.rightLine, 600, Math.round(13.5 * s), 9, monoFamily, maxRightW);
    ctx.fillStyle = '#d4ecfc';
    ctx.fillText(tel.rightLine, rightEdge, footerMidY - Math.round(1 * s), maxRightW);

    // Right Secondary Optics Micro-Telemetry
    const opticsLine = aspectId === 'full'
      ? `OPTICS ${Math.round(tel.fov)}° FOV  ·  ${tel.modeLabel}`
      : `OPTICS ${Math.round(tel.fov)}° FOV  ·  ${framed.aspectTag}  ·  ${tel.modeLabel}`;
    _fitFont(ctx, opticsLine, 500, Math.round(10 * s), 8, monoFamily, maxRightW);
    ctx.fillStyle = 'rgba(148, 178, 212, 0.72)';
    ctx.fillText(opticsLine, rightEdge, footerMidY + Math.round(16 * s), maxRightW);

    return c;
  }

  function _playShutterSound() {
    try {
      if (typeof audio !== 'undefined' && audio && typeof audio.tone === 'function') {
        audio.tone(1850, { type: 'triangle', dur: 0.032, vol: 0.11, attack: 0.002, slide: 620, lp: 4200 });
        audio.tone(1120, { type: 'sine', dur: 0.045, vol: 0.075, at: 0.042, attack: 0.002, slide: 480, lp: 3200 });
      }
    } catch {}
  }

  function _triggerFlash() {
    if (typeof PLATFORM !== 'undefined' && PLATFORM && PLATFORM.reducedMotion) return;
    _ensureDom();
    if (!_flashEl) return;
    if (_flashTimer) clearTimeout(_flashTimer);
    _flashEl.classList.add('active');
    void _flashEl.offsetWidth;
    _flashTimer = setTimeout(() => {
      if (_flashEl) _flashEl.classList.remove('active');
      _flashTimer = null;
    }, 36);
  }

  function _showToast(dataUrl, title) {
    _ensureDom();
    if (!_toastEl) return;
    const img = _toastEl.querySelector('#v6-toast-img');
    const ttl = _toastEl.querySelector('#v6-toast-title');
    if (img) img.src = dataUrl;
    if (ttl) ttl.textContent = title || 'MISSION POSTCARD';

    _toastEl.classList.remove('hidden');
    requestAnimationFrame(() => {
      if (_toastEl) _toastEl.classList.add('show');
    });

    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => {
      dismissToast();
    }, TOAST_MS);
  }

  function dismissToast() {
    if (_toastTimer) {
      clearTimeout(_toastTimer);
      _toastTimer = null;
    }
    if (!_toastEl) return;
    _toastEl.classList.remove('show');
    _toastEl.classList.add('hidden');
    const img = _toastEl.querySelector('#v6-toast-img');
    if (img) img.removeAttribute('src');
  }

  function downloadLast() {
    if (!_lastDataUrl || typeof document === 'undefined') return false;
    const a = document.createElement('a');
    a.href = _lastDataUrl;
    a.download = `odyssey-${_lastSlug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  }

  // --------------------------------------------------------------------------
  // Keyboard Handler (Capture-Phase Escape closes Studio cleanly)
  // --------------------------------------------------------------------------
  function _onKeyDown(e) {
    if (!_active) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
    const k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
      return;
    }
    if (k === '+' || k === '=') {
      e.preventDefault();
      e.stopImmediatePropagation();
      adjustFov(-FOV_STEP);
      return;
    }
    if (k === '-' || k === '_') {
      e.preventDefault();
      e.stopImmediatePropagation();
      adjustFov(FOV_STEP);
      return;
    }
    if (k === 'g' || k === 'G') {
      e.preventDefault();
      e.stopImmediatePropagation();
      toggleGrid();
    }
  }

  // --------------------------------------------------------------------------
  // Public Control Actions
  // --------------------------------------------------------------------------
  function open() {
    _ensureDom();
    if (_active) {
      _syncUi();
      return api;
    }

    _mode = _getActiveMode();

    // Snapshot original camera FOV & ship visibility for clean restore
    const activeCam = _getActiveCamera(_mode);
    _savedFov = activeCam && isFinite(activeCam.fov) ? activeCam.fov : 50;
    _savedGFovTarget = (typeof G !== 'undefined' && G && isFinite(G.fovTarget)) ? G.fovTarget : null;
    _savedSgCurFov = (_mode === 'stargaze' && typeof StargazeMode !== 'undefined' && StargazeMode && isFinite(StargazeMode.curFov))
      ? StargazeMode.curFov
      : null;

    _curFov = _savedFov;
    _targetFov = _savedFov;

    _savedShipVisible = (typeof ship !== 'undefined' && ship && ship.root) ? !!ship.root.visible : true;
    _shipVisible = _savedShipVisible;

    if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer && galaxyExplorer._flyShip) {
      _savedFlyShipVisible = !!galaxyExplorer._flyShip.visible;
      _flyShipVisible = _savedFlyShipVisible;
    } else {
      _savedFlyShipVisible = null;
      _flyShipVisible = true;
    }

    _active = true;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.add('v6-studio-on');
    }

    _installRenderHooks();
    _syncUi();

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', _onKeyDown, { capture: true });
      window.addEventListener('resize', _onResize);
    }
    if (typeof pointer !== 'undefined' && pointer && typeof pointer.reset === 'function') {
      pointer.reset();
    }
    try {
      if (typeof audio !== 'undefined' && audio && typeof audio.tick === 'function') audio.tick();
    } catch {}

    return api;
  }

  function close() {
    if (!_active) return api;
    _active = false;

    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', _onKeyDown, { capture: true });
      window.removeEventListener('resize', _onResize);
    }

    _uninstallRenderHooks();

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('v6-studio-on');
    }

    // Restore exact original FOV
    if (_mode === 'stargaze' && typeof StargazeMode !== 'undefined' && StargazeMode && StargazeMode.camera) {
      if (_savedSgCurFov !== null) StargazeMode.curFov = _savedSgCurFov;
      StargazeMode.camera.fov = _savedFov;
      StargazeMode.camera.updateProjectionMatrix();
    } else if (typeof camera !== 'undefined' && camera) {
      camera.fov = _savedFov;
      camera.updateProjectionMatrix();
    }
    if (_savedGFovTarget !== null && typeof G !== 'undefined' && G) {
      G.fovTarget = _savedGFovTarget;
    }

    // Restore exact original ship visibility
    if (typeof ship !== 'undefined' && ship && ship.root) {
      ship.root.visible = _savedShipVisible;
    }
    if (_savedFlyShipVisible !== null && typeof galaxyExplorer !== 'undefined' && galaxyExplorer && galaxyExplorer._flyShip) {
      galaxyExplorer._flyShip.visible = _savedFlyShipVisible;
    }

    if (_matteEl) _matteEl.classList.add('hidden');
    if (_vfEl) _vfEl.classList.add('hidden');
    if (_barEl) _barEl.classList.add('hidden');
    _barEl?.querySelector('#v6-st-flare')?.classList.remove('on');
    if (typeof composer !== 'undefined' && composer?.setFlareBoost) composer.setFlareBoost(0);

    try {
      if (typeof audio !== 'undefined' && audio && typeof audio.tick === 'function') audio.tick();
    } catch {}

    return api;
  }

  function toggle() {
    return _active ? close() : open();
  }

  function setGrid(on) {
    _gridOn = !!on;
    _syncUi();
    return _gridOn;
  }

  function toggleGrid() {
    try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
    return setGrid(!_gridOn);
  }

  function setAspect(aspectId) {
    const found = ASPECTS.find(a => a.id === aspectId);
    _aspectId = found ? found.id : 'full';
    _syncUi();
    try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
    return _aspectId;
  }

  function cycleAspect() {
    const idx = ASPECTS.findIndex(a => a.id === _aspectId);
    const next = ASPECTS[(idx + 1) % ASPECTS.length];
    return setAspect(next.id);
  }

  function setShipVisible(on) {
    const mode = _getActiveMode();
    if (mode === 'galaxy' && typeof galaxyExplorer !== 'undefined' && galaxyExplorer && galaxyExplorer._flyShip) {
      _flyShipVisible = !!on;
      galaxyExplorer._flyShip.visible = _flyShipVisible;
    } else {
      _shipVisible = !!on;
      if (typeof ship !== 'undefined' && ship && ship.root) {
        ship.root.visible = _shipVisible;
      }
    }
    _syncUi();
    return mode === 'galaxy' ? _flyShipVisible : _shipVisible;
  }

  function toggleShip() {
    const mode = _getActiveMode();
    try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
    const cur = mode === 'galaxy' ? _flyShipVisible : _shipVisible;
    return setShipVisible(!cur);
  }

  function setFov(deg, immediate = false) {
    const next = _clamp(Number(deg) || 50, FOV_MIN, FOV_MAX);
    _targetFov = next;
    if (immediate && _active) _applyOverrides(0);
    _syncUi();
    return _targetFov;
  }

  function adjustFov(deltaDeg) {
    const next = _clamp(Math.round(_targetFov + deltaDeg), FOV_MIN, FOV_MAX);
    _targetFov = next;
    _syncUi();
    try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
    return _targetFov;
  }

  function setStyle(styleId) {
    const idx = STYLES.findIndex(s => s.id === styleId);
    if (idx >= 0) _styleIdx = idx;
    _syncUi();
    return STYLES[_styleIdx].id;
  }

  function cycleStyle() {
    _styleIdx = (_styleIdx + 1) % STYLES.length;
    _syncUi();
    try { if (typeof audio !== 'undefined' && audio && audio.tick) audio.tick(); } catch {}
    return STYLES[_styleIdx].id;
  }

  function capturePostcard(opts = {}) {
    const styleId = (opts && opts.style && STYLES.some(s => s.id === opts.style))
      ? opts.style
      : (STYLES[_styleIdx] || STYLES[0]).id;
    const aspectId = (opts && opts.aspect && ASPECTS.some(a => a.id === opts.aspect))
      ? opts.aspect
      : _aspectId;

    // 1) Synchronous fresh render of the active 3D scene immediately before pixel read
    //    so WebGL's default preserveDrawingBuffer: false never yields a blank canvas.
    _renderActiveSceneSync();

    const srcCanvas = (typeof renderer !== 'undefined' && renderer) ? renderer.domElement : null;
    if (!srcCanvas || !srcCanvas.width || !srcCanvas.height) {
      return null;
    }

    // 2) Composite onto crisp high-resolution offscreen 2D canvas
    const tel = _getTelemetry();
    const outCanvas = _composePostcardCanvas(srcCanvas, styleId, tel, aspectId);
    const dataUrl = outCanvas.toDataURL('image/png');

    // Release offscreen 2D backing store immediately after encoding
    outCanvas.width = 0;
    outCanvas.height = 0;

    _lastDataUrl = dataUrl;
    _lastSlug = tel.slug;

    try {
      window.CosmicJournal?.record?.({
        kind: 'postcard',
        id: `${tel.slug}-${Date.now().toString(36)}`,
        title: tel.title || 'Mission Postcard',
        subtitle: tel.rightLine || 'Captured in NASA Photo Studio',
        worldId: tel.bodyId || null,
        thumbDataUrl: dataUrl
      });
    } catch {}

    // 3) Shutter audio + brief white flash + polaroid preview toast
    if (!opts || opts.silent !== true) {
      _playShutterSound();
      _triggerFlash();
    }
    if (!opts || opts.showToast !== false) {
      _showToast(dataUrl, tel.title);
    }

    return dataUrl;
  }

  const api = {
    get active() { return _active; },
    get mode() { return _getActiveMode(); },
    get style() { return (STYLES[_styleIdx] || STYLES[0]).id; },
    get aspect() { return _aspectId; },
    get fov() { return _targetFov; },
    get gridOn() { return _gridOn; },
    get shipVisible() { return _shipVisible; },
    get lastDataUrl() { return _lastDataUrl; },
    STYLES,
    ASPECTS,
    open,
    close,
    toggle,
    setGrid,
    toggleGrid,
    setAspect,
    cycleAspect,
    setShipVisible,
    toggleShip,
    setFov,
    adjustFov,
    setStyle,
    cycleStyle,
    capturePostcard,
    downloadLast,
    dismissToast,
    getTelemetry: _getTelemetry
  };

  if (typeof window !== 'undefined') {
    window.PhotoStudio = api;
  }

  return api;
})();
