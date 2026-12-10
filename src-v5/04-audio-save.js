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
    this._engine = null;
    this._surfAmb = null;
    this._lastRcsAt = 0;
    this._lastThrustOnsetAt = 0;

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

    this.engineBus = ctx.createGain();
    this.engineBus.gain.value = 1.0;
    this.engineBus.connect(this.master);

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
    if (m) { this.jet(false); this.scanSweep(null); this.stopEngineHum(); this.stopSurfaceAmbience(); }
  }

  // Lower the music & ship engine whir gently while a narrator speaks.
  duck(on) {
    this._duck = on ? 1 : 0;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? MUSIC_VOL * 0.38 : MUSIC_VOL, now, on ? 0.12 : 0.6);
    if (this.engineBus) this.engineBus.gain.setTargetAtTime(on ? 0.36 : 1.0, now, on ? 0.12 : 0.45);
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
  // v4 EVE-inspired harmonic warp spool swell (deep sub + fifth harmonics)
  warpSpool(dur = 0.85) {
    if (!this.running || this.muted) return;
    this.tone(55, { type: 'sawtooth', dur: dur + 0.25, vol: 0.11, slide: 110, attack: 0.18, lp: 260, echo: true });
    this.tone(110, { type: 'sine', dur: dur + 0.2, vol: 0.14, slide: 220, attack: 0.14, lp: 900, echo: true });
    this.tone(164.81, { type: 'triangle', dur: dur + 0.18, vol: 0.075, at: 0.08, slide: 329.63, attack: 0.18, lp: 1400, echo: true });
    this.tone(220, { type: 'sine', dur: dur, vol: 0.05, at: 0.16, slide: 659.25, attack: 0.22, lp: 2200, echo: true });
    this.noise({ dur: dur + 0.1, vol: 0.06, freq: 520, type: 'bandpass', q: 1.8 });
  }
  // Punch into relativistic warp tunnel
  warpEnter() {
    if (!this.running || this.muted) return;
    this.tone(110, { type: 'sine', dur: 0.95, vol: 0.22, slide: 38, attack: 0.012, lp: 320 });
    this.tone(293.66, { type: 'triangle', dur: 1.15, vol: 0.09, slide: 587.33, attack: 0.04, lp: 1800, echo: true });
    this.tone(440, { type: 'sine', dur: 0.9, vol: 0.06, at: 0.05, slide: 880, attack: 0.06, lp: 2400, echo: true });
    this.noise({ dur: 0.95, vol: 0.18, freq: 1400, type: 'bandpass', q: 0.8 });
  }
  // Smooth warp deceleration drop + crystalline terminator arrival
  warpExit() {
    if (!this.running || this.muted) return;
    this.tone(146.83, { type: 'sine', dur: 0.72, vol: 0.18, slide: 46, attack: 0.015, lp: 380, echo: true });
    this.noise({ dur: 0.55, vol: 0.12, freq: 680, type: 'lowpass' });
    this.tone(587.33, { type: 'sine', dur: 0.85, vol: 0.06, at: 0.14, lp: 2600, echo: true });
    this.tone(880, { type: 'sine', dur: 0.7, vol: 0.035, at: 0.22, lp: 2800, echo: true });
  }
  // Iconic resonant EVE Directional Scanner (D-Scan) subspace radar ping
  dscanPing() {
    if (!this.running || this.muted) return;
    this.tone(92, { type: 'sine', dur: 0.55, vol: 0.15, slide: 58, attack: 0.01, lp: 360 });
    this.tone(740, { type: 'sine', dur: 0.95, vol: 0.11, slide: 587.33, attack: 0.015, lp: 3200, echo: true });
    this.tone(1479.98, { type: 'triangle', dur: 0.65, vol: 0.04, at: 0.04, slide: 1174.66, lp: 3600, echo: true });
    this.noise({ dur: 0.28, vol: 0.06, freq: 2400, type: 'bandpass', q: 3.2 });
  }
  // Signature detected / lock-on telemetry chime
  sigLock(count = 1) {
    if (!this.running || this.muted) return;
    const n = Math.min(4, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      this.tone(659.25 + i * 165, { type: 'sine', dur: 0.34, vol: 0.075, at: 0.18 + i * 0.09, lp: 3400, echo: true });
    }
  }
  // Signature deep-scan completed flourish
  sigComplete() {
    if (!this.running || this.muted) return;
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this.tone(f, { type: 'sine', dur: 1.1, vol: 0.09, at: i * 0.07, attack: 0.018, lp: 3200, echo: true });
    });
  }
  // Subtle crisp orbital-lock click
  orbitEngage() {
    this.tone(520, { type: 'sine', dur: 0.12, vol: 0.07, slide: 680, lp: 2400 });
    this.tone(1040, { type: 'triangle', dur: 0.09, vol: 0.03, at: 0.05, lp: 3200 });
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

  // Continuous velvety musical starship glide hum (tuned to the game's D Lydian key).
  // Pure sine harmonics + slow acoustic phasing + ultra-soft low-passed sub-breath
  // only during acceleration/boost — zero sawtooth buzz, zero high-mid vacuum hiss.
  _ensureEngine() {
    if (this._engine || !this.running || !this.engineBus) return this._engine;
    const ctx = this.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.connect(this.engineBus);

    // 1. Deep warm warp-core purr (pure sine: A1 55 Hz -> D2 73.42 Hz)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 55;
    const subG = ctx.createGain();
    subG.gain.value = 0.0001;
    subOsc.connect(subG); subG.connect(out);

    // 2. Silky dual-sine harmonic chorus (one octave up, ±3.5 cents slow natural shimmer)
    const whirA = ctx.createOscillator();
    whirA.type = 'sine';
    whirA.frequency.value = 110;
    whirA.detune.value = -3.5;
    const whirB = ctx.createOscillator();
    whirB.type = 'sine';
    whirB.frequency.value = 110;
    whirB.detune.value = 3.5;
    const whirFlt = ctx.createBiquadFilter();
    whirFlt.type = 'lowpass';
    whirFlt.frequency.value = 340;
    whirFlt.Q.value = 0.6;
    const whirG = ctx.createGain();
    whirG.gain.value = 0.0001;
    whirA.connect(whirFlt); whirB.connect(whirFlt);
    whirFlt.connect(whirG); whirG.connect(out);

    // Ultra-slow gentle breathing LFO (0.7-1.4 Hz, never fast mechanical flutter)
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.75;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.0025;
    lfo.connect(lfoG); lfoG.connect(whirG.gain);

    // 3. Ethereal crystalline fifth glide overtone (pure sine, lightly kissed by cosmic echo)
    const fifthOsc = ctx.createOscillator();
    fifthOsc.type = 'sine';
    fifthOsc.frequency.value = 165;
    const fifthG = ctx.createGain();
    fifthG.gain.value = 0.0001;
    fifthOsc.connect(fifthG);
    fifthG.connect(out);
    if (this.echoSend) fifthG.connect(this.echoSend);

    // 4. Deep velvet brown-noise sub-breath (strictly low-passed <= 240 Hz; swells only on boost/accel)
    if (!this.warmNoiseBuf) {
      const len = Math.floor(ctx.sampleRate * 2.4);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let acc = 0;
      for (let i = 0; i < len; i++) {
        acc = (acc + 0.035 * (Math.random() * 2 - 1)) * 0.985;
        ch[i] = Math.max(-1, Math.min(1, acc * 4.5));
      }
      // Seamless loop crossfade over last 4096 samples
      const fade = Math.min(4096, len >> 2);
      for (let i = 0; i < fade; i++) {
        const u = i / fade;
        ch[len - fade + i] = ch[len - fade + i] * (1 - u) + ch[i] * u;
      }
      this.warmNoiseBuf = buf;
    }
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.warmNoiseBuf;
    nSrc.loop = true;
    const nFlt = ctx.createBiquadFilter();
    nFlt.type = 'lowpass';
    nFlt.frequency.value = 120;
    nFlt.Q.value = 0.5;
    const nFlt2 = ctx.createBiquadFilter();
    nFlt2.type = 'lowpass';
    nFlt2.frequency.value = 180;
    nFlt2.Q.value = 0.5;
    const nG = ctx.createGain();
    nG.gain.value = 0.0001;
    nSrc.connect(nFlt); nFlt.connect(nFlt2); nFlt2.connect(nG); nG.connect(out);

    // 5. Subtle spatial slipstream / ion-wake whoosh (bandpass velvet noise rising gently with motion & turns)
    const slipSrc = ctx.createBufferSource();
    slipSrc.buffer = this.warmNoiseBuf;
    slipSrc.loop = true;
    const slipFlt = ctx.createBiquadFilter();
    slipFlt.type = 'bandpass';
    slipFlt.frequency.value = 260;
    slipFlt.Q.value = 1.05;
    const slipG = ctx.createGain();
    slipG.gain.value = 0.0001;
    slipSrc.connect(slipFlt); slipFlt.connect(slipG); slipG.connect(out);

    subOsc.start(); whirA.start(); whirB.start(); lfo.start(); fifthOsc.start(); nSrc.start(); slipSrc.start();
    this._engine = { out, subOsc, subG, whirA, whirB, whirFlt, whirG, lfo, lfoG, fifthOsc, fifthG, nSrc, nFlt, nFlt2, nG, slipSrc, slipFlt, slipG, prevSpd: 0, state: 'idle' };
    return this._engine;
  }

  // Subtle tactile thruster ignition swell when engaging forward thrust from standstill/orbit
  thrustOnset(strength = 1.0) {
    if (!this.running || this.muted) return;
    const nowMs = performance.now();
    if (nowMs - (this._lastThrustOnsetAt || 0) < 620) return;
    this._lastThrustOnsetAt = nowMs;
    const k = Math.max(0.3, Math.min(1.2, strength || 1));
    this.tone(58, { type: 'sine', dur: 0.34, vol: 0.068 * k, slide: 86, attack: 0.03, lp: 240, dest: this.engineBus });
    this.tone(116, { type: 'triangle', dur: 0.28, vol: 0.024 * k, slide: 168, attack: 0.04, lp: 420, dest: this.engineBus });
    this.noise({ dur: 0.24, vol: 0.028 * k, freq: 380, type: 'bandpass', q: 1.2 });
  }

  // Crisp, whisper-soft cold-gas RCS maneuvering micro-puff during yaw/bank/climb/retro-brake
  rcsPuff(strength = 0.65) {
    if (!this.running || this.muted || !this.noiseBuf) return;
    const nowMs = performance.now();
    if (nowMs - (this._lastRcsAt || 0) < 175) return;
    this._lastRcsAt = nowMs;
    const k = Math.max(0.2, Math.min(1.0, strength || 0.65));
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.9 + Math.random() * 0.25;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass'; flt.frequency.value = 1480 + Math.random() * 340; flt.Q.value = 1.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.024 * k, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
    src.connect(flt); flt.connect(g); g.connect(this.engineBus || this.master);
    src.start(t0); src.stop(t0 + 0.11);
  }

  updateEngineHum({ active = false, speedRatio = 0, thrust = 0, boost = false, turn = 0, inCockpit = false, warp = 0, soft = false } = {}) {
    if (!active || !this.running || this.muted) {
      if (this._engine && this.ctx) {
        this._engine.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.22);
        this._engine.state = 'silent';
      }
      return;
    }
    const e = this._ensureEngine();
    if (!e) return;
    const now = this.ctx.currentTime;
    const spd = Math.max(0, Math.min(1.4, speedRatio || 0));
    const thr = Math.max(0, Math.min(1.0, thrust || 0));
    const trn = Math.max(0, Math.min(1.0, Math.abs(turn || 0)));
    const bst = boost ? 1 : 0;
    const wp = Math.max(0, Math.min(1, warp || 0));
    const accel = Math.max(0, Math.min(1, (spd - (e.prevSpd || 0)) * 12));
    e.prevSpd = spd;

    const move = Math.min(1.25, Math.max(spd * 0.94, thr * 0.85) + bst * 0.28);
    const scale = (soft ? 0.52 : 1.0) * (1 - wp * 0.65);

    // Nearly silent when parked in orbit; rises smoothly into a tactile, velvety glide in flight
    const masterLevel = (0.045 + Math.pow(Math.min(1, move), 1.08) * 0.82 + bst * 0.16) * scale;
    e.out.gain.setTargetAtTime(masterLevel, now, 0.16);

    // 1. Deep warm warp-core purr: A1 (55 Hz) -> D2 (73.42 Hz) -> E2 (82.4 Hz boost)
    const baseFreq = 55 + Math.min(1, spd * 0.72 + thr * 0.35) * 19.5 + bst * 9.5 + wp * 12;
    e.subOsc.frequency.setTargetAtTime(baseFreq, now, 0.18);
    e.subG.gain.setTargetAtTime(0.014 + Math.min(1, move) * 0.048 + thr * 0.016 + (inCockpit ? 0.014 : 0), now, 0.18);

    // 2. Silky detuned octave harmonic glide (110 Hz -> 146.83 Hz, strictly pure sine)
    const whirFreq = baseFreq * 2;
    e.whirA.frequency.setTargetAtTime(whirFreq, now, 0.18);
    e.whirB.frequency.setTargetAtTime(whirFreq, now, 0.18);
    const cut = (inCockpit ? 260 : 350) + Math.min(1, spd + thr * 0.3) * 185 + bst * 115;
    e.whirFlt.frequency.setTargetAtTime(cut, now, 0.16);
    const whirLevel = Math.max(0.0001, (move - 0.03) * 0.026 + thr * 0.010 + bst * 0.010);
    e.whirG.gain.setTargetAtTime(whirLevel, now, 0.18);
    e.lfo.frequency.setTargetAtTime(0.65 + Math.min(1, spd + thr * 0.3) * 0.65 + bst * 0.45, now, 0.25);
    e.lfoG.gain.setTargetAtTime(whirLevel * 0.14, now, 0.22);

    // 3. Soft shimmering fifth overtone through cosmic echo (only while gliding smoothly)
    e.fifthOsc.frequency.setTargetAtTime(baseFreq * 3, now, 0.22);
    e.fifthG.gain.setTargetAtTime(Math.max(0.0001, (move - 0.12) * 0.011 + bst * 0.008), now, 0.24);

    // 4. Gentle low-pass sub-velvet breath during thrust surge, boost, or smooth banking
    const breathCut = (inCockpit ? 125 : 155) + thr * 75 + bst * 95 + accel * 70 + trn * 50;
    e.nFlt.frequency.setTargetAtTime(breathCut, now, 0.14);
    e.nFlt2.frequency.setTargetAtTime(breathCut * 1.25, now, 0.14);
    const breathLevel = Math.max(0.0001, thr * (0.011 + spd * 0.010) + bst * 0.020 + accel * 0.014 + trn * spd * 0.010);
    e.nG.gain.setTargetAtTime(breathLevel, now, 0.14);

    // 5. Delicate spatial slipstream whoosh rising with velocity, banking & afterburner
    if (e.slipFlt && e.slipG) {
      const slipCut = (inCockpit ? 220 : 280) + Math.min(1.2, spd + thr * 0.4) * 380 + trn * 180 + bst * 260;
      e.slipFlt.frequency.setTargetAtTime(slipCut, now, 0.16);
      const slipLvl = Math.max(0.0001, (thr * 0.011 + spd * 0.009 + trn * 0.008 + bst * 0.016) * (inCockpit ? 0.65 : 1.0));
      e.slipG.gain.setTargetAtTime(slipLvl, now, 0.16);
    }
    e.state = move > 0.12 ? (bst ? 'boost' : 'fly') : 'idle';
  }

  stopEngineHum() {
    if (!this._engine || !this.ctx) return;
    const e = this._engine;
    this._engine = null;
    const now = this.ctx.currentTime;
    try {
      e.out.gain.setTargetAtTime(0.0001, now, 0.08);
      const stopAt = now + 0.35;
      e.subOsc.stop(stopAt); e.whirA.stop(stopAt); e.whirB.stop(stopAt);
      e.lfo.stop(stopAt); e.fifthOsc.stop(stopAt); e.nSrc.stop(stopAt);
      e.slipSrc?.stop(stopAt);
    } catch {}
  }

  // Subtle biome-matched planetary surface ambient audio bed (auto-ducked during speech)
  updateSurfaceAmbience(worldId, active = false) {
    if (!active || !this.running || this.muted) {
      if (this._surfAmb && this.ctx) {
        this._surfAmb.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.28);
      }
      return;
    }
    if (!this._surfAmb && this.ctx && this.engineBus) {
      const ctx = this.ctx;
      if (!this.warmNoiseBuf) this._ensureEngine();
      const out = ctx.createGain();
      out.gain.value = 0.0001;
      out.connect(this.engineBus);
      const src = ctx.createBufferSource();
      src.buffer = this.warmNoiseBuf || this.noiseBuf;
      src.loop = true;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass'; flt.frequency.value = 260; flt.Q.value = 0.9;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine'; lfo.frequency.value = 0.14;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 55;
      lfo.connect(lfoG); lfoG.connect(flt.frequency);
      src.connect(flt); flt.connect(out);
      src.start(); lfo.start();
      this._surfAmb = { out, src, flt, lfo, lfoG };
    }
    const a = this._surfAmb;
    if (!a) return;
    const now = this.ctx.currentTime;
    // Airless vacuum worlds (Moon, Mercury, Ceres, asteroids, airless moons, Kuiper/Oort bodies) are TRUE silence!
    let freq = 180, q = 0.8, vol = 0.0001, lfoHz = 0.11, lfoDepth = 20;
    if (worldId === 'mars') { freq = 270; q = 1.2; vol = 0.022; lfoHz = 0.16; lfoDepth = 80; }
    else if (worldId === 'titan') { freq = 195; q = 0.7; vol = 0.024; lfoHz = 0.13; lfoDepth = 45; }
    else if (worldId === 'earth') { freq = 420; q = 0.8; vol = 0.017; lfoHz = 0.18; lfoDepth = 95; }
    else if (['venus', 'jupiter', 'saturn', 'uranus', 'neptune'].includes(worldId)) { freq = 220; q = 0.65; vol = 0.026; lfoHz = 0.22; lfoDepth = 70; }
    else if (worldId === 'io' || worldId === 'sun') { freq = 110; q = 0.6; vol = 0.024; lfoHz = 0.19; lfoDepth = 30; }
    else if (['pluto', 'triton'].includes(worldId)) { freq = 310; q = 1.3; vol = 0.009; lfoHz = 0.10; lfoDepth = 35; }
    a.flt.frequency.setTargetAtTime(freq, now, 0.35);
    a.flt.Q.setTargetAtTime(q, now, 0.35);
    a.lfo.frequency.setTargetAtTime(lfoHz, now, 0.35);
    a.lfoG.gain.setTargetAtTime(lfoDepth, now, 0.35);
    a.out.gain.setTargetAtTime(vol, now, 0.35);
  }

  stopSurfaceAmbience() {
    if (!this._surfAmb || !this.ctx) return;
    const a = this._surfAmb;
    this._surfAmb = null;
    const now = this.ctx.currentTime;
    try {
      a.out.gain.setTargetAtTime(0.0001, now, 0.10);
      a.src.stop(now + 0.3);
      a.lfo.stop(now + 0.3);
    } catch {}
  }
}

// ============================================================================
// Persistent Save Store (localStorage, debounced writes)
// ============================================================================
// v5 uses its own key while seamlessly migrating v4/v3/v2/v1 saves on first launch.
const SAVE_KEY = 'sso.save.v5';
const SAVE_KEY_V4 = 'sso.save.v4';
const SAVE_KEY_V3 = 'sso.save.v2b';
const SAVE_KEY_V1 = 'cse.save.v2';

function defaultSave() {
  return {
    name: '',
    look: { ...DEFAULT_LOOK },
    owned: {},
    stars: 0,
    crystals: 25,
    runs: 0,
    friends: {},
    worldStamps: {},      // bodyId -> { mini, quiz, complete }
    scannedLandmarks: {}, // bodyId -> { featureId: true }
    quizDone: {},         // bodyId -> { 'diff:idx': true } (crystals only on first solve)
    order: [],
    diff: 'medium',       // easy | medium | hard | adult
    speed: 'fast',
    muted: false,
    touchMode: 'auto',    // auto | stick | arrows | off
    quality: 'auto',      // auto | low | medium | high
    gear: {},             // hangar gear: id -> true
    photos: {},           // telescope captures: bodyId -> timestamp
    discoveredSigs: {},   // D-Scan detected signatures: sigId -> timestamp
    scannedSigs: {},      // deep-scanned signatures: sigId -> timestamp
    tacticalOn: false,    // optional tactical overlay
    overviewCollapsed: true,
    // v5 persistent progression & preferences
    camMode: 'chase',     // chase | cursor | cockpit | orbit
    clearVisor: false,    // toggleable translucent visor showing expressive EVA eyes
    orbitsOn: true,       // subtle ecliptic planet & moon orbit lines ON by default
    constellationsOn: false,
    scienceOverlay: false,  // magnetic field overlays removed in v5.2
    exoVisited: {},         // visited exoplanets during star-system free-flight
    skyDiscovered: {},      // Earth stargazing real-photo/video discoveries
    skyConstellations: {},  // Earth stargazing completed connect-the-stars constellations
    skyHighScore: 0,        // Meteor shower catcher high score
    tracks: { astronomy: true, geography: true, physics: true, math: true, words: true, nature: true, culture: true },
    trackMastery: {},       // trackId -> first-try solve count
    descentQuizOn: true,
    launchedMissions: {}, // missionId -> { ts, maxG, apKm, boosterLanded }
    coresDrilled: {},     // bodyId -> true
    seismicDone: {},      // bodyId -> true
    visitedStars: {},     // starId -> true
    outposts: {},         // bodyId -> [{ kind, x, z, yaw }, ...]
    outpostYieldAt: 0,    // last timestamp passive solar outpost yield was credited
    firstLightDone: false,
    journal: [],          // Cosmic Journal unified timeline entries
    captions: true,       // live accessible captions for narration
    reducedMotion: false, // calm shake/flash mode
    mission: null,        // active mission { id, n }
    missionsDone: [],
    eleven: { enabled: false, proxyUrl: 'http://localhost:3847/api/tts', voiceId: 'JBFqnCBsd6RMkjVDRZzb', modelId: 'eleven_flash_v2_5' }
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_KEY_V4) || localStorage.getItem(SAVE_KEY_V3) || localStorage.getItem(SAVE_KEY_V1);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaultSave(),
        ...parsed,
        look: { ...DEFAULT_LOOK, ...(parsed.look || {}) },
        worldStamps: parsed.worldStamps || {},
        scannedLandmarks: parsed.scannedLandmarks || {},
        quizDone: parsed.quizDone || {},
        gear: parsed.gear || {},
        discoveredSigs: parsed.discoveredSigs || {},
        scannedSigs: parsed.scannedSigs || {},
        outposts: parsed.outposts || {},
        outpostYieldAt: Number(parsed.outpostYieldAt) || 0,
        firstLightDone: !!parsed.firstLightDone,
        journal: Array.isArray(parsed.journal) ? parsed.journal : [],
        captions: parsed.captions !== false,
        reducedMotion: !!parsed.reducedMotion,
        touchMode: parsed.touchMode === 'on' ? 'stick' : (['auto', 'stick', 'arrows', 'off'].includes(parsed.touchMode) ? parsed.touchMode : 'auto'),
        scienceOverlay: false,
        exoVisited: parsed.exoVisited || {},
        tracks: Array.isArray(parsed.tracks) ? parsed.tracks : { ...defaultSave().tracks, ...(parsed.tracks || {}) },
        trackMastery: parsed.trackMastery || {},
        launchedMissions: parsed.launchedMissions || {},
        coresDrilled: parsed.coresDrilled || {},
        seismicDone: parsed.seismicDone || {},
        visitedStars: parsed.visitedStars || {},
        missionsDone: parsed.missionsDone || []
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
