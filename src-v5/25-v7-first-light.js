// ============================================================================
// 25-v7-first-light.js — v7.0 First Light Guided Onboarding + ComfortUI
//   • window.FirstLight — Calm 3-step guided opening for first-time players
//     (Earth Dawn Orbit → Warp to the Moon [Q] → Land on the Moon [E] →
//     +30 ◆ First Explorer Bonus), 0.38× first-90s gentle speed governor,
//     and suppression of unsolicited "Find Signals" / gravity-assist banners.
//   • window.ComfortUI  — Accessible live speech captions (#v7-caption-bar,
//     default ON, fades 1.8s after speech) & reduced-motion support.
// ============================================================================

(function initV7FirstLightAndComfort() {
  const FIRST_LIGHT_BONUS = 30;
  const GOVERNOR_MULT = 0.72;
  const GOVERNOR_WINDOW_MS = 25000;
  const CAPTION_LINGER_MS = 1800;

  function ensureStyles() {
    if (typeof document === 'undefined' || document.getElementById('v7-firstlight-style')) return;
    const st = document.createElement('style');
    st.id = 'v7-firstlight-style';
    st.textContent = `
      body.v7-firstlight-active #mission-tracker, body.v7-firstlight-active #space-trivia-pill { display: none !important; }
      body.v7-firstlight-on #autopilot-hud, body.v7-firstlight-on #banner {
        opacity: 0 !important; pointer-events: none !important; visibility: hidden !important;
      }
      body:has(#v7-firstlight-pill.celebrate:not(.hidden)) #banner {
        opacity: 0 !important; pointer-events: none !important; visibility: hidden !important;
      }
      #v7-firstlight-pill {
        position: fixed; top: calc(56px + var(--safe-t, 0px)); left: 50%; transform: translateX(-50%) translateY(0); z-index: 26;
        display: flex; align-items: center; gap: 11px; max-width: min(640px, calc(100vw - 24px));
        padding: 9px 14px 9px 16px; border-radius: 999px;
        background: rgba(6, 14, 32, 0.90); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(118, 224, 255, 0.52); box-shadow: 0 12px 34px rgba(0,0,0,0.54), 0 0 22px rgba(96,214,255,0.22);
        color: #f0f7ff; font: 500 13.5px/1.25 Fredoka, system-ui, -apple-system, sans-serif;
        transition: opacity 0.45s ease, transform 0.45s ease;
      }
      #v7-firstlight-pill.hidden { display: none !important; }
      #v7-firstlight-pill.fading { opacity: 0; transform: translateX(-50%) translateY(-8px); pointer-events: none; }
      #v7-firstlight-pill.celebrate { top: calc(88px + var(--safe-t, 0px)); border-color: rgba(255,214,102,0.85); box-shadow: 0 12px 34px rgba(0,0,0,0.54), 0 0 26px rgba(255,214,102,0.34); }
      body.touch-ui #v7-firstlight-pill { top: calc(58px + var(--safe-t, 0px)); }
      body.touch-ui #v7-firstlight-pill.celebrate { top: calc(96px + var(--safe-t, 0px)); }
      .v7fl-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: #ffd166; box-shadow: 0 0 10px rgba(255,209,102,0.9); }
      .v7fl-msg { font-weight: 500; color: #eaf5ff; letter-spacing: 0.01em; }
      .v7fl-cta {
        flex: none; border: 1px solid rgba(145,242,255,0.82); border-radius: 999px; padding: 6px 13px;
        background: linear-gradient(135deg, rgba(28,132,204,0.95), rgba(34,174,168,0.95)); color: #fff;
        font: 700 12.5px/1.1 Fredoka, system-ui, sans-serif; cursor: pointer; white-space: nowrap;
        box-shadow: 0 4px 16px rgba(42,186,224,0.36); transition: transform 0.14s ease, filter 0.14s ease;
      }
      .v7fl-cta:hover { filter: brightness(1.1); transform: translateY(-1px); }
      .v7fl-cta:active { transform: translateY(0); }
      .v7fl-cta.land { background: linear-gradient(135deg, rgba(226,156,36,0.96), rgba(214,112,34,0.96)); border-color: rgba(255,234,168,0.9); box-shadow: 0 4px 18px rgba(255,196,78,0.42); }
      .v7fl-skip {
        flex: none; background: transparent; border: none; color: rgba(188,214,240,0.72);
        font: 600 11.5px/1 Fredoka, system-ui, sans-serif; padding: 4px 6px; cursor: pointer;
        text-decoration: underline; text-underline-offset: 2px;
      }
      .v7fl-skip:hover { color: #fff; }
      body.touch-ui .v7fl-cta, body.touch-ui .v7fl-skip {
        min-height: 44px; min-width: 44px; display: inline-flex; align-items: center; justify-content: center;
      }
      #v7-caption-bar {
        position: fixed; left: 50%; bottom: calc(24px + var(--safe-b, 0px)); transform: translateX(-50%) translateY(0); z-index: 34;
        max-width: min(640px, calc(100vw - 28px)); padding: 8px 16px; border-radius: 12px;
        background: rgba(5, 11, 24, 0.84); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(132, 214, 255, 0.34); box-shadow: 0 8px 26px rgba(0, 0, 0, 0.52);
        color: #f4f8ff; font: 500 14px/1.38 Fredoka, system-ui, -apple-system, sans-serif;
        text-align: center; letter-spacing: 0.01em; pointer-events: none; opacity: 0;
        transition: opacity 0.28s ease, transform 0.28s ease;
      }
      body.phase-roam #v7-caption-bar,
      body.phase-surface #v7-caption-bar {
        bottom: calc(148px + var(--safe-b, 0px));
      }
      body[data-hud="cockpit"] #v7-caption-bar,
      body[data-hud="cinematic"] #v7-caption-bar,
      body[data-hud="photo"] #v7-caption-bar {
        bottom: calc(24px + var(--safe-b, 0px));
      }
      body.phase-descent #v7-caption-bar,
      body.v7-quiz-open #v7-caption-bar,
      body:has(#descent-quiz:not(.hidden)) #v7-caption-bar,
      body:has(#v52-quick-card:not(.hidden)) #v7-caption-bar,
      body:has(#challenge-modal:not(.hidden)) #v7-caption-bar {
        display: none !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }
      #v7-caption-bar.show { opacity: 1; transform: translateX(-50%) translateY(0); }
      #v7-caption-bar.fading { opacity: 0; transform: translateX(-50%) translateY(5px); }
      #v7-caption-bar.hidden { display: none !important; }
      @media (max-width: 680px) {
        #v7-firstlight-pill { top: calc(52px + var(--safe-t, 0px)); flex-wrap: wrap; justify-content: center; border-radius: 18px; padding: 8px 12px; gap: 7px; font-size: 12.5px; }
        #v7-caption-bar { font-size: 13px; padding: 7px 12px; }
        body.phase-roam #v7-caption-bar, body.phase-surface #v7-caption-bar { bottom: calc(148px + var(--safe-b, 0px)); }
      }
      body.reduced-motion *, body.reduced-motion *::before, body.reduced-motion *::after {
        animation-duration: 0.001ms !important; animation-iteration-count: 1 !important;
        transition-duration: 0.001ms !important; scroll-behavior: auto !important;
      }
    `;
    document.head.appendChild(st);
  }

  // --------------------------------------------------------------------------
  // ComfortUI — Live Captions & Reduced Motion (P17)
  // --------------------------------------------------------------------------
  const ComfortUI = {
    _barEl: null, _lingerTimer: 0, _hideTimer: 0, _safetyTimer: 0, _lastText: '', _mql: null,

    _ensureBar() {
      if (typeof document === 'undefined') return null;
      ensureStyles();
      if (!this._barEl) {
        let el = document.getElementById('v7-caption-bar');
        if (!el) {
          el = document.createElement('div');
          el.id = 'v7-caption-bar';
          el.className = 'hidden';
          el.setAttribute('role', 'status');
          el.setAttribute('aria-live', 'polite');
          el.setAttribute('aria-atomic', 'true');
          document.body.appendChild(el);
        }
        this._barEl = el;
      }
      return this._barEl;
    },

    isCaptionsEnabled() {
      return !(typeof SAVE !== 'undefined' && SAVE && SAVE.captions === false);
    },

    _isQuizCardVisible() {
      if (typeof document === 'undefined') return false;
      if (document.body?.classList?.contains('phase-descent')) return true;
      for (const id of ['descent-quiz', 'v52-quick-card', 'challenge-modal']) {
        const qEl = document.getElementById(id);
        if (qEl && !qEl.classList.contains('hidden')) return true;
      }
      return false;
    },

    showCaption(text) {
      // Display-only deduplication for spoken multi-segment clips like "Pluto Pluto wears..."
      // (leaves underlying Kokoro narration lookup keys 100% untouched!).
      const clean = String(text || '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^((?:The\s+)?[A-Z0-9][A-Za-z0-9'’-]*(?:\s+[A-Z0-9][A-Za-z0-9'’-]*)?)\s+\1\b/i, '$1');
      if (!clean) return;
      this._lastText = clean;
      if (!this.isCaptionsEnabled() || this._isQuizCardVisible()) { this.clearCaption(true); return; }
      const el = this._ensureBar();
      if (!el) return;
      clearTimeout(this._lingerTimer);
      clearTimeout(this._hideTimer);
      clearTimeout(this._safetyTimer);
      el.textContent = clean;
      el.classList.remove('hidden', 'fading');
      void el.offsetWidth;
      el.classList.add('show');
      document?.body?.classList?.add('v7-caption-on');
      const maxMs = Math.max(4600, Math.min(22000, clean.length * 72 + 2400));
      this._safetyTimer = setTimeout(() => this.clearCaption(false), maxMs);
    },

    clearCaption(immediate = false) {
      clearTimeout(this._lingerTimer);
      clearTimeout(this._hideTimer);
      clearTimeout(this._safetyTimer);
      const el = this._barEl;
      if (!el) {
        document?.body?.classList?.remove('v7-caption-on');
        return;
      }
      if (immediate) {
        el.classList.remove('show', 'fading');
        el.classList.add('hidden');
        document?.body?.classList?.remove('v7-caption-on');
        return;
      }
      if (el.classList.contains('hidden')) {
        document?.body?.classList?.remove('v7-caption-on');
        return;
      }
      this._lingerTimer = setTimeout(() => {
        el.classList.remove('show');
        el.classList.add('fading');
        this._hideTimer = setTimeout(() => {
          el.classList.remove('fading');
          el.classList.add('hidden');
          document?.body?.classList?.remove('v7-caption-on');
        }, this.isReducedMotion() ? 20 : 300);
      }, CAPTION_LINGER_MS);
    },

    toggleCaptions(force) {
      const next = force !== undefined ? !!force : !this.isCaptionsEnabled();
      if (typeof SAVE !== 'undefined' && SAVE) {
        SAVE.captions = next;
        if (typeof persistSave === 'function') persistSave();
      }
      if (!next) this.clearCaption(true);
      else { this.showCaption('Live Captions enabled.'); this.clearCaption(false); }
      return next;
    },

    isReducedMotion() {
      if (typeof SAVE !== 'undefined' && SAVE && typeof SAVE.reducedMotion === 'boolean') return SAVE.reducedMotion;
      if (typeof window !== 'undefined' && window.EngineConfig?.v?.reducedMotion === true) return true;
      try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
      catch { return false; }
    },

    applyReducedMotion() {
      ensureStyles();
      const on = this.isReducedMotion();
      if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('reduced-motion', on);
      if (typeof PLATFORM !== 'undefined' && PLATFORM) PLATFORM.reducedMotion = on;
      return on;
    },

    toggleReducedMotion(force) {
      const next = force !== undefined ? !!force : !this.isReducedMotion();
      if (typeof SAVE !== 'undefined' && SAVE) {
        SAVE.reducedMotion = next;
        if (typeof persistSave === 'function') persistSave();
      }
      if (!this._syncingRM) {
        this._syncingRM = true;
        try {
          if (typeof window !== 'undefined') window.EngineConfig?.set?.('reducedMotion', next, { silent: true, fromRuntime: true });
        } finally {
          this._syncingRM = false;
        }
      }
      this.applyReducedMotion();
      return next;
    },

    init() {
      this.applyReducedMotion();
      try {
        if (!this._mql && window.matchMedia) {
          this._mql = window.matchMedia('(prefers-reduced-motion: reduce)');
          this._mql.addEventListener?.('change', () => this.applyReducedMotion());
        }
      } catch {}
    }
  };

  // --------------------------------------------------------------------------
  // FirstLight — Calm 3-Step Guided First Voyage Onboarding (P7 / F17)
  // --------------------------------------------------------------------------
  const FirstLight = {
    active: false,
    step: 'idle', // 'idle' | 'dawn' | 'approach_moon' | 'land_moon' | 'complete'
    _startedAt: 0, _skipped: false, _governorCleared: false, _pillEl: null, _bannerObs: null, _fadeTimer: 0, _pollId: 0, _lastKey: '',

    isDone() { return !!(typeof SAVE !== 'undefined' && SAVE && SAVE.firstLightDone); },

    clearGovernor() {
      this._governorCleared = true;
      this._startedAt = 0;
    },

    getSpeedMultiplier() {
      if (this._governorCleared || this._skipped) return 1.0;
      if (this.active) return GOVERNOR_MULT;
      if (this._startedAt > 0 && (Date.now() - this._startedAt) < GOVERNOR_WINDOW_MS) return GOVERNOR_MULT;
      return 1.0;
    },

    shouldSuppressBanner(html) {
      if (!this.active) return false;
      return /find signals|gold arc|gravity assist|tap anywhere to fly|drag anywhere for 360|d-scan/i.test(String(html || ''));
    },

    _ensurePill() {
      if (typeof document === 'undefined') return null;
      ensureStyles();
      if (!this._pillEl) {
        let el = document.getElementById('v7-firstlight-pill');
        if (!el) {
          el = document.createElement('div');
          el.id = 'v7-firstlight-pill';
          el.className = 'hidden';
          el.setAttribute('role', 'region');
          el.setAttribute('aria-label', 'First Light Voyage Guide');
          el.addEventListener('pointerdown', e => e.stopPropagation());
          document.body.appendChild(el);
        }
        this._pillEl = el;
      }
      return this._pillEl;
    },

    _attachBannerGuard() {
      if (this._bannerObs || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
      const b = document.getElementById('banner');
      if (!b) return;
      const check = () => {
        if (!this.active) return;
        if (!b.classList.contains('hidden') && this.shouldSuppressBanner(b.innerHTML)) {
          b.classList.add('hidden');
          if (typeof G !== 'undefined' && G) G.bannerTimer = 0;
        }
      };
      this._bannerObs = new MutationObserver(check);
      this._bannerObs.observe(b, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      check();
    },

    _detachBannerGuard() {
      if (this._bannerObs) { this._bannerObs.disconnect(); this._bannerObs = null; }
    },

    _setFirstLightOn(on) {
      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.toggle('v7-firstlight-on', !!on);
      }
    },

    start(force = false) {
      if (!force && this.isDone()) { this.active = false; this.step = 'complete'; this._setFirstLightOn(false); return false; }
      ensureStyles();
      clearTimeout(this._fadeTimer);
      this.active = true;
      this._skipped = false;
      this._governorCleared = false;
      this._startedAt = Date.now();
      this.step = 'dawn';
      this._lastKey = '';
      document?.body?.classList.add('v7-firstlight-active');
      if (typeof selectTarget === 'function') selectTarget('world', 'moon', true);
      this._attachBannerGuard();
      this._renderPill(true);
      return true;
    },

    stop() {
      this.active = false;
      if (this.step !== 'complete') this.step = 'idle';
      this._detachBannerGuard();
      clearTimeout(this._fadeTimer);
      document?.body?.classList.remove('v7-firstlight-active', 'v7-firstlight-on');
      if (this._pillEl) { this._pillEl.classList.add('hidden'); this._pillEl.classList.remove('fading', 'celebrate'); }
    },

    warpToMoon() {
      if (!this.active) return;
      this.step = 'approach_moon';
      this._renderPill(true);
      if (typeof selectTarget === 'function') selectTarget('world', 'moon', true);
      if (typeof beginWarpTo === 'function') beginWarpTo({ kind: 'world', id: 'moon' }, { autoLand: false, autoOrbit: true });
      audio?.tick?.();
    },

    landOnMoon() {
      if (!this.active) return;
      if (typeof triggerLandTarget === 'function') triggerLandTarget('moon');
      else if (typeof triggerLandOrWarp === 'function') triggerLandOrWarp();
      audio?.tick?.();
    },

    onSurfaceTouchdown(bodyId) {
      this.clearGovernor();
      if (!this.active || this.isDone()) return false;
      this.active = false;
      this.step = 'complete';
      this._detachBannerGuard();
      document?.body?.classList.remove('v7-firstlight-active', 'v7-firstlight-on');
      if (typeof SAVE !== 'undefined' && SAVE) {
        SAVE.firstLightDone = true;
        SAVE.crystals = (SAVE.crystals || 0) + FIRST_LIGHT_BONUS;
        if (typeof persistSave === 'function') persistSave();
      }
      if (typeof updateHudReadouts === 'function') updateHudReadouts();
      if (typeof Missions !== 'undefined') Missions.render?.(false);
      audio?.triumph?.();
      window.CosmicJournal?.record?.({
        kind: 'milestone', id: 'first_light', title: 'First Light Explorer',
        bodyId: bodyId || (typeof surface !== 'undefined' ? surface?.bodyId : null) || 'moon',
        reward: FIRST_LIGHT_BONUS, ts: Date.now()
      });

      const el = this._ensurePill();
      if (el) {
        el.classList.remove('hidden', 'fading');
        el.classList.add('celebrate');
        el.innerHTML = `<span class="v7fl-dot"></span><span class="v7fl-msg">✨ Touchdown! <b>+${FIRST_LIGHT_BONUS} ◆ First Explorer Bonus</b></span>`;
        clearTimeout(this._fadeTimer);
        this._fadeTimer = setTimeout(() => {
          el.classList.add('fading');
          setTimeout(() => {
            el.classList.add('hidden');
            el.classList.remove('fading', 'celebrate');
          }, ComfortUI.isReducedMotion() ? 20 : 480);
        }, 3800);
      }
      return true;
    },

    skip() {
      this.active = false;
      this._skipped = true;
      this.clearGovernor();
      this.step = 'complete';
      this._detachBannerGuard();
      clearTimeout(this._fadeTimer);
      document?.body?.classList.remove('v7-firstlight-active', 'v7-firstlight-on');
      if (typeof SAVE !== 'undefined' && SAVE) {
        SAVE.firstLightDone = true;
        if (typeof persistSave === 'function') persistSave();
      }
      if (this._pillEl) { this._pillEl.classList.add('hidden'); this._pillEl.classList.remove('fading', 'celebrate'); }
      if (typeof Missions !== 'undefined') Missions.render?.(false);
      audio?.tick?.();
    },

    _renderPill(force = false) {
      const el = this._ensurePill();
      if (!el) return;
      const inRun = typeof G !== 'undefined' && G && G.state === 'run';
      const blocked = inRun && (G.phase === 'galaxy' || G.phase === 'launch' || G.phase === 'stargaze' || G.starChartOpen || G.challengeOpen || this._hiddenForOtherOrbit);
      if (!this.active || !inRun || blocked) {
        if (this.step !== 'complete') el.classList.add('hidden');
        this._setFirstLightOn(false);
        return;
      }
      this._setFirstLightOn(true);
      const eRec = this.step === 'dawn' && typeof world !== 'undefined' ? world?.bodies?.get?.('earth') : null;
      const earthKm = (eRec?.worldPos && typeof G !== 'undefined' && G?.pos)
        ? (typeof computeSpaceGapKm === 'function' ? computeSpaceGapKm(G.pos, eRec.worldPos, eRec.radius || 0, eRec) : G.pos.distanceTo(eRec.worldPos) * 528)
        : 0;
      const farFromEarth = this.step === 'dawn' && earthKm > 260000 ? 1 : 0;
      const key = `${this.step}:${G.phase}:${farFromEarth}`;
      if (!force && key === this._lastKey && !el.classList.contains('hidden')) return;
      this._lastKey = key;

      el.classList.remove('hidden', 'fading', 'celebrate');
      if (G.phase === 'descent') {
        el.innerHTML = `<span class="v7fl-dot"></span><span class="v7fl-msg">Entering descent — get ready for your first touchdown!</span>`;
        return;
      }
      if (this.step === 'dawn') {
        const lead = farFromEarth
          ? 'Free flight active · Ready to visit the Moon?'
          : 'Welcome to Earth Orbit · Ready for your first voyage?';
        el.innerHTML = `<span class="v7fl-dot"></span><span class="v7fl-msg">${lead}</span><button type="button" class="v7fl-cta" id="v7fl-act">🌙 Warp to the Moon [Q]</button><button type="button" class="v7fl-skip" id="v7fl-skip">Skip</button>`;
        el.querySelector('#v7fl-act')?.addEventListener('click', e => { e.stopPropagation(); this.warpToMoon(); });
        el.querySelector('#v7fl-skip')?.addEventListener('click', e => { e.stopPropagation(); this.skip(); });
      } else if (this.step === 'approach_moon') {
        el.innerHTML = `<span class="v7fl-dot"></span><span class="v7fl-msg">Approaching the Moon — get ready to touch down!</span><button type="button" class="v7fl-skip" id="v7fl-skip">Skip</button>`;
        el.querySelector('#v7fl-skip')?.addEventListener('click', e => { e.stopPropagation(); this.skip(); });
      } else if (this.step === 'land_moon') {
        el.innerHTML = `<span class="v7fl-dot"></span><span class="v7fl-msg">Moon orbit achieved · Ready to touch down!</span><button type="button" class="v7fl-cta land" id="v7fl-act">⬇ Land on the Moon [E]</button><button type="button" class="v7fl-skip" id="v7fl-skip">Skip</button>`;
        el.querySelector('#v7fl-act')?.addEventListener('click', e => { e.stopPropagation(); this.landOnMoon(); });
        el.querySelector('#v7fl-skip')?.addEventListener('click', e => { e.stopPropagation(); this.skip(); });
      }
    },

    update() {
      if (typeof G === 'undefined' || !G) return;
      if (!this._governorCleared && (G.boostT > 0 || (typeof keysDown !== 'undefined' && keysDown.has('Shift')))) {
        this.clearGovernor();
      }
      if (!this.active && !this.isDone() && this.step === 'idle' && G.state === 'run' && G.phase === 'roam') { this.start(); return; }
      if (!this.active) { this._setFirstLightOn(false); return; }
      if (G.state !== 'run') {
        if (this._pillEl) this._pillEl.classList.add('hidden');
        this._setFirstLightOn(false);
        return;
      }
      if (G.phase === 'surface') { this.onSurfaceTouchdown(typeof surface !== 'undefined' ? surface?.bodyId : null); return; }

      if (G.phase === 'roam') {
        const warping = typeof warpDrive !== 'undefined' && !!warpDrive?.active;
        const warpingToMoon = warping && warpDrive?.target?.id === 'moon';
        const tracker = typeof window !== 'undefined' ? window.ObjectTracker : null;
        const trackerTargetId = (tracker && tracker.active) ? tracker.target?.id : null;
        const orbitingMoon = (typeof orbitPilot !== 'undefined' && orbitPilot?.active && orbitPilot?.target?.id === 'moon')
          || (trackerTargetId === 'moon' && tracker?.phase === 'orbiting');
        const orbitingOther = (typeof orbitPilot !== 'undefined' && orbitPilot?.active && !!orbitPilot?.target?.id && orbitPilot.target.id !== 'moon')
          || (!!trackerTargetId && trackerTargetId !== 'moon')
          || (warping && !!warpDrive?.target?.id && warpDrive.target.id !== 'moon');
        const boostingAway = G.boostT > 0.25 && !orbitingMoon && !warpingToMoon;
        let nearMoon = false;
        const mRec = typeof world !== 'undefined' ? world?.bodies?.get?.('moon') : null;
        if (!orbitingOther && !boostingAway && mRec?.worldPos) {
          // Gate strictly on physical lunar distance (< 24,000 km) so Earth-orbit ships
          // (365,000+ km away in real space!) NEVER trigger false "Moon orbit achieved"!
          const moonKm = typeof computeSpaceGapKm === 'function'
            ? computeSpaceGapKm(G.pos, mRec.worldPos, mRec.radius || 0, mRec)
            : (G.pos.distanceTo(mRec.worldPos) - (mRec.radius || 0)) * 528;
          nearMoon = moonKm < 24000;
        }
        // Also ensure nearPlanet doesn't contradict Moon landing when tracking/near another world
        const nearNonMoon = !!(G.nearPlanet && G.nearPlanet.id && G.nearPlanet.id !== 'moon' && !nearMoon);
        this._hiddenForOtherOrbit = orbitingOther || nearNonMoon || boostingAway;
        if (this.step === 'dawn') {
          if (warpingToMoon) this.step = 'approach_moon';
          else if (!warping && !orbitingOther && (orbitingMoon || nearMoon)) {
            this.step = 'land_moon';
            if (typeof selectTarget === 'function') selectTarget('world', 'moon', true);
          }
        } else if (this.step === 'approach_moon') {
          if (orbitingOther) this.step = 'dawn';
          else if (!warping && (orbitingMoon || nearMoon)) {
            this.step = 'land_moon';
            if (typeof selectTarget === 'function') selectTarget('world', 'moon', true);
          }
        } else if (this.step === 'land_moon') {
          // Never leave a stale "Land on the Moon [E]" prompt when the player has navigated away to another body!
          if (orbitingOther || (!warpingToMoon && !orbitingMoon && !nearMoon)) {
            this.step = 'dawn';
          }
        }
      } else {
        this._hiddenForOtherOrbit = false;
      }
      this._renderPill(false);
    },

    init() {
      if (this._pollId || typeof setInterval === 'undefined') return;
      this._pollId = setInterval(() => this.update(), 180);
    }
  };

  window.ComfortUI = ComfortUI;
  window.FirstLight = FirstLight;

  if (typeof document !== 'undefined') {
    const boot = () => { ComfortUI.init(); FirstLight.init(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
