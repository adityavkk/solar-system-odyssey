// ============================================================================
// 05f-progress.js — World progress model (3 landmark scans + challenge =
// world complete), landmark scan rewards and the completion celebration.
// ============================================================================
function worldProgress(bodyId) {
  const st = SAVE.worldStamps?.[bodyId] || {};
  const scans = Object.keys(SAVE.scannedLandmarks?.[bodyId] || {}).length;
  const total = (SURFACE_SPECS[bodyId]?.features || []).length || 3;
  return { scans, total, quiz: !!st.quiz, complete: !!st.complete || (scans >= total && !!st.quiz) };
}

function stampWorld(bodyId, key) {
  SAVE.worldStamps = SAVE.worldStamps || {};
  const st = SAVE.worldStamps[bodyId] = SAVE.worldStamps[bodyId] || {};
  const hadKey = !!st[key];
  st[key] = true;
  if (key === 'quiz') {
    const nm = typeof getBodyMeta === 'function' ? (getBodyMeta(bodyId)?.name || bodyId) : bodyId;
    window.RPGProgression?.awardXP?.(hadKey ? 25 : 55, `Mission Ops Quiz: ${nm}`);
  }
  return st;
}

// Fires once per world when both halves are done.
function checkWorldComplete(bodyId) {
  const st = SAVE.worldStamps?.[bodyId] || {};
  if (st.complete) return false;
  const p = worldProgress(bodyId);
  if (p.scans < p.total || !p.quiz) return false;
  stampWorld(bodyId, 'complete');
  SAVE.crystals = (SAVE.crystals || 0) + 25;
  SAVE.stars = (SAVE.stars || 0) + 2;
  const gift = pickGiftChoices(1);
  if (gift.length) grantItem(gift[0].cat, gift[0].it.id);
  persistSave();
  audio.triumph();
  const meta = getBodyMeta(bodyId);
  window.RPGProgression?.awardXP?.(120, `${meta?.name || bodyId} Complete`);
  const at = G.phase === 'surface' && surface.astronaut
    ? surface.astronaut.root.position.clone().add(new THREE.Vector3(0, 2, 0))
    : null;
  if (at) surface.fx.burst(at, { count: 60, speed: 10, size: 0.55, life: 1.3, colors: [0xffd24a, 0x4ce3a0, 0x55e2ff, 0xffffff] });
  findBaseByBody(bodyId)?.reveal();
  showBanner(`<b>${meta.name} complete!</b> +25 crystals${gift.length ? ` · Unlocked <b>${gift[0].it.name}</b>` : ''}`, 5);
  updateHudReadouts();
  renderNavigators();
  return true;
}

// --- Surface interaction (E key / context button) ---------------------------
function triggerSurfaceInteract() {
  if (G.phase !== 'surface' || G.challengeOpen) return;
  if (surface.scan) {
    const g = surface.scanPulse();
    if (g === 'miss') showBanner('Off-resonance · wait for the ring to cross the <b>green band</b>', 1.4);
    else if (g === 'perfect') showBanner('<b>PERFECT LOCK</b> +3 bonus crystals', 1.2);
  } else if (surface.preferInteractableOverFeature?.()) {
    surface.triggerPlanetInteractable?.(surface.nearInteractable);
  } else if (surface.nearFeature) {
    if (surface.beginScan(onLandmarkScanned)) {
      showBanner(`<b>Resonance scan</b> · ${pointer.touchUI ? 'Tap SCAN' : 'Press E'} as the ring crosses the green band (3 locks)`, 3.2);
    }
  } else if (surface.nearInteractable) {
    surface.triggerPlanetInteractable?.(surface.nearInteractable);
  } else if (surface.nearStation) {
    surface.triggerWorldStation?.();
  } else if (surface.nearBase) {
    openChallengeModal('quiz');
  } else if (surface.nearShip) {
    leaveSurfaceToSpace();
  }
}

function onLandmarkScanned(def, result = { perfects: 0, misses: 0 }) {
  const id = surface.bodyId;
  SAVE.scannedLandmarks = SAVE.scannedLandmarks || {};
  const log = SAVE.scannedLandmarks[id] = SAVE.scannedLandmarks[id] || {};
  const wasNew = !log[def.id];
  log[def.id] = true;
  stampWorld(id, 'mini');
  missionEvent('scan', { bodyId: id });
  const bonus = (result.perfects || 0) * 3;
  if (wasNew) {
    SAVE.crystals = (SAVE.crystals || 0) + 12;
    SAVE.stars = (SAVE.stars || 0) + 1;
    window.RPGProgression?.awardXP?.(30 + (result.perfects || 0) * 5, `Landmark: ${def.name}`);
  } else if (bonus > 0) {
    window.RPGProgression?.awardXP?.(10, `Resonance Lock: ${def.name}`);
  }
  SAVE.crystals = (SAVE.crystals || 0) + bonus;
  persistSave();
  updateHudReadouts();
  renderSurfaceHud();
  renderNavigators();

  // When the streamlined v5.2 feature discovery + trivia card is active, avoid duplicating the fact card or double-speaking.
  if (typeof window.__openFeatureDiscovery !== 'function') {
    const p = worldProgress(id);
    const dc = $('discovery-card');
    dc.innerHTML = `
      <div class="dc-head">
        <span>FIELD SCAN ${p.scans}/${p.total} · ${def.name.toUpperCase()}</span>
        <button class="dc-close" id="btn-dc-close" aria-label="Close">✕</button>
      </div>
      <div class="dc-body">${def.fact}</div>
      <div class="dc-reward">${wasNew ? '+12 Star Crystals · Landmark Logged' : 'Landmark re-scanned'}${bonus ? ` · +${bonus} perfect-lock bonus` : ''}</div>
    `;
    show('discovery-card', true);
    $('btn-dc-close').onclick = () => show('discovery-card', false);
    G.discoveryTimer = 9.0;
    speech.say([def.name, def.fact], { pitch: 1.12 });
  } else {
    show('discovery-card', false);
  }
  checkWorldComplete(id);
}

// --- Survey routes (06h): medals per landmark, best kept in SAVE.routeMedals ---
const MEDAL_PAY = { gold: 15, silver: 10, bronze: 6 };
const MEDAL_XP = { gold: 50, silver: 35, bronze: 20 };
const MEDAL_RANK = { bronze: 1, silver: 2, gold: 3 };
function onSurveyRoute(kind, info) {
  if (kind === 'gate') return;
  if (kind === 'fail') {
    showBanner(`Survey route around <b>${esc(info.name)}</b> lost · re-scan the landmark to retry`, 2.6);
    return;
  }
  const id = surface.bodyId;
  SAVE.routeMedals = SAVE.routeMedals || {};
  const log = SAVE.routeMedals[id] = SAVE.routeMedals[id] || {};
  const prev = log[info.featId];
  const better = !prev || MEDAL_RANK[info.medal] > MEDAL_RANK[prev.medal] || (info.medal === prev.medal && info.time < prev.time);
  if (better) log[info.featId] = { medal: info.medal, time: Math.round(info.time * 10) / 10 };
  const pay = !prev ? MEDAL_PAY[info.medal] : (MEDAL_RANK[info.medal] > MEDAL_RANK[prev.medal] ? MEDAL_PAY[info.medal] - MEDAL_PAY[prev.medal] : 0);
  const xpGain = !prev
    ? (MEDAL_XP[info.medal] || 20)
    : (MEDAL_RANK[info.medal] > MEDAL_RANK[prev.medal] ? Math.max(10, (MEDAL_XP[info.medal] || 20) - (MEDAL_XP[prev.medal] || 0)) : 10);
  SAVE.crystals = (SAVE.crystals || 0) + pay;
  persistSave();
  window.RPGProgression?.awardXP?.(xpGain, `${String(info.medal || 'bronze').toUpperCase()} Survey: ${info.name || id}`);
  updateHudReadouts();
  if (info.medal === 'gold') audio.triumph(); else audio.fanfare();
  const at = surface.astronaut?.root.position.clone().add(new THREE.Vector3(0, 2, 0));
  if (at) surface.fx.burst(at, { count: 40, speed: 8, size: 0.5, life: 1.1, colors: [info.medal === 'gold' ? 0xffd24a : info.medal === 'silver' ? 0xdfe8f2 : 0xd08a4a, 0xffffff] });
  const best = better && prev ? ' · new best!' : '';
  showBanner(`<b>${info.medal.toUpperCase()} MEDAL</b> · ${esc(info.name)} survey in ${info.time.toFixed(1)}s (par ${info.par}s)${pay ? ` · +${pay} crystals` : ''}${best}`, 4.2);
  missionEvent('route', { bodyId: id, medal: info.medal });
}

// --- RPG XP bridges for Quiz Solves (05e) & Cosmic Signature Completion (05h/05i) ---
if (typeof opsResolve === 'function' && !opsResolve._rpgXpWrapped) {
  const _baseOpsResolve = opsResolve;
  opsResolve = function(how) {
    const prevSolved = (typeof CH !== 'undefined' && CH?.run) ? (CH.run.solved || 0) : 0;
    const ret = _baseOpsResolve.apply(this, arguments);
    if (how === 'solved' && typeof CH !== 'undefined' && CH?.run && (CH.run.solved || 0) > prevSolved) {
      window.RPGProgression?.awardXP?.(15, 'Quiz Solve');
    }
    return ret;
  };
  opsResolve._rpgXpWrapped = true;
}

if (typeof _qtAnswer === 'function' && !_qtAnswer._rpgXpWrapped) {
  const _baseQtAnswer = _qtAnswer;
  _qtAnswer = function(i) {
    const wasAnswered = typeof QT !== 'undefined' ? !!QT.answered : false;
    const prevCorrect = typeof QT !== 'undefined' ? (QT.correct || 0) : 0;
    const ret = _baseQtAnswer.apply(this, arguments);
    if (!wasAnswered && typeof QT !== 'undefined' && QT.answered) {
      const ok = (QT.correct || 0) > prevCorrect;
      window.RPGProgression?.awardXP?.(ok ? 20 : 8, ok ? 'Quick Trivia Solve' : 'Quick Trivia Attempt');
    }
    return ret;
  };
  _qtAnswer._rpgXpWrapped = true;
}

// Deferred bind onto Missions.event (defined in 05i-missions.js after this file)
// so Cosmic Signature completions, Telescope Photos, and Gravity Assists award XP cleanly.
Promise.resolve().then(() => {
  if (typeof Missions !== 'undefined' && Missions && typeof Missions.event === 'function' && !Missions._rpgXpWrapped) {
    Missions._rpgXpWrapped = true;
    const _baseMissionEvent = Missions.event.bind(Missions);
    Missions.event = function(type, info = {}) {
      if (type === 'signature') {
        window.RPGProgression?.awardXP?.(65, `Cosmic Signature: ${info.sigId || 'Archived'}`);
      } else if (type === 'photo') {
        window.RPGProgression?.awardXP?.(25, `Telescope Capture: ${info.bodyId || 'World'}`);
      } else if (type === 'assist') {
        window.RPGProgression?.awardXP?.(info?.oberth ? 25 : 15, info?.oberth ? 'Oberth Slingshot' : 'Gravity Assist');
      }
      return _baseMissionEvent(type, info);
    };
  }
});
