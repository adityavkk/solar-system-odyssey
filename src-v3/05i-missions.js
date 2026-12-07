// ============================================================================
// 05i-missions.js — Active Missions tracker. One mission at a time, shown as a
// compact card; completing it pays crystals with a chime and rotates to the
// next. GO (or tapping the card) autopilots to the mission's world; Skip rotates.
// Gameplay code reports through missionEvent(type, info).
// ============================================================================
const MISSION_POOL = [
  { id: 'land_mars', text: 'Land on Mars and find Olympus Mons', ev: 'land', body: 'mars', n: 1, reward: 10 },
  { id: 'rover300', text: 'Drive the Hover-Rover 300 m (press V or ROVER)', ev: 'roverDist', n: 300, unit: 'm', reward: 8 },
  { id: 'photo2', text: 'Photograph 2 new worlds with the telescope', ev: 'photo', n: 2, reward: 10 },
  { id: 'geyser_europa', text: 'Ride an ice geyser on Europa', ev: 'geyser', body: 'europa', n: 1, reward: 10 },
  { id: 'probe_jupiter', text: 'Launch a drop-probe into Jupiter (press P or PROBE)', ev: 'probe', body: 'jupiter', n: 1, reward: 12 },
  { id: 'tail5', text: 'Surf Halley’s tail and scoop 5 ice shards', ev: 'shard', body: 'comet', n: 5, reward: 12 },
  { id: 'devil', text: 'Get lifted by a Martian dust devil', ev: 'devil', body: 'mars', n: 1, reward: 10 },
  { id: 'scan3', text: 'Scan 3 landmarks', ev: 'scan', n: 3, reward: 10 },
  { id: 'probe_saturn', text: 'Drop a probe into Saturn', ev: 'probe', body: 'saturn', n: 1, reward: 12 },
  { id: 'vent', text: 'Float on a Venus thermal vent', ev: 'vent', body: 'venus', n: 1, reward: 10 },
  { id: 'land_titan', text: 'Land on Titan under Saturn’s rings', ev: 'land', body: 'titan', n: 1, reward: 10 },
  { id: 'samples8', text: 'Collect 8 surface samples', ev: 'sample', n: 8, reward: 8 },
  { id: 'assist', text: 'Slingshot past a planet (gravity assist)', ev: 'assist', n: 1, reward: 8 },
  { id: 'crystals30', text: 'Collect 30 crystals in space', ev: 'crystal', n: 30, reward: 10 },
  { id: 'lift3', text: 'Ride 3 geysers, vents or dust devils', ev: ['geyser', 'vent', 'devil'], n: 3, reward: 12 },
  { id: 'land_europa', text: 'Land on Europa below giant Jupiter', ev: 'land', body: 'europa', n: 1, reward: 10 }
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
    showBanner(`Mission complete · ${esc(m.text)} · <b>+${m.reward} crystals</b>`, 3.4);
    const el = $('mission-tracker');
    el.classList.remove('done'); void el.offsetWidth; el.classList.add('done');
    setTimeout(() => { this.next(m.id); this.render(true); }, 1600);
    this.render(false);
  },

  render(fresh) {
    const el = $('mission-tracker');
    if (!el) return;
    const m = this.def();
    if (!m || G.state !== 'run') { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    const n = SAVE.mission.n || 0;
    el.querySelector('.mt-text').textContent = m.text;
    el.querySelector('.mt-count').textContent = m.n > 1 ? `${n}${m.unit ? ' ' + m.unit : ''} / ${m.n}${m.unit ? ' ' + m.unit : ''}` : (n >= m.n ? 'Done' : '');
    el.querySelector('.mt-bar i').style.width = `${Math.round((n / m.n) * 100)}%`;
    el.querySelector('.mt-reward').textContent = `+${m.reward}`;
    const canGo = this.canGo(m);
    el.classList.toggle('go', canGo);
    el.querySelector('.mt-go').classList.toggle('hidden', !canGo);
    if (fresh) { el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh'); }
  },

  // GO is offered in space, and on a surface other than the mission's world
  // (flyAutopilotToWorld lifts off first).
  canGo(m = this.def()) {
    if (!m || !m.body || G.state !== 'run' || G.challengeOpen) return false;
    if (G.phase === 'roam') return true;
    return G.phase === 'surface' && surface.bodyId !== m.body;
  },

  go() {
    const m = this.def();
    if (!this.canGo(m)) return;
    audio.tick();
    flyAutopilotToWorld(m.body);
    this.render(false);
  },

  bind() {
    const el = $('mission-tracker');
    if (!el) return;
    el.querySelector('.mt-skip').addEventListener('click', e => { e.stopPropagation(); this.skip(); });
    el.querySelector('.mt-go').addEventListener('click', e => { e.stopPropagation(); this.go(); });
    el.addEventListener('click', () => this.go());
  }
};

function missionEvent(type, info) { Missions.event(type, info); }
