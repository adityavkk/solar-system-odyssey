// ============================================================================
// 05e-challenge.js — Trivia / Reading / Math challenge panel + fact sheet.
//
// v2: option order shuffled per question (v1's answer was never D and was C
// only 21% of the time), 1-4 / A-D keys, a hint that removes a wrong option
// after two misses, crystals only on the first solve of each question,
// progress dots and an end-of-rank summary instead of silently wrapping.
// ============================================================================
const CH = {
  q: null,        // current question
  order: [],      // display slot -> original option index
  misses: 0,
  removed: new Set(),
  answered: false,
  list: []
};

function quizLog(bodyId) {
  SAVE.quizDone = SAVE.quizDone || {};
  return (SAVE.quizDone[bodyId] = SAVE.quizDone[bodyId] || {});
}

function openChallengeModal(tab = 'quiz') {
  if (!G.curBase) return;
  if (surface.scan) surface.cancelScan();
  pointer.reset();
  keysDown.clear();
  G.challengeOpen = true;
  G.challengeTab = tab;
  // Resume at the first unsolved question of the current rank.
  const m = G.curBase.mission;
  const list = m.challenges[G.diff] || m.challenges.medium;
  const log = quizLog(m.bodyId);
  const firstOpen = list.findIndex((_, i) => !log[`${G.diff}:${i}`]);
  G.challengeIdx = firstOpen >= 0 ? firstOpen : 0;
  show('challenge-modal', true);
  show('surf-prompt', false);
  syncBodyClasses();
  renderChallengeModal();
}

function closeChallengeModal() {
  if (!G.challengeOpen && $('challenge-modal').classList.contains('hidden')) return;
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

  $('cm-title').textContent = `${meta.name} · Field Missions`;
  $('cm-sub').textContent = `${meta.kind} · ${meta.au} · ${meta.landmark}`;

  document.querySelectorAll('.cm-tab').forEach(b => {
    const on = b.dataset.tab === G.challengeTab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  show('cm-pane-quiz', G.challengeTab === 'quiz');
  show('cm-pane-facts', G.challengeTab === 'facts');

  if (G.challengeTab === 'facts') { renderFactSheet(meta); return; }

  const list = CH.list = m.challenges[G.diff] || m.challenges.medium;
  if (G.challengeIdx >= list.length) { renderRankSummary(m, list); return; }
  const q = CH.q = list[G.challengeIdx];
  CH.order = shuffled(q.options.map((_, i) => i));
  CH.misses = 0;
  CH.removed = new Set();
  CH.answered = false;
  G.challengeAnswered = false;
  const log = quizLog(m.bodyId);

  const badgeMap = { trivia: 'ASTRONOMY TRIVIA', reading: 'READING COMPREHENSION', math: 'COSMIC MATH PUZZLE' };
  const diffBar = ['easy', 'medium', 'hard'].map(d =>
    `<button class="ch-diff-btn ${G.diff === d ? 'on' : ''}" data-d="${d}">${DIFF_CONFIG[d].label}</button>`
  ).join('');
  const dots = list.map((_, i) =>
    `<i class="ch-dot ${log[`${G.diff}:${i}`] ? 'ok' : ''} ${i === G.challengeIdx ? 'cur' : ''}"></i>`
  ).join('');
  const passageHtml = q.passage ? `<div class="ch-passage"><b>Field Log:</b> ${q.passage}</div>` : '';
  const optsHtml = CH.order.map((orig, slot) =>
    `<button class="ch-opt" data-slot="${slot}"><span class="ch-let">${'ABCD'[slot]}</span><span>${q.options[orig]}</span></button>`
  ).join('');

  $('cm-quiz-body').innerHTML = `
    <div class="ch-top-row">
      <span class="ch-type">${badgeMap[q.type] || 'CHALLENGE'} · ${G.challengeIdx + 1} / ${list.length}</span>
      <div class="ch-diffs">${diffBar}</div>
    </div>
    <div class="ch-dots" aria-hidden="true">${dots}</div>
    ${passageHtml}
    <div class="ch-question" id="ch-question">${q.q}</div>
    <div class="ch-options" role="group" aria-labelledby="ch-question">${optsHtml}</div>
    <div id="ch-feedback" class="ch-feedback hidden" aria-live="polite"></div>
    <div class="ch-keys">Keys 1-4 or A-D to answer · Enter for next</div>
  `;

  $('cm-quiz-body').querySelectorAll('.ch-diff-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      G.diff = btn.dataset.d; SAVE.diff = G.diff; persistSave();
      updateHudReadouts(); G.challengeIdx = 0; renderChallengeModal();
    });
  });
  $('cm-quiz-body').querySelectorAll('.ch-opt').forEach(btn => {
    btn.addEventListener('click', () => answerChallenge(Number(btn.dataset.slot)));
  });
}

function answerChallenge(slot) {
  const q = CH.q, m = G.curBase?.mission;
  if (!q || !m || CH.answered || G.challengeTab !== 'quiz') return;
  if (slot < 0 || slot >= CH.order.length || CH.removed.has(slot)) return;
  const btn = $('cm-quiz-body').querySelector(`.ch-opt[data-slot="${slot}"]`);
  if (!btn || btn.disabled) return;
  const fb = $('ch-feedback');

  if (CH.order[slot] !== q.ans) {
    CH.misses++;
    btn.classList.add('wrong');
    btn.disabled = true;
    CH.removed.add(slot);
    audio.boop();
    fb.className = 'ch-feedback try';
    fb.textContent = 'Not quite. Try another answer.';
    if (CH.misses === 2) {
      // Hint: knock out one more wrong option.
      const wrong = CH.order.map((o, s) => s).filter(s => CH.order[s] !== q.ans && !CH.removed.has(s));
      if (wrong.length) {
        const s = wrong[Math.floor(Math.random() * wrong.length)];
        CH.removed.add(s);
        const b = $('cm-quiz-body').querySelector(`.ch-opt[data-slot="${s}"]`);
        if (b) { b.classList.add('removed'); b.disabled = true; }
        fb.textContent = 'Hint: one more wrong answer removed.';
      }
    }
    return;
  }

  CH.answered = true;
  G.challengeAnswered = true;
  btn.classList.add('correct');
  audio.fanfare();
  const log = quizLog(m.bodyId);
  const key = `${G.diff}:${G.challengeIdx}`;
  const first = !log[key];
  log[key] = true;
  stampWorld(m.bodyId, 'quiz');
  if (first) {
    SAVE.crystals = (SAVE.crystals || 0) + 10;
    SAVE.stars = (SAVE.stars || 0) + 1;
  }
  persistSave();
  updateHudReadouts();
  renderNavigators();
  renderSurfaceProgress();
  $('cm-quiz-body').querySelector('.ch-dot.cur')?.classList.add('ok');

  const hasMore = G.challengeIdx + 1 < CH.list.length;
  fb.className = 'ch-feedback ok';
  fb.innerHTML = `
    <div><b>Correct!${first ? ' +10 Star Crystals' : ''}</b> ${q.explain}</div>
    <div class="ch-next-row"><button class="ch-next-btn" id="btn-ch-next">${hasMore ? 'Next Question' : 'Finish Rank'}</button></div>
  `;
  $('btn-ch-next').onclick = () => { G.challengeIdx++; renderChallengeModal(); };
  $('btn-ch-next').focus({ preventScroll: true });
  speech.say(`Correct. ${q.explain}`, { pitch: 1.12 });
  checkWorldComplete(m.bodyId);
}

function renderRankSummary(m, list) {
  const log = quizLog(m.bodyId);
  const solved = list.filter((_, i) => log[`${G.diff}:${i}`]).length;
  const nextRank = G.diff === 'easy' ? 'medium' : G.diff === 'medium' ? 'hard' : null;
  $('cm-quiz-body').innerHTML = `
    <div class="ch-summary">
      <h3>${DIFF_CONFIG[G.diff].label} rank complete</h3>
      <p>${solved} of ${list.length} questions solved on ${getBodyMeta(m.bodyId).name}.</p>
      <div class="ch-next-row">
        <button class="ch-next-btn" id="btn-ch-replay">Replay Rank</button>
        ${nextRank ? `<button class="ch-next-btn primary" id="btn-ch-up">Try ${DIFF_CONFIG[nextRank].label}</button>` : ''}
        <button class="ch-next-btn" id="btn-ch-done">Back to Exploring</button>
      </div>
    </div>
  `;
  $('btn-ch-replay').onclick = () => { G.challengeIdx = 0; renderChallengeModal(); };
  $('btn-ch-done').onclick = closeChallengeModal;
  if (nextRank) {
    $('btn-ch-up').onclick = () => {
      G.diff = nextRank; SAVE.diff = G.diff; persistSave(); updateHudReadouts();
      G.challengeIdx = 0; renderChallengeModal();
    };
  }
  ($('btn-ch-up') || $('btn-ch-done')).focus({ preventScroll: true });
}

// Keyboard handling while the modal is open. Returns true if consumed.
function challengeKey(e, k) {
  if (!G.challengeOpen) return false;
  if (k === 'Escape') { closeChallengeModal(); return true; }
  if (G.challengeTab !== 'quiz') return false;
  const slot = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
  if (slot >= 0 && !CH.answered) { answerChallenge(slot); return true; }
  if (k === 'Enter' && CH.answered) { $('btn-ch-next')?.click(); return true; }
  return false;
}
