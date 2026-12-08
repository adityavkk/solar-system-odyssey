// ============================================================================
// 05k-ops-puzzles.js — Mission Control Ops card generators. Builds a 6-card
// run per world mixing the hand-written question bank (narrated) with live
// puzzles generated from real world data:
//   gravity  "Your weight here"        (meta.gravity)
//   lag      "Radio light-lag"         (meta.au, light = 8.3 min / AU)
//   rank     "Order these worlds"      (au or diameter, tap in order)
//   spell    "Decode the signal"       (letter tiles from a landmark you saw)
// Card shapes: { kind: 'choice'|'rank'|'spell', badge, q, explain, ... }
// ============================================================================
const LIGHT_MIN_PER_AU = 8.32;

function numOf(str) {
  const m = String(str || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}

function fmtNum(v) {
  if (v >= 100) return Math.round(v).toLocaleString();
  if (v >= 10) return (Math.round(v * 10) / 10).toString();
  return (Math.round(v * 100) / 100).toString();
}

// Correct value + 3 plausible distractors, shuffled into a choice card.
function numericChoice(correct, distractors, unit, fmt = fmtNum) {
  const seen = new Set([fmt(correct)]);
  const opts = [correct];
  for (const d of distractors) {
    const k = fmt(d);
    if (!isFinite(d) || d <= 0 || seen.has(k)) continue;
    seen.add(k); opts.push(d);
    if (opts.length === 4) break;
  }
  let pad = 1.7;
  while (opts.length < 4) { const d = correct * pad; if (!seen.has(fmt(d))) { seen.add(fmt(d)); opts.push(d); } pad += 0.9; }
  return { options: opts.map(v => `${fmt(v)} ${unit}`), ans: 0 };
}

function genGravityCard(meta) {
  const g = numOf(meta.gravity);
  if (!isFinite(g) || g <= 0) return null;
  const kg = pickOne([24, 30, 36, 42]);
  const ans = kg * g;
  const gas = /gas|ice giant/i.test(meta.kind || '') || meta.id === 'sun';
  const where = meta.id === 'sun' ? 'if you could stand on the Sun’s glowing surface' : gas ? `at ${meta.name}’s cloud tops` : `on ${meta.name}`;
  const c = numericChoice(ans, [kg / g, ans * 2, ans / 2, kg], 'kg');
  return {
    kind: 'choice', badge: 'GRAVITY SCALE', track: 'math', ...c,
    q: `A space scale reads <b>${kg} kg</b> for you on Earth. What does it read ${where}? (gravity ${meta.gravity})`,
    explain: `${kg} × ${g} = ${fmtNum(ans)} kg. Your mass never changes, but ${meta.name}’s pull is ${meta.gravity} of Earth’s.`
  };
}

function genLagCard(meta) {
  const au = numOf(meta.au);
  if (!isFinite(au)) return null;
  if (meta.id === 'earth') return null;
  if (meta.id === 'moon') {
    const c = numericChoice(1.3, [8.3, 0.4, 13], 'seconds');
    return { kind: 'choice', badge: 'RADIO LIGHT-LAG', track: 'math', ...c,
      q: 'Radio travels at the speed of light. How long does a “hello” take to reach the Moon (384,400 km away)?',
      explain: '384,400 km ÷ 300,000 km/s ≈ 1.3 seconds. Apollo crews heard Houston with a tiny delay.' };
  }
  const dAU = meta.id === 'sun' ? 1 : Math.abs(au - 1);
  const min = dAU * LIGHT_MIN_PER_AU;
  const useHours = min > 90;
  const val = useHours ? min / 60 : min;
  const unit = useHours ? 'hours' : 'minutes';
  const c = numericChoice(val, [val * 2, val / 2, (au * LIGHT_MIN_PER_AU) / (useHours ? 60 : 1), val * 3.5], unit);
  const target = meta.id === 'sun' ? 'from the Sun to Earth' : `from Earth to ${meta.name} at its closest (about ${fmtNum(dAU)} AU)`;
  return { kind: 'choice', badge: 'RADIO LIGHT-LAG', track: 'math', ...c,
    q: `Light covers 1 AU in about 8.3 minutes. How long does a signal take to travel ${target}?`,
    explain: `${fmtNum(dAU)} AU × 8.3 min ≈ ${fmtNum(val)} ${unit}. Mission control can never “joystick” a probe that far away in real time.` };
}

function genRankCard(meta) {
  const pool = SOLAR_BODIES.filter(b => b.id !== meta.id && b.id !== 'sun');
  const byDist = Math.random() < 0.5;
  const key = byDist ? (b => numOf(b.au)) : (b => numOf(b.diameter));
  const self = SOLAR_BODIES.find(b => b.id === meta.id) || pool[0];
  const picks = [self];
  for (const b of shuffled(pool)) {
    if (picks.length >= 4) break;
    if (picks.every(p => Math.abs(key(p) - key(b)) / Math.max(key(p), key(b)) > 0.12)) picks.push(b);
  }
  if (picks.length < 4 || !picks.every(p => isFinite(key(p)))) return null;
  const order = [...picks].sort((a, b) => byDist ? key(a) - key(b) : key(b) - key(a));
  return {
    kind: 'rank', badge: byDist ? 'ORBIT ORDER' : 'SIZE RANKING', track: 'astronomy',
    q: byDist ? 'Tap these worlds from <b>closest to farthest</b> from the Sun.' : 'Tap these worlds from <b>largest to smallest</b> diameter.',
    items: shuffled(picks).map(p => ({ id: p.id, name: p.name, val: byDist ? p.au : p.diameter })),
    order: order.map(p => p.id),
    explain: order.map(p => `${p.name} (${byDist ? p.au : p.diameter})`).join(' → ')
  };
}

function genSpellCard(bodyId, diff) {
  const feats = SURFACE_SPECS[bodyId]?.features || [];
  const seen = SAVE.scannedLandmarks?.[bodyId] || {};
  const cands = [];
  for (const f of feats) {
    const words = f.name.split(/[^A-Za-z]+/).filter(w => w.length >= 4 && w.length <= 10 && !/^(crater|rover|site|deck|probe|overlook|basin|planitia|telescope)$/i.test(w));
    if (!words.length) continue;
    const w = words.sort((a, b) => b.length - a.length)[0];
    cands.push({ f, w, seen: !!seen[f.id] });
  }
  if (!cands.length) return null;
  const pickFrom = cands.filter(c => c.seen).length ? cands.filter(c => c.seen) : cands;
  const { f, w } = pickOne(pickFrom);
  const word = w.toUpperCase();
  const blank = '_'.repeat(word.length);
  const clue = f.fact.replace(new RegExp(w, 'gi'), blank);
  const letters = word.split('');
  if (diff === 'hard') for (const ch of shuffled('AEIOURSTLN'.split('').filter(c => !letters.includes(c))).slice(0, 2)) letters.push(ch);
  return {
    kind: 'spell', badge: 'DECODE THE SIGNAL', track: 'words', word, reveal: diff === 'easy' ? 1 : 0,
    q: `Garbled field log from ${getBodyMeta(bodyId).name}. Rebuild the missing name:`,
    clue, tiles: shuffled(letters.map((ch, i) => ({ ch, i }))),
    explain: `${f.name}: ${f.fact}`
  };
}

function bankCard(q, idx) {
  const badge = { trivia: 'ASTRONOMY TRIVIA', reading: 'FIELD LOG', math: 'NAV MATH' }[q.type] || 'MISSION BRIEF';
  const track = q.type === 'math' ? 'math' : 'astronomy';
  return { kind: 'choice', badge, track, q: q.q, passage: q.passage, options: q.options, ans: q.ans, explain: q.explain, bankIdx: idx };
}

// Six cards: weaves narrated bank questions, v4 live puzzles, AND v5 tactile
// cross-subject cards (estimation slider, scale duel, Earth map, spectra, Golden Record, dilemma).
function buildOpsRun(mission, diff) {
  const meta = getBodyMeta(mission.bodyId);
  const bankDiff = mission.challenges[diff] ? diff : (diff === 'adult' ? 'hard' : 'medium');
  const list = mission.challenges[bankDiff] || mission.challenges.medium || [];
  const log = SAVE.quizDone?.[mission.bodyId] || {};
  const idxs = list.map((_, i) => i);
  const orderedBank = [...shuffled(idxs.filter(i => !log[`${diff}:${i}`])), ...shuffled(idxs.filter(i => log[`${diff}:${i}`]))]
    .map(i => bankCard(list[i], i));
  const classicAll = shuffled([
    genGravityCard(meta),
    genSpellCard(mission.bodyId, bankDiff),
    genLagCard(meta),
    genRankCard(meta),
  ].filter(Boolean));

  const hasV5 = typeof V5Learning !== 'undefined';
  const activeTracks = hasV5 ? V5Learning.getTracks?.() : null;
  const trSet = Array.isArray(activeTracks) && activeTracks.length ? new Set(activeTracks) : null;
  const hasAll = !trSet || (typeof KNOWLEDGE_TRACKS !== 'undefined' && trSet.size >= KNOWLEDGE_TRACKS.length);

  let bank = [];
  let classic = [];
  let v5Cards = [];
  if (hasV5) {
    const bankMatch = trSet ? orderedBank.filter(c => trSet.has(c.track)) : orderedBank;
    const classicMatch = trSet ? classicAll.filter(c => trSet.has(c.track)) : classicAll;
    const hasNonBankTrack = trSet && !hasAll && [...trSet].some(t => t !== 'astronomy' && t !== 'math');
    const maxBank = hasNonBankTrack ? 1 : 2;
    bank = bankMatch.slice(0, maxBank);
    const maxClassic = !hasAll && trSet && [...trSet].every(t => t === 'math') ? 2 : 1;
    classic = classicMatch.slice(0, Math.min(maxClassic, Math.max(0, 6 - bank.length)));
    const needed = Math.max(0, 6 - bank.length - classic.length);
    v5Cards = needed > 0 ? V5Learning.buildV5OpsCards(mission.bodyId, diff, needed) : [];
  } else {
    bank = orderedBank.slice(0, 2);
    classic = classicAll.slice(0, Math.max(0, 6 - bank.length));
  }

  const live = [...v5Cards, ...classic];
  if (bank.length + live.length < 6) {
    for (const c of classicAll) {
      if (bank.length + live.length >= 6) break;
      if (!live.includes(c)) live.push(c);
    }
  }
  if (bank.length + live.length > 6) live.length = Math.max(0, 6 - bank.length);
  const out = [];
  while (bank.length || live.length) {
    if (live.length) out.push(live.shift());
    if (bank.length) out.push(bank.shift());
  }
  return out.slice(0, 6);
}
