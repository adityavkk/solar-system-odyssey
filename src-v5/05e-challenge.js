// ============================================================================
// 05e-challenge.js — Mission Control Ops: a timed 6-card science run per world
// (built in 05k). Streak multiplier (x1 -> x3) for first-try answers, time
// bonus, a hint after two misses, rank / spelling tiles with keyboard support,
// S/A/B/C grade, best score per world and crystals that scale with play.
// Public API kept from v3: openChallengeModal, closeChallengeModal,
// renderChallengeModal, answerChallenge(slot), challengeKey(e, k).
// ============================================================================
const OPS_TIME = { easy: 42, medium: 32, hard: 25, adult: 24 };
const CH = {
  run: null, card: null, order: [], misses: 0, removed: new Set(),
  answered: false, picked: [], timeLeft: 0, timer: 0, intro: true,
  renderedRun: null, renderedIdx: -1, renderedCard: null, renderedSummary: null
};
const OPS_NEXT_WONDER = {
  sun:      { body: 'mercury',  launch: 'parker_delta',   preferLaunch: true, lLbl: 'Launch Parker Probe' },
  mercury:  { body: 'venus',    launch: 'parker_delta',   lLbl: 'Launch Parker Probe' },
  venus:    { body: 'earth',    launch: 'vostok1',        lLbl: 'Launch Vostok 1' },
  earth:    { body: 'titan',    launch: 'jwst_ariane',    preferLaunch: true, lLbl: 'Launch James Webb' },
  moon:     { body: 'mars',     launch: 'apollo11',       lLbl: 'Launch Apollo 11' },
  mars:     { body: 'saturn',   launch: 'apollo11',       lLbl: 'Launch Apollo 11' },
  ceres:    { body: 'jupiter',  launch: 'hayabusa2',      lLbl: 'Launch Hayabusa2' },
  jupiter:  { body: 'europa',   launch: 'voyager1_titan', lLbl: 'Launch Voyager 1' },
  europa:   { body: 'saturn',   launch: 'voyager1_titan', lLbl: 'Launch Voyager 1' },
  saturn:   { body: 'titan',    launch: 'voyager1_titan', lLbl: 'Launch Voyager 1' },
  titan:    { body: 'uranus',   launch: 'jwst_ariane',    lLbl: 'Launch James Webb' },
  uranus:   { body: 'neptune',  launch: 'voyager1_titan', lLbl: 'Launch Voyager 1' },
  neptune:  { body: 'pluto',    launch: 'voyager1_titan', lLbl: 'Launch Voyager 1' },
  pluto:    { body: 'comet',    launch: 'voyager1_titan', lLbl: 'Launch Voyager 1' },
  haumea:   { body: 'makemake', launch: 'jwst_ariane',    lLbl: 'Launch James Webb' },
  makemake: { body: 'eris',     launch: 'jwst_ariane',    lLbl: 'Launch James Webb' },
  eris:     { body: 'comet',    launch: 'voyager1_titan', lLbl: 'Launch Voyager 1' },
  comet:    { body: 'earth',    launch: 'hayabusa2',      lLbl: 'Launch Hayabusa2' },
};

function quizLog(bodyId) {
  SAVE.quizDone = SAVE.quizDone || {};
  return (SAVE.quizDone[bodyId] = SAVE.quizDone[bodyId] || {});
}

function opsBest(bodyId) { return (SAVE.opsBest && SAVE.opsBest[bodyId]) || null; }
function opsMult() { return 1 + Math.min(CH.run?.streak || 0, 4) * 0.5; }

function openChallengeModal(tab = 'quiz', { instant = false } = {}) {
  if (!G.curBase) return;
  closeQuickCard();
  if (surface.scan) surface.cancelScan();
  pointer.reset();
  keysDown.clear();
  G.challengeOpen = true;
  G.challengeTab = tab;
  CH.intro = true;
  CH.run = null;
  CH.renderedRun = null; CH.renderedIdx = -1; CH.renderedCard = null; CH.renderedSummary = null;
  show('challenge-modal', true);
  show('surf-prompt', false);
  window.ModalStack?.push('challenge-modal', closeChallengeModal);
  syncBodyClasses();
  if (instant && tab === 'quiz' && G.curBase.mission) { startOpsRun(G.curBase.mission); return; }
  renderChallengeModal();
}

function closeChallengeModal() {
  closeQuickCard();
  window.ModalStack?.remove('challenge-modal');
  if (G.challengeOpen) _stopSpeech();
  if (!G.challengeOpen && $('challenge-modal').classList.contains('hidden')) return;
  stopOpsTimer();
  if (typeof V5Learning !== 'undefined') V5Learning.stopGoldenAudio?.();
  CH.renderedRun = null; CH.renderedIdx = -1; CH.renderedCard = null; CH.renderedSummary = null;
  G.challengeOpen = false;
  show('challenge-modal', false);
  syncBodyClasses();
}

function renderFactSheet(meta) {
  const id = meta.id;
  $('cm-facts-body').innerHTML = `
    ${photoFigureHtml(id, { cls: 'sheet-fig' })}
    <div class="hf-quote">${meta.fact}</div>
    <div class="hf-grid">
      <div class="hf-stat"><span>Distance from Sun</span><b>${meta.au}</b></div>
      <div class="hf-stat"><span>Diameter</span><b>${meta.diameter}</b></div>
      <div class="hf-stat"><span>Moons</span><b>${meta.moonsCount}</b></div>
      <div class="hf-stat"><span>Surface Gravity</span><b>${meta.gravity}</b></div>
      <div class="hf-stat"><span>Rotation Period</span><b>${meta.dayLen}</b></div>
      <div class="hf-stat"><span>Orbital Period</span><b>${meta.yearLen}</b></div>
      <div class="hf-stat"><span>Temperature</span><b>${meta.temp}</b></div>
      <div class="hf-stat"><span>Featured Landmark</span><b>${meta.landmark}</b></div>
    </div>
    ${factBlocksHtml(id)}
  `;
  bindPhotoButtons($('cm-facts-body'));
}

function renderChallengeModal() {
  const m = G.curBase?.mission;
  if (!m) return;
  const meta = getBodyMeta(m.bodyId);
  $('cm-title').textContent = `${meta.name} Quiz`;
  $('cm-sub').textContent = meta.kind || '';
  document.querySelectorAll('.cm-tab').forEach(b => {
    setText(b, b.dataset.tab === 'facts' ? 'Facts' : 'Quiz');
    const on = b.dataset.tab === G.challengeTab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  show('cm-pane-quiz', G.challengeTab === 'quiz');
  show('cm-pane-facts', G.challengeTab === 'facts');
  if (G.challengeTab === 'facts') {
    stopOpsTimer();
    _stopSpeech();
    if (typeof V5Learning !== 'undefined') V5Learning.stopGoldenAudio?.();
    renderFactSheet(meta);
    return;
  }
  if (CH.intro || !CH.run) { renderOpsIntro(m); return; }
  if (CH.run.idx >= CH.run.cards.length) { renderOpsSummary(m); return; }
  const curCard = CH.run.cards[CH.run.idx];
  const sameCard = CH.renderedRun === CH.run && CH.renderedIdx === CH.run.idx && CH.renderedCard === curCard
    && !!$('cm-quiz-body')?.querySelector('.ops-card');
  if (sameCard) {
    if (!CH.answered && CH.timeLeft > 0 && !CH.timer) startOpsTimer();
    return;
  }
  renderOpsCard(m);
}

function renderOpsIntro(m) {
  stopOpsTimer();
  if (typeof V5Learning !== 'undefined') V5Learning.stopGoldenAudio?.();
  CH.renderedRun = null; CH.renderedIdx = -1; CH.renderedCard = null; CH.renderedSummary = null;
  const best = opsBest(m.bodyId);
  const dqOn = SAVE.descentQuizOn !== false;
  const diffBar = ['easy', 'medium', 'hard', 'adult'].map(d =>
    `<button class="ch-diff-btn ${G.diff === d ? 'on' : ''}" data-d="${d}">${DIFF_CONFIG[d].label}</button>`).join('');
  $('cm-quiz-body').innerHTML = `
    <div class="ops-intro slim">
      <h3>${esc(getBodyMeta(m.bodyId).name)} Quiz</h3>
      <div class="ops-best">${best ? `Best ${best.score.toLocaleString()} · ${best.grade}` : '6 quick questions'}</div>
      <div class="ch-next-row"><button class="ch-next-btn primary" id="btn-ops-start">Start</button></div>
      <div class="v5-tracks-wrap">
        <span id="ops-tracks" style="display:contents"></span>
        <button type="button" class="v5-tr-chip ${dqOn ? 'on' : ''}" id="ops-descent-toggle" style="--tc:#6ee7ff" title="Descent Radio quiz before landing"><span>📻</span><em>Radio ${dqOn ? 'On' : 'Off'}</em></button>
      </div>
      <div class="ch-diffs">${diffBar}</div>
    </div>`;
  if (typeof V5Learning !== 'undefined') V5Learning.renderTrackChips($('ops-tracks'));
  const dqBtn = $('ops-descent-toggle');
  if (dqBtn) dqBtn.onclick = () => {
    const on = SAVE.descentQuizOn === false;
    SAVE.descentQuizOn = on;
    persistSave();
    audio?.tick();
    dqBtn.classList.toggle('on', on);
    const em = dqBtn.querySelector('em');
    if (em) em.textContent = `Radio ${on ? 'On' : 'Off'}`;
    const setCb = $('set-descent-quiz');
    if (setCb) setCb.checked = on;
  };
  $('cm-quiz-body').querySelectorAll('.ch-diff-btn').forEach(btn => btn.addEventListener('click', () => {
    G.diff = btn.dataset.d; SAVE.diff = G.diff; persistSave(); updateHudReadouts(); renderOpsIntro(m);
  }));
  $('btn-ops-start').onclick = () => startOpsRun(m);
  $('btn-ops-start').focus({ preventScroll: true });
}

function startOpsRun(m) {
  CH.run = { cards: buildOpsRun(m, G.diff), idx: 0, score: 0, streak: 0, bestStreak: 0, firstTry: 0, solved: 0, results: [] };
  CH.intro = false;
  CH.renderedRun = null; CH.renderedIdx = -1; CH.renderedCard = null; CH.renderedSummary = null;
  audio.tone(523.25, { type: 'triangle', dur: 0.18, vol: 0.1, slide: 784, echo: true });
  renderChallengeModal();
}

function opsHudHtml() {
  const r = CH.run;
  const dots = r.cards.map((_, i) => {
    const res = r.results[i];
    return `<i class="ch-dot ${res === 'first' ? 'ok' : res === 'late' ? 'late' : res === 'miss' ? 'bad' : ''} ${i === r.idx ? 'cur' : ''}"></i>`;
  }).join('');
  const lvl = Math.min(r.streak, 4);
  return `
    <div class="ops-hud">
      <div class="ops-stat"><span>SCORE</span><b id="ops-score">${r.score.toLocaleString()}</b></div>
      <div class="ops-stat ops-streak lvl${lvl}"><span>STREAK ${r.streak}</span><b id="ops-mult">x${opsMult().toFixed(1)}</b></div>
      <div class="ops-dots">${dots}</div>
      <div class="ops-timer" id="ops-timer" style="--p:1"><b id="ops-time">${Math.ceil(CH.timeLeft)}</b></div>
    </div>`;
}

function renderOpsCard(m) {
  if (typeof V5Learning !== 'undefined') V5Learning.stopGoldenAudio?.();
  const r = CH.run;
  const c = CH.card = r.cards[r.idx];
  CH.renderedRun = r; CH.renderedIdx = r.idx; CH.renderedCard = c; CH.renderedSummary = null;
  CH.misses = 0; CH.removed = new Set(); CH.answered = false; CH.picked = [];
  G.challengeAnswered = false;
  CH.timeLeft = OPS_TIME[G.diff] || 30;
  const readBtn = '<button type="button" class="ops-read" id="btn-ops-read" aria-label="Read question aloud">🔊 Read</button>';
  const bindRead = () => {
    const rb = $('btn-ops-read');
    if (rb) rb.onclick = e => { e.stopPropagation(); V5Learning?.stopGoldenAudio?.(); _speakQuestion(opsCardSpeech(c)); };
  };
  if (typeof V5Learning !== 'undefined' && V5Learning.isV5Kind(c.kind)) {
    $('cm-quiz-body').innerHTML = `${opsHudHtml()}
      <div class="ops-card"><div class="ops-badge">${c.badge} · ${r.idx + 1}/${r.cards.length}${readBtn}</div></div>
      <div id="ch-feedback" class="ch-feedback hidden" aria-live="polite"></div>`;
    V5Learning.renderOpsCard(c, $('cm-quiz-body'), (how, misses = 0) => {
      CH.misses = misses;
      opsResolve(how);
    });
    bindRead();
    if (c.kind !== 'golden') _speakQuestion(opsCardSpeech(c)); // golden: 11c speaks, then plays the motif
    startOpsTimer();
    return;
  }
  let body = '';
  if (c.kind === 'choice') {
    CH.order = shuffled(c.options.map((_, i) => i));
    // field log stays encrypted until a miss, so the bank question is a real recall test
    body = `${c.passage ? `<div class="ch-passage ops-log locked" id="ops-log"><b>Field Log</b> <em class="ops-log-tag">unlocks after a miss</em><span class="ops-log-txt">${c.passage}</span></div>` : ''}
      <div class="ch-question" id="ch-question">${c.q}</div>
      <div class="ch-options" role="group" aria-labelledby="ch-question">${CH.order.map((orig, slot) =>
        `<button class="ch-opt" data-slot="${slot}"><span class="ch-let">${'ABCD'[slot]}</span><span>${c.options[orig]}</span></button>`).join('')}</div>`;
  } else if (c.kind === 'rank') {
    body = `<div class="ch-question" id="ch-question">${c.q}</div>
      <div class="ops-rank">${c.items.map((it, i) =>
        `<button class="ops-rank-item" data-id="${it.id}"><span class="ch-let">${i + 1}</span><span>${it.name}</span><i class="ops-rank-n"></i></button>`).join('')}</div>
      <div class="ch-keys">Tap in order</div>`;
  } else {
    const slots = c.word.split('').map((ch, i) => `<span class="ops-slot ${i < c.reveal ? 'fill pre' : ''}">${i < c.reveal ? ch : ''}</span>`).join('');
    CH.picked = c.word.slice(0, c.reveal).split('').map(() => -1);
    body = `<div class="ch-question" id="ch-question">${c.q}</div>
      <div class="ch-passage ops-clue">${c.clue}</div>
      <div class="ops-slots">${slots}</div>
      <div class="ops-tiles">${c.tiles.map((t, k) => `<button class="ops-tile" data-k="${k}">${t.ch}</button>`).join('')}</div>
      <div class="ch-keys">Tap or type letters</div>`;
  }
  $('cm-quiz-body').innerHTML = `${opsHudHtml()}
    <div class="ops-card"><div class="ops-badge">${c.badge} · ${r.idx + 1}/${r.cards.length}${readBtn}</div>${body}</div>
    <div id="ch-feedback" class="ch-feedback hidden" aria-live="polite"></div>`;
  bindRead();
  _speakQuestion(opsCardSpeech(c));
  const root = $('cm-quiz-body');
  root.querySelectorAll('.ch-opt').forEach(b => b.addEventListener('click', () => answerChallenge(Number(b.dataset.slot))));
  root.querySelectorAll('.ops-rank-item').forEach(b => b.addEventListener('click', () => opsRankTap(b.dataset.id)));
  root.querySelectorAll('.ops-tile').forEach(b => b.addEventListener('click', () => opsTileTap(Number(b.dataset.k))));
  startOpsTimer();
}

// --- Timer -----------------------------------------------------------------
function startOpsTimer() {
  stopOpsTimer();
  let last = performance.now();
  CH.timer = setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000; last = now;
    if (!G.challengeOpen || CH.answered || G.challengeTab !== 'quiz') return;
    CH.timeLeft = Math.max(0, CH.timeLeft - dt);
    const tEl = $('ops-time'), ring = $('ops-timer');
    if (tEl) tEl.textContent = Math.ceil(CH.timeLeft);
    if (ring) { ring.style.setProperty('--p', (CH.timeLeft / OPS_TIME[G.diff]).toFixed(3)); ring.classList.toggle('low', CH.timeLeft < 6); }
    if (CH.timeLeft <= 0) opsResolve('timeout');
  }, 100);
}
function stopOpsTimer() { if (CH.timer) { clearInterval(CH.timer); CH.timer = 0; } }

// --- Answer handling ---------------------------------------------------------
function opsMiss(fbText) {
  CH.misses++;
  if (CH.run.streak > 0) audio.tone(330, { type: 'sine', dur: 0.22, vol: 0.1, slide: 196 }); else audio.boop();
  CH.run.streak = 0;
  const fb = $('ch-feedback');
  fb.className = 'ch-feedback try';
  fb.textContent = fbText;
  const mEl = $('ops-mult');
  if (mEl) {
    mEl.textContent = 'x1.0';
    mEl.parentElement.className = 'ops-stat ops-streak lvl0';
    const stSpan = mEl.parentElement.querySelector('span');
    if (stSpan) stSpan.textContent = 'STREAK 0';
  }
}

function answerChallenge(slot) {
  const c = CH.card;
  if (!c || c.kind !== 'choice' || CH.answered || G.challengeTab !== 'quiz') return;
  if (slot < 0 || slot >= CH.order.length || CH.removed.has(slot)) return;
  const btn = $('cm-quiz-body').querySelector(`.ch-opt[data-slot="${slot}"]`);
  if (!btn || btn.disabled) return;
  if (CH.order[slot] !== c.ans) {
    btn.classList.add('wrong'); btn.disabled = true; CH.removed.add(slot);
    opsMiss('Not quite. Try again.');
    const log = $('ops-log');
    if (log?.classList.contains('locked')) { log.classList.remove('locked'); $('ch-feedback').textContent = 'Not quite. Field log unlocked.'; }
    if (CH.misses === 2) {
      const wrong = CH.order.map((o, s) => s).filter(s => CH.order[s] !== c.ans && !CH.removed.has(s));
      if (wrong.length) {
        const s = pickOne(wrong);
        CH.removed.add(s);
        const b = $('cm-quiz-body').querySelector(`.ch-opt[data-slot="${s}"]`);
        if (b) { b.classList.add('removed'); b.disabled = true; }
        $('ch-feedback').textContent = 'Hint: one wrong answer removed.';
      }
    }
    return;
  }
  btn.classList.add('correct');
  opsResolve('solved');
}

function opsRankTap(id) {
  const c = CH.card;
  if (!c || c.kind !== 'rank' || CH.answered) return;
  if (CH.picked.includes(id)) return;
  const btn = $('cm-quiz-body').querySelector(`.ops-rank-item[data-id="${id}"]`);
  if (c.order[CH.picked.length] === id) {
    CH.picked.push(id);
    btn.classList.add('placed');
    btn.querySelector('.ops-rank-n').textContent = CH.picked.length;
    audio.tone(520 + CH.picked.length * 120, { type: 'triangle', dur: 0.1, vol: 0.08 });
    if (CH.picked.length === c.order.length) opsResolve('solved');
  } else {
    btn.classList.add('shake'); setTimeout(() => btn.classList.remove('shake'), 380);
    opsMiss(`Not next in line. Look at the ${c.badge === 'ORBIT ORDER' ? 'distances' : 'sizes'} again.`);
  }
}

function opsTileTap(k) {
  const c = CH.card;
  if (!c || c.kind !== 'spell' || CH.answered || CH.picked.includes(k)) return;
  const pos = CH.picked.length;
  const tile = c.tiles[k];
  const btn = $('cm-quiz-body').querySelector(`.ops-tile[data-k="${k}"]`);
  if (tile.ch === c.word[pos]) {
    CH.picked.push(k);
    btn.classList.add('used'); btn.disabled = true;
    const slot = $('cm-quiz-body').querySelectorAll('.ops-slot')[pos];
    slot.textContent = tile.ch; slot.classList.add('fill');
    audio.laserLetter ? audio.laserLetter(pos) : audio.tick();
    if (CH.picked.length === c.word.length) opsResolve('solved');
  } else {
    btn.classList.add('shake'); setTimeout(() => btn.classList.remove('shake'), 380);
    opsMiss(`Signal mismatch. Letter ${pos + 1} isn’t “${tile.ch}”.`);
    if (CH.misses >= 2) {
      // Hint: light up the correct next tile
      const hk = c.tiles.findIndex((t, i) => !CH.picked.includes(i) && t.ch === c.word[pos]);
      $('cm-quiz-body').querySelector(`.ops-tile[data-k="${hk}"]`)?.classList.add('hint');
    }
  }
}

function opsTypeLetter(ch) {
  const c = CH.card;
  if (!c || c.kind !== 'spell') return false;
  const k = c.tiles.findIndex((t, i) => !CH.picked.includes(i) && t.ch === ch && ch === c.word[CH.picked.length]);
  const any = c.tiles.findIndex((t, i) => !CH.picked.includes(i) && t.ch === ch);
  if (k >= 0) opsTileTap(k); else if (any >= 0) opsTileTap(any);
  return k >= 0 || any >= 0;
}

function opsResolve(how) {
  const r = CH.run, c = CH.card, m = G.curBase?.mission;
  if (!r || !c || !m || CH.answered) return;
  CH.answered = true;
  G.challengeAnswered = true;
  stopOpsTimer();
  let pts = 0, res = 'miss';
  if (how === 'solved' && CH.misses === 0) {
    pts = Math.round((100 + CH.timeLeft * 4) * opsMult());
    r.streak++; r.firstTry++; r.solved++; res = 'first';
    r.bestStreak = Math.max(r.bestStreak, r.streak);
    if (r.streak === 3) missionEvent('streak3', { bodyId: m.bodyId });
    if (c.track && typeof V5Learning !== 'undefined') V5Learning.recordMastery?.(c.track);
  } else if (how === 'solved') {
    pts = 40; r.solved++; res = 'late';
  } else if (how === 'wrong' || how === 'timeout') {
    r.streak = 0;
  }
  r.score += pts;
  r.results[r.idx] = res;
  if (c.bankIdx !== undefined && how === 'solved') {
    const log = quizLog(m.bodyId), key = `${G.diff}:${c.bankIdx}`;
    if (!log[key]) { log[key] = true; SAVE.stars = (SAVE.stars || 0) + 1; }
    persistSave();
  }
  if (how === 'solved') {
    if (res === 'first' && r.streak >= 2) audio.tone(659 + r.streak * 90, { type: 'triangle', dur: 0.22, vol: 0.12, slide: 988 + r.streak * 120, echo: true });
    else audio.fanfare();
  } else audio.boop();
  // Reveal the answer on real timer expiry
  if (how === 'timeout') {
    if (typeof V5Learning !== 'undefined') V5Learning.stopGoldenAudio?.();
    if (c.kind === 'choice') {
      const slot = CH.order.indexOf(c.ans);
      $('cm-quiz-body').querySelector(`.ch-opt[data-slot="${slot}"]`)?.classList.add('correct');
    } else if (c.kind === 'spell') {
      $('cm-quiz-body').querySelectorAll('.ops-slot').forEach((el, i) => { el.textContent = c.word[i]; el.classList.add('fill'); });
    } else if (c.kind === 'spectral') {
      $('cm-quiz-body').querySelectorAll('.v5-spec-clue').forEach(el => el.classList.add('hidden'));
      $('cm-quiz-body').querySelectorAll('.v5-spec-mini').forEach(cv => cv.classList.remove('hidden'));
      $('cm-quiz-body').querySelector(`.v5-spec-opt[data-id="${c.data?.id}"]`)?.classList.add('correct');
    } else if (c.kind === 'golden') {
      $('cm-quiz-body').querySelector(`.ch-opt[data-gi="${c.data?.ans}"]`)?.classList.add('correct');
    }
  }
  $('cm-quiz-body').querySelectorAll('.ch-opt, .ops-tile, .ops-rank-item, .v5-slider, #v5-est-lock, .v5-duel-card, .v5-spec-opt, .v5-dil-opt').forEach(b => { b.disabled = true; });
  const sEl = $('ops-score'); if (sEl) sEl.textContent = r.score.toLocaleString();
  const mEl = $('ops-mult');
  if (mEl) {
    mEl.textContent = `x${opsMult().toFixed(1)}`;
    mEl.parentElement.className = `ops-stat ops-streak lvl${Math.min(r.streak, 4)}`;
    const stSpan = mEl.parentElement.querySelector('span');
    if (stSpan) stSpan.textContent = `STREAK ${r.streak}`;
  }
  const curDot = $('cm-quiz-body').querySelector(`.ops-dots .ch-dot:nth-child(${r.idx + 1})`);
  if (curDot) {
    curDot.classList.remove('ok', 'late', 'bad');
    curDot.classList.add(res === 'first' ? 'ok' : res === 'late' ? 'late' : 'bad');
  }
  const failed = how === 'timeout' || how === 'wrong';
  const head = how === 'timeout' ? 'Time’s up.'
    : how === 'wrong' ? (c.kind === 'dilemma' ? 'Lesson:' : 'Not quite.')
    : res === 'first' ? `+${pts}${r.streak >= 2 ? ` · x${opsMult().toFixed(1)}` : ''}`
    : `+${pts}`;
  const hasMore = r.idx + 1 < r.cards.length;
  const fb = $('ch-feedback');
  fb.className = `ch-feedback ${failed ? 'try' : 'ok'}`;
  fb.innerHTML = `<div><b>${head}</b> ${c.explain}</div>
    <div class="ch-next-row"><button class="ch-next-btn primary" id="btn-ch-next">${hasMore ? 'Next Card' : 'Finish Run'}</button></div>`;
  $('btn-ch-next').onclick = () => {
    if (typeof V5Learning !== 'undefined') V5Learning.stopGoldenAudio?.();
    _stopSpeech();
    r.idx++;
    renderChallengeModal();
  };
  $('btn-ch-next').focus({ preventScroll: true });
  if (c.bankIdx !== undefined && how === 'solved') speech.say(`Correct. ${c.explain}`, { pitch: 1.12 });
}

function renderOpsSummary(m) {
  stopOpsTimer();
  _stopSpeech();
  if (typeof V5Learning !== 'undefined') V5Learning.stopGoldenAudio?.();
  const r = CH.run;
  if (CH.renderedSummary === r && $('cm-quiz-body')?.querySelector('.ops-summary')) return;
  CH.renderedRun = null; CH.renderedIdx = -1; CH.renderedCard = null; CH.renderedSummary = r;
  const grade = r.firstTry >= 6 ? 'S' : r.firstTry >= 5 ? 'A' : r.firstTry >= 3 ? 'B' : 'C';
  const pay = r.solved * 5 + ({ S: 20, A: 12, B: 6, C: 0 })[grade];
  const prev = opsBest(m.bodyId);
  const record = !prev || r.score > prev.score;
  SAVE.opsBest = SAVE.opsBest || {};
  if (record) SAVE.opsBest[m.bodyId] = { score: r.score, grade };
  SAVE.crystals = (SAVE.crystals || 0) + pay;
  if (r.solved >= 3) stampWorld(m.bodyId, 'quiz');
  persistSave();
  updateHudReadouts();
  renderNavigators();
  renderSurfaceProgress();
  if (grade === 'S' || record) audio.triumph(); else audio.fanfare();
  const nextRank = G.diff === 'easy' ? 'medium' : G.diff === 'medium' ? 'hard' : G.diff === 'hard' ? 'adult' : null;
  const nw = OPS_NEXT_WONDER[m.bodyId];
  let wonder = null;
  if (nw) {
    const canLaunch = !!nw.launch && typeof launchSim !== 'undefined' && typeof launchSim.openPicker === 'function';
    const launchFresh = canLaunch && !SAVE.launchedMissions?.[nw.launch];
    const bodyFresh = !!nw.body && !SAVE.opsBest?.[nw.body];
    if (canLaunch && ((nw.preferLaunch && launchFresh) || (!bodyFresh && launchFresh))) {
      wonder = { kind: 'launch', id: nw.launch, label: `🚀 Next Wonder: ${nw.lLbl} ▸` };
    } else if (nw.body) {
      const wName = getBodyMeta(nw.body)?.name || nw.body;
      wonder = { kind: 'world', id: nw.body, label: `✨ Next Wonder: ${wName} ▸` };
    }
  }
  $('cm-quiz-body').innerHTML = `
    <div class="ch-summary ops-summary">
      <div class="ops-grade g${grade}">${grade}</div>
      <h3>${record ? 'New personal best!' : 'Run complete'}</h3>
      <div class="ops-sum-grid">
        <div><span>Score</span><b>${r.score.toLocaleString()}</b></div>
        <div><span>First-try</span><b>${r.firstTry} / ${r.cards.length}</b></div>
        <div><span>Best streak</span><b>${r.bestStreak}</b></div>
        <div><span>Crystals</span><b>+${pay}</b></div>
      </div>
      ${prev && !record ? `<p>Personal best ${prev.score.toLocaleString()} (${prev.grade})</p>` : ''}
      <div class="ch-next-row">
        <button class="ch-next-btn primary" id="btn-ch-replay">New Run</button>
        ${nextRank ? `<button class="ch-next-btn" id="btn-ch-up">Try ${DIFF_CONFIG[nextRank].label}</button>` : ''}
        ${wonder ? `<button class="ch-next-btn" id="btn-ch-wonder" style="border-color:rgba(110,231,255,0.52)">${wonder.label}</button>` : ''}
        <button class="ch-next-btn" id="btn-ch-done">Keep Exploring</button>
      </div>
    </div>`;
  $('btn-ch-replay').onclick = () => startOpsRun(m);
  $('btn-ch-done').onclick = closeChallengeModal;
  if (wonder) $('btn-ch-wonder').onclick = () => {
    closeChallengeModal();
    if (wonder.kind === 'launch') launchSim.openPicker(wonder.id);
    else warpToWorld(wonder.id, true);
  };
  if (nextRank) $('btn-ch-up').onclick = () => { G.diff = nextRank; SAVE.diff = G.diff; persistSave(); updateHudReadouts(); startOpsRun(m); };
  $('btn-ch-replay').focus({ preventScroll: true });
  checkWorldComplete(m.bodyId);
}

// Keyboard handling while the modal is open. Returns true if consumed.
function challengeKey(e, k) {
  if (!G.challengeOpen) return false;
  if (k === 'Escape') {
    if (window.ModalStack?.top()) window.ModalStack.handleEscape();
    else closeChallengeModal();
    return true;
  }
  if (G.challengeTab !== 'quiz') return false;
  if (k === 'Enter') {
    if (CH.run && !CH.intro && CH.card?.kind === 'estimate' && !CH.answered) {
      const lock = $('v5-est-lock');
      if (lock && !lock.disabled) { lock.click(); return true; }
    }
    const b = $('btn-ch-next') || $('btn-ops-start') || $('btn-ch-replay');
    if (b) { b.click(); return true; }
    return false;
  }
  const c = CH.card;
  if (!CH.run || CH.intro || !c || CH.answered) return false;
  if (c.kind === 'spell') {
    if (/^[a-z]$/.test(k)) return opsTypeLetter(k.toUpperCase()) || true;
    return false;
  }
  const n = '1234'.indexOf(k);
  if (c.kind === 'duel' && (k === '1' || k === '2')) { $('cm-quiz-body').querySelector(`.v5-duel-card[data-side="${k === '1' ? 'L' : 'R'}"]`)?.click(); return true; }
  if (c.kind === 'dilemma' && n >= 0 && n < 3) { $('cm-quiz-body').querySelector(`.v5-dil-opt[data-di="${n}"]`)?.click(); return true; }
  if (c.kind === 'spectral') { const s = n >= 0 ? n : 'abcd'.indexOf(k); if (s >= 0) { $('cm-quiz-body').querySelector(`.v5-spec-opt[data-i="${s}"]`)?.click(); return true; } }
  if (c.kind === 'golden') { if (k === 'p') { $('v5-gr-play')?.click(); return true; } const s = n >= 0 ? n : 'abcd'.indexOf(k); if (s >= 0) { $('cm-quiz-body').querySelector(`.ch-opt[data-gi="${s}"]`)?.click(); return true; } }
  if (c.kind === 'rank') { if (n >= 0 && c.items[n]) { opsRankTap(c.items[n].id); return true; } return false; }
  const slot = n >= 0 ? n : 'abcd'.indexOf(k);
  if (slot >= 0) { answerChallenge(slot); return true; }
  return false;
}

// ============================================================================
// v5.2 Spoken trivia: read-aloud helpers + floating Feature Discovery / Quick
// Trivia card (#v52-quick-card). Globals: showFeatureDiscovery,
// openQuickTrivia, _speakQuestion (also window.__openFeatureDiscovery /
// window.__openQuickTrivia for surface, galaxy and space modules).
// ============================================================================
function _qtClean(txt) {
  return String(txt || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#?\w+;/g, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}◆◇◈◉◎●○▸▾◂⌖↻✓✕]/gu, ' ')
    .replace(/\s+/g, ' ').trim();
}

// Speak one question/fact. `text` may be a string or an array of lines (arrays
// keep exact Kokoro clip keys such as [name, fact]). Respects mute via speech.
function _speakQuestion(text, { rate = 0.96, onend = null } = {}) {
  const lines = (Array.isArray(text) ? text : [text]).map(_qtClean).filter(Boolean);
  if (!lines.length || typeof speech === 'undefined' || !speech?.say) { onend?.(); return; }
  try {
    if (lines.length === 1 && typeof speech.speakQuestion === 'function') speech.speakQuestion(lines[0], { rate, onend, interrupt: true });
    else speech.say(lines.length === 1 ? lines[0] : lines, { interrupt: true, rate, onend });
  } catch { onend?.(); }
}
function _qtFirstSentence(s) {
  const t = String(s || '').trim();
  const m = t.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return m ? m[0] : t;
}
function _stopSpeech() { try { speech?.stop?.(); } catch {} }

// Text read aloud for each Ops card kind (golden handled in 11c: speak, then play).
function opsCardSpeech(c) {
  if (!c) return '';
  const d = c.data || {};
  switch (c.kind) {
    case 'estimate': return d.q;
    case 'duel': case 'spectral': case 'golden': return d.prompt;
    case 'earthmap': return `Find ${d.name}. ${d.clue || ''}`;
    case 'dilemma': return `${d.title}. ${d.situation || ''}`;
    default: return c.q;
  }
}

const EXO_QUICK_TRIVIA = {
  proxima: [
    { q: 'How far away is Proxima Centauri, our closest neighbor star?', choices: ['About 4 light-years', 'About 400 light-years', 'About 4 light-minutes', 'About 40,000 light-years'], answer: 0, explain: 'Proxima is 4.24 light-years away. Its light left it over four years ago.' },
    { q: 'What kind of star is Proxima Centauri?', choices: ['A red dwarf', 'A blue giant', 'A white dwarf', 'A neutron star'], answer: 0, explain: 'Proxima is a small, cool, flaring red dwarf star.' }
  ],
  trappist1: [
    { q: 'How many Earth-sized planets circle TRAPPIST-1?', choices: ['Seven', 'Two', 'Twelve', 'One'], answer: 0, explain: 'TRAPPIST-1 has seven rocky Earth-sized planets, three in the habitable zone.' },
    { q: 'All seven TRAPPIST-1 orbits would fit inside the orbit of which planet?', choices: ['Mercury', 'Jupiter', 'Neptune', 'Mars'], answer: 0, explain: 'The whole system is so compact it would fit inside Mercury’s orbit.' }
  ],
  sirius: [
    { q: 'Sirius is famous for being what?', choices: ['The brightest star in our night sky', 'The closest star to Earth', 'The biggest star known', 'A black hole'], answer: 0, explain: 'Sirius A is the brightest star in Earth’s night sky, 8.6 light-years away.' },
    { q: 'What kind of object is Sirius B?', choices: ['A white dwarf', 'A gas giant', 'A comet', 'A red giant'], answer: 0, explain: 'Sirius B is an Earth-sized white dwarf, the dense core of an old star.' }
  ],
  betelgeuse: [
    { q: 'What is Betelgeuse expected to become someday?', choices: ['A supernova', 'A planet', 'A comet', 'A moon'], answer: 0, explain: 'Betelgeuse is a red supergiant that will one day explode as a supernova.' },
    { q: 'Betelgeuse sits in which famous constellation?', choices: ['Orion', 'Ursa Minor', 'Cassiopeia', 'Leo'], answer: 0, explain: 'Betelgeuse is the reddish shoulder star of Orion the Hunter.' }
  ],
  pegasi51: [
    { q: 'Why is 51 Pegasi b famous?', choices: ['First exoplanet found around a Sun-like star', 'It has the most moons', 'It is made of diamond', 'It orbits two stars'], answer: 0, explain: 'Found in 1995, it was the first planet discovered around a Sun-like star.' },
    { q: 'How long is a year on the hot Jupiter 51 Pegasi b?', choices: ['About 4 days', 'About 4 years', 'About 400 days', 'About 40 years'], answer: 0, explain: 'It races around its star in just 4.2 Earth days.' }
  ],
  kepler186: [
    { q: 'What made Kepler-186f special?', choices: ['First Earth-sized planet found in a habitable zone', 'It is the biggest planet known', 'It has rings like Saturn', 'It orbits our Sun'], answer: 0, explain: 'Kepler-186f was the first Earth-sized world confirmed in another star’s habitable zone.' },
    { q: 'Kepler-186f gets about how much sunlight compared to Earth?', choices: ['About one third', 'Ten times more', 'Exactly the same', 'None at all'], answer: 0, explain: 'Its red dwarf star gives it about a third of Earth’s sunlight, like a forever sunset.' }
  ]
};

// var (not const): closeChallengeModal may run from boot code bundled before this file.
var QT = { el: null, pillEl: null, opts: null, stage: null, q: null, answered: false, collapsed: false, openedAt: 0, recent: [], count: 0, correct: 0, autoT: 0, watchT: 0 };

const _QT_MOVE_KEYS = ['w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

function _qtIsQuestionStage() {
  return (QT.stage === 'trivia' || QT.stage === 'question') && !QT.answered && !!QT.q;
}

function _qtCanCollapseToPill() {
  return (QT.stage === 'info' && !!QT.opts) || _qtIsQuestionStage();
}

function _qtHasMoveInput() {
  const moveKey = typeof keysDown !== 'undefined' && !!keysDown &&
    _QT_MOVE_KEYS.some(k => keysDown.has(k));
  const stickMove = typeof pointer !== 'undefined' && (pointer?.move?.mag || 0) > 0.14;
  const gp = typeof V5Flight !== 'undefined' ? V5Flight?.gp : null;
  const gpMove = !!(gp && gp.connected && (Math.abs(gp.lx) > 0.25 || Math.abs(gp.ly) > 0.25));
  const onSurface = typeof G !== 'undefined' && G?.phase === 'surface';
  const walkMove = !!(onSurface && typeof surface !== 'undefined' && surface?.walkTarget);
  return moveKey || stickMove || gpMove || walkMove;
}

function _qtPill() {
  let pill = document.getElementById('v7-trivia-pill');
  if (!pill) {
    pill = document.createElement('button');
    pill.type = 'button';
    pill.id = 'v7-trivia-pill';
    pill.className = 'hidden';
    pill.setAttribute('aria-label', 'Reopen trivia question');
    pill.innerHTML = '<span class="tp-ico">❓</span><span class="tp-txt">Trivia Ready · Tap to answer</span>';
    pill.addEventListener('pointerdown', e => e.stopPropagation());
    pill.addEventListener('click', e => { e.stopPropagation(); _qtExpandFromPill(); });
    document.body.appendChild(pill);
  }
  QT.pillEl = pill;
  return pill;
}

function _qtHidePill() {
  const pill = QT.pillEl || document.getElementById('v7-trivia-pill');
  if (pill) pill.classList.add('hidden');
}

function _qtStopInterruptWatch() {
  if (QT.watchT) { clearInterval(QT.watchT); QT.watchT = 0; }
}

function _qtArmQuestionAutoCollapse(ms = 9000) {
  clearTimeout(QT.autoT);
  QT.autoT = setTimeout(() => {
    QT.autoT = 0;
    if (_qtIsQuestionStage() && !QT.collapsed) collapseActiveTriviaToPill('timeout');
  }, ms);
}

function _qtCinematicBusy() {
  return !!(
    window.CameraDirector?.busy ||
    (typeof LivingCosmos !== 'undefined' && LivingCosmos?._eclipseWatch) ||
    window.LivingCosmos?._eclipseWatch ||
    window.PhotoStudio?.active ||
    (typeof PowersOfTen !== 'undefined' && PowersOfTen?.active) ||
    window.PowersOfTen?.active
  );
}

function _qtStartInterruptWatch() {
  _qtStopInterruptWatch();
  QT.watchT = setInterval(() => {
    if (!QT.stage || QT.collapsed) { _qtStopInterruptWatch(); return; }
    if (_qtCinematicBusy()) {
      if (_qtCanCollapseToPill()) collapseActiveTriviaToPill('cinematic');
      else closeQuickCard();
      return;
    }
    const onSurface = typeof G !== 'undefined' && G?.phase === 'surface';
    const graceMs = onSurface ? 800 : 500;
    if (performance.now() - (QT.openedAt || 0) >= graceMs && _qtHasMoveInput()) {
      if (_qtCanCollapseToPill()) collapseActiveTriviaToPill('move');
      else if (onSurface && QT.answered) closeQuickCard();
    }
  }, 100);
}

function collapseActiveTriviaToPill(reason = 'manual') {
  if (!_qtCanCollapseToPill() || QT.collapsed) return false;
  clearTimeout(QT.autoT); QT.autoT = 0;
  _qtStopInterruptWatch();
  _stopSpeech();
  QT.collapsed = true;
  QT.el?.classList.add('hidden');
  window.ModalStack?.remove('quick-card');
  const pill = _qtPill();
  pill.classList.remove('hidden');
  return true;
}

function _qtExpandFromPill() {
  if (!QT.collapsed || !_qtCanCollapseToPill() || !QT.el) return false;
  QT.collapsed = false;
  _qtHidePill();
  QT.openedAt = performance.now();
  if (typeof G !== 'undefined' && G?.phase === 'surface' && typeof surface !== 'undefined' && surface?.walkTarget) {
    surface.walkTarget = null;
    surface._walkTargetFeature = null;
  }
  QT.el.classList.remove('hidden');
  window.ModalStack?.push('quick-card', closeQuickCard);
  if (_qtIsQuestionStage()) _qtArmQuestionAutoCollapse(9000);
  else if (QT.stage === 'info') {
    clearTimeout(QT.autoT);
    QT.autoT = setTimeout(() => { if (QT.stage === 'info' && !QT.collapsed) closeQuickCard(); }, 18000);
  }
  _qtStartInterruptWatch();
  audio?.tick?.();
  return true;
}

function _qtInjectStyle() {
  if (document.getElementById('v52-qc-style')) return;
  const st = document.createElement('style');
  st.id = 'v52-qc-style';
  st.textContent = `
#v52-quick-card{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 116px);overflow-y:auto;
  padding:14px 16px 14px;border-radius:16px;background:linear-gradient(180deg,rgba(14,26,46,.96),rgba(6,12,24,.97));border:1px solid rgba(110,231,255,.34);
  box-shadow:0 18px 50px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.03) inset;color:#e8f4ff;font:500 15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;
  animation:v52qcIn .26s cubic-bezier(.2,.9,.3,1.2)}
#v52-quick-card.hidden,#v52-quick-card .hidden{display:none!important}
@keyframes v52qcIn{from{opacity:0;transform:translate(-50%,16px) scale(.97)}to{opacity:1;transform:translate(-50%,0) scale(1)}}
#v52-quick-card .qc-head{display:flex;align-items:center;gap:8px;margin-bottom:6px}
#v52-quick-card .qc-tag{font:700 11px/1 system-ui,sans-serif;letter-spacing:.9px;color:#7fe9ff;text-transform:uppercase;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#v52-quick-card .qc-tag.new{color:#ffd666}
#v52-quick-card .qc-ico{flex:none;min-width:34px;height:30px;border-radius:9px;border:1px solid rgba(110,231,255,.3);background:rgba(110,231,255,.08);color:#cfefff;font-size:13px;cursor:pointer;padding:0 8px}
#v52-quick-card .qc-ico:hover{background:rgba(110,231,255,.18)}
body.touch-ui #v52-quick-card .qc-ico{min-width:44px;min-height:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;font-size:15px}
@media (pointer:coarse),(max-width:1180px){#v52-quick-card .qc-ico{min-width:44px;min-height:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;font-size:15px}}
#v52-quick-card .qc-title{font:700 20px/1.2 system-ui,sans-serif;margin:2px 0 4px;color:#fff}
#v52-quick-card .qc-text{color:#bcd6ec;font-size:14.5px;margin-bottom:10px}
#v52-quick-card .qc-q{font:600 17px/1.35 system-ui,sans-serif;color:#fff;margin:2px 0 12px}
#v52-quick-card .qc-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}
#v52-quick-card .qc-opt{min-height:50px;padding:10px 12px;border-radius:12px;border:1px solid rgba(160,210,255,.26);background:rgba(255,255,255,.05);color:#eaf6ff;font:600 14.5px/1.25 system-ui,sans-serif;text-align:left;cursor:pointer;display:flex;gap:8px;align-items:center}
#v52-quick-card .qc-opt b{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:rgba(110,231,255,.16);color:#9feeff;font-size:12px}
#v52-quick-card .qc-opt:hover:not(:disabled){background:rgba(110,231,255,.14);border-color:rgba(110,231,255,.6)}
#v52-quick-card .qc-opt.ok{background:rgba(76,227,160,.22);border-color:#4ce3a0}
#v52-quick-card .qc-opt.bad{background:rgba(255,96,96,.18);border-color:#ff7070}
#v52-quick-card .qc-opt:disabled{cursor:default}
#v52-quick-card .qc-fb{font-size:14px;color:#cfe6f7;margin:0 0 10px}
#v52-quick-card .qc-fb b{color:#ffd666}
#v52-quick-card .qc-fb.miss b{color:#9fd8ff}
#v52-quick-card .qc-acts{display:flex;gap:8px;flex-wrap:wrap}
#v52-quick-card .qc-btn{flex:1 1 auto;min-height:46px;padding:0 16px;border-radius:12px;border:1px solid rgba(160,210,255,.26);background:rgba(255,255,255,.05);color:#d9ecfb;font:600 14.5px/1 system-ui,sans-serif;cursor:pointer}
#v52-quick-card .qc-btn.primary{flex:2 1 auto;background:linear-gradient(180deg,#3fd2ff,#1b8fd6);border-color:#7fe9ff;color:#03121f;font-weight:800}
#v52-quick-card .qc-btn.race{flex:1 1 auto;background:linear-gradient(180deg,rgba(255,209,102,.24),rgba(230,154,36,.18));border-color:rgba(255,209,102,.62);color:#ffe8a3;font-weight:700}
#v52-quick-card .qc-btn:hover{filter:brightness(1.1)}
#v52-quick-card.burst{animation:v52qcPop .5s ease}
@keyframes v52qcPop{0%{box-shadow:0 0 0 0 rgba(255,214,102,.7)}100%{box-shadow:0 0 0 26px rgba(255,214,102,0)}}
@media (max-width:520px){#v52-quick-card .qc-opts{grid-template-columns:1fr}}
.ops-read{margin-left:auto;min-height:28px;padding:0 10px;border-radius:8px;border:1px solid rgba(110,231,255,.32);background:rgba(110,231,255,.08);color:#cfefff;font:600 11px/1 system-ui,sans-serif;cursor:pointer}
#challenge-modal .ops-badge{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#challenge-modal .ch-opt,#challenge-modal .v5-dil-opt,#challenge-modal .v5-spec-opt,#challenge-modal .ops-rank-item,#descent-quiz .dq-opt{min-height:46px}
#challenge-modal .ch-question{font-size:17px;line-height:1.35}
.ops-intro.slim{display:flex;flex-direction:column;align-items:center;gap:12px;padding:10px 4px 6px;text-align:center}
.ops-intro.slim h3{margin:0;font-size:22px}
.ops-intro.slim .ops-best{opacity:.75;font-size:13px}
.ops-intro.slim .ch-next-btn.primary{min-height:52px;min-width:220px;font-size:17px}
.ops-intro.slim .v5-tracks-wrap,.ops-intro.slim .ch-diffs{justify-content:center}
`;
  document.head.appendChild(st);
}

function _qtCard() {
  _qtInjectStyle();
  let el = document.getElementById('v52-quick-card');
  if (!el) {
    el = document.createElement('div');
    el.id = 'v52-quick-card';
    el.className = 'hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-live', 'polite');
    el.addEventListener('pointerdown', e => {
      e.stopPropagation();
      if (_qtIsQuestionStage()) _qtArmQuestionAutoCollapse(12000);
      else if (QT.autoT) { clearTimeout(QT.autoT); QT.autoT = 0; }
    });
    document.body.appendChild(el);
    window.addEventListener('keydown', _qtKey, true);
    document.addEventListener('pointerdown', e => {
      if (!QT.stage || QT.collapsed || el.contains(e.target) || QT.pillEl?.contains(e.target)) return;
      // An unanswered question (or surface discovery card) never closes on a stray tap
      // (e.g. steering stick / tap-to-walk); walking collapses it cleanly to #v7-trivia-pill.
      if (_qtIsQuestionStage()) return;
      if (QT.stage === 'info' && typeof G !== 'undefined' && G?.phase === 'surface') return;
      closeQuickCard();
    }, true);
  }
  QT.el = el;
  return el;
}

function _qtWords(s) {
  return new Set(_qtClean(s).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 4));
}

// Unified question pool for a body: world bank, descent micro bank, exo bank.
function _qtPool(bodyId) {
  const out = [];
  const push = (id, q, choices, answer, explain) => {
    if (!q || !Array.isArray(choices) || choices.length < 2 || answer == null) return;
    out.push({ id, q, choices, answer, explain: explain || '' });
  };
  (EXO_QUICK_TRIVIA[bodyId] || []).forEach((x, i) => push(`exo:${bodyId}:${i}`, x.q, x.choices, x.answer, x.explain));
  try {
    if (typeof EXOPLANET_TRIVIA !== 'undefined') (EXOPLANET_TRIVIA[bodyId] || []).forEach((x, i) => push(`exot:${bodyId}:${i}`, x.q, x.options || x.choices, x.ans ?? x.answer, x.explain));
  } catch {}
  const m = (typeof WORLD_MISSIONS !== 'undefined') ? WORLD_MISSIONS.find(x => x.bodyId === bodyId) : null;
  if (m?.challenges) {
    for (const d of Object.keys(m.challenges)) {
      (m.challenges[d] || []).forEach((x, i) => {
        if (x.type === 'math' && x.q.length > 110) return; // long word problems read badly aloud
        push(`wm:${bodyId}:${d}:${i}`, x.q, x.options, x.ans, x.explain);
      });
    }
  }
  try {
    if (typeof DESCENT_MICRO_BANK !== 'undefined') {
      DESCENT_MICRO_BANK.filter(x => x.body === bodyId).forEach(x => push(`dm:${x.id}`, x.q, x.options, x.ans, x.explain));
    }
  } catch {}
  return out;
}

// Generated fallback so any body (or unknown id) still gets a fair question.
function _qtGenerated(bodyId) {
  try {
    const meta = getBodyMeta(bodyId);
    if (!meta || meta.id !== bodyId || typeof WORLD_MISSIONS === 'undefined') return null; // getBodyMeta falls back to Earth
    const others = shuffled(WORLD_MISSIONS.map(x => getBodyMeta(x.bodyId)).filter(b => b && b.id !== meta.id && b.landmark)).slice(0, 3);
    if (meta.landmark && others.length === 3) {
      const choices = shuffled([meta.name, ...others.map(o => o.name)]);
      return { id: `gen:lm:${meta.id}`, q: `Which world is home to ${meta.landmark.replace(/\s*\(.*\)\s*/, '')}?`, choices, answer: choices.indexOf(meta.name), explain: `${meta.landmark} is on ${meta.name}. ${meta.fact || ''}`.trim() };
    }
  } catch {}
  return null;
}

function _qtPick(bodyId, topic = '') {
  if (QT.opts?.customQ && !QT.usedCustom) {
    QT.usedCustom = true;
    const c = QT.opts.customQ;
    const choices = c.choices || c.options || [];
    const answer = typeof c.answer === 'number' ? c.answer : (c.ans ?? choices.indexOf(c.answer));
    return { id: `custom:${c.q}`, q: c.q, choices, answer, explain: c.explain || '' };
  }
  const pool = _qtPool(bodyId);
  const recent = new Set(QT.recent);
  const kw = _qtWords(topic);
  let cands = pool.filter(x => !recent.has(x.id));
  if (!cands.length) { QT.recent = QT.recent.filter(id => !id.includes(`:${bodyId}`)); cands = pool.slice(); }
  let pick = null;
  if (cands.length) {
    const scored = cands.map(x => {
      let s = Math.random();
      if (kw.size) for (const w of _qtWords(`${x.q} ${x.explain}`)) if (kw.has(w)) s += 2;
      if (x.id.includes(`:${G.diff}:`)) s += 0.8;
      return { x, s };
    }).sort((a, b) => b.s - a.s);
    pick = scored[0].x;
  } else {
    pick = _qtGenerated(bodyId);
  }
  if (!pick) return null;
  QT.recent.push(pick.id);
  if (QT.recent.length > 24) QT.recent.shift();
  // Shuffle choices (max 4), tracking the answer.
  const idx = shuffled(pick.choices.map((_, i) => i)).slice(0, 4);
  if (!idx.includes(pick.answer)) idx[Math.floor(Math.random() * idx.length)] = pick.answer;
  return { ...pick, choices: idx.map(i => pick.choices[i]), answer: idx.indexOf(pick.answer) };
}

function _qtHead(tag, isNew) {
  return `<div class="qc-head"><span class="qc-tag ${isNew ? 'new' : ''}">${esc(tag)}</span>
    <button type="button" class="qc-ico" data-qc="read" aria-label="Read aloud">🔊</button>
    <button type="button" class="qc-ico" data-qc="close" aria-label="Close">✕</button></div>`;
}

function _qtBindCommon(el) {
  el.querySelector('[data-qc="close"]')?.addEventListener('click', e => { e.stopPropagation(); closeQuickCard(); });
  el.querySelector('[data-qc="read"]')?.addEventListener('click', e => { e.stopPropagation(); _qtSpeakStage(); });
  el.querySelectorAll('[data-qc="keep"]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); closeQuickCard(); }));
}

function _qtInfoSpeech(name, fact) {
  if (!fact) return name || '';
  const n = String(name || '').trim();
  const f = String(fact || '').trim();
  if (n && f.toLowerCase().startsWith(n.toLowerCase())) return f;
  return n ? [n, f] : f;
}

function _qtSpeakStage() {
  const o = QT.opts || {};
  if (QT.stage === 'info') _speakQuestion(_qtInfoSpeech(o.name, o.fact));
  else if (QT.stage === 'trivia' && QT.q) _speakQuestion(QT.answered ? QT.q.explain : QT.q.q);
}

function _qtWorldName(bodyId) {
  try {
    if (EXO_QUICK_TRIVIA[bodyId] && typeof EXOPLANET_SYSTEMS !== 'undefined') {
      const ex = EXOPLANET_SYSTEMS.find(s => s.id === bodyId);
      if (ex) return ex.name;
    }
  } catch {}
  if (EXO_QUICK_TRIVIA[bodyId]) return bodyId;
  try { return getBodyMeta(bodyId)?.name || ''; } catch { return ''; }
}

// Stage 1: discovery info. Caller awards any discovery crystals; `reward` is display only.
const _qtPendingDiscoveries = [];
function showFeatureDiscovery(arg = {}) {
  // Accept a raw surface feature ({ def, scanned }) as well as the plain options object.
  if (arg && arg.def && !arg.name) {
    arg = { bodyId: arg.bodyId || surface?.bodyId, featId: arg.def.id || '', name: arg.def.name, fact: arg.def.fact, isNew: !arg.scanned, kind: arg.def.kind || 'landmark' };
  }
  // Never clobber an active unanswered trivia question (e.g. walking through a ? orb right before reaching a landmark)
  if (_qtIsQuestionStage()) {
    if (!_qtPendingDiscoveries.some(p => p?.name === arg?.name)) _qtPendingDiscoveries.push(arg);
    return false;
  }
  const { bodyId = surface?.bodyId, name, fact, isNew = false, kind = 'landmark', reward = 12, onDone = null } = arg || {};
  let featId = arg?.featId || arg?.id || arg?.def?.id || '';
  if (!featId && bodyId && name) {
    try {
      const specFeats = (typeof SURFACE_SPECS !== 'undefined' && SURFACE_SPECS[bodyId]?.features) || [];
      const hit = specFeats.find(f => f && f.name === name);
      if (hit?.id) featId = hit.id;
      else if (typeof surface !== 'undefined' && Array.isArray(surface?.features)) {
        const sf = surface.features.find(f => f?.def?.name === name);
        if (sf?.def?.id) featId = sf.def.id;
      }
    } catch {}
  }
  const el = _qtCard();
  const world = _qtWorldName(bodyId);
  const short = _qtFirstSentence(fact);
  QT.opts = { bodyId, featId, name: name || world, fact: short, isNew, kind, onDone, worldName: world, topic: `${name || ''} ${fact || ''}` };
  QT.usedCustom = false; QT.count = 0; QT.correct = 0;
  QT.stage = 'info'; QT.q = null; QT.answered = false; QT.collapsed = false; QT.openedAt = performance.now();
  _qtHidePill(); _qtStopInterruptWatch();
  const mediaEntry = window.NasaMediaArchive?.getForLandmark?.(bodyId, featId, QT.opts.name)
    || window.NasaMediaArchive?.getForWorld?.(bodyId) || null;
  const mediaHtml = mediaEntry ? (window.NasaMediaArchive.renderInlineStrip(mediaEntry, { compact: true }) || '') : '';
  const canRace = (typeof G !== 'undefined' && G?.phase === 'surface')
    && !!(window.SurfaceExpedition && typeof window.SurfaceExpedition.startLandmarkRoute === 'function');
  const tag = isNew ? `Discovered · +${reward} ◆` : (world || 'Discovery');
  el.innerHTML = `${_qtHead(tag, isNew)}
    <div class="qc-title">${esc(QT.opts.name)}</div>
    ${short ? `<div class="qc-text">${esc(_qtClean(short))}</div>` : ''}
    ${mediaHtml}
    <div class="qc-acts">
      <button type="button" class="qc-btn primary" data-qc="trivia">❓ Quick Trivia (+15 ◆) →</button>
      ${canRace ? '<button type="button" class="qc-btn race" data-qc="race">⚡ Race Rings</button>' : ''}
      <button type="button" class="qc-btn" data-qc="keep">Keep Exploring</button>
    </div>`;
  _qtBindCommon(el);
  if (mediaEntry) {
    el.querySelectorAll('[data-v9-open-theater]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        clearTimeout(QT.autoT); QT.autoT = 0;
        const playVideo = btn.getAttribute('data-v9-play-video') === '1';
        window.NasaMediaArchive?.openTheater?.(mediaEntry, { playVideo });
      });
    });
  }
  el.querySelector('[data-qc="trivia"]').addEventListener('click', e => { e.stopPropagation(); _qtRenderTrivia(); });
  el.querySelector('[data-qc="race"]')?.addEventListener('click', e => {
    e.stopPropagation();
    closeQuickCard();
    try { window.SurfaceExpedition?.startLandmarkRoute?.(bodyId, featId); } catch {}
  });
  try {
    window.dispatchEvent(new CustomEvent('sso:landmark-scan', {
      detail: { bodyId, featId, name: QT.opts.name, isNew: !!isNew, kind }
    }));
  } catch {}
  if (_qtCinematicBusy()) {
    collapseActiveTriviaToPill('cinematic');
    return true;
  }
  el.classList.remove('hidden', 'burst');
  window.ModalStack?.push('quick-card', closeQuickCard);
  _speakQuestion(_qtInfoSpeech(QT.opts.name, short));
  clearTimeout(QT.autoT);
  QT.autoT = setTimeout(() => { if (QT.stage === 'info' && !QT.collapsed) closeQuickCard(); }, 18000);
  _qtStartInterruptWatch();
  return true;
}

// Opens straight into one spoken question (orbs, beacons, exoplanets, photo bonus).
function openQuickTrivia({ bodyId, worldName, title, fact, customQ, onDone = null } = {}) {
  _qtCard();
  QT.opts = { bodyId, name: title || '', fact: fact || '', onDone, worldName: worldName || _qtWorldName(bodyId), customQ, topic: `${title || ''} ${fact || ''}` };
  QT.usedCustom = false; QT.count = 0; QT.correct = 0;
  return _qtRenderTrivia();
}

function _qtRenderTrivia() {
  const el = _qtCard();
  const o = QT.opts || {};
  clearTimeout(QT.autoT); QT.autoT = 0;
  _qtStopInterruptWatch();
  _qtHidePill();
  const q = _qtPick(o.bodyId, o.topic);
  if (!q) { closeQuickCard(); return false; }
  QT.stage = 'trivia'; QT.q = q; QT.answered = false; QT.collapsed = false; QT.openedAt = performance.now();
  const tag = `Trivia${o.worldName ? ' · ' + o.worldName : ''} · +15 ◆`;
  const header = o.name && QT.count === 0
    ? `<div class="qc-title" style="font-size:15px;opacity:0.86;margin-bottom:4px">${esc(o.name)}</div>` : '';
  el.innerHTML = `${_qtHead(tag, false)}${header}
    <div class="qc-q">${esc(_qtClean(q.q))}</div>
    <div class="qc-opts">${q.choices.map((c, i) => `<button type="button" class="qc-opt" data-i="${i}"><b>${i + 1}</b><span>${esc(_qtClean(c))}</span></button>`).join('')}</div>
    <div class="qc-fb hidden"></div>
    <div class="qc-acts hidden"><button type="button" class="qc-btn primary" data-qc="again">Another Question</button><button type="button" class="qc-btn" data-qc="keep">Keep Exploring</button></div>`;
  _qtBindCommon(el);
  el.querySelectorAll('.qc-opt').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); _qtAnswer(Number(b.dataset.i)); }));
  el.querySelector('[data-qc="again"]').addEventListener('click', e => { e.stopPropagation(); _qtRenderTrivia(); });
  if (_qtCinematicBusy()) {
    collapseActiveTriviaToPill('cinematic');
    return true;
  }
  el.classList.remove('hidden', 'burst');
  window.ModalStack?.push('quick-card', closeQuickCard);
  _qtArmQuestionAutoCollapse(9000);
  _qtStartInterruptWatch();
  _speakQuestion(q.q);
  return true;
}

function _qtAnswer(i) {
  const q = QT.q, el = QT.el;
  if (!q || QT.answered || !el || i < 0 || i >= q.choices.length) return;
  QT.answered = true;
  QT.collapsed = false;
  clearTimeout(QT.autoT); QT.autoT = 0;
  _qtStopInterruptWatch();
  _qtHidePill();
  QT.count++;
  const ok = i === q.answer;
  if (ok) QT.correct++;
  el.querySelectorAll('.qc-opt').forEach((b, k) => {
    b.disabled = true;
    if (k === q.answer) b.classList.add('ok');
    else if (k === i && !ok) b.classList.add('bad');
  });
  const pay = ok ? 15 : 5;
  SAVE.crystals = (SAVE.crystals || 0) + pay;
  persistSave();
  try { updateHudReadouts(); } catch {}
  if (ok) {
    audio?.fanfare?.();
    el.classList.remove('burst'); void el.offsetWidth; el.classList.add('burst');
    try {
      if (G.phase === 'surface' && surface?.astronaut && surface.fx) {
        surface.fx.burst(surface.astronaut.root.position.clone().add(new THREE.Vector3(0, 2, 0)), { count: 40, speed: 8, size: 0.45, life: 1.1, colors: [0xffd24a, 0x4ce3a0, 0x55e2ff, 0xffffff] });
      }
    } catch {}
  } else audio?.boop?.();
  const exp = _qtClean(_qtFirstSentence(q.explain));
  const fb = el.querySelector('.qc-fb');
  fb.className = `qc-fb ${ok ? '' : 'miss'}`;
  fb.innerHTML = `<b>${ok ? 'Correct! +15 ◆' : 'Nice try · +5 ◆'}</b> ${esc(exp)}`;
  el.querySelector('.qc-acts').classList.remove('hidden');
  el.querySelector('[data-qc="again"]')?.focus({ preventScroll: true });
  _speakQuestion(ok ? `Correct. ${exp}` : exp);
  QT.openedAt = performance.now();
  _qtStartInterruptWatch();
  QT.autoT = setTimeout(() => { if (QT.stage === 'trivia' && QT.answered) closeQuickCard(); }, 14000);
}

function closeQuickCard() {
  _qtHidePill();
  _qtStopInterruptWatch();
  window.ModalStack?.remove('quick-card');
  if (!QT || !QT.stage) return;
  const o = QT.opts, res = { answered: QT.count, correct: QT.correct };
  QT.stage = null; QT.q = null; QT.answered = false; QT.collapsed = false; QT.opts = null;
  clearTimeout(QT.autoT); QT.autoT = 0;
  _stopSpeech();
  QT.el?.classList.add('hidden');
  try { o?.onDone?.(res); } catch {}
  if (_qtPendingDiscoveries.length && typeof G !== 'undefined' && G.state === 'run' && G.phase === 'surface') {
    const next = _qtPendingDiscoveries.shift();
    setTimeout(() => { if (!QT.stage && G.phase === 'surface') showFeatureDiscovery(next); }, 120);
  }
}

function _qtKey(e) {
  if (!QT.stage || QT.collapsed || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  const k = e.key;
  if (k === 'Escape') {
    e.preventDefault(); e.stopImmediatePropagation();
    if (window.ModalStack?.top()) window.ModalStack.handleEscape();
    else closeQuickCard();
    return;
  }
  const lk = k.length === 1 ? k.toLowerCase() : k;
  if (_qtCanCollapseToPill() && ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(lk)) {
    const onSurface = typeof G !== 'undefined' && G?.phase === 'surface';
    const graceMs = onSurface ? 800 : 450;
    if (performance.now() - (QT.openedAt || 0) >= graceMs) {
      collapseActiveTriviaToPill('move');
    }
    return;
  }
  if (QT.stage === 'trivia' && QT.answered && typeof G !== 'undefined' && G?.phase === 'surface' &&
      ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(lk) &&
      performance.now() - (QT.openedAt || 0) >= 800) {
    closeQuickCard();
    return;
  }
  if (_qtIsQuestionStage() && /^[1-4]$/.test(k)) {
    e.preventDefault(); e.stopImmediatePropagation(); _qtAnswer(Number(k) - 1); return;
  }
  if (k === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
    const b = QT.el?.querySelector(QT.stage === 'info' ? '[data-qc="trivia"]' : (QT.answered ? '[data-qc="again"]' : null));
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); b.click(); }
  }
}

window.__openFeatureDiscovery = showFeatureDiscovery;
window.__openQuickTrivia = openQuickTrivia;
window.__closeQuickCard = closeQuickCard;
window.__collapseActiveTriviaToPill = collapseActiveTriviaToPill;
window.__expandTriviaPill = _qtExpandFromPill;
