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

function openChallengeModal(tab = 'quiz') {
  if (!G.curBase) return;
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
  syncBodyClasses();
  renderChallengeModal();
}

function closeChallengeModal() {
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
  $('cm-title').textContent = `${meta.name} · Mission Control Ops`;
  $('cm-sub').textContent = `${meta.kind} · ${meta.au} · ${meta.landmark}`;
  document.querySelectorAll('.cm-tab').forEach(b => {
    const on = b.dataset.tab === G.challengeTab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  show('cm-pane-quiz', G.challengeTab === 'quiz');
  show('cm-pane-facts', G.challengeTab === 'facts');
  if (G.challengeTab === 'facts') {
    stopOpsTimer();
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
    <div class="ops-intro">
      <div class="ops-eyebrow">CROSS-SUBJECT RUN · 6 CARDS · ${OPS_TIME[G.diff] || 30}s EACH</div>
      <h3>Play across science, Earth, math &amp; culture</h3>
      <ul class="ops-rules">
        <li><b>Tactile puzzles:</b> estimation sliders, scale duels, orbital Earth pinpoint, spectra &amp; Golden Record audio</li>
        <li><b>Apollo-13 dilemmas</b> + classic narrated logs, gravity scales &amp; signal decoding</li>
        <li><b>First-try answers</b> grow your streak multiplier up to <b>x3</b></li>
      </ul>
      <div class="ops-best">${best ? `Personal best <b>${best.score.toLocaleString()}</b> · grade <b>${best.grade}</b>` : 'No run logged on this world yet'}</div>
      <div class="ch-diffs">${diffBar}</div>
      <div class="v5-tracks-wrap">
        <span id="ops-tracks" style="display:contents"></span>
        <button type="button" class="v5-tr-chip ${dqOn ? 'on' : ''}" id="ops-descent-toggle" style="--tc:#6ee7ff" title="Toggle pre-landing Descent Clearance radio prompts"><span>📻</span><em>Descent Radio: ${dqOn ? 'ON' : 'OFF'}</em></button>
      </div>
      <div class="ch-next-row"><button class="ch-next-btn primary" id="btn-ops-start">Start Run</button></div>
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
    if (em) em.textContent = `Descent Radio: ${on ? 'ON' : 'OFF'}`;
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
  if (typeof V5Learning !== 'undefined' && V5Learning.isV5Kind(c.kind)) {
    $('cm-quiz-body').innerHTML = `${opsHudHtml()}
      <div class="ops-card"><div class="ops-badge">${c.badge} · CARD ${r.idx + 1} / ${r.cards.length}</div></div>
      <div id="ch-feedback" class="ch-feedback hidden" aria-live="polite"></div>`;
    V5Learning.renderOpsCard(c, $('cm-quiz-body'), (how, misses = 0) => {
      CH.misses = misses;
      opsResolve(how);
    });
    startOpsTimer();
    return;
  }
  let body = '';
  if (c.kind === 'choice') {
    CH.order = shuffled(c.options.map((_, i) => i));
    // field log stays encrypted until a miss, so the bank question is a real recall test
    body = `${c.passage ? `<div class="ch-passage ops-log locked" id="ops-log"><b>Field Log</b> <em class="ops-log-tag">encrypted · decrypts after a miss</em><span class="ops-log-txt">${c.passage}</span></div>` : ''}
      <div class="ch-question" id="ch-question">${c.q}</div>
      <div class="ch-options" role="group" aria-labelledby="ch-question">${CH.order.map((orig, slot) =>
        `<button class="ch-opt" data-slot="${slot}"><span class="ch-let">${'ABCD'[slot]}</span><span>${c.options[orig]}</span></button>`).join('')}</div>
      <div class="ch-keys">Keys 1-4 or A-D</div>`;
  } else if (c.kind === 'rank') {
    body = `<div class="ch-question" id="ch-question">${c.q}</div>
      <div class="ops-rank">${c.items.map((it, i) =>
        `<button class="ops-rank-item" data-id="${it.id}"><span class="ch-let">${i + 1}</span><span>${it.name}</span><i class="ops-rank-n"></i></button>`).join('')}</div>
      <div class="ch-keys">Tap in order · keys 1-4</div>`;
  } else {
    const slots = c.word.split('').map((ch, i) => `<span class="ops-slot ${i < c.reveal ? 'fill pre' : ''}">${i < c.reveal ? ch : ''}</span>`).join('');
    CH.picked = c.word.slice(0, c.reveal).split('').map(() => -1);
    body = `<div class="ch-question" id="ch-question">${c.q}</div>
      <div class="ch-passage ops-clue">${c.clue}</div>
      <div class="ops-slots">${slots}</div>
      <div class="ops-tiles">${c.tiles.map((t, k) => `<button class="ops-tile" data-k="${k}">${t.ch}</button>`).join('')}</div>
      <div class="ch-keys">Tap tiles or type the letters</div>`;
  }
  $('cm-quiz-body').innerHTML = `${opsHudHtml()}
    <div class="ops-card"><div class="ops-badge">${c.badge} · CARD ${r.idx + 1} / ${r.cards.length}</div>${body}</div>
    <div id="ch-feedback" class="ch-feedback hidden" aria-live="polite"></div>`;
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
    opsMiss('Not quite. Streak reset, but you can still solve it.');
    const log = $('ops-log');
    if (log?.classList.contains('locked')) { log.classList.remove('locked'); $('ch-feedback').textContent = 'Not quite. Field log decrypted, read it and try again.'; }
    if (CH.misses === 2) {
      const wrong = CH.order.map((o, s) => s).filter(s => CH.order[s] !== c.ans && !CH.removed.has(s));
      if (wrong.length) {
        const s = pickOne(wrong);
        CH.removed.add(s);
        const b = $('cm-quiz-body').querySelector(`.ch-opt[data-slot="${s}"]`);
        if (b) { b.classList.add('removed'); b.disabled = true; }
        $('ch-feedback').textContent = 'Hint: one more wrong answer removed.';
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
    : how === 'wrong' ? (c.kind === 'dilemma' ? 'Mission lesson:' : 'Not quite —')
    : res === 'first' ? `+${pts} · streak ${r.streak}${r.streak >= 2 ? ` (x${opsMult().toFixed(1)} next)` : ''}`
    : `+${pts} · solved`;
  const hasMore = r.idx + 1 < r.cards.length;
  const fb = $('ch-feedback');
  fb.className = `ch-feedback ${failed ? 'try' : 'ok'}`;
  fb.innerHTML = `<div><b>${head}</b> ${c.explain}</div>
    <div class="ch-next-row"><button class="ch-next-btn primary" id="btn-ch-next">${hasMore ? 'Next Card' : 'Finish Run'}</button></div>`;
  $('btn-ch-next').onclick = () => {
    if (typeof V5Learning !== 'undefined') V5Learning.stopGoldenAudio?.();
    r.idx++;
    renderChallengeModal();
  };
  $('btn-ch-next').focus({ preventScroll: true });
  if (c.bankIdx !== undefined && how === 'solved') speech.say(`Correct. ${c.explain}`, { pitch: 1.12 });
}

function renderOpsSummary(m) {
  stopOpsTimer();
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
        <button class="ch-next-btn" id="btn-ch-done">Back to Exploring</button>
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
  if (k === 'Escape') { closeChallengeModal(); return true; }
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
