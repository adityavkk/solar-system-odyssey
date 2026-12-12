// ============================================================================
// 36-v12-profiles-tour.js — Odyssey v13.0
//   A. window.ExplorerProfiles — 3 Isolated LocalStorage Save Profiles
//      (Explorer 1 [migrated from SAVE], Explorer 2, Classroom / Sandbox),
//      rename, one-tap Switch, safe 2-tap Reset, Base64/JSON Export & Import.
//   B. window.PlanetariumTour  — Hands-Free 8-Stop Documentary Planetarium
//      Autopilot (Sun Corona -> Earth Blue Marble -> Moon -> Mars Valles
//      Marineris -> Jupiter Great Red Spot -> Saturn's Rings -> Enceladus
//      Ice Plumes -> Pluto's Heart) with synchronized Kokoro/speech narration,
//      sleek 44px cinema-subtitle bar, and instant clean manual-input handoff.
//
// Zero new persistent HUD buttons on space/surface screens — clean hooks into
// Quick Modes (#v7-modes-menu) & Title Settings (#title .grownups).
// ============================================================================

(function initV12ProfilesAndTour() {
  'use strict';

  const STYLE_ID = 'v12-profiles-tour-style';
  const SAVE_KEY_LIVE = (typeof SAVE_KEY === 'string' && SAVE_KEY) ? SAVE_KEY : 'sso.save.v5';
  const PROFILES_META_KEY = 'sso.profiles.v12.meta';
  const SLOT_KEY_PREFIX = 'sso.save.v5.slot.';
  const CODE_PREFIX = 'ODYSSEY13:';
  const ACCEPTED_CODE_PREFIX_RE = /^(?:SSO12|SSO|ODYSSEY\d*|V1):/i;
  const ACCEPTED_ENVELOPE_FORMATS = new Set([
    'solar-system-odyssey-save',
    'odyssey-save',
    'sso-save'
  ]);
  const SLOT_COUNT = 3;

  const DEFAULT_SLOT_META = [
    { id: 0, label: 'Explorer 1', defaultLabel: 'Explorer 1', sandbox: false },
    { id: 1, label: 'Explorer 2', defaultLabel: 'Explorer 2', sandbox: false },
    { id: 2, label: 'Classroom / Sandbox', defaultLabel: 'Classroom / Sandbox', sandbox: true }
  ];

  const _esc = s => (typeof esc === 'function')
    ? esc(s)
    : String(s ?? '').replace(/[&<>"']/g, c => (
        c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;'
      ));

  const _clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function _getLiveSave() {
    if (typeof SAVE !== 'undefined' && SAVE && typeof SAVE === 'object') return SAVE;
    if (typeof window !== 'undefined' && window.__cosmicGame?.SAVE) return window.__cosmicGame.SAVE;
    if (typeof window !== 'undefined' && window.SAVE) return window.SAVE;
    return null;
  }

  function _storageGet(k) {
    try { return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null; }
    catch { return null; }
  }

  function _storageSet(k, v) {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); return true; }
    catch { return false; }
  }

  function _cloneJSON(obj) {
    try { return JSON.parse(JSON.stringify(obj)); }
    catch { return {}; }
  }

  function _stripUnsafeKeys(val, depth = 0) {
    if (depth > 8 || val === null || typeof val !== 'object') return val;
    if (Array.isArray(val)) return val.map(item => _stripUnsafeKeys(item, depth + 1));
    const out = {};
    for (const k of Object.keys(val)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = _stripUnsafeKeys(val[k], depth + 1);
    }
    return out;
  }

  function _makeFreshSave(isSandbox = false) {
    const base = (typeof defaultSave === 'function')
      ? defaultSave()
      : {
          name: '',
          look: (typeof DEFAULT_LOOK !== 'undefined' && DEFAULT_LOOK) ? { ...DEFAULT_LOOK } : {},
          owned: {},
          stars: 0,
          crystals: 25,
          runs: 0,
          friends: {},
          worldStamps: {},
          scannedLandmarks: {},
          quizDone: {},
          order: [],
          diff: 'medium',
          speed: 'fast',
          muted: false,
          touchMode: 'auto',
          quality: 'auto',
          gear: {},
          photos: {},
          discoveredSigs: {},
          scannedSigs: {},
          tacticalOn: false,
          overviewCollapsed: true,
          camMode: 'chase',
          clearVisor: false,
          orbitsOn: true,
          constellationsOn: false,
          scienceOverlay: false,
          exoVisited: {},
          skyDiscovered: {},
          skyConstellations: {},
          skyHighScore: 0,
          tracks: { astronomy: true, geography: true, physics: true, math: true, words: true, nature: true, culture: true },
          trackMastery: {},
          descentQuizOn: false,
          descentQuizEnabled: false,
          launchedMissions: {},
          coresDrilled: {},
          seismicDone: {},
          visitedStars: {},
          outposts: {},
          outpostYieldAt: 0,
          firstLightDone: false,
          journal: [],
          captions: true,
          reducedMotion: false,
          mission: null,
          missionsDone: [],
          engineConfig: null,
          upgrades: { ship: 1, rover: 1, suit: 1, science: 1, drone: 1 },
          cores: { ship: 'apex', rover: 'drifter', suit: 'glider' },
          unlockedCores: { ship: ['apex'], rover: ['drifter'], suit: ['glider'] },
          relics: {},
          equippedRelics: [],
          xp: 0,
          rankLevel: 1,
          educatorRevealAll: false
        };
    if (isSandbox) {
      base.name = 'Classroom';
      base.crystals = 500;
      base.educatorRevealAll = true;
      base.firstLightDone = true;
    }
    return base;
  }

  function _normalizeSave(raw, isSandbox = false) {
    const def = _makeFreshSave(isSandbox);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
    const clean = _stripUnsafeKeys(raw);
    const parsedUC = (clean.unlockedCores && typeof clean.unlockedCores === 'object') ? clean.unlockedCores : {};
    const merged = {
      ...def,
      ...clean,
      name: typeof clean.name === 'string' ? clean.name.slice(0, 24) : def.name,
      look: { ...(def.look || {}), ...(clean.look && typeof clean.look === 'object' ? clean.look : {}) },
      owned: (clean.owned && typeof clean.owned === 'object' && !Array.isArray(clean.owned)) ? clean.owned : {},
      stars: Math.max(0, Math.min(999999, Math.round(Number(clean.stars) || 0))),
      crystals: Math.max(0, Math.min(9999999, Math.round(Number(clean.crystals ?? def.crystals) || 0))),
      runs: Math.max(0, Math.round(Number(clean.runs) || 0)),
      friends: (clean.friends && typeof clean.friends === 'object' && !Array.isArray(clean.friends)) ? clean.friends : {},
      worldStamps: (clean.worldStamps && typeof clean.worldStamps === 'object' && !Array.isArray(clean.worldStamps)) ? clean.worldStamps : {},
      scannedLandmarks: (clean.scannedLandmarks && typeof clean.scannedLandmarks === 'object' && !Array.isArray(clean.scannedLandmarks)) ? clean.scannedLandmarks : {},
      quizDone: (clean.quizDone && typeof clean.quizDone === 'object' && !Array.isArray(clean.quizDone)) ? clean.quizDone : {},
      order: Array.isArray(clean.order) ? clean.order : [],
      diff: ['easy', 'medium', 'hard', 'adult'].includes(clean.diff) ? clean.diff : def.diff,
      speed: ['fast', 'cruise'].includes(clean.speed) ? clean.speed : def.speed,
      muted: !!clean.muted,
      touchMode: clean.touchMode === 'on' ? 'stick' : (['auto', 'stick', 'arrows', 'off'].includes(clean.touchMode) ? clean.touchMode : def.touchMode),
      quality: ['auto', 'low', 'medium', 'high'].includes(clean.quality) ? clean.quality : def.quality,
      gear: (clean.gear && typeof clean.gear === 'object' && !Array.isArray(clean.gear)) ? clean.gear : {},
      photos: (clean.photos && typeof clean.photos === 'object' && !Array.isArray(clean.photos)) ? clean.photos : {},
      discoveredSigs: (clean.discoveredSigs && typeof clean.discoveredSigs === 'object' && !Array.isArray(clean.discoveredSigs)) ? clean.discoveredSigs : {},
      scannedSigs: (clean.scannedSigs && typeof clean.scannedSigs === 'object' && !Array.isArray(clean.scannedSigs)) ? clean.scannedSigs : {},
      outposts: (clean.outposts && typeof clean.outposts === 'object' && !Array.isArray(clean.outposts)) ? clean.outposts : {},
      outpostYieldAt: Number(clean.outpostYieldAt) || 0,
      firstLightDone: !!clean.firstLightDone,
      journal: Array.isArray(clean.journal) ? clean.journal : [],
      captions: clean.captions !== false,
      reducedMotion: !!clean.reducedMotion,
      scienceOverlay: false,
      exoVisited: (clean.exoVisited && typeof clean.exoVisited === 'object') ? clean.exoVisited : {},
      tracks: Array.isArray(clean.tracks) ? clean.tracks : { ...(def.tracks || {}), ...(clean.tracks && typeof clean.tracks === 'object' ? clean.tracks : {}) },
      trackMastery: (clean.trackMastery && typeof clean.trackMastery === 'object') ? clean.trackMastery : {},
      launchedMissions: (clean.launchedMissions && typeof clean.launchedMissions === 'object') ? clean.launchedMissions : {},
      coresDrilled: (clean.coresDrilled && typeof clean.coresDrilled === 'object') ? clean.coresDrilled : {},
      seismicDone: (clean.seismicDone && typeof clean.seismicDone === 'object') ? clean.seismicDone : {},
      visitedStars: (clean.visitedStars && typeof clean.visitedStars === 'object') ? clean.visitedStars : {},
      missionsDone: Array.isArray(clean.missionsDone) ? clean.missionsDone : [],
      engineConfig: (clean.engineConfig && typeof clean.engineConfig === 'object') ? clean.engineConfig : null,
      upgrades: { ...(def.upgrades || {}), ...(clean.upgrades && typeof clean.upgrades === 'object' ? clean.upgrades : {}) },
      cores: { ...(def.cores || {}), ...(clean.cores && typeof clean.cores === 'object' ? clean.cores : {}) },
      unlockedCores: {
        ship: Array.isArray(parsedUC.ship) && parsedUC.ship.length ? parsedUC.ship : (def.unlockedCores?.ship || ['apex']).slice(),
        rover: Array.isArray(parsedUC.rover) && parsedUC.rover.length ? parsedUC.rover : (def.unlockedCores?.rover || ['drifter']).slice(),
        suit: Array.isArray(parsedUC.suit) && parsedUC.suit.length ? parsedUC.suit : (def.unlockedCores?.suit || ['glider']).slice()
      },
      relics: (clean.relics && typeof clean.relics === 'object' && !Array.isArray(clean.relics)) ? clean.relics : {},
      equippedRelics: Array.isArray(clean.equippedRelics) ? clean.equippedRelics : [],
      xp: Math.max(0, Math.min(9999999, Math.round(Number(clean.xp) || 0))),
      rankLevel: _clamp(Math.round(Number(clean.rankLevel) || 1), 1, 20),
      educatorRevealAll: !!clean.educatorRevealAll
    };
    try {
      const rpg = (typeof RPGProgression !== 'undefined' && RPGProgression) || (typeof window !== 'undefined' ? window.RPGProgression : null);
      rpg?.ensureMigrated?.(merged);
    } catch {}
    return merged;
  }

  function _countWorldsVisited(saveObj) {
    if (!saveObj || typeof saveObj !== 'object') return 0;
    const set = new Set();
    const addKeys = obj => {
      if (!obj || typeof obj !== 'object') return;
      for (const [k, v] of Object.entries(obj)) {
        if (!v) continue;
        if (typeof v === 'object' && !Array.isArray(v)) {
          if (Object.keys(v).length > 0) set.add(k);
        } else {
          set.add(k);
        }
      }
    };
    addKeys(saveObj.worldStamps);
    addKeys(saveObj.scannedLandmarks);
    addKeys(saveObj.scannedExps);
    addKeys(saveObj.photos);
    addKeys(saveObj.visited);
    addKeys(saveObj.coresDrilled);
    addKeys(saveObj.seismicDone);
    addKeys(saveObj.outposts);
    return set.size;
  }

  function _computeRankSummary(saveObj) {
    try {
      const rpg = (typeof RPGProgression !== 'undefined' && RPGProgression) || (typeof window !== 'undefined' ? window.RPGProgression : null);
      if (rpg && typeof rpg.getLevelInfo === 'function') {
        const info = rpg.getLevelInfo(saveObj);
        return {
          level: info.level || 1,
          rankName: info.rank?.name || 'Orbital Cadet',
          rankIcon: info.rank?.icon || '✦',
          rankColor: info.rank?.color || '#7fe9ff',
          xp: info.xp || 0
        };
      }
    } catch {}
    const lv = _clamp(Math.round(Number(saveObj?.rankLevel) || 1), 1, 20);
    const rankName = lv >= 17 ? 'Odyssey Legend'
      : lv >= 13 ? 'Planetary Pioneer'
      : lv >= 8 ? 'Deep-Space Pathfinder'
      : lv >= 4 ? 'Helio Scout'
      : 'Orbital Cadet';
    const rankIcon = lv >= 17 ? '☀' : lv >= 13 ? '✧' : lv >= 8 ? '❖' : lv >= 4 ? '◈' : '✦';
    const rankColor = lv >= 17 ? '#ffd24a' : lv >= 13 ? '#ffb84d' : lv >= 8 ? '#a78bfa' : lv >= 4 ? '#5ae6a8' : '#7fe9ff';
    return { level: lv, rankName, rankIcon, rankColor, xp: Number(saveObj?.xp) || 0 };
  }

  function _utf8ToBase64(str) {
    if (typeof TextEncoder !== 'undefined') {
      const bytes = new TextEncoder().encode(str);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    }
    return btoa(unescape(encodeURIComponent(str)));
  }

  function _base64ToUtf8(b64) {
    const clean = String(b64 || '').replace(/\s+/g, '');
    const bin = atob(clean);
    if (typeof TextDecoder !== 'undefined') {
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return decodeURIComponent(escape(bin));
  }

  function _ensureStyles() {
    if (typeof document === 'undefined' || !document.head || document.getElementById(STYLE_ID)) return;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = `
      /* ================= Explorer Profiles Modal ================= */
      #v12-profiles-modal {
        position: fixed;
        inset: 0;
        z-index: 64;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: calc(14px + var(--safe-t, env(safe-area-inset-top, 0px))) calc(14px + var(--safe-r, env(safe-area-inset-right, 0px))) calc(14px + var(--safe-b, env(safe-area-inset-bottom, 0px))) calc(14px + var(--safe-l, env(safe-area-inset-left, 0px)));
        background: rgba(3, 7, 18, 0.74);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        box-sizing: border-box;
      }
      #v12-profiles-modal.hidden { display: none !important; }
      body:has(#v12-profiles-modal:not(.hidden)) #banner {
        opacity: 0 !important;
        pointer-events: none !important;
      }
      .v12-prof-dialog {
        width: min(860px, 100%);
        max-height: calc(100dvh - 28px - var(--safe-t, 0px) - var(--safe-b, 0px));
        display: flex;
        flex-direction: column;
        background: linear-gradient(165deg, rgba(7, 16, 36, 0.96), rgba(4, 10, 24, 0.98));
        border: 1px solid rgba(110, 231, 255, 0.42);
        border-top: 2px solid #6ee7ff;
        border-radius: 16px;
        box-shadow: 0 28px 72px rgba(0, 0, 0, 0.78), 0 0 36px rgba(110, 231, 255, 0.16);
        color: #ecf6ff;
        font-family: var(--font-ui, Fredoka, system-ui, -apple-system, sans-serif);
        overflow: hidden;
      }
      .v12-prof-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 18px 12px;
        border-bottom: 1px solid rgba(110, 231, 255, 0.18);
        background: rgba(8, 20, 44, 0.65);
        flex: none;
      }
      .v12-prof-eye {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #6ee7ff;
        margin-bottom: 2px;
      }
      .v12-prof-head h2 {
        margin: 0;
        font-size: 20px;
        line-height: 1.15;
        color: #ffffff;
      }
      .v12-prof-close {
        min-width: 44px;
        min-height: 44px;
        border-radius: 50%;
        border: 1px solid rgba(132, 198, 240, 0.36);
        background: rgba(12, 26, 52, 0.85);
        color: #e6f5ff;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        box-sizing: border-box;
      }
      .v12-prof-close:hover { border-color: #6ee7ff; color: #fff; background: rgba(24, 52, 96, 0.92); }
      .v12-modal-body {
        padding: 16px 18px 18px;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .v12-slot-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
      }
      @media (max-width: 780px) {
        .v12-slot-grid { grid-template-columns: 1fr; }
      }
      .v12-slot-card {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 13px;
        border-radius: 13px;
        background: rgba(10, 22, 46, 0.78);
        border: 1px solid rgba(110, 190, 245, 0.24);
        transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.15s ease;
      }
      .v12-slot-card.active {
        border-color: rgba(255, 209, 102, 0.78);
        background: linear-gradient(160deg, rgba(16, 36, 68, 0.92), rgba(10, 22, 44, 0.92));
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.44), 0 0 22px rgba(255, 209, 102, 0.18);
      }
      .v12-slot-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .v12-slot-tag {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #8cc9f0;
      }
      .v12-slot-badge {
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 9.5px;
        font-weight: 700;
        letter-spacing: 0.08em;
        padding: 3px 8px;
        border-radius: 999px;
        background: rgba(255, 209, 102, 0.18);
        border: 1px solid rgba(255, 209, 102, 0.65);
        color: #ffe399;
      }
      .v12-slot-badge.sandbox {
        background: rgba(110, 231, 255, 0.14);
        border-color: rgba(110, 231, 255, 0.45);
        color: #9beeff;
      }
      .v12-name-input {
        width: 100%;
        min-height: 44px;
        padding: 8px 11px;
        border-radius: 9px;
        border: 1px solid rgba(120, 195, 245, 0.34);
        background: rgba(4, 11, 24, 0.88);
        color: #ffffff;
        font: 600 14.5px/1.2 var(--font-ui, Fredoka, system-ui, sans-serif);
        box-sizing: border-box;
      }
      .v12-name-input:focus {
        outline: none;
        border-color: #6ee7ff;
        box-shadow: 0 0 0 2px rgba(110, 231, 255, 0.25);
      }
      .v12-rank-line {
        display: flex;
        align-items: center;
        gap: 7px;
        font-size: 13px;
        font-weight: 600;
        color: #e6f4ff;
      }
      .v12-rank-ico {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(110, 231, 255, 0.14);
        border: 1px solid currentColor;
        font-size: 12px;
        flex: none;
      }
      .v12-stats-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 7px;
      }
      .v12-stat-box {
        padding: 7px 9px;
        border-radius: 8px;
        background: rgba(5, 13, 28, 0.75);
        border: 1px solid rgba(110, 190, 240, 0.16);
      }
      .v12-stat-k {
        display: block;
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 9.5px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #8ab4d4;
      }
      .v12-stat-v {
        display: block;
        margin-top: 2px;
        font-size: 14px;
        font-weight: 700;
        color: #ffffff;
      }
      .v12-stat-v.gold { color: #ffd166; }
      .v12-slot-actions {
        display: flex;
        gap: 8px;
        margin-top: auto;
      }
      .v12-btn {
        min-height: 44px;
        min-width: 44px;
        padding: 8px 12px;
        border-radius: 10px;
        border: 1px solid rgba(110, 231, 255, 0.38);
        background: rgba(14, 34, 66, 0.85);
        color: #eaf7ff;
        font: 700 12.5px/1.15 var(--font-ui, Fredoka, system-ui, sans-serif);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        box-sizing: border-box;
        transition: filter 0.15s ease, border-color 0.15s ease, background 0.15s ease;
      }
      .v12-btn:hover { border-color: #6ee7ff; filter: brightness(1.1); }
      .v12-btn.primary {
        flex: 1 1 auto;
        background: linear-gradient(135deg, rgba(24, 128, 206, 0.94), rgba(28, 166, 174, 0.94));
        border-color: rgba(142, 240, 255, 0.84);
        color: #ffffff;
      }
      .v12-btn.active-btn {
        flex: 1 1 auto;
        background: rgba(255, 209, 102, 0.16);
        border-color: rgba(255, 209, 102, 0.65);
        color: #ffe399;
        cursor: default;
      }
      .v12-btn.danger {
        background: rgba(88, 24, 34, 0.72);
        border-color: rgba(255, 118, 134, 0.45);
        color: #ffc2ca;
      }
      .v12-btn.danger.confirm {
        background: rgba(186, 38, 54, 0.92);
        border-color: #ff94a2;
        color: #ffffff;
      }
      .v12-backup-box {
        padding: 13px 14px;
        border-radius: 13px;
        background: rgba(7, 17, 36, 0.84);
        border: 1px solid rgba(110, 210, 255, 0.24);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .v12-backup-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .v12-backup-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #e8f6ff;
      }
      .v12-backup-sub {
        font-size: 11.5px;
        color: #96bdd9;
        margin-top: 2px;
      }
      .v12-backup-btns {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .v12-code-area {
        width: 100%;
        min-height: 76px;
        padding: 9px 11px;
        border-radius: 9px;
        border: 1px solid rgba(110, 210, 255, 0.34);
        background: rgba(3, 8, 20, 0.92);
        color: #bcecff;
        font: 500 11.5px/1.35 var(--font-mono, ui-monospace, monospace);
        resize: vertical;
        box-sizing: border-box;
      }
      .v12-code-area.hidden { display: none !important; }
      .v12-import-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }
      .v12-import-actions.hidden { display: none !important; }
      .v12-status-msg {
        font-size: 12.5px;
        font-weight: 600;
        padding: 7px 11px;
        border-radius: 9px;
        background: rgba(36, 152, 118, 0.20);
        border: 1px solid rgba(90, 230, 168, 0.46);
        color: #aef7d6;
      }
      .v12-status-msg.err {
        background: rgba(168, 34, 48, 0.24);
        border-color: rgba(255, 118, 134, 0.56);
        color: #ffc8cf;
      }
      .v12-status-msg.hidden { display: none !important; }

      /* Title Settings injected row */
      .v12-settings-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }
      .v12-settings-row .v12-set-btn {
        flex: 1 1 180px;
        min-height: 44px;
        min-width: 44px;
        padding: 8px 12px;
        border-radius: 10px;
        border: 1px solid rgba(110, 231, 255, 0.42);
        background: rgba(10, 26, 54, 0.85);
        color: #e8f7ff;
        font: 700 12.5px/1.2 var(--font-ui, Fredoka, system-ui, sans-serif);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        box-sizing: border-box;
      }
      .v12-settings-row .v12-set-btn:hover {
        border-color: #ffd166;
        background: rgba(18, 42, 78, 0.94);
      }

      /* ================= Planetarium Guided Tour Cinema Bar ================= */
      body.v12-tour-active #ship-hud,
      body.v12-tour-active #eve-overview,
      body.v12-tour-active #btn-ov-open,
      body.v12-tour-active #mission-tracker,
      body.v12-tour-active #v7-target-chip,
      body.v12-tour-active #v7-caption-bar,
      body.v12-tour-active #v7-firstlight-pill,
      body.v12-tour-active #autopilot-hud,
      body.v12-tour-active #banner,
      body.v12-tour-active #space-trivia-pill,
      body.v12-tour-active #v7-trivia-pill,
      body.v12-tour-active #land-prompt,
      body.v12-tour-active #tactical-brackets,
      body.v12-tour-active #target-pip,
      body.v12-tour-active #hud-scale-lens-box,
      body.v12-tour-active #ot-chip,
      body.v12-tour-active #ot-reticle,
      body.v12-tour-active #space-touch-btns,
      body.v12-tour-active #btn-pad-toggle,
      body.v12-tour-active #vstick.resting,
      body.v12-tour-active #touch-dpad {
        opacity: 0 !important;
        pointer-events: none !important;
        visibility: hidden !important;
      }
      #v12-tour-bar {
        position: fixed;
        left: 50%;
        bottom: calc(16px + var(--safe-b, env(safe-area-inset-bottom, 0px)));
        transform: translateX(-50%);
        z-index: 44;
        width: min(760px, calc(100vw - 24px));
        border-radius: 18px;
        overflow: hidden;
        background: linear-gradient(180deg, rgba(6, 13, 28, 0.88), rgba(4, 9, 20, 0.94));
        border: 1px solid rgba(110, 231, 255, 0.40);
        box-shadow: 0 18px 50px rgba(0, 0, 0, 0.72), 0 0 28px rgba(110, 231, 255, 0.16);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        color: #f4f9ff;
        font-family: var(--font-ui, Fredoka, system-ui, -apple-system, sans-serif);
        box-sizing: border-box;
      }
      #v12-tour-bar.hidden { display: none !important; }
      .v12-tour-track {
        width: 100%;
        height: 3px;
        background: rgba(110, 210, 255, 0.16);
      }
      #v12-tour-prog {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #6ee7ff, #ffd166);
        transition: width 0.18s linear;
      }
      .v12-tour-inner {
        padding: 12px 16px 12px;
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .v12-tour-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .v12-tour-kicker {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-family: var(--font-mono, ui-monospace, monospace);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.10em;
        text-transform: uppercase;
        color: #ffd166;
      }
      .v12-tour-live-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #6ee7ff;
        box-shadow: 0 0 10px #6ee7ff;
        flex: none;
      }
      #v12-tour-bar.paused .v12-tour-live-dot {
        background: #ffd166;
        box-shadow: 0 0 8px #ffd166;
      }
      .v12-tour-pips {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .v12-tour-pip {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: rgba(170, 214, 245, 0.28);
        transition: width 0.22s ease, background 0.22s ease;
      }
      .v12-tour-pip.done { background: rgba(110, 231, 255, 0.65); }
      .v12-tour-pip.on {
        width: 22px;
        background: linear-gradient(90deg, #6ee7ff, #ffd166);
        box-shadow: 0 0 10px rgba(110, 231, 255, 0.72);
      }
      #v12-tour-sub {
        margin: 0;
        font-size: 15.5px;
        line-height: 1.42;
        font-weight: 500;
        color: #f4f9ff;
        text-shadow: 0 1px 4px rgba(0, 0, 0, 0.65);
      }
      .v12-tour-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
      }
      .v12-tour-hint {
        font-size: 11.5px;
        color: rgba(182, 216, 242, 0.78);
      }
      .v12-tour-controls {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .v12-tour-btn {
        min-height: 44px;
        min-width: 44px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid rgba(110, 231, 255, 0.38);
        background: rgba(14, 30, 58, 0.84);
        color: #eaf6ff;
        font: 700 13px/1 var(--font-ui, Fredoka, system-ui, sans-serif);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        box-sizing: border-box;
        white-space: nowrap;
        transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
      }
      .v12-tour-btn:hover {
        background: rgba(24, 54, 96, 0.94);
        border-color: #6ee7ff;
        color: #ffffff;
      }
      .v12-tour-btn.primary {
        border-color: rgba(255, 209, 102, 0.62);
        background: rgba(74, 52, 14, 0.78);
        color: #ffe7a8;
      }
      .v12-tour-btn.exit {
        border-color: rgba(255, 128, 144, 0.48);
        background: rgba(74, 20, 32, 0.72);
        color: #ffd0d7;
      }
      .v12-tour-btn.exit:hover {
        border-color: #ff94a4;
        background: rgba(124, 28, 44, 0.88);
        color: #ffffff;
      }
      @media (max-width: 640px) {
        .v12-tour-inner { padding: 10px 12px; gap: 7px; }
        #v12-tour-sub { font-size: 14px; }
        .v12-tour-hint { display: none; }
        .v12-tour-controls { width: 100%; justify-content: space-between; }
        .v12-tour-btn { flex: 1 1 auto; padding: 0 10px; font-size: 12.5px; }
      }
    `;
    document.head.appendChild(st);
  }

  // ==========================================================================
  // PART A: Multi-Explorer Save Profiles & JSON Backup (window.ExplorerProfiles)
  // ==========================================================================
  const ExplorerProfiles = (() => {
    let _meta = null;
    let _modalEl = null;
    let _open = false;
    let _confirmResetSlot = -1;
    let _confirmResetTimer = 0;
    let _importOpen = false;
    let _statusText = '';
    let _statusErr = false;
    let _lastCodeText = '';
    let _syncWired = false;

    function _slotKey(slotIdx) {
      return `${SLOT_KEY_PREFIX}${slotIdx}`;
    }

    function _validSlot(slotIdx) {
      const n = Math.floor(Number(slotIdx));
      return (n >= 0 && n < SLOT_COUNT) ? n : 0;
    }

    function _defaultMeta() {
      const now = Date.now();
      return {
        version: 12,
        activeSlot: 0,
        slots: DEFAULT_SLOT_META.map(m => ({ ...m, createdAt: now, updatedAt: now }))
      };
    }

    function _saveMeta() {
      if (!_meta) return;
      _storageSet(PROFILES_META_KEY, JSON.stringify(_meta));
    }

    function _readSlotRaw(slotIdx) {
      const raw = _storageGet(_slotKey(slotIdx));
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : null;
      } catch {
        return null;
      }
    }

    function _writeSlotData(slotIdx, saveObj) {
      const idx = _validSlot(slotIdx);
      const isSb = !!DEFAULT_SLOT_META[idx]?.sandbox;
      const normalized = _normalizeSave(saveObj, isSb);
      _storageSet(_slotKey(idx), JSON.stringify(normalized));
      if (_meta && _meta.slots[idx]) {
        _meta.slots[idx].updatedAt = Date.now();
        _saveMeta();
      }
      return normalized;
    }

    function _ensureInit() {
      if (_meta) return _meta;
      let loaded = null;
      try {
        const raw = _storageGet(PROFILES_META_KEY);
        if (raw) loaded = JSON.parse(raw);
      } catch {}

      const now = Date.now();
      const liveSave = _getLiveSave();

      if (!loaded || !Array.isArray(loaded.slots) || loaded.slots.length !== SLOT_COUNT) {
        _meta = _defaultMeta();
        // Seamless migration: Slot 0 inherits existing live SAVE / sso.save.v5 with 100% progress preserved!
        let seed0 = liveSave ? _cloneJSON(liveSave) : null;
        if (!seed0) {
          try {
            const rawLive = _storageGet(SAVE_KEY_LIVE);
            if (rawLive) seed0 = JSON.parse(rawLive);
          } catch {}
        }
        if (seed0 && typeof seed0.name === 'string' && seed0.name.trim()) {
          _meta.slots[0].label = seed0.name.trim().slice(0, 24);
        }
        _writeSlotData(0, seed0 || _makeFreshSave(false));
        if (!_readSlotRaw(1)) _writeSlotData(1, _makeFreshSave(false));
        if (!_readSlotRaw(2)) _writeSlotData(2, _makeFreshSave(true));
        _saveMeta();
      } else {
        _meta = {
          version: 12,
          activeSlot: _validSlot(loaded.activeSlot),
          slots: DEFAULT_SLOT_META.map((def, i) => {
            const prev = loaded.slots[i] || {};
            return {
              id: i,
              label: (typeof prev.label === 'string' && prev.label.trim()) ? prev.label.trim().slice(0, 24) : def.label,
              defaultLabel: def.defaultLabel,
              sandbox: !!def.sandbox,
              createdAt: Number(prev.createdAt) || now,
              updatedAt: Number(prev.updatedAt) || now
            };
          })
        };
        // Keep active slot synchronized with live SAVE on boot
        if (liveSave) {
          _storageSet(_slotKey(_meta.activeSlot), JSON.stringify(liveSave));
        } else if (!_readSlotRaw(_meta.activeSlot)) {
          _writeSlotData(_meta.activeSlot, _makeFreshSave(!!_meta.slots[_meta.activeSlot].sandbox));
        }
      }

      if (!_syncWired && typeof window !== 'undefined') {
        _syncWired = true;
        const sync = () => syncActiveSlot();
        window.addEventListener('pagehide', sync);
        document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });
        for (const ev of ['sso:xp-changed', 'sso:upgrade-changed', 'sso:feature-discovered', 'sso:currency-granted', 'sso:sandbox-currency']) {
          window.addEventListener(ev, sync);
        }
      }
      return _meta;
    }

    function syncActiveSlot() {
      _ensureInit();
      const live = _getLiveSave();
      if (!live) return false;
      const idx = _meta.activeSlot;
      _storageSet(_slotKey(idx), JSON.stringify(live));
      if (_meta.slots[idx]) {
        _meta.slots[idx].updatedAt = Date.now();
        _saveMeta();
      }
      return true;
    }

    function _applySaveInPlace(nextSaveObj) {
      const target = _getLiveSave();
      const isSb = !!_meta?.slots?.[_meta.activeSlot]?.sandbox;
      const norm = _normalizeSave(nextSaveObj, isSb);
      if (target) {
        for (const k of Object.keys(target)) {
          if (!(k in norm)) delete target[k];
        }
        Object.assign(target, norm);
      }
      _storageSet(SAVE_KEY_LIVE, JSON.stringify(target || norm));
      _storageSet(_slotKey(_meta.activeSlot), JSON.stringify(target || norm));
      if (typeof persistSaveNow === 'function') {
        try { persistSaveNow(); } catch {}
      }

      // Sync all live runtime systems smoothly without requiring a hard page reload
      try {
        const s = target || norm;
        if (typeof G !== 'undefined' && G) {
          if (s.diff && typeof DIFF_CONFIG !== 'undefined' && DIFF_CONFIG[s.diff]) G.diff = s.diff;
          if (s.speed) G.speedMode = s.speed;
        }
        if (typeof audio !== 'undefined' && audio) audio.setMuted?.(!!s.muted);
        if (typeof speech !== 'undefined' && speech) speech.muted = !!s.muted;
        if (typeof astronaut !== 'undefined' && astronaut) {
          astronaut.applyLook?.(s.look);
          astronaut.setClearVisor?.(!!s.clearVisor);
        }
        if (typeof ship !== 'undefined' && ship) ship.applyLook?.(s.look);
        if (typeof CockpitRide !== 'undefined' && CockpitRide?.rig) CockpitRide.rig.updateSuitColor?.(s.look);
        if (typeof world !== 'undefined' && world) world.setOrbitsEnabled?.(s.orbitsOn !== false);
        if (typeof constellationSky !== 'undefined' && constellationSky) constellationSky.setVisible?.(!!s.constellationsOn);
        if (typeof pointer !== 'undefined' && pointer && s.touchMode) pointer.setTouchMode?.(s.touchMode, { persist: false });
        if (typeof ComfortUI !== 'undefined' && ComfortUI) ComfortUI.applyReducedMotion?.();
        if (typeof Missions !== 'undefined') { Missions.ensure?.(); Missions.render?.(false); }
        if (typeof updateHomeStats === 'function') updateHomeStats();
        if (typeof updateHudReadouts === 'function') updateHudReadouts();
        if (typeof eveHud !== 'undefined' && eveHud) eveHud.renderOverview?.(true);
        if (typeof renderNavigators === 'function') renderNavigators();
        if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
          const detail = { slot: _meta.activeSlot, label: _meta.slots[_meta.activeSlot]?.label || '' };
          window.dispatchEvent(new CustomEvent('sso:profile-changed', { detail }));
          window.dispatchEvent(new CustomEvent('sso:xp-changed', { detail }));
          window.dispatchEvent(new CustomEvent('sso:upgrade-changed', { detail }));
          window.dispatchEvent(new CustomEvent('sso:discovery-fog-changed', { detail }));
        }
      } catch {}

      _syncSettingsButtonLabel();
      return norm;
    }

    function getSlotData(slotIdx) {
      _ensureInit();
      const idx = _validSlot(slotIdx);
      if (idx === _meta.activeSlot) {
        const live = _getLiveSave();
        if (live) return _normalizeSave(_cloneJSON(live), !!_meta.slots[idx]?.sandbox);
      }
      const raw = _readSlotRaw(idx);
      return _normalizeSave(raw || _makeFreshSave(!!_meta.slots[idx]?.sandbox), !!_meta.slots[idx]?.sandbox);
    }

    function listProfiles() {
      _ensureInit();
      const totalWorlds = (typeof WORLD_MISSIONS !== 'undefined' && Array.isArray(WORLD_MISSIONS)) ? WORLD_MISSIONS.length : 40;
      return _meta.slots.map((slotMeta, idx) => {
        const data = getSlotData(idx);
        const rank = _computeRankSummary(data);
        return {
          slot: idx,
          label: slotMeta.label,
          defaultLabel: slotMeta.defaultLabel,
          active: idx === _meta.activeSlot,
          isSandbox: !!slotMeta.sandbox,
          level: rank.level,
          rankName: rank.rankName,
          rankIcon: rank.rankIcon,
          rankColor: rank.rankColor,
          xp: rank.xp,
          crystals: Math.max(0, Math.round(Number(data.crystals) || 0)),
          worldsVisited: _countWorldsVisited(data),
          totalWorlds,
          updatedAt: slotMeta.updatedAt
        };
      });
    }

    function getActiveSlot() {
      _ensureInit();
      return _meta.activeSlot;
    }

    function switchProfile(slotIdx) {
      _ensureInit();
      const nextIdx = _validSlot(slotIdx);
      if (nextIdx === _meta.activeSlot) {
        return { ok: true, slot: nextIdx, label: _meta.slots[nextIdx].label, changed: false };
      }
      // Persist current live profile to outgoing slot before switching
      syncActiveSlot();
      const nextData = _readSlotRaw(nextIdx) || _makeFreshSave(!!_meta.slots[nextIdx].sandbox);
      _meta.activeSlot = nextIdx;
      _meta.slots[nextIdx].updatedAt = Date.now();
      _saveMeta();
      _applySaveInPlace(nextData);
      _confirmResetSlot = -1;
      _setStatus(`Switched to ${_meta.slots[nextIdx].label}!`, false);
      if (typeof audio !== 'undefined') audio?.tick?.();
      if (_open) _renderModal();
      return { ok: true, slot: nextIdx, label: _meta.slots[nextIdx].label, changed: true };
    }

    function renameProfile(slotIdx, newName) {
      _ensureInit();
      const idx = _validSlot(slotIdx);
      const cleaned = String(newName ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
      const finalLabel = cleaned || _meta.slots[idx].defaultLabel;
      _meta.slots[idx].label = finalLabel;
      _meta.slots[idx].updatedAt = Date.now();
      _saveMeta();
      const live = _getLiveSave();
      if (idx === _meta.activeSlot && live) {
        live.name = finalLabel;
        _storageSet(_slotKey(idx), JSON.stringify(live));
        if (typeof persistSave === 'function') persistSave();
        if (typeof updateHomeStats === 'function') updateHomeStats();
      } else {
        const d = getSlotData(idx);
        d.name = finalLabel;
        _writeSlotData(idx, d);
      }
      _syncSettingsButtonLabel();
      return finalLabel;
    }

    function resetSlot(slotIdx) {
      _ensureInit();
      const idx = _validSlot(slotIdx);
      const isSb = !!_meta.slots[idx].sandbox;
      const fresh = _makeFreshSave(isSb);
      _meta.slots[idx].label = _meta.slots[idx].defaultLabel;
      _meta.slots[idx].updatedAt = Date.now();
      _saveMeta();
      _writeSlotData(idx, fresh);
      if (idx === _meta.activeSlot) {
        _applySaveInPlace(fresh);
      }
      _confirmResetSlot = -1;
      _setStatus(`Reset ${_meta.slots[idx].label} to fresh start.`, false);
      if (typeof audio !== 'undefined') audio?.tick?.();
      if (_open) _renderModal();
      return { ok: true, slot: idx };
    }

    function exportSaveCode(slotIdx = null) {
      _ensureInit();
      const idx = slotIdx === null || slotIdx === undefined ? _meta.activeSlot : _validSlot(slotIdx);
      if (idx === _meta.activeSlot) syncActiveSlot();
      const data = getSlotData(idx);
      const envelope = {
        format: 'odyssey-save',
        version: 13,
        exportedAt: new Date().toISOString(),
        profileLabel: _meta.slots[idx].label,
        sandbox: !!_meta.slots[idx].sandbox,
        save: data
      };
      return CODE_PREFIX + _utf8ToBase64(JSON.stringify(envelope));
    }

    function _parseBackupInput(rawInput) {
      const trimmed = String(rawInput ?? '').trim();
      if (!trimmed) {
        return { ok: false, error: 'Paste a save code or JSON backup first.' };
      }
      let jsonStr = trimmed;
      const prefixMatch = ACCEPTED_CODE_PREFIX_RE.exec(trimmed);
      if (prefixMatch) {
        try {
          jsonStr = _base64ToUtf8(trimmed.slice(prefixMatch[0].length));
        } catch {
          return { ok: false, error: 'Invalid save code — could not decode Base64 backup.' };
        }
      } else if (!trimmed.startsWith('{')) {
        try {
          jsonStr = _base64ToUtf8(trimmed);
        } catch {
          return { ok: false, error: 'Invalid save code — expected Odyssey save code or JSON backup.' };
        }
      }
      let parsed = null;
      try {
        parsed = JSON.parse(jsonStr);
      } catch {
        return { ok: false, error: 'Malformed backup data — JSON syntax error.' };
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, error: 'Backup must be a valid Odyssey save object.' };
      }
      let savePayload = parsed;
      let importedLabel = '';
      if (ACCEPTED_ENVELOPE_FORMATS.has(parsed.format) && parsed.save && typeof parsed.save === 'object' && !Array.isArray(parsed.save)) {
        savePayload = parsed.save;
        if (typeof parsed.profileLabel === 'string') importedLabel = parsed.profileLabel.trim().slice(0, 24);
      } else {
        // Validate raw save JSON has at least one recognizable Odyssey save field
        const knownKeys = ['crystals', 'worldStamps', 'scannedLandmarks', 'upgrades', 'xp', 'rankLevel', 'look', 'diff', 'photos', 'discoveredSigs'];
        const matches = knownKeys.some(k => Object.prototype.hasOwnProperty.call(savePayload, k));
        if (!matches) {
          return { ok: false, error: 'Unrecognized backup format — missing Odyssey save fields.' };
        }
      }
      return { ok: true, save: savePayload, label: importedLabel };
    }

    function importSaveCode(codeStr, slotIdx = null) {
      _ensureInit();
      const idx = slotIdx === null || slotIdx === undefined ? _meta.activeSlot : _validSlot(slotIdx);
      const parsed = _parseBackupInput(codeStr);
      if (!parsed.ok) {
        _setStatus(parsed.error, true);
        if (_open) _renderModal();
        return { ok: false, error: parsed.error };
      }
      const isSb = !!_meta.slots[idx].sandbox;
      const normalized = _writeSlotData(idx, parsed.save);
      if (parsed.label) {
        _meta.slots[idx].label = parsed.label;
        _saveMeta();
      }
      if (idx === _meta.activeSlot) {
        _applySaveInPlace(normalized);
      }
      _importOpen = false;
      _setStatus(`Imported backup into ${_meta.slots[idx].label} (${normalized.crystals} ◆)!`, false);
      if (typeof audio !== 'undefined') audio?.crystal?.(true);
      if (_open) _renderModal();
      return { ok: true, slot: idx, summary: listProfiles()[idx] };
    }

    function _setStatus(msg, isErr) {
      _statusText = String(msg || '');
      _statusErr = !!isErr;
    }

    async function _copyActiveCode() {
      const code = exportSaveCode(_meta.activeSlot);
      _lastCodeText = code;
      let copied = false;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(code);
          copied = true;
        }
      } catch {}
      if (!copied && typeof document !== 'undefined') {
        try {
          const ta = document.createElement('textarea');
          ta.value = code;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
          document.body.appendChild(ta);
          ta.select();
          copied = !!document.execCommand?.('copy');
          ta.remove();
        } catch {}
      }
      _importOpen = false;
      _setStatus(
        copied
          ? `Save code copied to clipboard for ${_meta.slots[_meta.activeSlot].label}!`
          : `Save code ready below — select & copy to back up ${_meta.slots[_meta.activeSlot].label}.`,
        false
      );
      if (typeof audio !== 'undefined') audio?.tick?.();
      _renderModal();
    }

    function _ensureModal() {
      if (typeof document === 'undefined' || !document.body) return null;
      _ensureStyles();
      if (_modalEl && _modalEl.isConnected) return _modalEl;
      const el = document.createElement('div');
      el.id = 'v12-profiles-modal';
      el.className = 'hidden';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-labelledby', 'v12-prof-title');
      el.addEventListener('pointerdown', e => e.stopPropagation());
      el.addEventListener('click', e => {
        e.stopPropagation();
        if (e.target === el) close();
      });
      document.body.appendChild(el);
      _modalEl = el;
      return el;
    }

    function _renderModal() {
      const el = _ensureModal();
      if (!el) return;
      const profiles = listProfiles();
      const activeProf = profiles[_meta.activeSlot] || profiles[0];

      const cardsHtml = profiles.map(p => {
        const confirming = _confirmResetSlot === p.slot;
        const badgeHtml = p.active
          ? `<span class="v12-slot-badge">● ACTIVE</span>`
          : (p.isSandbox ? `<span class="v12-slot-badge sandbox">SANDBOX</span>` : '');
        return `
          <div class="v12-slot-card ${p.active ? 'active' : ''}" data-slot="${p.slot}">
            <div class="v12-slot-top">
              <span class="v12-slot-tag">SLOT ${p.slot + 1}${p.isSandbox ? ' · CLASSROOM' : ''}</span>
              ${badgeHtml}
            </div>
            <input type="text" class="v12-name-input" data-rename-slot="${p.slot}" maxlength="24"
              value="${_esc(p.label)}" aria-label="Rename Slot ${p.slot + 1}" placeholder="${_esc(p.defaultLabel)}" />
            <div class="v12-rank-line">
              <span class="v12-rank-ico" style="color:${_esc(p.rankColor)}" aria-hidden="true">${_esc(p.rankIcon)}</span>
              <span>Lv ${p.level} · ${_esc(p.rankName)}</span>
            </div>
            <div class="v12-stats-row">
              <div class="v12-stat-box">
                <span class="v12-stat-k">Crystals</span>
                <span class="v12-stat-v gold">${p.crystals.toLocaleString()} ◆</span>
              </div>
              <div class="v12-stat-box">
                <span class="v12-stat-k">Worlds Visited</span>
                <span class="v12-stat-v">${p.worldsVisited} / ${p.totalWorlds}</span>
              </div>
            </div>
            <div class="v12-slot-actions">
              ${p.active
                ? `<button type="button" class="v12-btn active-btn" disabled>✓ Active Profile</button>`
                : `<button type="button" class="v12-btn primary" data-switch-slot="${p.slot}">Switch Profile</button>`
              }
              <button type="button" class="v12-btn danger ${confirming ? 'confirm' : ''}" data-reset-slot="${p.slot}">
                ${confirming ? 'Confirm Reset?' : 'Reset Slot'}
              </button>
            </div>
          </div>
        `;
      }).join('');

      const showCodeArea = _importOpen || !!_lastCodeText;
      const codePlaceholder = _importOpen
        ? 'Paste an Odyssey save code or JSON backup here...'
        : 'Generated save code appears here';

      el.innerHTML = `
        <div class="v12-prof-dialog">
          <div class="v12-prof-head">
            <div>
              <div class="v12-prof-eye">MULTI-EXPLORER SAVE SLOTS &amp; JSON BACKUP</div>
              <h2 id="v12-prof-title">Explorer Profiles</h2>
            </div>
            <button type="button" class="v12-prof-close" id="v12-prof-close" aria-label="Close Explorer Profiles">✕</button>
          </div>
          <div class="v12-modal-body">
            <div class="v12-slot-grid">${cardsHtml}</div>
            <div class="v12-backup-box">
              <div class="v12-backup-row">
                <div>
                  <div class="v12-backup-title">Backup &amp; Transfer — Active: ${_esc(activeProf.label)}</div>
                  <div class="v12-backup-sub">Copy a portable Base64/JSON save code to share progress between devices or restore a backup.</div>
                </div>
                <div class="v12-backup-btns">
                  <button type="button" class="v12-btn primary" id="v12-btn-copy-code">📋 Copy Save Code</button>
                  <button type="button" class="v12-btn" id="v12-btn-toggle-import">📥 Import Save Code</button>
                </div>
              </div>
              <textarea id="v12-code-area" class="v12-code-area ${showCodeArea ? '' : 'hidden'}"
                spellcheck="false" autocomplete="off"
                placeholder="${_esc(codePlaceholder)}">${_esc(_importOpen ? '' : _lastCodeText)}</textarea>
              <div class="v12-import-actions ${_importOpen ? '' : 'hidden'}" id="v12-import-actions">
                <button type="button" class="v12-btn primary" id="v12-btn-apply-import">✓ Restore into ${_esc(activeProf.label)}</button>
                <button type="button" class="v12-btn" id="v12-btn-cancel-import">Cancel</button>
              </div>
              <div id="v12-prof-status" class="v12-status-msg ${_statusText ? '' : 'hidden'} ${_statusErr ? 'err' : ''}" role="status" aria-live="polite">${_esc(_statusText)}</div>
            </div>
          </div>
        </div>
      `;

      el.querySelector('#v12-prof-close')?.addEventListener('click', e => {
        e.stopPropagation();
        close();
      });
      el.querySelectorAll('[data-switch-slot]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          switchProfile(Number(btn.dataset.switchSlot));
        });
      });
      el.querySelectorAll('[data-reset-slot]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const idx = Number(btn.dataset.resetSlot);
          if (_confirmResetSlot === idx) {
            clearTimeout(_confirmResetTimer);
            resetSlot(idx);
          } else {
            _confirmResetSlot = idx;
            clearTimeout(_confirmResetTimer);
            _confirmResetTimer = setTimeout(() => {
              _confirmResetSlot = -1;
              if (_open) _renderModal();
            }, 4200);
            _renderModal();
          }
        });
      });
      el.querySelectorAll('[data-rename-slot]').forEach(inp => {
        const commit = () => {
          const idx = Number(inp.dataset.renameSlot);
          const next = renameProfile(idx, inp.value);
          inp.value = next;
          const titleEl = el.querySelector('.v12-backup-title');
          if (titleEl && idx === _meta.activeSlot) {
            titleEl.textContent = `Backup & Transfer — Active: ${next}`;
          }
        };
        inp.addEventListener('change', commit);
        inp.addEventListener('blur', commit);
        inp.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
        });
      });
      el.querySelector('#v12-btn-copy-code')?.addEventListener('click', e => {
        e.stopPropagation();
        _copyActiveCode();
      });
      el.querySelector('#v12-btn-toggle-import')?.addEventListener('click', e => {
        e.stopPropagation();
        _importOpen = !_importOpen;
        _lastCodeText = '';
        _setStatus('', false);
        _renderModal();
        if (_importOpen) el.querySelector('#v12-code-area')?.focus();
      });
      el.querySelector('#v12-btn-cancel-import')?.addEventListener('click', e => {
        e.stopPropagation();
        _importOpen = false;
        _setStatus('', false);
        _renderModal();
      });
      el.querySelector('#v12-btn-apply-import')?.addEventListener('click', e => {
        e.stopPropagation();
        const val = el.querySelector('#v12-code-area')?.value || '';
        importSaveCode(val, _meta.activeSlot);
      });
    }

    function open() {
      _ensureInit();
      syncActiveSlot();
      window.HUDFocus?.closeModesMenu?.();
      window.HUDFocus?.closeKeyLegend?.();
      _open = true;
      _confirmResetSlot = -1;
      _importOpen = false;
      _lastCodeText = '';
      _setStatus('', false);
      const el = _ensureModal();
      if (!el) return false;
      _renderModal();
      el.classList.remove('hidden');
      window.ModalStack?.push?.('v12-explorer-profiles', close);
      if (typeof audio !== 'undefined') audio?.tick?.();
      return true;
    }

    function close() {
      if (!_open && (!_modalEl || _modalEl.classList.contains('hidden'))) return false;
      _open = false;
      _confirmResetSlot = -1;
      clearTimeout(_confirmResetTimer);
      if (_modalEl) _modalEl.classList.add('hidden');
      window.ModalStack?.remove?.('v12-explorer-profiles');
      return true;
    }

    function toggle() {
      return _open ? close() : open();
    }

    return {
      get isOpen() { return _open; },
      SLOT_COUNT,
      init: _ensureInit,
      open,
      close,
      toggle,
      getActiveSlot,
      getSlotData,
      listProfiles,
      switchProfile,
      switchSlot: switchProfile,
      renameProfile,
      resetSlot,
      exportSaveCode,
      importSaveCode,
      syncActiveSlot
    };
  })();

  // ==========================================================================
  // PART B: Hands-Free Planetarium Guided Tour (window.PlanetariumTour)
  // ==========================================================================
  const PlanetariumTour = (() => {
    const STOPS = [
      {
        bodyId: 'sun',
        title: 'Sun Corona',
        kicker: 'G-TYPE STAR · 0 AU',
        camEl: 0.17,
        camDistMul: 1.08,
        dwellSec: 12.5,
        narration: 'The Sun holds 99.86% of all mass in our Solar System — over one million Earths could fit inside it!',
        subtitle: 'The Sun holds 99.86% of all mass in our Solar System — over one million Earths could fit inside its blazing corona.'
      },
      {
        bodyId: 'earth',
        title: 'Earth · Blue Marble',
        kicker: 'OCEAN WORLD · 1.00 AU',
        camEl: 0.21,
        camDistMul: 1.05,
        dwellSec: 12.5,
        narration: 'Earth is the only known world with liquid surface oceans, plate tectonics, and a protective magnetic shield creating glowing auroras!',
        subtitle: 'Earth is the only known world with liquid surface oceans, plate tectonics, and a protective magnetic shield painting glowing auroras.'
      },
      {
        bodyId: 'moon',
        title: 'The Moon',
        kicker: 'EARTH SATELLITE · 384,400 KM',
        camEl: 0.19,
        camDistMul: 1.04,
        dwellSec: 12.0,
        narration: 'The Moon has 1/6th of Earth’s gravity, so astronauts bounce six times higher! The same side always faces Earth.',
        subtitle: 'The Moon has one-sixth of Earth’s gravity, so astronauts bounce six times higher — and the same cratered hemisphere always faces Earth.'
      },
      {
        bodyId: 'mars',
        title: 'Mars · Valles Marineris',
        kicker: 'THE RED PLANET · 1.52 AU',
        camEl: 0.18,
        camDistMul: 1.05,
        dwellSec: 13.0,
        narration: 'Valles Marineris is a colossal tectonic canyon system 4,000 km long — wide enough to stretch across the entire United States!',
        subtitle: 'Valles Marineris slashes across Mars for 4,000 kilometers — a colossal tectonic canyon system wide enough to span the entire United States.'
      },
      {
        bodyId: 'jupiter',
        title: 'Jupiter · Great Red Spot',
        kicker: 'GAS GIANT · 5.20 AU',
        camEl: 0.19,
        camDistMul: 1.12,
        dwellSec: 12.5,
        narration: 'Jupiter is the largest planet and spins the fastest — a full day lasts under 10 hours! Its Great Red Spot is a storm wider than Earth.',
        subtitle: 'Jupiter is the largest planet and spins the fastest — a full day lasts under 10 hours, and its Great Red Spot is a storm wider than Earth.'
      },
      {
        bodyId: 'saturn',
        title: 'Saturn’s Rings',
        kicker: 'RINGED GIANT · 9.58 AU',
        camEl: 0.34,
        camDistMul: 1.15,
        dwellSec: 13.0,
        narration: 'Saturn’s dazzling rings stretch over 280,000 km wide yet are thinner than a football field in most places!',
        subtitle: 'Saturn’s dazzling icy rings stretch over 280,000 kilometers wide — yet in most places they are thinner than a football field.'
      },
      {
        bodyId: 'enceladus',
        title: 'Enceladus · Ice Plumes',
        kicker: 'CRYO-GEYSER MOON · SATURN SYSTEM',
        camEl: 0.14,
        camDistMul: 1.02,
        dwellSec: 13.5,
        narration: 'Bright snowy Enceladus reflects nearly 100% of sunlight and erupts towering salty water geysers from its warm underground ocean, feeding Saturn’s outer E Ring!',
        subtitle: 'Bright snowy Enceladus reflects nearly 100% of sunlight and erupts towering water-ice plumes from its warm hidden ocean, feeding Saturn’s E Ring.'
      },
      {
        bodyId: 'pluto',
        title: 'Pluto’s Heart',
        kicker: 'KUIPER BELT · 39.5 AU',
        camEl: 0.22,
        camDistMul: 1.05,
        dwellSec: 13.0,
        narration: 'Pluto wears a giant bright heart-shaped glacier of frozen nitrogen called Tombaugh Regio, and dances with its huge moon Charon!',
        subtitle: 'At the frosty edge of the Kuiper Belt, Pluto wears a bright heart-shaped glacier of frozen nitrogen called Tombaugh Regio and dances with its giant moon Charon.'
      }
    ];

    const FLIGHT_EXIT_KEYS = new Set([
      'w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift'
    ]);

    let _active = false;
    let _paused = false;
    let _stopIdx = 0;
    let _resumeIdx = 0;
    let _dwellT = 0;
    let _narrationDone = false;
    let _narrationTimer = 0;
    let _rafId = 0;
    let _lastFrameMs = 0;
    let _barEl = null;
    let _prevCamMode = null;
    let _inputBound = false;
    let _ignoreInputUntil = 0;

    function _ensureBar() {
      if (typeof document === 'undefined' || !document.body) return null;
      _ensureStyles();
      if (_barEl && _barEl.isConnected) return _barEl;
      const el = document.createElement('div');
      el.id = 'v12-tour-bar';
      el.className = 'hidden';
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', 'Planetarium Guided Tour Controls');
      el.innerHTML = `
        <div class="v12-tour-track"><div id="v12-tour-prog"></div></div>
        <div class="v12-tour-inner">
          <div class="v12-tour-top">
            <div class="v12-tour-kicker"><span class="v12-tour-live-dot"></span><span id="v12-tour-kicker-txt">PLANETARIUM TOUR</span></div>
            <div class="v12-tour-pips" id="v12-tour-pips" aria-hidden="true"></div>
          </div>
          <p id="v12-tour-sub"></p>
          <div class="v12-tour-foot">
            <span class="v12-tour-hint">Drag sky to look · WASD / Stick / Esc to fly manually</span>
            <div class="v12-tour-controls">
              <button type="button" class="v12-tour-btn" id="v12-tour-prev" aria-label="Previous stop">‹ Prev</button>
              <button type="button" class="v12-tour-btn primary" id="v12-tour-pause" aria-label="Pause tour">⏸ Pause</button>
              <button type="button" class="v12-tour-btn" id="v12-tour-next" aria-label="Next stop">Next ›</button>
              <button type="button" class="v12-tour-btn exit" id="v12-tour-exit" aria-label="Exit Planetarium Tour">✕ Exit Tour</button>
            </div>
          </div>
        </div>
      `;
      el.addEventListener('pointerdown', e => e.stopPropagation());
      el.addEventListener('click', e => e.stopPropagation());
      el.querySelector('#v12-tour-prev')?.addEventListener('click', e => { e.stopPropagation(); prevStop(); });
      el.querySelector('#v12-tour-pause')?.addEventListener('click', e => { e.stopPropagation(); togglePause(); });
      el.querySelector('#v12-tour-next')?.addEventListener('click', e => { e.stopPropagation(); nextStop(); });
      el.querySelector('#v12-tour-exit')?.addEventListener('click', e => { e.stopPropagation(); stop({ reason: 'button' }); });
      document.body.appendChild(el);
      _barEl = el;
      return el;
    }

    function _renderBar() {
      const el = _ensureBar();
      if (!el) return;
      const stopObj = STOPS[_stopIdx] || STOPS[0];
      el.classList.toggle('paused', _paused);
      const kickerEl = el.querySelector('#v12-tour-kicker-txt');
      if (kickerEl) {
        const stateTag = _paused ? ' · PAUSED' : '';
        kickerEl.textContent = `STOP ${_stopIdx + 1} / ${STOPS.length} · ${stopObj.title.toUpperCase()} · ${stopObj.kicker}${stateTag}`;
      }
      const subEl = el.querySelector('#v12-tour-sub');
      if (subEl && subEl.textContent !== stopObj.subtitle) {
        subEl.textContent = stopObj.subtitle;
      }
      const pauseBtn = el.querySelector('#v12-tour-pause');
      if (pauseBtn) {
        pauseBtn.textContent = _paused ? '▶ Resume' : '⏸ Pause';
        pauseBtn.setAttribute('aria-label', _paused ? 'Resume tour' : 'Pause tour');
      }
      const pipsEl = el.querySelector('#v12-tour-pips');
      if (pipsEl) {
        pipsEl.innerHTML = STOPS.map((_, i) =>
          `<span class="v12-tour-pip ${i === _stopIdx ? 'on' : i < _stopIdx ? 'done' : ''}"></span>`
        ).join('');
      }
      const progEl = el.querySelector('#v12-tour-prog');
      if (progEl) {
        const pct = _clamp((_dwellT / Math.max(1, stopObj.dwellSec || 12)) * 100, 0, 100);
        progEl.style.width = `${pct.toFixed(1)}%`;
      }
    }

    function _bindManualInterrupt() {
      if (_inputBound || typeof window === 'undefined') return;
      _inputBound = true;
      window.addEventListener('keydown', e => {
        if (!_active) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        if (t && (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t.isContentEditable)) return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (k === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          stop({ reason: 'escape' });
          return;
        }
        if (k === ' ' && !e.repeat) {
          e.preventDefault();
          e.stopPropagation();
          togglePause();
          return;
        }
        if (FLIGHT_EXIT_KEYS.has(k) && performance.now() >= _ignoreInputUntil) {
          stop({ reason: 'manual' });
        }
      }, true);
    }

    function _frameAndLockStop(stopObj) {
      const g = (typeof G !== 'undefined' && G) || window.__cosmicGame?.G || null;
      const w = (typeof world !== 'undefined' && world) || window.__cosmicGame?.world || null;
      const ot = (typeof window !== 'undefined' && window.ObjectTracker) || null;
      const op = (typeof orbitPilot !== 'undefined' && orbitPilot) || window.__cosmicGame?.orbitPilot || null;
      const wd = (typeof warpDrive !== 'undefined' && warpDrive) || window.__cosmicGame?.warpDrive || null;

      if (wd?.active) wd.cancel?.();
      if (ot?.active) ot.release?.({ reason: 'tour-next', silent: true });

      // Smoothly bring the spacecraft into sunlit orbital arrival pose at this world
      if (typeof warpToWorld === 'function') {
        warpToWorld(stopObj.bodyId, false);
      } else if (g && w && typeof computeArrivalPose === 'function') {
        const arr = computeArrivalPose(w, typeof signatures !== 'undefined' ? signatures : null, { kind: 'world', id: stopObj.bodyId });
        if (arr?.pos) g.pos.copy(arr.pos);
      }

      // Hand over smoothly to ObjectTracker's silky pseudogravity orbit so ship glides around the world!
      if (op?.active) op.stop?.();
      if (ot && typeof ot.lockAndTrack === 'function') {
        ot.lockAndTrack({ kind: 'world', id: stopObj.bodyId }, { allowWarp: false, showBanner: () => {} });
      } else if (op && g && w && typeof op.engage === 'function') {
        op.engage({ kind: 'world', id: stopObj.bodyId }, g.pos, w, typeof signatures !== 'undefined' ? signatures : null);
      }

      // Bespoke cinema framing per iconic world (e.g. elevated ring view over Saturn!)
      const rec = w?.bodies?.get?.(stopObj.bodyId);
      const center = rec?.worldPos || (typeof w?.getBodyWorldPos === 'function' ? w.getBodyWorldPos(stopObj.bodyId) : null);
      if (center && typeof frameSpaceCameraOn === 'function') {
        const baseDist = typeof camDistFor === 'function' ? camDistFor({ kind: 'world', id: stopObj.bodyId }) : 6.2;
        frameSpaceCameraOn(center, baseDist * (stopObj.camDistMul || 1.05), stopObj.camEl ?? 0.22);
      }
      if (g) {
        g.camFollowSoft = true;
        g.camIdleT = 99;
      }
      if (typeof hideBanner === 'function') hideBanner();
      if (typeof show === 'function') show('autopilot-hud', false);
    }

    function _triggerNarration(stopObj, expectedIdx) {
      clearTimeout(_narrationTimer);
      _narrationDone = false;
      const sp = (typeof speech !== 'undefined' && speech) || window.__cosmicGame?.speech || null;
      if (!sp || typeof sp.say !== 'function') {
        _narrationDone = true;
        return;
      }
      _narrationTimer = setTimeout(() => {
        if (!_active || _stopIdx !== expectedIdx) return;
        try {
          sp.say(stopObj.narration, {
            rate: 0.93,
            pitch: 1.05,
            interrupt: true,
            onend: () => {
              if (_active && _stopIdx === expectedIdx) _narrationDone = true;
            }
          });
          // Clear floating ComfortUI caption bar so cinema subtitle bar stays the sole clean subtitle
          window.ComfortUI?.clearCaption?.(true);
        } catch {
          _narrationDone = true;
        }
      }, 420);
    }

    function _tick(nowMs) {
      if (!_active) { _rafId = 0; return; }
      _rafId = requestAnimationFrame(_tick);

      const dt = _clamp(((nowMs - (_lastFrameMs || nowMs)) * 0.001) || 0.016, 0.001, 0.1);
      _lastFrameMs = nowMs;

      const g = (typeof G !== 'undefined' && G) || window.__cosmicGame?.G || null;
      if (g && (g.state !== 'run' || g.phase !== 'roam')) {
        stop({ silent: true, releaseTracker: false });
        return;
      }

      // Gentle manual joystick / D-pad / gamepad movement interruption (sky drag stays allowed!)
      const ptr = (typeof pointer !== 'undefined' && pointer) || window.__cosmicGame?.pointer || null;
      if (nowMs >= _ignoreInputUntil && ptr) {
        const mv = ptr.move;
        const stickEngaged = !!ptr.stickActive || (mv && mv.mag > 0.18);
        const gpMove = ptr.gamepad?.connected && (Math.hypot(ptr.gamepad.moveX || 0, ptr.gamepad.moveY || 0) > 0.25);
        if (stickEngaged || gpMove) {
          stop({ reason: 'manual' });
          return;
        }
      }

      // Keep subtle living-room slow camera drift around the framed world when active & unpaused
      if (!_paused && g && !(ptr && ptr.dragging)) {
        g.camAz = (g.camAz || 0) + 0.085 * dt;
      }

      const stopObj = STOPS[_stopIdx] || STOPS[0];
      const dwellDur = stopObj.dwellSec || 12.5;
      if (!_paused) {
        _dwellT += dt;
        const progEl = _barEl?.querySelector('#v12-tour-prog');
        if (progEl) {
          progEl.style.width = `${_clamp((_dwellT / dwellDur) * 100, 0, 100).toFixed(1)}%`;
        }
        // Wait for minimum dwell + narration completion (capped at dwellDur + 6s if speech hangs)
        const readyToAdvance = (_dwellT >= dwellDur && _narrationDone) || (_dwellT >= dwellDur + 6.0);
        if (readyToAdvance) {
          goStop((_stopIdx + 1) % STOPS.length);
        }
      }
    }

    function goStop(idx) {
      const n = STOPS.length;
      _stopIdx = ((Math.floor(Number(idx) || 0) % n) + n) % n;
      _resumeIdx = _stopIdx;
      _dwellT = 0;
      _narrationDone = false;
      clearTimeout(_narrationTimer);

      const sp = (typeof speech !== 'undefined' && speech) || window.__cosmicGame?.speech || null;
      sp?.stop?.();

      const stopObj = STOPS[_stopIdx];
      _frameAndLockStop(stopObj);
      _renderBar();
      _triggerNarration(stopObj, _stopIdx);
      return stopObj;
    }

    function start(startIdx = null) {
      _ensureStyles();
      _bindManualInterrupt();
      ExplorerProfiles.close();
      window.HUDFocus?.closeModesMenu?.();
      window.HUDFocus?.closeKeyLegend?.();

      const g = (typeof G !== 'undefined' && G) || window.__cosmicGame?.G || null;
      if (g && g.state !== 'run' && typeof startVoyage === 'function') {
        startVoyage(g.diff || 'medium');
      }
      // Cleanly disengage any competing experience modes
      try {
        if (typeof CockpitRide !== 'undefined' && CockpitRide?.active) CockpitRide.stop?.(true);
        if (typeof launchSim !== 'undefined') {
          if (launchSim.active) launchSim.exit?.(true);
          if (launchSim.pickerOpen) launchSim.closePicker?.();
        }
        if (typeof galaxyExplorer !== 'undefined' && galaxyExplorer?.active) galaxyExplorer.exit?.(true);
        if (typeof StargazeMode !== 'undefined' && StargazeMode?.active) StargazeMode.exit?.();
        if (typeof SeamlessCosmicZoom !== 'undefined' && SeamlessCosmicZoom?.active) SeamlessCosmicZoom.close?.();
        if (typeof PhotoStudio !== 'undefined' && PhotoStudio?.active) PhotoStudio.close?.();
        if (g?.starChartOpen && typeof toggleStarChart === 'function') toggleStarChart(false);
        if (g?.phase === 'surface' && typeof leaveSurfaceToSpace === 'function') leaveSurfaceToSpace(true);
        if (g && g.phase !== 'roam') { g.phase = 'roam'; g.phaseT = 0; }
      } catch {}

      // Ensure crisp external cinema camera (exit bridge canopy if active)
      if (typeof V5Flight !== 'undefined' && V5Flight?.camMode === 'cockpit') {
        _prevCamMode = 'cockpit';
        V5Flight.setCamMode?.('chase', false);
      } else {
        _prevCamMode = null;
      }

      if (typeof eveHud !== 'undefined' && eveHud) eveHud.setCollapsed?.(true, false);

      _active = true;
      _paused = false;
      _ignoreInputUntil = (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 450;
      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.add('v12-tour-active');
      }

      const bar = _ensureBar();
      if (bar) bar.classList.remove('hidden');

      window.ModalStack?.push?.('v12-planetarium-tour', () => stop({ reason: 'escape' }));
      if (typeof audio !== 'undefined') {
        audio.unlock?.();
        audio.startMusic?.();
      }

      const idxToStart = (startIdx !== null && startIdx !== undefined) ? startIdx : _resumeIdx;
      goStop(idxToStart);

      cancelAnimationFrame(_rafId);
      _lastFrameMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      _rafId = requestAnimationFrame(_tick);
      if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sso:planetarium-tour', { detail: { active: true, stopIdx: _stopIdx } }));
      }
      return true;
    }

    function stop(opts = {}) {
      const wasActive = _active;
      _active = false;
      _paused = false;
      _dwellT = 0;
      _narrationDone = false;
      clearTimeout(_narrationTimer);
      _narrationTimer = 0;
      if (_rafId) {
        cancelAnimationFrame(_rafId);
        _rafId = 0;
      }

      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.remove('v12-tour-active');
      }
      if (_barEl) {
        _barEl.classList.add('hidden');
        _barEl.classList.remove('paused');
      }
      window.ModalStack?.remove?.('v12-planetarium-tour');

      if (!wasActive) return false;

      const sp = (typeof speech !== 'undefined' && speech) || window.__cosmicGame?.speech || null;
      sp?.stop?.();
      window.ComfortUI?.clearCaption?.(true);

      if (opts.releaseTracker !== false) {
        const ot = typeof window !== 'undefined' ? window.ObjectTracker : null;
        if (ot?.active) ot.release?.({ reason: 'tour-exit', silent: true });
        if (typeof orbitPilot !== 'undefined' && orbitPilot?.active) orbitPilot.stop?.();
      }

      if (_prevCamMode && typeof V5Flight !== 'undefined' && V5Flight?.setCamMode) {
        const restore = _prevCamMode;
        _prevCamMode = null;
        V5Flight.setCamMode(restore, false);
      }

      if (typeof updateControlVisibility === 'function') {
        try { updateControlVisibility(); } catch {}
      }

      if (!opts.silent) {
        if (typeof audio !== 'undefined') audio?.tick?.();
        if (typeof showBanner === 'function') {
          const msg = opts.reason === 'manual'
            ? '<b>Planetarium Tour paused</b> · Manual flight active (open Modes to resume)'
            : '<b>Planetarium Tour ended</b> · Manual flight active';
          showBanner(msg, 2.6);
        }
      }

      if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sso:planetarium-tour', { detail: { active: false, reason: opts.reason || 'stop' } }));
      }
      return true;
    }

    function toggle() {
      return _active ? stop({ reason: 'toggle' }) : start();
    }

    function nextStop() {
      if (!_active) return start(0);
      if (typeof audio !== 'undefined') audio?.tick?.();
      return goStop(_stopIdx + 1);
    }

    function prevStop() {
      if (!_active) return start(0);
      if (typeof audio !== 'undefined') audio?.tick?.();
      return goStop(_stopIdx - 1);
    }

    function pause() {
      if (!_active || _paused) return false;
      _paused = true;
      _renderBar();
      if (typeof audio !== 'undefined') audio?.tick?.();
      return true;
    }

    function resume() {
      if (!_active || !_paused) return false;
      _paused = false;
      _renderBar();
      if (typeof audio !== 'undefined') audio?.tick?.();
      return true;
    }

    function togglePause() {
      return _paused ? resume() : pause();
    }

    function getStatus() {
      const s = STOPS[_stopIdx] || STOPS[0];
      return {
        active: _active,
        paused: _paused,
        stopIdx: _stopIdx,
        stopNum: _stopIdx + 1,
        total: STOPS.length,
        bodyId: s.bodyId,
        title: s.title,
        subtitle: s.subtitle,
        dwellT: _dwellT,
        dwellSec: s.dwellSec
      };
    }

    return {
      STOPS,
      get active() { return _active; },
      get paused() { return _paused; },
      get stopIdx() { return _stopIdx; },
      start,
      stop,
      toggle,
      nextStop,
      prevStop,
      pause,
      resume,
      togglePause,
      goStop,
      getStatus
    };
  })();

  // ==========================================================================
  // Clean Zero-Clutter Entry Points: Quick Modes Menu & Title Settings ONLY
  // (0 new persistent HUD buttons on space or surface screens!)
  // ==========================================================================
  function _syncSettingsButtonLabel() {
    if (typeof document === 'undefined') return;
    const btn = document.getElementById('btn-v12-title-profiles');
    if (!btn) return;
    const list = ExplorerProfiles.listProfiles();
    const act = list[ExplorerProfiles.getActiveSlot()];
    if (act) btn.textContent = `👤 Profiles · ${act.label}`;
  }

  function _injectQuickModesItems() {
    if (typeof document === 'undefined') return;
    const expHost = document.getElementById('v7-mm-exp');
    if (expHost && !document.getElementById('btn-v12-planetarium-tour')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-v12-planetarium-tour';
      btn.className = 'pill-btn v7-mm-item';
      btn.title = 'Hands-free 8-stop documentary Solar System tour';
      btn.innerHTML = '🎬 Planetarium Tour';
      btn.addEventListener('click', e => {
        e.stopPropagation();
        window.HUDFocus?.closeModesMenu?.();
        PlanetariumTour.toggle();
      });
      expHost.appendChild(btn);
    }

    const discHost = document.getElementById('v7-mm-v9') || document.getElementById('v7-mm-exp');
    if (discHost && !document.getElementById('btn-v12-explorer-profiles')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-v12-explorer-profiles';
      btn.className = 'pill-btn v7-mm-item';
      btn.title = 'Switch Explorer Save Profiles & Backup Save Code';
      btn.innerHTML = '👤 Explorer Profiles';
      btn.addEventListener('click', e => {
        e.stopPropagation();
        window.HUDFocus?.closeModesMenu?.();
        ExplorerProfiles.open();
      });
      discHost.appendChild(btn);
    }
  }

  function _injectTitleSettingsItems() {
    if (typeof document === 'undefined') return;
    const grownups = document.querySelector('#title .grownups');
    if (!grownups || document.getElementById('v12-settings-row')) return;
    _ensureStyles();
    const row = document.createElement('div');
    row.id = 'v12-settings-row';
    row.className = 'v12-settings-row';
    row.innerHTML =
      `<button type="button" class="v12-set-btn" id="btn-v12-title-profiles">👤 Explorer Profiles</button>` +
      `<button type="button" class="v12-set-btn" id="btn-v12-title-tour">🎬 Planetarium Tour</button>`;
    const setGrid = grownups.querySelector('.set-grid');
    if (setGrid && setGrid.parentNode === grownups) {
      setGrid.insertAdjacentElement('afterend', row);
    } else {
      grownups.appendChild(row);
    }
    row.querySelector('#btn-v12-title-profiles')?.addEventListener('click', e => {
      e.stopPropagation();
      ExplorerProfiles.open();
    });
    row.querySelector('#btn-v12-title-tour')?.addEventListener('click', e => {
      e.stopPropagation();
      PlanetariumTour.start(0);
    });
    _syncSettingsButtonLabel();
  }

  function _installHooks() {
    ExplorerProfiles.init();
    _injectQuickModesItems();
    _injectTitleSettingsItems();

    // Wrap HUDFocus.openModesMenu so items appear even if #v7-modes-menu builds later
    if (typeof window !== 'undefined' && window.HUDFocus && !window.HUDFocus._v12ModesWrapped) {
      window.HUDFocus._v12ModesWrapped = true;
      const origOpen = window.HUDFocus.openModesMenu;
      if (typeof origOpen === 'function') {
        window.HUDFocus.openModesMenu = function (...args) {
          _injectQuickModesItems();
          return origOpen.apply(this, args);
        };
      }
    }

    if (typeof document !== 'undefined' && !document._v12ModesCap) {
      document._v12ModesCap = true;
      const onModesClick = e => {
        if (e.target?.closest?.('#btn-v7-modes')) {
          _injectQuickModesItems();
          if (document.getElementById('btn-v12-planetarium-tour') && document.getElementById('btn-v12-explorer-profiles')) {
            document.removeEventListener('click', onModesClick, true);
          }
        }
      };
      document.addEventListener('click', onModesClick, true);
    }

    // Attach to window.__cosmicGame once boot completes
    const attachCosmic = () => {
      if (typeof window !== 'undefined' && window.__cosmicGame) {
        window.__cosmicGame.ExplorerProfiles = ExplorerProfiles;
        window.__cosmicGame.PlanetariumTour = PlanetariumTour;
        return true;
      }
      return false;
    };
    if (!attachCosmic() && typeof setTimeout === 'function') {
      setTimeout(() => { attachCosmic(); _injectQuickModesItems(); _injectTitleSettingsItems(); }, 350);
    }
  }

  if (typeof window !== 'undefined') {
    window.ExplorerProfiles = ExplorerProfiles;
    window.PlanetariumTour = PlanetariumTour;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.ExplorerProfiles = ExplorerProfiles;
    globalThis.PlanetariumTour = PlanetariumTour;
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', _installHooks);
    } else {
      _installHooks();
    }
  }
})();
