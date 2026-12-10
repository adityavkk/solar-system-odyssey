// ============================================================================
// 27-v7-journal.js — Solar System Odyssey v6.5 Cosmic Journal (P16)
// Dark-glass Scrapbook Timeline + Cross-Mode Mission Patch Strip + Smart
// "Next Wonder" Recommender + Safe IndexedDB Thumbnail Cache + World Codex Tab.
// ============================================================================

const CosmicJournal = (() => {
  const MAX_ENTRIES = 120, DEDUPE_MS = 15000;
  const IDB_NAME = 'solar_odyssey_journal_thumbs', IDB_STORE = 'thumbs', MODAL_ID = 'v7-cosmic-journal';

  const KIND_META = {
    discover:     { icon: '🧭', label: 'DISCOVERY',   col: '#7ef0ff', cat: 'worlds' },
    seal:         { icon: '🏅', label: 'FIELD SEAL',  col: '#ffd166', cat: 'worlds' },
    'field-event':{ icon: '⚡', label: 'FIELD EVENT', col: '#3ef6ff', cat: 'events' },
    eclipse:      { icon: '🌘', label: 'ECLIPSE',     col: '#ffd166', cat: 'events' },
    flare:        { icon: '☀',  label: 'SOLAR FLARE', col: '#ff9248', cat: 'events' },
    interstellar: { icon: '✦',  label: 'HYPER-JUMP',  col: '#7ce8ff', cat: 'deep' },
    exoplanet:    { icon: '🪐', label: 'EXOPLANET',   col: '#a5b4fc', cat: 'deep' },
    rocket:       { icon: '🚀', label: 'LAUNCH',      col: '#ffad5c', cat: 'events' },
    stargaze:     { icon: '🔭', label: 'OBSERVATORY', col: '#88d8ff', cat: 'deep' },
    postcard:     { icon: '📸', label: 'POSTCARD',    col: '#6ee7b7', cat: 'postcards' },
    outpost:      { icon: '⛺', label: 'OUTPOST',     col: '#5eead4', cat: 'worlds' },
    world:        { icon: '🌍', label: 'WORLD',       col: '#6ee7ff', cat: 'worlds' },
    milestone:    { icon: '★',  label: 'MILESTONE',   col: '#ffd166', cat: 'events' }
  };

  let _open = false, _tab = 'journal', _filter = 'all', _questFilter = 'unexplored', _wonderSkip = 0;
  let _stylesInjected = false, _keysWired = false, _eventsWired = false, _overlayEl = null, _bodyEl = null, _dbPromise = null;
  const _thumbCache = new Map();

  const _esc = (s) => (typeof esc === 'function')
    ? esc(s)
    : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function _save() {
    try {
      if (typeof saveGame === 'function') saveGame();
      else if (typeof persistSave === 'function') persistSave();
    } catch {}
  }

  function _list() {
    if (typeof SAVE === 'undefined' || !SAVE) return [];
    if (!Array.isArray(SAVE.journal)) SAVE.journal = [];
    return SAVE.journal;
  }

  function _openIdb() {
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise((resolve) => {
      try {
        if (typeof indexedDB === 'undefined' || !indexedDB) { resolve(null); return; }
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          try { if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE); } catch {}
        };
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
    return _dbPromise;
  }

  function _shrinkThumb(dataUrl) {
    return new Promise((resolve) => {
      try {
        if (!dataUrl || typeof dataUrl !== 'string') { resolve(null); return; }
        if (dataUrl.length <= 28000) { resolve(dataUrl); return; }
        const img = new Image();
        img.onload = () => {
          try {
            const w = 224, h = Math.max(96, Math.round((img.height / Math.max(1, img.width)) * w));
            const cv = document.createElement('canvas');
            cv.width = w; cv.height = h;
            cv.getContext('2d').drawImage(img, 0, 0, w, h);
            const out = cv.toDataURL('image/jpeg', 0.72);
            cv.width = 0; cv.height = 0;
            resolve(out);
          } catch { resolve(null); }
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
      } catch { resolve(null); }
    });
  }

  function _putThumb(uid, dataUrl) {
    if (!uid || !dataUrl) return;
    _shrinkThumb(dataUrl).then((small) => {
      if (!small) return;
      _thumbCache.set(uid, small);
      return _openIdb().then((db) => {
        if (!db) return;
        try { db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(small, uid); } catch {}
      });
    }).catch(() => {});
  }

  function _getThumb(uid) {
    if (!uid) return Promise.resolve(null);
    if (_thumbCache.has(uid)) return Promise.resolve(_thumbCache.get(uid));
    return _openIdb().then((db) => new Promise((resolve) => {
      if (!db) { resolve(null); return; }
      try {
        const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(uid);
        req.onsuccess = () => { if (req.result) _thumbCache.set(uid, req.result); resolve(req.result || null); };
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    })).catch(() => null);
  }

  function _relTime(ts) {
    const diff = Math.max(0, Date.now() - (Number(ts) || Date.now()));
    if (diff < 45000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    try { return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); } catch { return 'Logged'; }
  }

  function record(raw = {}) {
    if (!raw || typeof raw !== 'object') return null;
    const kind = KIND_META[raw.kind] ? raw.kind : 'milestone';
    const title = String(raw.title || 'Cosmic Discovery').trim().slice(0, 72);
    const id = String(raw.id || title.toLowerCase().replace(/[^a-z0-9]+/g, '_')).slice(0, 48);
    const worldId = raw.worldId || raw.bodyId || null;
    const fallbackSub = raw.reward
      ? `Earned +${raw.reward} ◆ explorer bonus${worldId ? ' · ' + worldId : ''}`
      : (worldId ? `Logged at ${worldId}` : 'Milestone recorded in Cosmic Journal');
    const subtitle = String(raw.subtitle || fallbackSub).trim().slice(0, 120);
    const now = typeof raw.ts === 'number' && isFinite(raw.ts) ? raw.ts : Date.now();
    const key = `${kind}:${id}`;
    const list = _list();

    const recent = list.find((e, idx) => e.key === key && (now - (e.ts || 0) < (idx === 0 ? 60000 : DEDUPE_MS)));
    if (recent) {
      recent.ts = now;
      if (raw.subtitle) recent.subtitle = subtitle;
      if (raw.thumbDataUrl) { recent.hasThumb = true; _putThumb(recent.uid, raw.thumbDataUrl); }
      _save();
      if (_open) _render();
      return recent;
    }

    const uid = `j_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const entry = { uid, key, kind, id, title, subtitle, worldId, ts: now, hasThumb: !!raw.thumbDataUrl };
    list.unshift(entry);
    if (list.length > MAX_ENTRIES) list.length = MAX_ENTRIES;
    if (raw.thumbDataUrl) _putThumb(uid, raw.thumbDataUrl);
    _save();
    if (_open) _render();
    return entry;
  }

  function _getWorldStats(bodyId) {
    if (typeof window !== 'undefined' && window.DiscoveryFog?.getWorldDiscoveryStats) {
      return window.DiscoveryFog.getWorldDiscoveryStats(bodyId);
    }
    const specs = (typeof SURFACE_SPECS !== 'undefined' && SURFACE_SPECS) || {};
    const feats = specs[bodyId]?.features || [];
    const s = (typeof SAVE !== 'undefined' && SAVE) ? SAVE : {};
    const log = s.scannedLandmarks?.[bodyId] || {};
    const edOn = !!s.educatorRevealAll;
    const items = feats.map((f, idx) => {
      const disc = !!(log[f.id] || log[f.name]);
      return {
        type: 'landmark',
        index: idx,
        id: f.id,
        name: f.name,
        kind: f.kind,
        sensor: { icon: '◌', label: 'Geological' },
        fact: f.fact || '',
        discovered: disc,
        visible: disc || edOn,
        revealedByEducator: !disc && edOn,
        bounty: 15
      };
    });
    const discoveredFeatures = items.filter(x => x.discovered).length;
    const totalFeatures = items.length;
    const unexploredFeatures = totalFeatures - discoveredFeatures;
    const meta = typeof getBodyMeta === 'function' ? getBodyMeta(bodyId) : { name: bodyId };
    return {
      bodyId,
      worldName: meta?.name || bodyId,
      landmarksTotal: totalFeatures,
      landmarksDiscovered: discoveredFeatures,
      landmarksUnexplored: unexploredFeatures,
      experimentsTotal: 0,
      experimentsDiscovered: 0,
      experimentsUnexplored: 0,
      totalFeatures,
      discoveredFeatures,
      unexploredFeatures,
      remainingCrystals: unexploredFeatures * 15,
      educatorRevealAll: edOn,
      landmarks: items,
      experiments: [],
      items
    };
  }

  function _allQuestBodyIds() {
    const ordered = [];
    const seen = new Set();
    const push = (id) => { if (id && !seen.has(id)) { seen.add(id); ordered.push(id); } };
    if (typeof WORLD_MISSIONS !== 'undefined' && Array.isArray(WORLD_MISSIONS)) {
      for (const m of WORLD_MISSIONS) push(m.bodyId);
    }
    if (typeof SURFACE_SPECS !== 'undefined' && SURFACE_SPECS) {
      for (const id of Object.keys(SURFACE_SPECS)) push(id);
    }
    return ordered;
  }

  function _landOnWorld(bodyId) {
    _ensureRun();
    if (typeof warpToWorld === 'function') {
      warpToWorld(bodyId, true);
      return;
    }
    const base = typeof findBaseByBody === 'function' ? findBaseByBody(bodyId) : null;
    if (base && typeof enterPlanetSurface === 'function') enterPlanetSurface(base);
    else if (typeof triggerLandTarget === 'function') triggerLandTarget(bodyId);
  }

  function _formatWorldQuestLine(st) {
    if (st.unexploredFeatures <= 0) {
      return `${st.discoveredFeatures}/${st.totalFeatures} Discovered · All Surface Features Charted ✓`;
    }
    const sigWord = st.unexploredFeatures === 1 ? 'Unexplored Signal' : 'Unexplored Signals';
    return `${st.discoveredFeatures}/${st.totalFeatures} Discovered · ${st.unexploredFeatures} ${sigWord} — Fly & Discover for +${st.remainingCrystals} ◆`;
  }

  function _renderFeatureBadgesHtml(st, compact = false) {
    return st.items.map(it => {
      if (it.visible) {
        const cls = it.discovered ? 'disc' : 'edu';
        const ic = it.discovered ? '✓' : '🔓';
        const factHtml = (!compact && it.fact) ? `<div class="v7j-qf-fact">${_esc(it.fact)}</div>` : '';
        return `<div class="v7j-qf-badge ${cls}"><span class="v7j-qf-ic">${ic}</span><div class="v7j-qf-txt"><b>${_esc(it.name)}</b>${it.revealedByEducator ? ` <em class="v7j-qf-bounty">Preview · +${it.bounty} ◆</em>` : ''}${factHtml}</div></div>`;
      }
      const unkLabel = it.type === 'experiment'
        ? '??? Uncharted Field Site'
        : `??? Uncharted ${it.sensor?.label || 'Geological'} Signal`;
      return `<div class="v7j-qf-badge unk"><span class="v7j-qf-ic">${it.sensor?.icon || '◌'}</span><div class="v7j-qf-txt"><b>${_esc(unkLabel)}</b> <em class="v7j-qf-bounty">+${it.bounty} ◆</em></div></div>`;
    }).join('');
  }

  function _computeStats() {
    const s = (typeof SAVE !== 'undefined' && SAVE) ? SAVE : {};
    const list = _list();
    const gFog = (typeof window !== 'undefined' && window.DiscoveryFog?.getGlobalDiscoverySummary)
      ? window.DiscoveryFog.getGlobalDiscoverySummary()
      : null;
    const worlds = new Set([...Object.keys(s.worldStamps || {}), ...Object.keys(s.photos || {})]).size;
    const events = new Set(list.filter((e) => e.kind === 'eclipse' || e.kind === 'flare').map((e) => e.key)).size;
    const rockets = Object.keys(s.launchedMissions || {}).length;
    const exo = new Set([
      ...Object.keys(s.exoVisited || {}).filter((k) => s.exoVisited[k]),
      ...list.filter((e) => e.kind === 'interstellar' || e.kind === 'exoplanet').map((e) => e.id)
    ]).size;
    const sky = Object.keys(s.skyDiscovered || {}).length;
    const postcards = list.filter((e) => e.kind === 'postcard').length;
    return [
      gFog
        ? { icon: '🧭', label: 'Landmarks', val: gFog.discoveredFeatures, max: gFog.totalFeatures || 120, col: '#ffd166' }
        : { icon: '🌍', label: 'Worlds',    val: worlds,    max: (typeof WORLD_MISSIONS !== 'undefined' && WORLD_MISSIONS.length) || 18, col: '#6ee7ff' },
      { icon: '🌘', label: 'Eclipses',   val: events,    max: 3, col: '#ffd166' },
      { icon: '🚀', label: 'Rockets',    val: rockets,   max: (typeof HISTORICAL_MISSIONS !== 'undefined' && HISTORICAL_MISSIONS.length) || 8, col: '#ffad5c' },
      { icon: '🪐', label: 'Exoplanets', val: exo,       max: (typeof EXOPLANET_SYSTEMS !== 'undefined' && EXOPLANET_SYSTEMS.length) || 12, col: '#a5b4fc' },
      { icon: '🔭', label: 'Stargaze',   val: sky,       max: (typeof STARGAZE_TARGETS !== 'undefined' && STARGAZE_TARGETS.length) || 16, col: '#7dd3fc' },
      { icon: '📸', label: 'Postcards',  val: postcards, max: 6, col: '#6ee7b7' }
    ];
  }

  function _ensureRun() {
    if (typeof G !== 'undefined' && G?.state !== 'run' && typeof startVoyage === 'function') startVoyage(G.diff || 'medium');
  }

  function _getWonders() {
    const s = (typeof SAVE !== 'undefined' && SAVE) ? SAVE : {};
    const list = _list();
    const hasKey = (k) => list.some((e) => e.key === k);
    const hasKind = (k) => list.some((e) => e.kind === k);

    // Prioritize curiosity-driven Unexplored Surface Signal quests!
    const discoveryWonders = [];
    const priorityWorlds = ['mars', 'moon', 'europa', 'titan', 'pluto', 'saturn', 'jupiter', 'mercury', 'venus', 'earth', 'enceladus', 'io', 'triton', 'uranus', 'neptune'];
    const allIds = _allQuestBodyIds();
    const sortedDiscovery = allIds
      .map(id => _getWorldStats(id))
      .filter(st => st.totalFeatures > 0 && st.unexploredFeatures > 0)
      .sort((a, b) => {
        // Partially explored worlds first ("There's more to explore here!")
        const aPart = a.discoveredFeatures > 0 ? 1 : 0;
        const bPart = b.discoveredFeatures > 0 ? 1 : 0;
        if (aPart !== bPart) return bPart - aPart;
        const ai = priorityWorlds.indexOf(a.bodyId);
        const bi = priorityWorlds.indexOf(b.bodyId);
        return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
      });

    for (let i = 0; i < Math.min(4, sortedDiscovery.length); i++) {
      const st = sortedDiscovery[i];
      const bid = st.bodyId;
      discoveryWonders.push({
        id: `discover_${bid}`,
        done: false,
        badge: `UNCHARTED SIGNALS · ${st.worldName.toUpperCase()}`,
        title: `Discover ${st.unexploredFeatures} Unexplored Feature${st.unexploredFeatures > 1 ? 's' : ''} on ${st.worldName} (+${st.remainingCrystals} ◆)`,
        desc: _formatWorldQuestLine(st),
        chipsHtml: `<div class="v7j-wonder-chips">${_renderFeatureBadgesHtml(st, true)}</div>`,
        cta: 'Land & Discover →',
        go: () => _landOnWorld(bid)
      });
    }

    const pool = [
      ...discoveryWonders,
      {
        id: 'eclipse_earth', done: hasKey('eclipse:earth'), badge: 'LIVING COSMOS',
        title: 'Witness a Total Solar Eclipse',
        desc: 'Align the Moon between Earth and Sun to watch a real-time dark umbra glide across sunlit oceans.',
        go: () => { _ensureRun(); if (typeof LivingCosmos !== 'undefined') LivingCosmos.watchEclipse?.('earth'); }
      },
      {
        id: 'solar_flare', done: hasKey('flare:cme'), badge: 'SPACE WEATHER',
        title: 'Trigger a Solar Flare & Polar Auroras',
        desc: 'Unleash a coronal plasma shockwave from the Sun and watch emerald-and-violet auroras blaze over Earth.',
        go: () => { _ensureRun(); if (typeof LivingCosmos !== 'undefined') LivingCosmos.triggerSolarFlare?.(); }
      },
      {
        id: 'apollo11', done: !!s.launchedMissions?.apollo11, badge: 'SPACEPORT LAUNCH',
        title: 'Launch Saturn V & fly to the Moon',
        desc: 'Ignite five F-1 engines at Kennedy Space Center and ride through Max-Q into orbit.',
        go: () => { _ensureRun(); if (typeof launchSim !== 'undefined') launchSim.openPicker?.('apollo11'); }
      },
      {
        id: 'mars_sunset', done: !!(s.outposts?.mars && s.outposts.mars.length > 0), badge: 'SURFACE OUTPOST',
        title: 'Watch a Martian Blue Sunset & build a free Hab Dome',
        desc: 'Touch down on Mars, switch sky to Sunset for authentic blue twilight, and build your first Hab Dome.',
        go: () => {
          _ensureRun();
          const base = typeof findBaseByBody === 'function' ? findBaseByBody('mars') : null;
          if (base && typeof enterPlanetSurface === 'function') {
            enterPlanetSurface(base);
            setTimeout(() => {
              try {
                if (typeof surface !== 'undefined') surface.setSkyTime?.('sunset');
                if (typeof SurfaceOutpost !== 'undefined') SurfaceOutpost.open?.();
              } catch {}
            }, 350);
          } else if (typeof triggerLandTarget === 'function') triggerLandTarget('mars');
        }
      },
      {
        id: 'alpha_cen', done: hasKind('interstellar') || !!s.exoVisited?.proxima, badge: 'INTERSTELLAR',
        title: 'Jump beyond the Oort Cloud to Alpha Centauri',
        desc: 'Engage Relativistic Starbow Hyper-Warp and fly freely around Proxima Centauri b, 4.24 light-years away.',
        go: () => {
          _ensureRun();
          if (typeof InterstellarJump !== 'undefined' && InterstellarJump.jumpToNeighbor) InterstellarJump.jumpToNeighbor('alpha_cen');
          else if (typeof galaxyExplorer !== 'undefined') galaxyExplorer.startSystemFlight?.('proxima');
        }
      },
      {
        id: 'orion_stargaze', done: !!(s.skyDiscovered && Object.keys(s.skyDiscovered).length > 0), badge: 'EARTH OBSERVATORY',
        title: 'Spot the Orion Nebula from Earth’s Observatory',
        desc: 'Step beneath a starlit night sky, sweep your telescope to Orion M42, and trace living constellations.',
        go: () => { if (typeof openStargaze === 'function') openStargaze('free'); }
      },
      {
        id: 'cosmic_zoom_mw', done: !!(s.cosmicMilkyWayVisited || hasKey('milestone:cosmic_zoom_mw')), badge: 'COSMIC ZOOM',
        title: 'Zoom Seamlessly from Sol to the Milky Way',
        desc: 'Scroll or pinch out continuously past the Oort Cloud and nearby stars to view the 4-arm Milky Way and fly anywhere.',
        go: () => { _ensureRun(); if (typeof SeamlessCosmicZoom !== 'undefined') SeamlessCosmicZoom.enter?.(0.88); }
      },
      {
        id: 'postcard', done: hasKind('postcard'), badge: 'PHOTO STUDIO',
        title: 'Capture a NASA Mission Postcard',
        desc: 'Compose a HUD-free cosmic portrait with telemetry stamp and archive it to your Journal.',
        go: () => { _ensureRun(); if (typeof PhotoStudio !== 'undefined') PhotoStudio.open?.(); }
      },
      {
        id: 'eclipse_jup', done: hasKey('eclipse:jupiter'), badge: 'LIVING COSMOS',
        title: 'Watch Io’s Shadow Glide Across Jupiter',
        desc: 'Frame volcanic moon Io casting a crisp umbra across Jupiter’s swirling cloud bands.',
        go: () => { _ensureRun(); if (typeof LivingCosmos !== 'undefined') LivingCosmos.watchEclipse?.('jupiter'); }
      },
      {
        id: 'cockpit_tour', done: false, badge: '3D BRIDGE',
        title: 'Take the 3D Cockpit Scenic Grand Tour',
        desc: 'Sit inside the armored starship bridge and cruise past iconic worlds and deep-space probes.',
        go: () => { _ensureRun(); if (typeof CockpitRide !== 'undefined') CockpitRide.start?.(); }
      }
    ];
    const unvisited = pool.filter((w) => !w.done);
    return unvisited.length ? unvisited : pool;
  }

  function _ensureUI() {
    if (_stylesInjected || typeof document === 'undefined') return;
    _stylesInjected = true;
    const st = document.createElement('style');
    st.id = 'v7-journal-styles';
    st.textContent = [
      '#v7-journal-modal{position:fixed;inset:0;z-index:48;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(3,7,16,0.76);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);opacity:0;pointer-events:none;visibility:hidden;transition:opacity .2s,visibility .2s}',
      '#v7-journal-modal.on{opacity:1;pointer-events:auto;visibility:visible}',
      '.v7j-panel{width:min(760px,100%);max-height:min(86vh,760px);display:flex;flex-direction:column;overflow:hidden;border-radius:18px;color:#eef7ff;background:linear-gradient(168deg,rgba(10,18,36,0.96),rgba(6,12,24,0.96));border:1px solid rgba(110,231,255,0.36);box-shadow:0 26px 70px rgba(0,0,0,0.72),0 0 32px rgba(110,231,255,0.12);transition:width .18s ease}',
      '.v7j-panel.mystery-wide{width:min(1000px,100%);max-height:min(90vh,830px)}',
      '.v7j-panel.quests-wide{width:min(880px,100%);max-height:min(88vh,800px)}',
      '.v7j-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 18px 12px;border-bottom:1px solid rgba(110,231,255,0.16)}',
      '.v7j-eyebrow{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;letter-spacing:1.4px;color:#7cd8ff;opacity:.9}',
      '.v7j-title-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:2px}',
      '.v7j-title{margin:0;font-size:19px;font-weight:800}.v7j-tabs{display:flex;align-items:center;gap:6px;margin-left:auto;flex-wrap:wrap}',
      '.v7j-mystery-stat{padding:3px 9px;border-radius:999px;cursor:pointer;font-family:var(--font-mono,ui-monospace,monospace);font-size:10.5px;font-weight:800;color:#9eeeff;background:rgba(56,232,255,0.14);border:1px solid rgba(56,232,255,0.36);transition:background .14s,border-color .14s,color .14s}',
      '.v7j-mystery-stat:hover{background:rgba(56,232,255,0.24);border-color:#7ce8ff;color:#fff}',
      '.v7j-tab{padding:6px 12px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:700;color:#b9d7f0;background:rgba(18,34,62,0.68);border:1px solid rgba(110,231,255,0.28);transition:background .14s,border-color .14s,color .14s;display:inline-flex;align-items:center;justify-content:center;gap:4px}',
      '.v7j-tab.mystery-tab{border-color:rgba(255,209,102,0.44);color:#ffe4a0;background:rgba(36,30,18,0.58)}',
      '.v7j-tab.mystery-tab:hover,.v7j-tab.mystery-tab.on{background:rgba(255,209,102,0.22);border-color:#ffd166;color:#fff}',
      '.v7j-tab:hover,.v7j-tab.on{background:rgba(110,231,255,0.18);border-color:#6ee7ff;color:#fff}',
      '.v7j-close{width:32px;height:32px;border-radius:50%;cursor:pointer;background:rgba(255,255,255,0.06);border:1px solid rgba(150,195,235,0.30);color:#dff2ff;font-size:15px;display:inline-flex;align-items:center;justify-content:center}.v7j-close:hover{border-color:#ffd166;color:#fff}',
      '.v7j-mystery-host{display:flex;flex-direction:column;gap:10px}',
      '.v7j-body{overflow-y:auto;padding:15px 18px 18px;display:flex;flex-direction:column;gap:14px}',
      '.v7j-patches{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}@media(max-width:640px){.v7j-patches{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '.v7j-patch{padding:9px 6px 8px;border-radius:12px;text-align:center;background:rgba(14,26,50,0.72);border:1px solid rgba(110,231,255,0.18)}',
      '.v7j-patch-ic{font-size:17px;line-height:1.1}.v7j-patch-val{font-family:var(--font-mono,ui-monospace,monospace);font-size:12.5px;font-weight:800;margin-top:3px}.v7j-patch-lbl{font-size:10px;color:#9fc0dc;margin-top:1px}',
      '.v7j-patch-bar{height:3px;border-radius:99px;background:rgba(255,255,255,0.09);margin:6px 6px 0;overflow:hidden}.v7j-patch-bar>i{display:block;height:100%;border-radius:99px}',
      '.v7j-wonder{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:13px 15px;border-radius:14px;background:linear-gradient(135deg,rgba(22,48,86,0.78),rgba(16,30,58,0.86));border:1px solid rgba(255,209,102,0.48);box-shadow:0 8px 24px rgba(0,0,0,0.34),inset 0 0 20px rgba(255,209,102,0.07)}',
      '.v7j-wonder-meta{flex:1;min-width:220px}.v7j-wonder-ey{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;font-weight:700;letter-spacing:1.1px;color:#ffd166}',
      '.v7j-wonder-t{font-size:15px;font-weight:800;color:#fff;margin:3px 0}.v7j-wonder-d{font-size:12px;color:#c4dff4;line-height:1.38;margin:0}',
      '.v7j-wonder-acts{display:flex;align-items:center;gap:7px}',
      '.v7j-go{padding:8px 16px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:12.5px;font-weight:800;color:#091322;background:linear-gradient(135deg,#ffd166,#7ef0ff);border:none;box-shadow:0 6px 18px rgba(110,231,255,0.28);transition:transform .12s,filter .14s}.v7j-go:hover{transform:translateY(-1px);filter:brightness(1.06)}',
      '.v7j-skip{padding:7px 10px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:11px;font-weight:600;color:#b9d7f0;background:rgba(255,255,255,0.06);border:1px solid rgba(140,190,235,0.28)}.v7j-skip:hover{border-color:#6ee7ff;color:#fff}',
      '.v7j-filters{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.v7j-flt{padding:4px 10px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:11px;font-weight:700;color:#9fc0dc;background:rgba(14,26,48,0.65);border:1px solid rgba(110,231,255,0.2)}.v7j-flt.on,.v7j-flt:hover{color:#fff;border-color:#6ee7ff;background:rgba(110,231,255,0.16)}',
      '.v7j-list{display:flex;flex-direction:column;gap:8px}',
      '.v7j-item{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;background:rgba(12,22,42,0.72);border:1px solid rgba(110,231,255,0.16)}',
      '.v7j-thumb{width:72px;height:46px;border-radius:8px;object-fit:cover;flex-shrink:0;background:rgba(20,38,68,0.8);border:1px solid rgba(110,231,255,0.26)}',
      '.v7j-icon{width:38px;height:38px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:18px;background:rgba(20,38,68,0.75);border:1px solid rgba(110,231,255,0.24)}',
      '.v7j-info{flex:1;min-width:0}.v7j-row1{display:flex;align-items:center;gap:7px;flex-wrap:wrap}',
      '.v7j-badge{font-family:var(--font-mono,ui-monospace,monospace);font-size:9.5px;font-weight:800;padding:1.5px 6px;border-radius:99px;background:rgba(255,255,255,0.08);letter-spacing:.6px}',
      '.v7j-it-t{font-size:13px;font-weight:700;color:#f3faff}.v7j-it-s{font-size:11.5px;color:#a7c8e4;margin-top:2px}',
      '.v7j-time{font-family:var(--font-mono,ui-monospace,monospace);font-size:10.5px;color:#7fa4c4;white-space:nowrap;margin-left:auto}',
      '.v7j-empty{text-align:center;padding:26px 14px;border-radius:12px;background:rgba(12,22,42,0.45);border:1px dashed rgba(110,231,255,0.24);color:#9ec2e0;font-size:12.5px;line-height:1.5}',
      '.v7j-tab.quest-tab{border-color:rgba(110,231,255,0.46);color:#bff4ff;background:rgba(14,38,68,0.68)}',
      '.v7j-wonder-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}',
      '.v7j-q-summary{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:13px;background:linear-gradient(135deg,rgba(14,34,64,0.86),rgba(10,20,42,0.92));border:1px solid rgba(110,231,255,0.34)}',
      '.v7j-q-sum-t{font-size:13px;font-weight:800;color:#eef8ff}.v7j-q-sum-s{font-size:11.5px;color:#9cc6e6;margin-top:2px}',
      '.v7j-q-sum-acts{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.v7j-q-grid{display:flex;flex-direction:column;gap:9px}',
      '.v7j-q-card{padding:11px 13px;border-radius:13px;background:rgba(11,22,44,0.78);border:1px solid rgba(110,231,255,0.20);display:flex;flex-direction:column;gap:8px}',
      '.v7j-q-card.has-unk{border-color:rgba(255,209,102,0.32)}',
      '.v7j-q-card.all-done{border-color:rgba(76,227,160,0.40);background:rgba(10,32,38,0.60)}',
      '.v7j-q-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '.v7j-q-wname{font-size:14.5px;font-weight:800;color:#fff;display:inline-flex;align-items:center;gap:6px}',
      '.v7j-q-sub{font-size:11.5px;color:#b8d9f2;margin-top:2px}',
      '.v7j-q-ast{font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;font-weight:800;padding:2px 6px;border-radius:99px;background:rgba(255,209,102,0.16);border:1px solid rgba(255,209,102,0.44);color:#ffe49c}',
      '.v7j-q-land{padding:7px 12px;border-radius:999px;cursor:pointer;font-family:inherit;font-size:11.5px;font-weight:800;color:#081220;background:linear-gradient(135deg,#7ef0ff,#ffd166);border:none;white-space:nowrap}',
      '.v7j-q-land:hover{filter:brightness(1.06)}',
      '.v7j-q-feats{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}',
      '.v7j-qf-badge{display:flex;align-items:flex-start;gap:7px;padding:6px 8px;border-radius:9px;font-size:11.5px;line-height:1.3;border:1px solid rgba(110,231,255,0.20);background:rgba(8,18,36,0.68)}',
      '.v7j-qf-badge.unk{border-style:dashed;border-color:rgba(132,188,226,0.34);color:#cbe4fa}',
      '.v7j-qf-badge.disc{border-color:rgba(76,227,160,0.42);background:rgba(12,40,42,0.52);color:#e8fff5}',
      '.v7j-qf-badge.edu{border-color:rgba(192,132,252,0.46);background:rgba(36,18,58,0.48);color:#f3e8ff}',
      '.v7j-qf-ic{flex-shrink:0;font-size:12.5px;line-height:1.25;margin-top:1px}.v7j-qf-txt{min-width:0;flex:1}',
      '.v7j-qf-bounty{font-style:normal;font-family:var(--font-mono,ui-monospace,monospace);font-size:10px;font-weight:700;color:#ffd166;white-space:nowrap}',
      '.v7j-qf-fact{font-size:10.5px;color:#9fc6e2;margin-top:2px;line-height:1.32}',
      'body.touch-ui .v7j-close,body.touch-ui .v7j-tab,body.touch-ui .v7j-flt,body.touch-ui .v7j-skip,body.touch-ui .v7j-go,body.touch-ui .v7j-mystery-stat,body.touch-ui .v7j-q-land{min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center}',
      'body.touch-ui .v7j-close{width:44px;height:44px}',
      '@media (pointer: coarse), (max-width: 1180px){.v7j-close,.v7j-tab,.v7j-flt,.v7j-skip,.v7j-go,.v7j-mystery-stat,.v7j-q-land{min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center}.v7j-close{width:44px;height:44px}}'
    ].join('\n');
    document.head.appendChild(st);

    const ov = document.createElement('div');
    ov.id = 'v7-journal-modal';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Cosmic Journal');
    ov.innerHTML =
      '<div class="v7j-panel">' +
        '<div class="v7j-head">' +
          '<div>' +
            '<div class="v7j-eyebrow">EXPLORER LOGBOOK · SOLAR SYSTEM ODYSSEY</div>' +
            '<div class="v7j-title-row">' +
              '<h2 class="v7j-title" id="v7j-title">Cosmic Journal</h2>' +
              '<button type="button" class="v7j-mystery-stat" id="v7j-mystery-stat" data-jtab="mystery" title="Open Cosmic Mystery Board">🕸 0/25 Clues · 0/5 Mysteries</button>' +
            '</div>' +
          '</div>' +
          '<div class="v7j-tabs">' +
            '<button type="button" class="v7j-tab on" data-jtab="journal">✦ Scrapbook</button>' +
            '<button type="button" class="v7j-tab quest-tab" data-jtab="quests">🧭 Quest Log</button>' +
            '<button type="button" class="v7j-tab mystery-tab" data-jtab="mystery">🕸 Mystery Board</button>' +
            '<button type="button" class="v7j-tab" data-jtab="codex">📖 World Codex</button>' +
            '<button type="button" class="v7j-close" id="v7j-close" aria-label="Close">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="v7j-body" id="v7j-body"></div>' +
      '</div>';
    document.body.appendChild(ov);
    _overlayEl = ov;
    _bodyEl = ov.querySelector('#v7j-body');

    ov.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('#v7j-close')) { close(); return; }
      const tabBtn = e.target.closest('[data-jtab]');
      if (tabBtn) {
        const targetTab = tabBtn.getAttribute('data-jtab');
        if (targetTab === 'codex') {
          close();
          if (typeof openCodex === 'function') openCodex('classic');
          return;
        }
        if (targetTab === 'mystery') {
          if (typeof window !== 'undefined' && window.CosmicMystery?.renderInto) {
            _tab = 'mystery';
            _render();
            try { audio?.tick?.(); } catch {}
          } else if (typeof window !== 'undefined' && window.CosmicMystery?.open) {
            close();
            window.CosmicMystery.open();
          }
          return;
        }
        if (targetTab === 'journal' || targetTab === 'quests') {
          _tab = targetTab;
          _render();
          try { audio?.tick?.(); } catch {}
          return;
        }
      }
      const qflt = e.target.closest('[data-qflt]');
      if (qflt) { _questFilter = qflt.getAttribute('data-qflt') || 'unexplored'; _render(); return; }
      const qland = e.target.closest('[data-qland]');
      if (qland) {
        const bid = qland.getAttribute('data-qland');
        close();
        if (bid) _landOnWorld(bid);
        return;
      }
      if (e.target.closest('#v7j-q-open-sandbox')) {
        close();
        window.EngineConfig?.open?.('sandbox');
        return;
      }
      if (e.target.closest('#v7j-q-toggle-fog')) {
        if (window.DiscoveryFog?.setEducatorRevealAll) {
          window.DiscoveryFog.setEducatorRevealAll(!window.DiscoveryFog.isEducatorRevealAll());
        } else if (typeof SAVE !== 'undefined' && SAVE) {
          SAVE.educatorRevealAll = !SAVE.educatorRevealAll;
          _save();
        }
        _render();
        return;
      }
      const flt = e.target.closest('[data-jflt]');
      if (flt) { _filter = flt.getAttribute('data-jflt') || 'all'; _render(); return; }
      if (e.target.closest('#v7j-skip')) { _wonderSkip++; _render(); return; }
      if (e.target.closest('#v7j-go')) {
        const wonders = _getWonders();
        const pick = wonders[_wonderSkip % wonders.length];
        close();
        try {
          if (typeof G !== 'undefined' && G.state !== 'run' && typeof startVoyage === 'function') {
            startVoyage(G.diff || 'medium');
          }
          pick?.go?.();
        } catch {}
      }
    });

    if (!_keysWired) {
      _keysWired = true;
      window.addEventListener('keydown', (e) => {
        if (_open && e.key === 'Escape' && !(typeof window !== 'undefined' && window.ModalStack)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
        }
      }, true);
    }
    if (!_eventsWired && typeof window !== 'undefined') {
      _eventsWired = true;
      window.addEventListener('sso:feature-discovered', () => { if (_open) _render(); });
      window.addEventListener('sso:discovery-fog-changed', () => { if (_open) _render(); });
    }
  }

  function _renderQuestLog() {
    const ids = _allQuestBodyIds();
    const allStats = ids.map(id => _getWorldStats(id)).filter(st => st.totalFeatures > 0);
    const totalFeats = allStats.reduce((a, s) => a + s.totalFeatures, 0);
    const discFeats = allStats.reduce((a, s) => a + s.discoveredFeatures, 0);
    const unkFeats = totalFeats - discFeats;
    const totalRemCr = allStats.reduce((a, s) => a + s.remainingCrystals, 0);
    const edOn = !!(typeof window !== 'undefined' && window.DiscoveryFog?.isEducatorRevealAll?.())
      || !!(typeof SAVE !== 'undefined' && SAVE?.educatorRevealAll);

    const summaryHtml = `<div class="v7j-q-summary">
      <div>
        <div class="v7j-q-sum-t">🧭 Discovery Quest Log · ${discFeats}/${totalFeats} Features Unlocked</div>
        <div class="v7j-q-sum-s">${unkFeats > 0
          ? `${unkFeats} Unexplored Signals waiting across ${allStats.length} worlds · +${totalRemCr.toLocaleString()} ◆ earnable`
          : `All ${totalFeats} surface landmarks & field experiments across Sol have been charted!`}</div>
      </div>
      <div class="v7j-q-sum-acts">
        ${edOn ? '<button type="button" class="v7j-flt on" id="v7j-q-toggle-fog">🔒 Restore Fog</button>' : ''}
        <button type="button" class="v7j-flt" id="v7j-q-open-sandbox" title="Open Sandbox Currency & Educator Fog Controls (F2)">🎁 Sandbox / Reveal</button>
      </div>
    </div>`;

    const qFilters = [
      ['unexplored', `Unexplored (${allStats.filter(s => s.unexploredFeatures > 0).length})`],
      ['inprogress', `In Progress (${allStats.filter(s => s.discoveredFeatures > 0 && s.unexploredFeatures > 0).length})`],
      ['showcase',   `Showcase Worlds (${allStats.filter(s => s.experimentsTotal > 0).length})`],
      ['done',       `Completed (${allStats.filter(s => s.unexploredFeatures === 0).length})`],
      ['all',        `All (${allStats.length})`]
    ];
    const qFilterHtml = `<div class="v7j-filters">${qFilters.map(([id, lbl]) =>
      `<button type="button" class="v7j-flt ${_questFilter === id ? 'on' : ''}" data-qflt="${id}">${lbl}</button>`
    ).join('')}</div>`;

    let shown = allStats.filter(st => {
      if (_questFilter === 'unexplored') return st.unexploredFeatures > 0;
      if (_questFilter === 'inprogress') return st.discoveredFeatures > 0 && st.unexploredFeatures > 0;
      if (_questFilter === 'showcase') return st.experimentsTotal > 0;
      if (_questFilter === 'done') return st.unexploredFeatures === 0;
      return true;
    });
    shown.sort((a, b) => {
      const aPart = (a.discoveredFeatures > 0 && a.unexploredFeatures > 0) ? 0 : (a.unexploredFeatures > 0 ? 1 : 2);
      const bPart = (b.discoveredFeatures > 0 && b.unexploredFeatures > 0) ? 0 : (b.unexploredFeatures > 0 ? 1 : 2);
      return aPart - bPart;
    });

    const cardsHtml = shown.length
      ? shown.map(st => {
          const cardCls = st.unexploredFeatures === 0 ? 'all-done' : 'has-unk';
          const astHtml = st.unexploredFeatures > 0
            ? `<span class="v7j-q-ast">✱ More to explore</span>`
            : `<span class="v7j-q-ast" style="color:#6ee7b7;border-color:rgba(76,227,160,0.45);background:rgba(76,227,160,0.14)">✓ Complete</span>`;
          return `<div class="v7j-q-card ${cardCls}">
            <div class="v7j-q-head">
              <div>
                <div class="v7j-q-wname">${_esc(st.worldName)} ${astHtml}</div>
                <div class="v7j-q-sub">${_esc(_formatWorldQuestLine(st))}</div>
              </div>
              <button type="button" class="v7j-q-land" data-qland="${_esc(st.bodyId)}">${st.unexploredFeatures > 0 ? '🚀 Land & Discover' : '🚀 Revisit'}</button>
            </div>
            <div class="v7j-q-feats">${_renderFeatureBadgesHtml(st, false)}</div>
          </div>`;
        }).join('')
      : '<div class="v7j-empty">No worlds match this filter yet — fly out to explore uncharted signals across the Solar System!</div>';

    _bodyEl.innerHTML = `${summaryHtml}${qFilterHtml}<div class="v7j-q-grid">${cardsHtml}</div>`;
  }

  function _render() {
    if (!_bodyEl) return;
    const titleEl = _overlayEl?.querySelector('#v7j-title');
    const name = (typeof SAVE !== 'undefined' && SAVE?.name) ? String(SAVE.name).trim() : '';
    if (titleEl) titleEl.textContent = name ? `${name}’s Cosmic Journal` : 'Cosmic Journal';

    const panel = _overlayEl?.querySelector('.v7j-panel');
    if (panel) {
      panel.classList.toggle('mystery-wide', _tab === 'mystery');
      panel.classList.toggle('quests-wide', _tab === 'quests');
    }
    _overlayEl?.querySelectorAll('.v7j-tab[data-jtab]').forEach((b) => {
      b.classList.toggle('on', b.getAttribute('data-jtab') === _tab);
    });

    const statEl = _overlayEl?.querySelector('#v7j-mystery-stat');
    const mp = (typeof window !== 'undefined' && window.CosmicMystery?.getProgress)
      ? window.CosmicMystery.getProgress()
      : null;
    if (statEl) {
      if (mp) {
        statEl.textContent = `🕸 ${mp.discoveredCount}/${mp.totalNodes} Clues · ${mp.solvedCount}/${mp.totalThreads} Mysteries`;
        statEl.style.display = '';
      } else {
        statEl.style.display = 'none';
      }
    }

    if (_tab === 'mystery' && typeof window !== 'undefined' && window.CosmicMystery?.renderInto) {
      _bodyEl.innerHTML = '<div class="v7j-mystery-host" id="v7j-mystery-host"></div>';
      const host = _bodyEl.querySelector('#v7j-mystery-host');
      window.CosmicMystery.renderInto(host, { embedded: true, onCloseParent: () => close() });
      return;
    }

    if (_tab === 'quests') {
      _renderQuestLog();
      return;
    }

    const patchHtml = _computeStats().map((p) => {
      const pct = Math.min(100, Math.round((p.val / Math.max(1, p.max)) * 100));
      const txt = p.label === 'Postcards' ? `${p.val}` : `${p.val}/${p.max}`;
      return `<div class="v7j-patch"><div class="v7j-patch-ic">${p.icon}</div><div class="v7j-patch-val" style="color:${p.col}">${txt}</div><div class="v7j-patch-lbl">${p.label}</div><div class="v7j-patch-bar"><i style="width:${pct}%;background:${p.col}"></i></div></div>`;
    }).join('');

    const wonders = _getWonders();
    const w = wonders[_wonderSkip % wonders.length];
    const wonderHtml = w
      ? `<div class="v7j-wonder"><div class="v7j-wonder-meta"><div class="v7j-wonder-ey">NEXT WONDER · ${_esc(w.badge)}</div><div class="v7j-wonder-t">${_esc(w.title)}</div><p class="v7j-wonder-d">${_esc(w.desc)}</p>${w.chipsHtml || ''}</div><div class="v7j-wonder-acts"><button type="button" class="v7j-skip" id="v7j-skip" title="Show another idea">↻</button><button type="button" class="v7j-go" id="v7j-go">${_esc(w.cta || 'Go Now →')}</button></div></div>`
      : '';

    const filterHtml = [['all', 'All'], ['events', 'Cosmic Events'], ['worlds', 'Worlds'], ['deep', 'Deep Space'], ['postcards', 'Postcards']]
      .map(([id, lbl]) => `<button type="button" class="v7j-flt ${_filter === id ? 'on' : ''}" data-jflt="${id}">${lbl}</button>`).join('');

    const entries = _list().filter((e) => _filter === 'all' || (KIND_META[e.kind] || KIND_META.milestone).cat === _filter);
    const listHtml = entries.length
      ? entries.map((e) => {
          const m = KIND_META[e.kind] || KIND_META.milestone;
          const media = e.hasThumb
            ? `<img class="v7j-thumb" data-jthumb="${_esc(e.uid)}" alt="" />`
            : `<div class="v7j-icon" style="color:${m.col}">${m.icon}</div>`;
          return `<div class="v7j-item">${media}<div class="v7j-info"><div class="v7j-row1"><span class="v7j-badge" style="color:${m.col}">${m.label}</span><span class="v7j-it-t">${_esc(e.title)}</span></div><div class="v7j-it-s">${_esc(e.subtitle)}</div></div><span class="v7j-time">${_esc(_relTime(e.ts))}</span></div>`;
        }).join('')
      : '<div class="v7j-empty">Your Cosmic Journal is ready for its first entry!<br/>Try the <b>Next Wonder</b> above — watch a solar eclipse, launch Saturn V, or snap a NASA postcard.</div>';

    _bodyEl.innerHTML = `<div class="v7j-patches">${patchHtml}</div>${wonderHtml}<div class="v7j-filters">${filterHtml}</div><div class="v7j-list">${listHtml}</div>`;
    _bodyEl.querySelectorAll('img[data-jthumb]').forEach((img) => {
      _getThumb(img.getAttribute('data-jthumb')).then((src) => {
        if (src && img.isConnected) img.src = src;
        else if (img.isConnected) img.style.display = 'none';
      }).catch(() => {});
    });
  }

  function open(initialTab = 'journal') {
    const reqTab = (initialTab && typeof initialTab === 'object') ? (initialTab.tab || 'journal') : initialTab;
    if (reqTab === 'codex' && typeof openCodex === 'function') {
      if (_open) close();
      openCodex('classic');
      return true;
    }
    if (reqTab === 'quests') _tab = 'quests';
    else if (reqTab === 'mystery' && typeof window !== 'undefined' && window.CosmicMystery?.renderInto) _tab = 'mystery';
    else _tab = 'journal';
    try { window.CosmicMystery?.syncFromSave?.({ silent: true }); } catch {}
    _ensureUI();
    if (!_open) {
      _open = true;
      try { window.ModalStack?.push?.(MODAL_ID, () => close(true)); } catch {}
    }
    _render();
    if (_overlayEl) _overlayEl.classList.add('on');
    try { audio?.tick?.(); } catch {}
    return true;
  }

  function close(fromStack = false) {
    if (!_open) return false;
    _open = false;
    if (_overlayEl) _overlayEl.classList.remove('on');
    if (!fromStack) { try { window.ModalStack?.remove?.(MODAL_ID); } catch {} }
    try { audio?.tick?.(); } catch {}
    return true;
  }

  function toggle(initialTab = 'journal') {
    return _open ? close() : open(initialTab);
  }

  const api = { get isOpen() { return _open; }, record, open, close, toggle };
  if (typeof window !== 'undefined') window.CosmicJournal = api;
  return api;
})();
