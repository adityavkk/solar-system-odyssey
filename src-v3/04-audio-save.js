// ============================================================================
// 04-audio-save.js — Generative space music + SFX on one Web Audio graph,
// iOS-safe unlock / interruption recovery, narration ducking, and the
// persistent save store.
// ============================================================================

// D Lydian cinematic scale (D4..F#5) for lush cosmic chimes & generative motifs
const SCALE_NOTES = [293.66, 329.63, 369.99, 415.30, 440.00, 493.88, 554.37, 587.33, 659.25, 739.99];

const MUSIC_CHORDS = [
  { bass: 73.42, notes: [146.83, 220.00, 277.18, 329.63, 369.99] }, // Dmaj9
  { bass: 61.74, notes: [123.47, 185.00, 220.00, 277.18, 293.66] }, // Bm9
  { bass: 98.00, notes: [146.83, 196.00, 246.94, 277.18, 369.99] }, // Gmaj7#11
  { bass: 55.00, notes: [110.00, 164.81, 220.00, 246.94, 277.18] }  // A6/9
];
const MOTIF_POOL = [587.33, 659.25, 739.99, 880.00, 987.77, 1108.73, 1174.66];
const MUSIC_VOL = 0.34;

class SpaceAudio {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.muted = false;
    this.wantMusic = false;
    this._sched = null;
    this._nextChord = 0;
    this._nextMotif = 0;
    this._chordIdx = 0;
    this._motifStep = 0;
    this._crystalChain = 0;
    this._lastCrystal = 0;
    this._lastStep = 0;
    this._duck = 0;
    this._jet = null;
    this._scan = null;

    // iOS suspends / "interrupts" the context on backgrounding, calls, Control
    // Center. Suspend while hidden (battery), and try to resume when visible;
    // if Safari refuses without a gesture, the next activation resumes it.
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) { this.ctx.suspend?.().catch(() => {}); }
      else this._tryResume();
    });
  }

  get running() { return !!this.ctx && this.ctx.state === 'running'; }

  // Must be called from an activation-triggering event (click / pointerup /
  // touchend / keydown). Safe to call repeatedly.
  unlock() {
    try {
      // Safari 17+: route Web Audio through the media session so the ringer /
      // silent switch does not mute music, SFX and Web Audio narration.
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    } catch {}
    if (this.ctx) { this._tryResume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC({ latencyHint: 'interactive' });
    this._buildGraph();
    // iOS needs a sound started inside the gesture to fully open the output.
    const b = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
    const s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0);
    this._tryResume();
    if (this.wantMusic) this.startMusic();
  }

  _tryResume() {
    if (!this.ctx || document.hidden) return;
    if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
  }

  _buildGraph() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    // Gentle bus compressor keeps stacked fanfares + narration from clipping.
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.knee.value = 10; this.comp.ratio.value = 3.2;
    this.comp.attack.value = 0.006; this.comp.release.value = 0.22;
    this.master.connect(this.comp); this.comp.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = MUSIC_VOL;
    this.musicBus.connect(this.master);

    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = 1.0;
    this.voiceBus.connect(this.master);

    this.echoSend = ctx.createGain();
    this.echoSend.gain.value = 0.52;
    const d1 = ctx.createDelay(1.2); d1.delayTime.value = 0.37;
    const d2 = ctx.createDelay(1.2); d2.delayTime.value = 0.59;
    const fb1 = ctx.createGain(); fb1.gain.value = 0.42;
    const fb2 = ctx.createGain(); fb2.gain.value = 0.38;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass'; damp.frequency.value = 1650;
    this.echoSend.connect(d1);
    d1.connect(damp); damp.connect(d2);
    d2.connect(fb1); fb1.connect(d1);
    d1.connect(fb2); fb2.connect(d2);
    damp.connect(this.master); d2.connect(this.master);
    this.musicBus.connect(this.echoSend);

    const len = Math.floor(ctx.sampleRate * 0.8);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.05);
    if (m) { this.jet(false); this.scanSweep(null); }
  }

  // Lower the music while a narrator speaks.
  duck(on) {
    this._duck = on ? 1 : 0;
    if (!this.musicBus || !this.ctx) return;
    this.musicBus.gain.setTargetAtTime(on ? MUSIC_VOL * 0.38 : MUSIC_VOL, this.ctx.currentTime, on ? 0.12 : 0.6);
  }

  tone(freq, { type = 'sine', dur = 0.24, vol = 0.2, at = 0, slide = null, dest = null, attack = 0.012, lp = 3200, echo = false, abs = null } = {}) {
    if (!this.running || this.muted) return;
    const t0 = abs ?? (this.ctx.currentTime + at);
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(lp, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(flt); flt.connect(g);
    g.connect(dest ?? this.master);
    if (echo && this.echoSend) g.connect(this.echoSend);
    osc.start(t0);
    osc.stop(t0 + dur + 0.06);
  }

  noise({ dur = 0.18, vol = 0.18, freq = 900, type = 'bandpass', at = 0, q = 1 } = {}) {
    if (!this.running || this.muted || !this.noiseBuf) return;
    const t0 = this.ctx.currentTime + at;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(freq, t0);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.06);
  }

  // --- Generative music (lookahead-scheduled on the audio clock) ----------
  _playAmbientChord(chord, t0) {
    const dur = 8.4;
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(chord.bass, t0);
    subG.gain.setValueAtTime(0.0001, t0);
    subG.gain.linearRampToValueAtTime(0.24, t0 + 2.2);
    subG.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    sub.connect(subG); subG.connect(this.musicBus);
    sub.start(t0); sub.stop(t0 + dur + 0.1);

    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.Q.value = 1.4;
    padFilter.frequency.setValueAtTime(240, t0);
    padFilter.frequency.exponentialRampToValueAtTime(860, t0 + 3.6);
    padFilter.frequency.exponentialRampToValueAtTime(280, t0 + dur);
    const padEnv = this.ctx.createGain();
    padEnv.gain.setValueAtTime(0.0001, t0);
    padEnv.gain.linearRampToValueAtTime(0.11, t0 + 2.4);
    padEnv.gain.setValueAtTime(0.10, t0 + 5.0);
    padEnv.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    padFilter.connect(padEnv); padEnv.connect(this.musicBus);
    for (const freq of chord.notes) {
      for (const detune of [-6, 6]) {
        const osc = this.ctx.createOscillator();
        osc.type = detune < 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        osc.detune.setValueAtTime(detune, t0);
        osc.connect(padFilter);
        osc.start(t0); osc.stop(t0 + dur + 0.1);
      }
    }
  }

  _playStarlightNote(freq, t0, vol = 0.085, dur = 2.4) {
    this.tone(freq, { type: 'sine', dur, vol, attack: 0.03, lp: 2400, dest: this.musicBus, echo: true, abs: t0 });
    this.tone(freq * 2, { type: 'triangle', dur: dur * 0.45, vol: vol * 0.22, attack: 0.02, lp: 2000, dest: this.musicBus, abs: t0 });
  }

  _schedule() {
    if (!this.running || this.muted || !this.musicOn) return;
    const now = this.ctx.currentTime;
    // After a long stall (background tab, interruption) restart the grid
    // instead of firing a burst of overdue chords.
    if (this._nextChord < now - 1) this._nextChord = now + 0.1;
    if (this._nextMotif < now - 1) this._nextMotif = now + 0.6;
    while (this._nextChord < now + 1.2) {
      this._playAmbientChord(MUSIC_CHORDS[this._chordIdx++ % MUSIC_CHORDS.length], this._nextChord);
      this._nextChord += 6.8;
    }
    while (this._nextMotif < now + 1.2) {
      const t0 = this._nextMotif;
      this._nextMotif += 1.15;
      this._motifStep++;
      if (Math.random() < 0.42) continue; // airy rests
      const freq = MOTIF_POOL[(this._motifStep * 3 + Math.floor(Math.random() * 3)) % MOTIF_POOL.length];
      this._playStarlightNote(freq, t0, 0.048 + Math.random() * 0.028, 2.2 + Math.random() * 1.4);
      if (Math.random() < 0.35) this._playStarlightNote(pickOne(MOTIF_POOL), t0 + 0.42, 0.036, 2.0);
    }
  }

  startMusic() {
    this.wantMusic = true;
    if (!this.ctx || this._sched) return;
    this._nextChord = this.ctx.currentTime + 0.1;
    this._nextMotif = this.ctx.currentTime + 1.2;
    this._schedule();
    this._sched = setInterval(() => this._schedule(), 300);
  }

  // --- One-shot SFX ----------------------------------------------------------
  laserLetter(idx) {
    const f = SCALE_NOTES[Math.min(idx, SCALE_NOTES.length - 1)] * 1.5;
    this.tone(f, { type: 'sine', dur: 0.34, vol: 0.18, lp: 2600, echo: true });
    this.tone(f * 2, { type: 'triangle', dur: 0.18, vol: 0.06, at: 0.02, lp: 2400 });
  }
  hit() { this.tone(880, { type: 'sine', dur: 0.14, vol: 0.1, slide: 1320, lp: 2400 }); }
  boop() { this.tone(220, { type: 'sine', dur: 0.24, vol: 0.16, slide: 155, lp: 900 }); }
  tick() { this.tone(1320, { type: 'sine', dur: 0.05, vol: 0.05, lp: 4000 }); }

  crystal(high = false) {
    const now = performance.now();
    if (now - this._lastCrystal < 1500) this._crystalChain = Math.min(SCALE_NOTES.length - 1, this._crystalChain + 1);
    else this._crystalChain = 0;
    this._lastCrystal = now;
    const base = SCALE_NOTES[this._crystalChain] * (high ? 2 : 1.5);
    this.tone(base, { type: 'sine', dur: 0.35, vol: 0.13, lp: 2800, echo: true });
    this.tone(base * 1.5, { type: 'sine', dur: 0.25, vol: 0.05, at: 0.05, lp: 2600 });
  }
  boost() {
    this.noise({ dur: 0.55, vol: 0.18, freq: 1100, type: 'bandpass' });
    this.tone(146.83, { type: 'sawtooth', dur: 0.5, vol: 0.1, slide: 440, lp: 1200, echo: true });
  }
  warp() {
    this.noise({ dur: 0.65, vol: 0.16, freq: 1800, type: 'bandpass' });
    this.tone(146.83, { type: 'sine', dur: 0.6, vol: 0.18, slide: 880, lp: 2400, echo: true });
    this.tone(293.66, { type: 'triangle', dur: 0.5, vol: 0.09, at: 0.06, slide: 1174.66, lp: 2200, echo: true });
  }
  // Atmospheric entry: rising roar + low rumble that peaks at the whiteout.
  entry() {
    this.noise({ dur: 1.5, vol: 0.2, freq: 420, type: 'lowpass' });
    this.noise({ dur: 1.2, vol: 0.12, freq: 2200, type: 'bandpass', at: 0.25, q: 0.7 });
    this.tone(55, { type: 'sawtooth', dur: 1.4, vol: 0.12, slide: 110, lp: 260 });
  }
  slingshot() { this.tone(293.66, { type: 'sine', dur: 0.32, vol: 0.16, slide: 739.99, lp: 2200, echo: true }); }
  land() {
    this.noise({ dur: 0.28, vol: 0.18, freq: 280, type: 'lowpass' });
    this.tone(140, { type: 'sine', dur: 0.3, vol: 0.18, slide: 62, lp: 500 });
  }
  liftoff() {
    this.noise({ dur: 0.5, vol: 0.18, freq: 720, type: 'bandpass' });
    this.tone(180, { type: 'triangle', dur: 0.42, vol: 0.12, slide: 520, lp: 1400 });
  }
  pop() { this.tone(440, { type: 'sine', dur: 0.22, vol: 0.14, slide: 659.25, lp: 2200, echo: true }); }
  smash() {
    this.noise({ dur: 0.28, vol: 0.24, freq: 480, type: 'lowpass' });
    this.tone(130, { type: 'triangle', dur: 0.24, vol: 0.14, slide: 55, lp: 700 });
  }
  fanfare() {
    const notes = [293.66, 369.99, 440.00, 554.37, 659.25, 739.99];
    notes.forEach((f, i) => {
      this.tone(f, { type: 'sine', dur: 1.35, vol: 0.12, at: i * 0.075, attack: 0.02, lp: 2800, echo: true });
      this.tone(f * 2, { type: 'triangle', dur: 0.65, vol: 0.035, at: i * 0.075 + 0.02, lp: 2400 });
    });
  }
  // Bigger flourish for completing a whole world.
  triumph() {
    this.fanfare();
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, { type: 'sine', dur: 1.8, vol: 0.09, at: 0.55 + i * 0.12, lp: 3200, echo: true }));
  }

  // Soft regolith footstep; brightness follows the world's ground type.
  footstep(bright = 0.5) {
    const now = performance.now();
    if (now - this._lastStep < 140) return;
    this._lastStep = now;
    this.noise({ dur: 0.09, vol: 0.07, freq: 380 + bright * 900, type: 'bandpass', q: 1.6 });
  }
  landThud(strength = 1) {
    this.noise({ dur: 0.22, vol: 0.08 + 0.12 * strength, freq: 240, type: 'lowpass' });
    this.tone(95, { type: 'sine', dur: 0.2, vol: 0.06 + 0.08 * strength, slide: 48, lp: 400 });
  }
  jump() { this.tone(330, { type: 'sine', dur: 0.2, vol: 0.09, slide: 520, lp: 1800 }); }

  // Continuous jetpack hiss (start/stop are idempotent).
  jet(on) {
    if (on && (!this.running || this.muted)) return;
    if (on && !this._jet) {
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const flt = this.ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 1400; flt.Q.value = 0.6;
      const g = this.ctx.createGain(); g.gain.value = 0.0001;
      g.gain.setTargetAtTime(0.07, this.ctx.currentTime, 0.05);
      src.connect(flt); flt.connect(g); g.connect(this.master); src.start();
      this._jet = { src, g };
    } else if (!on && this._jet) {
      const { src, g } = this._jet; this._jet = null;
      g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      src.stop(this.ctx.currentTime + 0.3);
    }
  }

  // Rising scan sweep. progress 0..1 while charging, null to stop.
  scanSweep(progress) {
    if (progress === null || progress === undefined) {
      if (this._scan) {
        const { osc, g } = this._scan; this._scan = null;
        g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
        osc.stop(this.ctx.currentTime + 0.25);
      }
      return;
    }
    if (!this.running || this.muted) return;
    if (!this._scan) {
      const osc = this.ctx.createOscillator(); osc.type = 'triangle';
      const g = this.ctx.createGain(); g.gain.value = 0.0001;
      g.gain.setTargetAtTime(0.06, this.ctx.currentTime, 0.05);
      osc.connect(g); g.connect(this.master); if (this.echoSend) g.connect(this.echoSend);
      osc.start();
      this._scan = { osc, g };
    }
    this._scan.osc.frequency.setTargetAtTime(330 + progress * 990, this.ctx.currentTime, 0.05);
  }

  // --- v3 Interactive Toy & Gear SFX ---
  roverToggle(on) {
    this.noise({ dur: 0.22, vol: 0.14, freq: on ? 680 : 420, type: 'bandpass', q: 1.2 });
    this.tone(on ? 160 : 320, { type: 'sawtooth', dur: 0.28, vol: 0.09, slide: on ? 380 : 120, lp: 1200, echo: true });
    if (on) this.tone(587.33, { type: 'sine', dur: 0.2, vol: 0.08, at: 0.1, slide: 880, lp: 2400 });
  }
  geyserWhoosh(isThermal = false) {
    this.noise({ dur: 0.95, vol: 0.22, freq: isThermal ? 380 : 1450, type: isThermal ? 'lowpass' : 'bandpass', q: 0.7 });
    this.tone(isThermal ? 82 : 220, { type: isThermal ? 'sawtooth' : 'sine', dur: 0.72, vol: 0.14, slide: isThermal ? 260 : 980, lp: 2200, echo: true });
  }
  dustSwirl() {
    this.noise({ dur: 0.85, vol: 0.18, freq: 520, type: 'bandpass', q: 2.2 });
    this.tone(190, { type: 'triangle', dur: 0.65, vol: 0.10, slide: 460, lp: 1400, echo: true });
  }
  probeLaunch() {
    this.noise({ dur: 0.36, vol: 0.18, freq: 920, type: 'bandpass', q: 0.9 });
    this.tone(420, { type: 'triangle', dur: 0.42, vol: 0.14, slide: 140, lp: 1800, echo: true });
    this.tone(880, { type: 'sine', dur: 0.18, vol: 0.09, at: 0.12, slide: 1174.66, lp: 3200 });
  }
  probePing(layerIdx = 0) {
    const f = [987.77, 739.99, 554.37][layerIdx % 3] || 740;
    this.tone(f, { type: 'sine', dur: 0.45, vol: 0.12, lp: 3000, echo: true });
    this.tone(f * 1.5, { type: 'sine', dur: 0.25, vol: 0.05, at: 0.09, lp: 3000, echo: true });
  }
  cometScoop(combo = 1) {
    const base = SCALE_NOTES[Math.min(combo - 1, SCALE_NOTES.length - 1)] * 2.0;
    this.tone(base, { type: 'sine', dur: 0.42, vol: 0.14, lp: 3600, echo: true });
    this.tone(base * 1.25, { type: 'triangle', dur: 0.28, vol: 0.07, at: 0.05, lp: 3200, echo: true });
  }
  upgradeBuy() {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this.tone(f, { type: 'sine', dur: 0.7, vol: 0.12, at: i * 0.06, lp: 3200, echo: true });
    });
  }
}

// ============================================================================
// Persistent Save Store (localStorage, debounced writes)
// ============================================================================
// v3 uses its own key so side-by-side play never corrupts v1 or v2; migrates from v2/v1 on first launch.
const SAVE_KEY = 'sso.save.v3';
const SAVE_KEY_V2 = 'sso.save.v2b';
const SAVE_KEY_V1 = 'cse.save.v2';

function defaultSave() {
  return {
    name: '',
    look: { ...DEFAULT_LOOK },
    owned: {},
    gear: {},             // upgradeId -> level (0..2)
    photos: {},           // bodyId -> timestamp
    probes: {},           // bodyId -> true (dropped atmospheric probe)
    cometShards: 0,
    missionState: null,   // { idx, progress, done, completedCount }
    stars: 0,
    crystals: 25,
    runs: 0,
    friends: {},
    worldStamps: {},      // bodyId -> { mini, quiz, complete }
    scannedLandmarks: {}, // bodyId -> { featureId: true }
    quizDone: {},         // bodyId -> { 'diff:idx': true } (crystals only on first solve)
    order: [],
    diff: 'medium',
    speed: 'fast',
    muted: false,
    touchMode: 'auto',    // auto | on | off
    quality: 'auto',      // auto | low | medium | high
    eleven: { enabled: false, proxyUrl: 'http://localhost:3847/api/tts', voiceId: 'JBFqnCBsd6RMkjVDRZzb', modelId: 'eleven_flash_v2_5' }
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_KEY_V2) || localStorage.getItem(SAVE_KEY_V1);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaultSave(),
        ...parsed,
        look: { ...DEFAULT_LOOK, ...(parsed.look || {}) },
        gear: parsed.gear || {},
        photos: parsed.photos || {},
        probes: parsed.probes || {},
        friends: parsed.friends || {},
        worldStamps: parsed.worldStamps || {},
        scannedLandmarks: parsed.scannedLandmarks || {},
        quizDone: parsed.quizDone || {}
      };
    }
  } catch {}
  return defaultSave();
}

const SAVE = loadSave();

let _saveTimer = 0;
function persistSaveNow() {
  clearTimeout(_saveTimer); _saveTimer = 0;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch {}
}
// Crystal pickups can fire many times per second; coalesce writes.
function persistSave() {
  if (!_saveTimer) _saveTimer = setTimeout(persistSaveNow, 400);
}
window.addEventListener('pagehide', persistSaveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) persistSaveNow(); });

function isOwned(cat, id) {
  const def = CATALOG[cat]?.items.find(x => x.id === id);
  if (def && def.starter) return true;
  return DEFAULT_LOOK[cat] === id || (SAVE.owned[cat] || []).includes(id);
}

function grantItem(cat, id) {
  if (!isOwned(cat, id)) {
    SAVE.owned[cat] = SAVE.owned[cat] || [];
    SAVE.owned[cat].push(id);
  }
}
function recordFriendMet(word) {
  const existing = SAVE.friends[word];
  if (existing) { existing.n++; return false; }
  SAVE.friends[word] = { n: 1, first: Date.now() };
  SAVE.order.push(word);
  return true;
}

function pickGiftChoices(count = 3, themed = []) {
  const out = [];
  for (const [cat, id] of themed) {
    if (out.length >= Math.min(2, count)) break;
    if (!CATALOG[cat] || isOwned(cat, id) || out.some(x => x.cat === cat)) continue;
    const it = CATALOG[cat].items.find(x => x.id === id);
    if (it) out.push({ cat, it, themed: true });
  }
  const lockedByCat = Object.entries(CATALOG)
    .map(([cat, def]) => [cat, def.items.filter(it => !isOwned(cat, it.id))])
    .filter(([, arr]) => arr.length > 0);

  const shuffle = arr => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  shuffle(lockedByCat);
  for (const [cat, arr] of lockedByCat) {
    if (out.length >= count) break;
    if (!out.some(x => x.cat === cat)) {
      out.push({ cat, it: arr[Math.floor(Math.random() * arr.length)] });
    }
  }
  const flat = shuffle(
    lockedByCat.flatMap(([cat, arr]) => arr.map(it => ({ cat, it })))
      .filter(x => !out.some(y => y.cat === x.cat && y.it.id === x.it.id))
  );
  while (out.length < count && flat.length) out.push(flat.pop());
  return out;
}

// Ensure starting equipped items are owned
for (const [k, v] of Object.entries(SAVE.look)) {
  if (CATALOG[k]) grantItem(k, v);
}
