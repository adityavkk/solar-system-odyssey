// ============================================================================
// 22-v7-hud-focus.js — Quiet Cockpit HUD Focus State Machine, Unified Modal
// Stack, Top-Bar Modes Popover, Context Key Legend & Overview Auto-Collapse.
// ============================================================================

const ModalStack = (() => {
  const _stack = [];
  const remove = id => {
    const k = String(id || '');
    for (let i = _stack.length - 1; i >= 0; i--) if (_stack[i].id === k) _stack.splice(i, 1);
  };
  const push = (id, closeFn) => {
    const k = String(id || '');
    if (!k) return;
    remove(k);
    _stack.push({ id: k, closeFn: typeof closeFn === 'function' ? closeFn : null });
  };
  const has = id => _stack.some(x => x.id === String(id || ''));
  const top = () => (_stack.length ? _stack[_stack.length - 1] : null);
  const handleEscape = () => {
    if (!_stack.length) return false;
    const entry = _stack.pop();
    try { entry?.closeFn?.(); } catch {}
    return true;
  };
  const clear = () => { _stack.length = 0; };
  const api = { push, remove, has, top, handleEscape, clear, get size() { return _stack.length; } };
  if (typeof window !== 'undefined') window.ModalStack = api;
  return api;
})();

const HUDFocus = (() => {
  const OVERVIEW_IDLE_MS = 6000;
  const CALM_IDLE_MS = 5000;
  const MODE_EXP_IDS = ['btn-galaxy', 'btn-stargaze', 'btn-launch', 'btn-ride', 'btn-station'];
  const MODE_FLT_IDS = ['btn-cammode', 'btn-tactical', 'btn-fa', 'hud-diff-btn'];
  const KEY_ROWS = [
    ['WASD', 'Fly / Walk'], ['Q', 'Warp'], ['C', 'Orbit'], ['E', 'Land / Interact'],
    ['X', 'D-Scan Signals'], ['V', 'Camera / View'], ['T', 'Sky Time / Scope'], ['P', 'Photo Studio'],
    ['M', 'Star Chart'], ['G', 'Galaxy Explorer'], ['U', 'Stargaze Sky'], ['J', 'Interstellar Jump'],
    ['L', 'Cosmic Journal'], ['N', 'Rocket Launch'], ['− / +', 'Cosmic Zoom (Solar → Galaxy)'],
    ['K', 'Mystery Board'], ['H', 'Spaceflight History'], ['F', 'Field Visor (surface)'],
    ['F2', 'Engine Tuner (Live Knobs & Sliders)'],
    ['Tab', 'Overview'], ['R', 'Rover / Throttle'], ['Esc', 'Back / Close']
  ];
  const _tmpVec = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

  let _inited = false, _mode = '', _lastPhase = '', _modesOpen = false, _legendOpen = false;
  let _ovIdleTimer = 0, _ovHover = false, _ovPinned = false, _shipHudWrapped = false;
  let _calmTimer = 0, _isCalm = false, _calmBound = false;
  let _modesBtn = null, _modesMenu = null, _keysBtn = null, _legendEl = null;
  let _targetChip = null, _targetTxtEl = null, _scopeLblEl = null, _beaconPillEl = null;
  let _lastTargetTxt = '', _lastBeaconRaw = '';

  const _el = id => document.getElementById(id);
  const _getGame = gArg => gArg || (typeof G !== 'undefined' && G) || window.__cosmicGame?.G || null;
  const _getHud = ctx => ctx?.eveHud || (typeof eveHud !== 'undefined' && eveHud) || window.__cosmicGame?.eveHud || null;

  function _isCockpitView(g) {
    if (!((g?.state === 'run' && g?.phase === 'roam') || g?.phase === 'run')) return false;
    const rigMode = window.cameraRig?.mode;
    if (rigMode === 'cockpit' || rigMode === 'bridge') return true;
    if (typeof V5Flight !== 'undefined' && (V5Flight.camMode === 'cockpit' || V5Flight.camMode === 'bridge')) return true;
    if (g?.camMode === 'cockpit' || g?.camMode === 'bridge') return true;
    return !!(document.body?.classList.contains('cam-cockpit') || document.body?.classList.contains('cockpit-view'));
  }

  function _isApproachState(g, ctx) {
    const wd = ctx?.warpDrive || (typeof warpDrive !== 'undefined' ? warpDrive : window.warpDrive);
    if (wd && (wd.active || (wd.stage && wd.stage !== 'idle'))) return true;
    if (g?.landCandidate || g?.targetPos || g?.tapFlyActive || g?.scopeShown) return true;
    if (typeof scope !== 'undefined' && scope?.state && scope.state !== 'idle') return true;
    const sel = _getHud(ctx)?.selected;
    if (!sel || !g?.pos) return false;
    if (sel.kind === 'world' && typeof world !== 'undefined' && world?.bodies) {
      const rec = world.bodies.get(sel.id);
      if (rec?.worldPos) {
        const dist = Math.max(0, g.pos.distanceTo(rec.worldPos) - (rec.radius || 0));
        const lim = typeof landRangeFor === 'function' ? landRangeFor(rec) * 2.2 : Math.max((rec.radius || 6) * 4.5, 42);
        if (dist <= lim) return true;
      }
    } else if (sel.kind === 'sig' && typeof signatures !== 'undefined' && signatures?.get) {
      const it = signatures.get(sel.id);
      if (it?.worldPos && g.pos.distanceTo(it.worldPos) <= (it.def?.scanRange || 28) * 1.8) return true;
    }
    return false;
  }

  function computeMode(gArg, ctx) {
    const g = _getGame(gArg);
    const cl = document.body?.classList;
    if ((typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) || window.PhotoStudio?.active || cl?.contains('v6-studio-on')) return 'photo';
    if (
      window.CameraDirector?.busy ||
      (typeof WitnessPoints !== 'undefined' && WitnessPoints?.active) || window.WitnessPoints?.active || cl?.contains('v14-witness-on') ||
      (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom?.active) || window.SeamlessCosmicZoom?.active || cl?.contains('scz-active') ||
      (typeof InterstellarJump !== 'undefined' && InterstellarJump?.active) || window.InterstellarJump?.active ||
      ctx?.cinematic
    ) return 'cinematic';
    if (g?.phase === 'surface') return 'surface';
    if (_isCockpitView(g)) return 'cockpit';
    if (g?.orbitPilot?.active || (typeof orbitPilot !== 'undefined' && orbitPilot?.active) || window.orbitPilot?.active) return 'orbit';
    if (_isApproachState(g, ctx)) return 'approach';
    return 'cruise';
  }

  function _lockConsistentScopeLabel() {
    if (!_scopeLblEl || !_scopeLblEl.isConnected) _scopeLblEl = _el('mod-scope')?.querySelector('.ml') || null;
    if (_scopeLblEl && _scopeLblEl.textContent !== 'SCOPE') _scopeLblEl.textContent = 'SCOPE';
  }

  function _updateTargetChip() {
    if (!_targetChip) return;
    const g = _getGame(), hud = _getHud();
    const vis = !!(g && g.state === 'run' && g.phase === 'roam' && hud?.collapsed && hud?.selected);
    _targetChip.classList.toggle('hidden', !vis);
    if (!vis) return;
    const name = hud.getSelectedName?.() || '';
    const wp = _tmpVec ? hud.getSelectedWorldPos?.(_tmpVec) : hud.getSelectedWorldPos?.();
    let distTxt = '';
    if (wp && g.pos && typeof fmtSpaceGap === 'function') {
      const rec = hud.selected.kind === 'world' && typeof world !== 'undefined' ? world.bodies.get(hud.selected.id) : null;
      distTxt = fmtSpaceGap(g.pos, wp, rec?.radius || 0, rec || (hud.selected.kind === 'world' ? hud.selected.id : null));
    }
    const label = distTxt ? `${name} · ${distTxt}` : name;
    if (label !== _lastTargetTxt) {
      _lastTargetTxt = label;
      if (_targetTxtEl) _targetTxtEl.textContent = label;
    }
  }

  function _sanitizeBeaconUnitPill() {
    if (!_beaconPillEl || !_beaconPillEl.isConnected) _beaconPillEl = _el('space-trivia-pill');
    if (!_beaconPillEl) return;
    if (!_beaconPillEl.dataset.v7Docked) {
      // Clear conflicting inline bottom-center positioning from 05h-space-events.js so CSS slot rules govern cleanly
      _beaconPillEl.style.left = '';
      _beaconPillEl.style.bottom = '';
      _beaconPillEl.style.transform = '';
      _beaconPillEl.dataset.v7Docked = '1';
    }
    if (_mode === 'cockpit' || _mode === 'cinematic' || _mode === 'photo') {
      _beaconPillEl.classList.add('hidden');
      return;
    }
    if (_beaconPillEl.classList.contains('hidden')) return;
    const raw = _beaconPillEl.textContent || '';
    if (raw === _lastBeaconRaw) return;
    const m = raw.match(/\((\d+(?:\.\d+)?)u\)/);
    if (m) {
      const u = Number(m[1]);
      const fmt = typeof fmtSpaceDist === 'function' ? fmtSpaceDist(u) : `${Math.round(u * 528).toLocaleString()} km`;
      const cleaned = raw.replace(/\(\d+(?:\.\d+)?u\)/, `(${fmt})`);
      _beaconPillEl.textContent = cleaned;
      _lastBeaconRaw = cleaned;
    } else _lastBeaconRaw = raw;
  }

  function _syncOverlaySlots(gArg) {
    if (typeof document === 'undefined' || !document.body) return;
    const cl = document.body.classList;
    const g = _getGame(gArg);
    // Single top-center slot: shift #banner cleanly below #autopilot-hud when autopilot strip is visible
    const ap = _el('autopilot-hud');
    cl.toggle('v7-ap-visible', !!(ap && !ap.classList.contains('hidden')));
    // Single bottom-center slot: suppress captions & signal pill whenever a quiz/descent overlay is open
    const quizOpen = !!(
      g?.phase === 'descent' ||
      cl.contains('phase-descent') ||
      ['descent-quiz', 'v52-quick-card', 'challenge-modal'].some(id => {
        const el = _el(id);
        return el && !el.classList.contains('hidden');
      })
    );
    cl.toggle('v7-quiz-open', quizOpen);
    if (quizOpen) window.ComfortUI?.clearCaption?.(true);
    const cap = _el('v7-caption-bar');
    cl.toggle('v7-caption-on', !!(cap && !cap.classList.contains('hidden') && !quizOpen));
    const visorEl = _el('v9-field-visor');
    cl.toggle('v7-visor-open', !!(visorEl && !visorEl.classList.contains('hidden')));
    const finaleEl = _el('v9-mystery-finale');
    cl.toggle('v7-finale-open', !!(finaleEl && finaleEl.classList.contains('on')));
    const wantDensity = window.EngineConfig?.v?.hudDensity || document.body.dataset.hudDensity || 'clean';
    if (document.body.dataset.hudDensity !== wantDensity) {
      document.body.dataset.hudDensity = wantDensity;
    }
    // Non-destructively mark #v7-trivia-pill hidden from assistive tech in cockpit/cinematic/photo
    // (CSS display:none !important hides it visually and restores it the instant Bridge mode exits)
    const triviaPill = _el('v7-trivia-pill');
    if (triviaPill) {
      const suppressPill = _mode === 'cockpit' || _mode === 'cinematic' || _mode === 'photo';
      if (suppressPill) triviaPill.setAttribute('aria-hidden', 'true');
      else triviaPill.removeAttribute('aria-hidden');
    }
  }

  function _wrapShipHudOnce() {
    if (_shipHudWrapped || typeof EveHud === 'undefined' || !EveHud?.prototype?.updateShipHud) return;
    _shipHudWrapped = true;
    const orig = EveHud.prototype.updateShipHud;
    EveHud.prototype.updateShipHud = function (...args) {
      const ret = orig.apply(this, args);
      _lockConsistentScopeLabel();
      _updateTargetChip();
      return ret;
    };
  }

  function _getConstellationSky() {
    try {
      if (typeof constellationSky !== 'undefined' && constellationSky) return constellationSky;
    } catch {}
    return (typeof window !== 'undefined' && window.__cosmicGame?.constellationSky) || null;
  }

  function _isConstellationsOn() {
    const sky = _getConstellationSky();
    if (sky) return !!(sky.visible || sky.group?.visible);
    try { if (typeof SAVE !== 'undefined' && SAVE) return SAVE.constellationsOn === true; } catch {}
    return false;
  }

  function _syncConstellationMenuBtn() {
    const b = _el('btn-v13-constellations');
    if (!b) return;
    const on = _isConstellationsOn();
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.innerHTML = on
      ? '<span>✨ Constellation Lines</span><span class="v7-mm-pill" style="flex-shrink:0;font:700 9px/1 var(--font-mono,ui-monospace,monospace);padding:2px 5px;border-radius:3px;background:rgba(110,231,255,0.22);border:1px solid rgba(110,231,255,0.65);color:#aef6ff;letter-spacing:0.35px">✓ ON</span>'
      : '<span>✨ Constellation Lines</span><span class="v7-mm-pill" style="flex-shrink:0;font:600 9px/1 var(--font-mono,ui-monospace,monospace);padding:2px 5px;border-radius:3px;background:rgba(8,15,30,0.72);border:1px solid rgba(132,188,226,0.26);color:#8aa6c6;letter-spacing:0.35px">OFF</span>';
  }

  function toggleConstellations(force) {
    const next = force !== undefined ? !!force : !_isConstellationsOn();
    const sky = _getConstellationSky();
    if (sky) {
      if (typeof sky.toggle === 'function') sky.toggle(next);
      else sky.setVisible?.(next);
    }
    try {
      if (typeof SAVE !== 'undefined' && SAVE) {
        SAVE.constellationsOn = next;
        if (typeof persistSave === 'function') persistSave();
      }
    } catch {}
    _el('sc-tog-const')?.classList.toggle('on', next);
    _syncConstellationMenuBtn();
    try { if (typeof audio !== 'undefined') audio?.tick?.(); } catch {}
    try {
      if (typeof showBanner === 'function') {
        showBanner(
          next
            ? '<b>✨ Constellation Lines ON</b> · Silver-cyan Hipparcos star atlas'
            : '<b>✨ Constellation Lines OFF</b> · Pure deep-space sky',
          2.4
        );
      }
    } catch {}
    return next;
  }

  function _makeQuickModeBtn(id, html, title, onClick) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = id; b.className = 'pill-btn v7-mm-item'; b.title = title; b.innerHTML = html;
    b.addEventListener('click', e => {
      e.stopPropagation();
      closeModesMenu();
      if (id !== 'btn-v14-witness' && (window.WitnessPoints?.active || window.WitnessPoints?.pickerOpen)) {
        window.WitnessPoints.close?.({ silent: true });
      }
      onClick();
    });
    return b;
  }

  function _buildModesMenu() {
    const hudLeft = document.querySelector('#hud .hud-left');
    if (!hudLeft) return;
    let btn = _el('btn-v7-modes');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.id = 'btn-v7-modes'; btn.className = 'pill-btn v7-modes-btn';
      btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
      btn.title = 'Experiences, Camera & Flight Modes';
      btn.innerHTML = 'Modes <span class="v7-caret">▾</span>';
      const mapBtn = _el('btn-starchart');
      if (mapBtn && mapBtn.parentNode === hudLeft) mapBtn.insertAdjacentElement('afterend', btn);
      else hudLeft.appendChild(btn);
    }
    _modesBtn = btn;

    let menu = _el('v7-modes-menu');
    if (!menu) {
      menu = document.createElement('div');
      menu.id = 'v7-modes-menu'; menu.className = 'hidden';
      menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Modes & Experiences');
      menu.innerHTML =
        '<div class="v7-mm-sec">DISCOVERY &amp; ARCHIVES</div><div class="v7-mm-grid" id="v7-mm-v9"></div>' +
        '<div class="v7-mm-sec">EXPERIENCES</div><div class="v7-mm-grid" id="v7-mm-exp"></div>' +
        '<div class="v7-mm-sec" id="v7-mm-flt-hdr">FLIGHT &amp; VIEW</div><div class="v7-mm-grid" id="v7-mm-flt"></div>';
      document.body.appendChild(menu);
    }
    _modesMenu = menu;

    const v9Host = _el('v7-mm-v9'), expHost = _el('v7-mm-exp'), fltHost = _el('v7-mm-flt');
    const reparent = (ids, host) => {
      if (!host) return;
      for (const id of ids) {
        const node = _el(id);
        if (node && node.parentNode !== host) { node.classList.add('v7-mm-item'); host.appendChild(node); }
        if (node && !node.dataset.v7MenuBound) {
          node.dataset.v7MenuBound = '1';
          node.addEventListener('click', () => {
            closeModesMenu();
            if (window.WitnessPoints?.active || window.WitnessPoints?.pickerOpen) {
              window.WitnessPoints.close?.({ silent: true });
            }
          });
        }
      }
    };
    reparent(MODE_EXP_IDS, expHost);
    reparent(MODE_FLT_IDS, fltHost);

    if (v9Host && !_el('btn-v14-witness')) {
      v9Host.appendChild(_makeQuickModeBtn('btn-v14-witness', '⌖ Witness Points', 'Step into 7 historic NASA photographs as live 3D geometry',
        () => window.WitnessPoints?.openPicker?.()));
    }
    if (v9Host && !_el('btn-v9-mystery')) {
      v9Host.appendChild(_makeQuickModeBtn('btn-v9-mystery', '🕸 Mystery Board <kbd>K</kbd>', 'Open Cosmic Mystery Detective Board (K)',
        () => window.CosmicMystery?.open?.()));
    }
    if (v9Host && !_el('btn-v9-history')) {
      v9Host.appendChild(_makeQuickModeBtn('btn-v9-history', '⏳ Spaceflight History <kbd>H</kbd>', 'Interactive Spaceflight History Time-Machine 1957–2030 (H)',
        () => window.CosmicHistoryLab?.openTimeline?.()));
    }
    if (v9Host && !_el('btn-v9-compare')) {
      v9Host.appendChild(_makeQuickModeBtn('btn-v9-compare', '⚖ Universe Size Comparison', 'Universe Size Comparison, Live Light-Time Radio, Spectrum & Orbital Lab',
        () => window.CosmicHistoryLab?.openCompare?.()));
    }
    if (v9Host && !_el('btn-v9-archive')) {
      v9Host.appendChild(_makeQuickModeBtn('btn-v9-archive', '📷 Real NASA Archive', 'Open Real NASA Media Archive & Theater',
        () => window.NasaMediaArchive?.openTheater?.()));
    }
    if (v9Host && !_el('btn-v12-eclipse')) {
      v9Host.appendChild(_makeQuickModeBtn('btn-v12-eclipse', '🌑 Total Solar Eclipse', 'Jump to live Total Solar Eclipse Moon umbra over Earth',
        () => window.CosmicEvents?.jumpToSolarEclipse?.()));
    }
    if (v9Host && !_el('btn-v12-comet')) {
      v9Host.appendChild(_makeQuickModeBtn('btn-v12-comet', '☄ Comet 67P Rendezvous', 'Fly to bilobed Comet 67P with active outgassing cryo-jets',
        () => window.CosmicEvents?.flyToComet?.('comet_67p')));
    }
    if (v9Host && !_el('btn-v13-constellations')) {
      const constBtn = _makeQuickModeBtn('btn-v13-constellations', '✨ Constellation Lines', 'Toggle delicate silver-cyan space constellation overlay',
        () => toggleConstellations());
      constBtn.setAttribute('aria-pressed', 'false');
      v9Host.appendChild(constBtn);
      _syncConstellationMenuBtn();
    }
    if (v9Host && !_el('btn-v9-visor')) {
      const visorBtn = _makeQuickModeBtn('btn-v9-visor', '◎ Field Analysis Visor <kbd>F</kbd>', 'Toggle Surface Field Analysis Visor (F)',
        () => window.SurfaceExpedition?.toggleVisor?.());
      visorBtn.classList.add('hidden', 'v9-mm-span');
      v9Host.appendChild(visorBtn);
    }

    if (expHost && !_el('btn-v7-photo')) {
      expHost.appendChild(_makeQuickModeBtn('btn-v7-photo', 'Photo Studio <kbd>P</kbd>', 'HUD-Free NASA Photo Studio (P)',
        () => (typeof PhotoStudio !== 'undefined' ? PhotoStudio : window.PhotoStudio)?.toggle?.()));
    }

    btn.addEventListener('click', e => { e.stopPropagation(); toggleModesMenu(); });
    // Capture-phase delegated listener fires synchronously BEFORE any button handler
    // (including bindBtn handlers that call e.stopPropagation() in target/bubble phase).
    menu.addEventListener('click', e => {
      if (e.target?.closest?.('.v7-mm-item, button')) closeModesMenu();
    }, true);
  }

  function _syncSurfaceModeItems(g) {
    const onSurface = !!(g?.phase === 'surface' || _mode === 'surface');
    const visorBtn = _el('btn-v9-visor');
    if (visorBtn) {
      visorBtn.classList.toggle('hidden', !onSurface);
    }
    const fltHdr = _el('v7-mm-flt-hdr');
    const fltHost = _el('v7-mm-flt');
    if (fltHost) {
      let hasVis = false;
      if (!onSurface) {
        for (let i = 0; i < fltHost.children.length; i++) {
          const ch = fltHost.children[i];
          if (!ch.classList.contains('hidden')) { hasVis = true; break; }
        }
      }
      if (fltHdr) fltHdr.classList.toggle('hidden', !hasVis);
      fltHost.classList.toggle('hidden', !hasVis);
    }
  }

  function _positionModesMenu() {
    if (!_modesMenu || !_modesBtn) return;
    const r = _modesBtn.getBoundingClientRect();
    const mw = Math.min(344, window.innerWidth - 20);
    _modesMenu.style.left = `${Math.round(Math.max(10, Math.min(r.left, window.innerWidth - mw - 10)))}px`;
    _modesMenu.style.top = `${Math.round(r.bottom + 8)}px`;
  }

  function openModesMenu() {
    if (!_modesMenu) return;
    if (_legendOpen) closeKeyLegend();
    _syncSurfaceModeItems(_getGame());
    _syncConstellationMenuBtn();
    _positionModesMenu();
    _modesOpen = true;
    _setCalm(false);
    _clearCalmTimer();
    _modesMenu.classList.remove('hidden');
    _modesBtn?.classList.add('on');
    _modesBtn?.setAttribute('aria-expanded', 'true');
    ModalStack.push('v7-modes-menu', closeModesMenu);
    if (typeof audio !== 'undefined') audio?.tick?.();
  }

  function closeModesMenu() {
    if (!_modesOpen && _modesMenu?.classList.contains('hidden')) return;
    _modesOpen = false;
    _modesMenu?.classList.add('hidden');
    _modesBtn?.classList.remove('on');
    _modesBtn?.setAttribute('aria-expanded', 'false');
    ModalStack.remove('v7-modes-menu');
  }

  const toggleModesMenu = force => ((force !== undefined ? !!force : !_modesOpen) ? openModesMenu() : closeModesMenu());

  function _buildKeyLegend() {
    const hudRight = document.querySelector('#hud .hud-right');
    if (hudRight && !_el('btn-v7-keys')) {
      const kb = document.createElement('button');
      kb.type = 'button'; kb.id = 'btn-v7-keys'; kb.className = 'round-btn v7-keys-btn';
      kb.title = 'Controls & Key Legend (?)'; kb.setAttribute('aria-label', 'Keyboard shortcuts');
      kb.textContent = '?';
      kb.addEventListener('click', e => { e.stopPropagation(); toggleKeyLegend(); });
      const muteBtn = _el('btn-mute');
      if (muteBtn && muteBtn.parentNode === hudRight) hudRight.insertBefore(kb, muteBtn);
      else hudRight.appendChild(kb);
      _keysBtn = kb;
    }
    let el = _el('v7-key-legend');
    if (!el) {
      el = document.createElement('div');
      el.id = 'v7-key-legend'; el.className = 'hidden';
      el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'false');
      el.setAttribute('aria-label', 'Controls & Key Legend');
      el.innerHTML =
        '<div class="v7-kl-head"><div><div class="v7-kl-eye">UNIFIED FLIGHT &amp; EVA CONTROLS</div><h3>Key Legend</h3></div>' +
        '<span class="v7-kl-mode" id="v7-kl-mode">CRUISE</span>' +
        '<button type="button" class="round-btn" id="btn-v7-kl-close" aria-label="Close key legend">✕</button></div>' +
        `<div class="v7-kl-grid">${KEY_ROWS.map(([k, v]) => `<div class="v7-kl-row"><kbd>${k}</kbd><span>${v}</span></div>`).join('')}</div>` +
        '<div class="v7-kl-foot">Press <kbd>?</kbd> anytime to toggle · Drag sky to look · Tap world to fly</div>';
      document.body.appendChild(el);
      el.querySelector('#btn-v7-kl-close')?.addEventListener('click', e => {
        e.stopPropagation();
        if (typeof window !== 'undefined') window.__v7DismissConsumeUntil = performance.now() + 350;
        closeKeyLegend();
      });
    }
    _legendEl = el;
  }

  function openKeyLegend() {
    if (!_legendEl) _buildKeyLegend();
    if (!_legendEl) return;
    if (_modesOpen) closeModesMenu();
    _legendOpen = true;
    _setCalm(false);
    _clearCalmTimer();
    const badge = _el('v7-kl-mode');
    if (badge) badge.textContent = (_mode || 'cruise').toUpperCase();
    _legendEl.classList.remove('hidden');
    _keysBtn?.classList.add('on');
    ModalStack.push('v7-key-legend', closeKeyLegend);
    if (typeof audio !== 'undefined') audio?.tick?.();
  }

  function closeKeyLegend() {
    if (!_legendOpen && _legendEl?.classList.contains('hidden')) return;
    _legendOpen = false;
    _legendEl?.classList.add('hidden');
    _keysBtn?.classList.remove('on');
    ModalStack.remove('v7-key-legend');
  }

  const toggleKeyLegend = force => ((force !== undefined ? !!force : !_legendOpen) ? openKeyLegend() : closeKeyLegend());

  function _buildTargetChip() {
    if (!_el('ship-hud')) return;
    let chip = _el('v7-target-chip');
    if (!chip) {
      chip = document.createElement('button');
      chip.type = 'button'; chip.id = 'v7-target-chip'; chip.className = 'v7-target-chip hidden';
      chip.title = 'Click to open Overview panel';
      chip.innerHTML = '<span class="v7-tc-dot">◈</span><span class="v7-tc-txt">Earth</span>';
      chip.addEventListener('click', e => { e.stopPropagation(); toggleOverview(true); });
      document.body.appendChild(chip);
    }
    _targetChip = chip;
    _targetTxtEl = chip.querySelector('.v7-tc-txt');
  }

  function cancelOverviewIdle() { if (_ovIdleTimer) { clearTimeout(_ovIdleTimer); _ovIdleTimer = 0; } }

  function setOverviewPinned(pinned) {
    _ovPinned = !!pinned;
    const pin = _el('btn-ov-pin');
    if (pin) {
      pin.classList.toggle('on', _ovPinned);
      pin.title = _ovPinned ? 'Unpin Overview (auto-collapse after 6s)' : 'Pin Overview open';
    }
    if (_ovPinned) cancelOverviewIdle(); else noteOverviewInteract();
    if (typeof audio !== 'undefined') audio?.tick?.();
  }

  function noteOverviewInteract() {
    cancelOverviewIdle();
    const hud = _getHud();
    if (!hud || hud.collapsed || _ovPinned || _ovHover) return;
    _ovIdleTimer = setTimeout(() => {
      _ovIdleTimer = 0;
      const curHud = _getHud(), g = _getGame();
      if (!curHud || curHud.collapsed || _ovPinned || _ovHover) return;
      if (g && g.state === 'run' && g.phase === 'roam') curHud.setCollapsed(true, false);
    }, OVERVIEW_IDLE_MS);
  }

  function toggleOverview(force) {
    const hud = _getHud();
    if (!hud) return;
    const wantOpen = force !== undefined ? !!force : !!hud.collapsed;
    hud._userToggled = true;
    hud.setCollapsed(!wantOpen, false);
    if (wantOpen) noteOverviewInteract(); else cancelOverviewIdle();
  }

  function _setupOverviewAutoCollapse() {
    const ov = _el('eve-overview');
    if (!ov) return;
    const hdr = ov.querySelector('.ov-hdr');
    if (hdr && !_el('btn-ov-pin')) {
      const pin = document.createElement('button');
      pin.type = 'button'; pin.id = 'btn-ov-pin'; pin.className = 'ov-col-btn ov-pin-btn';
      pin.title = 'Pin Overview open'; pin.setAttribute('aria-label', 'Pin Overview open'); pin.textContent = '◉';
      pin.addEventListener('click', e => { e.stopPropagation(); setOverviewPinned(!_ovPinned); });
      const colBtn = _el('btn-ov-toggle');
      if (colBtn && colBtn.parentNode === hdr) hdr.insertBefore(pin, colBtn); else hdr.appendChild(pin);
    }
    ov.addEventListener('pointerenter', () => { _ovHover = true; cancelOverviewIdle(); }, { passive: true });
    ov.addEventListener('pointerleave', () => { _ovHover = false; noteOverviewInteract(); }, { passive: true });
    ov.addEventListener('pointerdown', noteOverviewInteract, { passive: true });
    ov.addEventListener('scroll', noteOverviewInteract, { capture: true, passive: true });
  }

  function _setupStickyStarChartDeck() {
    const body = _el('starchart-body'), deck = _el('sc-command-deck');
    if (!body || !deck) return;
    let syncing = false;
    const hoistBars = () => {
      if (syncing) return;
      const bars = Array.from(body.querySelectorAll(':scope > .sc-era-bar'));
      if (!bars.length) return;
      syncing = true;
      deck.innerHTML = '';
      for (const bar of bars) deck.appendChild(bar);
      deck.classList.remove('hidden');
      syncing = false;
    };
    hoistBars();
    if (typeof MutationObserver !== 'undefined') new MutationObserver(hoistBars).observe(body, { childList: true });
  }

  function _shouldForceCloseMenus(g) {
    const phase = g?.phase || '';
    const phaseChanged = !!(_lastPhase && phase && phase !== _lastPhase);
    if (phase) _lastPhase = phase;
    if (phaseChanged) return true;
    if (g && g.state && g.state !== 'run') return true;
    if (phase && phase !== 'roam' && phase !== 'surface') return true;
    if ((typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) || window.__cosmicGame?.galaxyExplorer?.active) return true;
    if ((typeof launchSim !== 'undefined' && (launchSim?.active || launchSim?.pickerOpen)) || window.__cosmicGame?.launchSim?.active || window.__cosmicGame?.launchSim?.pickerOpen) return true;
    if ((typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) || window.PhotoStudio?.active || document.body?.classList.contains('v6-studio-on')) return true;
    if ((typeof WitnessPoints !== 'undefined' && (WitnessPoints?.active || WitnessPoints?.pickerOpen)) || window.WitnessPoints?.active || window.WitnessPoints?.pickerOpen || document.body?.classList.contains('v14-witness-on')) return true;
    if ((typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom?.active) || window.SeamlessCosmicZoom?.active || document.body?.classList.contains('scz-active')) return true;
    if (typeof document !== 'undefined' && document.querySelector('#starchart:not(.hidden), #hangar:not(.hidden), #codex:not(.hidden), #photo-studio:not(.hidden), #v6-studio-bar:not(.hidden), #launch-picker:not(.hidden), #station-modal:not(.hidden), #challenge-modal:not(.hidden), .v9-modal.on, #v9-nasa-theater:not(.hidden), #v9-mystery-modal.on, #v14-wp-picker:not(.hidden), #v14-wp-stage:not(.hidden)')) return true;
    return false;
  }

  function _shouldCloseWitnessForOtherMode(g) {
    const wp = (typeof WitnessPoints !== 'undefined' && WitnessPoints) || window.WitnessPoints;
    if (!wp || (!wp.active && !wp.pickerOpen)) return false;
    if (g && g.state && g.state !== 'run') return true;
    if (wp.active && g?.phase && g.phase !== 'roam') return true;
    if ((typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) || window.__cosmicGame?.galaxyExplorer?.active) return true;
    if ((typeof launchSim !== 'undefined' && (launchSim?.active || launchSim?.pickerOpen)) || window.__cosmicGame?.launchSim?.active || window.__cosmicGame?.launchSim?.pickerOpen) return true;
    if ((typeof StargazeMode !== 'undefined' && StargazeMode?.active) || window.StargazeMode?.active) return true;
    const cl = typeof document !== 'undefined' ? document.body?.classList : null;
    if ((typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) || window.PhotoStudio?.active || cl?.contains('v6-studio-on')) return true;
    if ((typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom?.active) || window.SeamlessCosmicZoom?.active || cl?.contains('scz-active')) return true;
    if (typeof document !== 'undefined' && typeof document.querySelector === 'function' && document.querySelector('#starchart:not(.hidden), #hangar:not(.hidden), #codex:not(.hidden), #photo-studio:not(.hidden), #v6-studio-bar:not(.hidden), #launch-picker:not(.hidden), #station-modal:not(.hidden), #challenge-modal:not(.hidden), .v9-modal.on, #v9-nasa-theater:not(.hidden), #v9-mystery-modal.on')) return true;
    return false;
  }

  function _bindGlobalDismiss() {
    const dismissOutside = e => {
      const target = e.target;
      let dismissed = false;
      if (_modesOpen && _modesMenu && !_modesMenu.contains(target) && target !== _modesBtn && !_modesBtn?.contains(target)) {
        closeModesMenu();
        dismissed = true;
      }
      if (_legendOpen && _legendEl && !_legendEl.contains(target) && target !== _keysBtn && !_keysBtn?.contains(target)) {
        closeKeyLegend();
        dismissed = true;
      }
      if (dismissed) {
        if (typeof window !== 'undefined') window.__v7DismissConsumeUntil = performance.now() + 350;
        e.stopPropagation();
      }
    };
    document.addEventListener('pointerdown', dismissOutside, true);
    document.addEventListener('click', dismissOutside, true);
    window.addEventListener('resize', () => { if (_modesOpen) _positionModesMenu(); });
    window.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === '?') { e.preventDefault(); toggleKeyLegend(); return; }
      if (e.key === 'Escape' && ModalStack.top() && ModalStack.handleEscape()) e.preventDefault();
    });
  }

  function _hasCalmBlockingModal(g) {
    if (_modesOpen || _legendOpen || g?.challengeOpen || g?.starChartOpen) return true;
    if (ModalStack.size > 0) return true;
    if (typeof document !== 'undefined' && document.querySelector('#starchart:not(.hidden), #hangar:not(.hidden), #codex:not(.hidden), #photo-studio:not(.hidden), #v6-studio-bar:not(.hidden), #launch-picker:not(.hidden), #station-modal:not(.hidden), #challenge-modal:not(.hidden), #descent-quiz:not(.hidden), #v52-quick-card:not(.hidden), .v9-modal.on, #v9-nasa-theater:not(.hidden), #v9-mystery-modal.on, #v9-mystery-finale.on, #v9-fss-tuner:not(.hidden), #v10-engine-config:not(.hidden), #v14-wp-picker:not(.hidden), #v14-wp-stage:not(.hidden)')) {
      return true;
    }
    return false;
  }

  function _isCalmEligible(gArg, ctx) {
    if (window.EngineConfig?.v?.autoFadeIdle === false) return false;
    const g = _getGame(gArg);
    if (!g || g.state !== 'run' || g.phase !== 'roam') return false;
    if (_mode === 'approach' || _mode === 'cockpit' || _mode === 'cinematic' || _mode === 'photo') return false;
    if (g.boosting || (typeof keysDown !== 'undefined' && keysDown?.has?.('Shift'))) return false;
    const wd = ctx?.warpDrive || (typeof warpDrive !== 'undefined' ? warpDrive : window.warpDrive);
    if (wd && (wd.active || (wd.stage && wd.stage !== 'idle'))) return false;
    if (_hasCalmBlockingModal(g)) return false;
    return true;
  }

  function _setCalm(on) {
    const v = !!on;
    if (_isCalm === v) return;
    _isCalm = v;
    document.body?.classList.toggle('v7-hud-calm', v);
  }

  function _clearCalmTimer() {
    if (_calmTimer) { clearTimeout(_calmTimer); _calmTimer = 0; }
  }

  function _armCalmTimer() {
    _clearCalmTimer();
    if (!_isCalmEligible()) return;
    _calmTimer = setTimeout(() => {
      _calmTimer = 0;
      if (_isCalmEligible()) _setCalm(true);
    }, CALM_IDLE_MS);
  }

  function _noteCalmActivity() {
    _setCalm(false);
    _armCalmTimer();
  }

  function _bindCalmListeners() {
    if (_calmBound || typeof window === 'undefined') return;
    _calmBound = true;
    window.addEventListener('pointermove', e => {
      const h = window.innerHeight || 768;
      if (e.clientY <= 112 || e.clientY >= h - 168) _noteCalmActivity();
    }, { passive: true });
    window.addEventListener('pointerdown', _noteCalmActivity, { capture: true, passive: true });
    window.addEventListener('click', _noteCalmActivity, { capture: true, passive: true });
    window.addEventListener('touchstart', _noteCalmActivity, { capture: true, passive: true });
    window.addEventListener('keydown', _noteCalmActivity, { capture: true, passive: true });
  }

  function init() {
    if (_inited || typeof document === 'undefined' || !document.body || typeof document.querySelector !== 'function') return api;
    _inited = true;
    if (!document.body.dataset.hudDensity) {
      document.body.dataset.hudDensity = window.EngineConfig?.v?.hudDensity || 'clean';
    }
    _buildModesMenu(); _buildKeyLegend(); _buildTargetChip();
    _setupOverviewAutoCollapse(); _setupStickyStarChartDeck();
    _wrapShipHudOnce(); _lockConsistentScopeLabel(); _bindGlobalDismiss(); _bindCalmListeners();
    update();
    return api;
  }

  function update(gArg, ctx) {
    if (!_inited && typeof document !== 'undefined' && document.body) init();
    if (!_shipHudWrapped) _wrapShipHudOnce();
    const g = _getGame(gArg);
    if (_shouldCloseWitnessForOtherMode(g)) {
      window.WitnessPoints?.close?.({ silent: true });
    }
    const next = computeMode(g, ctx);
    if (next !== _mode) {
      _mode = next;
      if (document.body) document.body.dataset.hud = next;
      if (next === 'cinematic' || next === 'photo') {
        if (_modesOpen) closeModesMenu();
        if (_legendOpen) closeKeyLegend();
      }
    }
    const menuVis = !!(_modesOpen || (_modesMenu && !_modesMenu.classList.contains('hidden')));
    const legendVis = !!(_legendOpen || (_legendEl && !_legendEl.classList.contains('hidden')));
    if ((menuVis || legendVis) && _shouldForceCloseMenus(g)) {
      closeModesMenu();
      closeKeyLegend();
    } else if (g?.phase) {
      _lastPhase = g.phase;
    }
    if (next === 'cockpit' || next === 'cinematic' || next === 'photo') {
      window.__collapseActiveTriviaToPill?.(next === 'cockpit' ? 'cockpit' : 'cinematic');
    }
    _lockConsistentScopeLabel();
    _updateTargetChip();
    _syncSurfaceModeItems(g);
    _syncOverlaySlots(g);
    _sanitizeBeaconUnitPill();
    // Single event-driven 5s idle calm timer (ZERO rAF!)
    if (!_isCalmEligible(g, ctx)) {
      _setCalm(false);
      _clearCalmTimer();
    } else if (!_isCalm && !_calmTimer) {
      _armCalmTimer();
    }
    return _mode;
  }

  const api = {
    get mode() { return _mode; },
    get modesOpen() { return _modesOpen; },
    get legendOpen() { return _legendOpen; },
    get overviewPinned() { return _ovPinned; },
    get calm() { return _isCalm; },
    init, update, sync: update, computeMode,
    openModesMenu, closeModesMenu, toggleModesMenu,
    openKeyLegend, closeKeyLegend, closeKeysLegend: closeKeyLegend, toggleKeyLegend,
    noteOverviewInteract, cancelOverviewIdle, setOverviewPinned, toggleOverview,
    toggleConstellations,
    wakeHud: _noteCalmActivity
  };

  if (typeof window !== 'undefined') {
    window.HUDFocus = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init(), { once: true });
      else setTimeout(() => init(), 0);
    }
  }
  return api;
})();
