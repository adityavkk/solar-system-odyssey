// ============================================================================
// 05i-missions.js — Active Missions tracker. One mission at a time, shown as a
// compact card; completing it pays crystals with a chime and rotates to the
// next. GO (or tapping the card) autopilots to the mission's world; Skip rotates.
// Gameplay code reports through missionEvent(type, info).
// ============================================================================
const MISSION_POOL = [
  { id: 'dscan_pulse', short: 'Find Signals', text: 'Scan space to find hidden probes & signals', ev: 'dscan', n: 1, reward: 10 },
  { id: 'sig_scan1', short: 'Scan a Signature', text: 'Warp to & deep-scan any Cosmic Signature', ev: 'signature', n: 1, reward: 15 },
  { id: 'land_mars', short: 'Visit Mars', text: 'Land on Mars and find Olympus Mons', ev: 'land', body: 'mars', n: 1, reward: 12 },
  { id: 'rover300', short: 'Drive Rover', text: 'Drive the Hover-Rover 300 m (V / ROVER)', ev: 'roverDist', n: 300, unit: 'm', reward: 10 },
  { id: 'photo2', short: 'Photo 2 Worlds', text: 'Photograph 2 worlds with the Telescope (T)', ev: 'photo', n: 2, reward: 12 },
  { id: 'orbit_saturn', short: 'Orbit Saturn', text: 'Enter Orbital Flyby around Saturn (C)', ev: 'orbit', body: 'saturn', n: 1, reward: 12 },
  { id: 'probe_jupiter', short: 'Probe Jupiter', text: 'Launch a drop-probe into Jupiter (P)', ev: 'probe', body: 'jupiter', n: 1, reward: 14 },
  { id: 'tail5', short: 'Comet Ice Shards', text: 'Surf Halley’s tail and scoop 5 ice shards', ev: 'shard', body: 'comet', n: 5, reward: 14 },
  { id: 'geyser_europa', short: 'Ride a Europa Geyser', text: 'Ride an ice geyser on Europa', ev: 'geyser', body: 'europa', n: 1, reward: 12 },
  { id: 'devil', short: 'Ride a Dust Devil', text: 'Get lifted by a Martian dust devil', ev: 'devil', body: 'mars', n: 1, reward: 12 },
  { id: 'sig_scan3', short: 'Archive Signatures', text: 'Archive 3 Cosmic Signatures (JWST / Voyager)', ev: 'signature', n: 3, reward: 22 },
  { id: 'scan3', short: 'Find Landmarks', text: 'Scan 3 planetary surface landmarks', ev: 'scan', n: 3, reward: 12 },
  { id: 'route1', short: 'Fly a Survey Route', text: 'Fly a landmark Survey Route (scan, then chase the gates)', ev: 'route', n: 1, reward: 14 },
  { id: 'quiz_streak', short: 'Quiz Streak x3', text: 'Hit a x3 streak in a Mission Control challenge', ev: 'streak3', n: 1, reward: 14 },
  { id: 'probe_saturn', short: 'Probe Saturn', text: 'Drop an atmospheric probe into Saturn', ev: 'probe', body: 'saturn', n: 1, reward: 14 },
  { id: 'vent', short: 'Ride a Venus Vent', text: 'Float on a Venus thermal vent', ev: 'vent', body: 'venus', n: 1, reward: 12 },
  { id: 'land_titan', short: 'Visit Titan', text: 'Land on Titan under Saturn’s rings', ev: 'land', body: 'titan', n: 1, reward: 12 },
  { id: 'samples8', short: 'Collect Samples', text: 'Collect 8 planetary surface samples', ev: 'sample', n: 8, reward: 10 },
  { id: 'assist', short: 'Gravity Slingshot', text: 'Slingshot past a planet (gravity assist)', ev: 'assist', n: 1, reward: 12 },
  { id: 'lift3', short: 'Ride 3 Lifts', text: 'Ride 3 geysers, vents or dust devils', ev: ['geyser', 'vent', 'devil'], n: 3, reward: 14 },
  { id: 'land_europa', short: 'Visit Europa', text: 'Land on Europa below giant Jupiter', ev: 'land', body: 'europa', n: 1, reward: 12 }
];

const Missions = {
  def() {
    const m = SAVE.mission && MISSION_POOL.find(x => x.id === SAVE.mission.id);
    return m || null;
  },

  ensure() {
    if (!this.def()) this.next(null);
  },

  // Pick the next mission after `afterId` that is not done; recycle when all are.
  next(afterId) {
    const done = new Set(SAVE.missionsDone || []);
    if (done.size >= MISSION_POOL.length) { SAVE.missionsDone = []; done.clear(); }
    const start = afterId ? MISSION_POOL.findIndex(x => x.id === afterId) + 1 : 0;
    for (let i = 0; i < MISSION_POOL.length; i++) {
      const m = MISSION_POOL[(start + i) % MISSION_POOL.length];
      if (!done.has(m.id) && m.id !== afterId) { SAVE.mission = { id: m.id, n: 0 }; persistSave(); return m; }
    }
    SAVE.mission = { id: MISSION_POOL[0].id, n: 0 };
    return MISSION_POOL[0];
  },

  skip() {
    const cur = this.def();
    this.next(cur ? cur.id : null);
    audio.tick();
    this.render(true);
  },

  event(type, info = {}) {
    const m = this.def();
    if (!m) return;
    const evs = Array.isArray(m.ev) ? m.ev : [m.ev];
    if (!evs.includes(type)) return;
    if (m.body && info.bodyId && info.bodyId !== m.body) return;
    if (m.body && !info.bodyId && type !== 'shard') return;
    SAVE.mission.n = Math.min(m.n, (SAVE.mission.n || 0) + (info.amount ?? 1));
    persistSave();
    if (SAVE.mission.n >= m.n) this.complete(m);
    else this.render(false);
  },

  complete(m) {
    SAVE.missionsDone = [...(SAVE.missionsDone || []), m.id];
    SAVE.crystals = (SAVE.crystals || 0) + m.reward;
    audio.triumph();
    setText($('crystal-count'), String(SAVE.crystals));
    showBanner(`Done · ${esc(m.short || m.text)} · <b>+${m.reward} ◆</b>`, 2.6);
    const el = $('mission-tracker');
    el.classList.remove('done'); void el.offsetWidth; el.classList.add('done');
    setTimeout(() => { this.next(m.id); this.render(true); }, 1600);
    this.render(false);
  },

  render(fresh) {
    const el = $('mission-tracker');
    if (!el) return;
    const m = this.def();
    const spaceOnlyEvs = new Set(['dscan', 'signature', 'photo', 'orbit', 'shard', 'assist']);
    const isSpaceOnly = m && !Array.isArray(m.ev) && spaceOnlyEvs.has(m.ev);
    if (!m || G.state !== 'run' || (G.phase === 'surface' && isSpaceOnly) || G.phase === 'galaxy' || G.phase === 'launch' || G.phase === 'stargaze') {
      el.classList.add('hidden'); return;
    }
    el.classList.remove('hidden');
    const n = SAVE.mission.n || 0;
    // One short goal line: "Visit Mars", "Drive Rover · 120/300 m", full text on hover.
    const count = m.n > 1 ? ` · ${n}/${m.n}${m.unit ? ' ' + m.unit : ''}` : '';
    el.querySelector('.mt-text').textContent = `${m.short || m.text}${count}`;
    el.title = m.text;
    el.querySelector('.mt-count').textContent = '';
    el.querySelector('.mt-bar i').style.width = `${Math.round((n / m.n) * 100)}%`;
    el.querySelector('.mt-reward').textContent = `+${m.reward}`;
    const canGo = this.canGo(m);
    el.classList.toggle('go', canGo);
    const goBtn = el.querySelector('.mt-go');
    goBtn.classList.toggle('hidden', !canGo);
    setText(goBtn, m.ev === 'dscan' ? 'Scan ▸' : 'Go ▸');
    if (fresh) { el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh'); }
  },

  // WARP button is offered for missions with a target world, or triggers D-Scan for dscan_pulse!
  canGo(m = this.def()) {
    if (!m || G.state !== 'run' || G.challengeOpen) return false;
    if (m.ev === 'dscan' && G.phase === 'roam') return true;
    if (!m.body) return false;
    if (G.phase === 'roam') return true;
    return G.phase === 'surface' && surface.bodyId !== m.body;
  },

  go() {
    const m = this.def();
    if (!this.canGo(m)) return;
    audio.tick();
    if (m.ev === 'dscan') { triggerDScan(); return; }
    flyAutopilotToWorld(m.body);
    this.render(false);
  },

  bind() {
    const el = $('mission-tracker');
    if (!el) return;
    this._compact(el);
    el.querySelector('.mt-skip').addEventListener('click', e => { e.stopPropagation(); this.skip(); });
    el.querySelector('.mt-go').addEventListener('click', e => { e.stopPropagation(); this.go(); });
    el.addEventListener('click', () => this.go());
  }
};

// v5.2: fold the tracker into one crisp row (goal · crystals · go · skip) + hairline bar.
Missions._compact = function (el) {
  if (el.classList.contains('v52')) return;
  el.classList.add('v52');
  const top = el.querySelector('.mt-top'), text = el.querySelector('.mt-text'), skip = el.querySelector('.mt-skip');
  if (top && text) top.insertBefore(text, top.firstChild);
  if (skip) { skip.textContent = '✕'; skip.title = 'Skip goal'; }
  if (!document.getElementById('v52-mt-style')) {
    const st = document.createElement('style');
    st.id = 'v52-mt-style';
    st.textContent = `
#mission-tracker.v52{padding:7px 10px 6px;gap:4px;min-width:196px;max-width:290px}
#mission-tracker.v52 .mt-label,#mission-tracker.v52 .mt-count{display:none!important}
#mission-tracker.v52 .mt-top{display:flex;align-items:center;gap:6px;min-width:0}
#mission-tracker.v52 .mt-text{flex:1 1 auto;min-width:0;margin:0;font-size:13px;font-weight:600;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mission-tracker.v52 .mt-reward{flex:none;font-size:11px;opacity:.85}
#mission-tracker.v52 .mt-skip{flex:none;min-width:26px;height:24px;padding:0 6px;font-size:11px;opacity:.6}
#mission-tracker.v52 .mt-skip:hover{opacity:1}
#mission-tracker.v52 .mt-row{margin-top:5px}
#mission-tracker.v52 .mt-bar{height:2px}
`;
    document.head.appendChild(st);
  }
};

function missionEvent(type, info) { Missions.event(type, info); }
