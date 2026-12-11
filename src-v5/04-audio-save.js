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
    this._surfAmbBody = null;
    this._desiredSurfBody = null;
    this._proxHarmonic = null;
    this.warmNoiseBuf = null;
    this.pinkNoiseBuf = null;
    this._magRadio = null;
    this._magTargetVol = 0;
    this._lastCfgMusicVol = -1;
    this._lastCfgVoiceVol = -1;
    this._lastCfgEngVol = -1;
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
    if (this._desiredSurfBody && !this._surfAmb && !this.muted && this.running) {
      this.setSurfaceAmbience(this._desiredSurfBody);
    }
  }

  _tryResume() {
    if (!this.ctx || document.hidden) return;
    if (this.ctx.state !== 'running') {
      const p = this.ctx.resume?.();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (this._desiredSurfBody && !this._surfAmb && !this.muted && this.running) {
            this.setSurfaceAmbience(this._desiredSurfBody);
          }
        }).catch(() => {});
      }
    }
  }

  _cfgVol(key) {
    const v = typeof window !== 'undefined' ? window.EngineConfig?.v?.[key] : undefined;
    return (typeof v === 'number' && Number.isFinite(v)) ? Math.max(0, Math.min(2, v)) : 1;
  }

  syncVolumes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const mCfg = this._cfgVol('musicVolume');
    const vCfg = this._cfgVol('voiceVolume');
    const eCfg = this._cfgVol('engineVolume');
    this._lastCfgMusicVol = mCfg;
    this._lastCfgVoiceVol = vCfg;
    this._lastCfgEngVol = eCfg;
    const on = !!this._duck;
    const mBase = MUSIC_VOL * mCfg;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? mBase * 0.38 : mBase, now, 0.08);
    if (this.voiceBus) this.voiceBus.gain.setTargetAtTime(vCfg, now, 0.08);
    if (this.engineBus) this.engineBus.gain.setTargetAtTime(on ? eCfg * 0.36 : eCfg, now, 0.08);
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

    const mCfg = this._cfgVol('musicVolume');
    const vCfg = this._cfgVol('voiceVolume');
    const eCfg = this._cfgVol('engineVolume');
    this._lastCfgMusicVol = mCfg;
    this._lastCfgVoiceVol = vCfg;
    this._lastCfgEngVol = eCfg;

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = MUSIC_VOL * mCfg;
    this.musicBus.connect(this.master);

    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = 1.0 * vCfg;
    this.voiceBus.connect(this.master);

    this.engineBus = ctx.createGain();
    this.engineBus.gain.value = 1.0 * eCfg;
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
    if (m) {
      this.jet(false);
      this.scanSweep(null);
      this.stopEngineHum();
      this.stopSurfaceAmbience({ keepDesired: true });
      this.stopMagnetosphereRadio();
    } else if (this._desiredSurfBody && !this._surfAmb && this.running) {
      this.setSurfaceAmbience(this._desiredSurfBody);
    }
  }

  // Lower the music, ship engine whir & magnetosphere radio gently while a narrator speaks.
  duck(on) {
    this._duck = on ? 1 : 0;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const mBase = MUSIC_VOL * this._cfgVol('musicVolume');
    const eBase = this._cfgVol('engineVolume');
    const vBase = this._cfgVol('voiceVolume');
    this._lastCfgMusicVol = this._cfgVol('musicVolume');
    this._lastCfgVoiceVol = vBase;
    this._lastCfgEngVol = eBase;
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? mBase * 0.38 : mBase, now, on ? 0.12 : 0.6);
    if (this.engineBus) this.engineBus.gain.setTargetAtTime(on ? eBase * 0.36 : eBase, now, on ? 0.12 : 0.45);
    if (this.voiceBus) this.voiceBus.gain.setTargetAtTime(vBase, now, 0.08);
    if (this._magRadio) {
      const magVol = this.muted ? 0 : (this._magTargetVol || 0) * (on ? 0.20 : 1.0);
      this._magRadio.out.gain.setTargetAtTime(magVol, now, on ? 0.10 : 0.35);
    }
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
    if (!this.running || this.muted) return;
    // Warm sub-bass ignition thump (78 -> 42 Hz sine) + rising harmonic turbine shimmer
    this.tone(78, { type: 'sine', dur: 0.44, vol: 0.24, slide: 42, attack: 0.008, lp: 240, dest: this.engineBus });
    this.noise({ dur: 0.56, vol: 0.16, freq: 1150, type: 'bandpass', q: 1.1 });
    this.tone(146.83, { type: 'sawtooth', dur: 0.54, vol: 0.095, slide: 440, attack: 0.016, lp: 1450, echo: true, dest: this.engineBus });
    this.tone(293.66, { type: 'triangle', dur: 0.50, vol: 0.065, at: 0.03, slide: 880, attack: 0.022, lp: 2600, echo: true, dest: this.engineBus });
    this.tone(587.33, { type: 'sine', dur: 0.46, vol: 0.042, at: 0.06, slide: 1174.66, attack: 0.028, lp: 3400, echo: true, dest: this.engineBus });
  }
  // Crisp Mach-break sub + shimmering high harmonic swell for overdrive engagement
  overdriveCrack() {
    if (!this.running || this.muted) return;
    this.tone(118, { type: 'sine', dur: 0.36, vol: 0.25, slide: 34, attack: 0.005, lp: 280, dest: this.engineBus });
    this.noise({ dur: 0.16, vol: 0.20, freq: 2600, type: 'highpass' });
    this.tone(587.33, { type: 'sine', dur: 0.68, vol: 0.09, at: 0.02, slide: 1174.66, attack: 0.025, lp: 3800, echo: true });
    this.tone(880.00, { type: 'triangle', dur: 0.62, vol: 0.055, at: 0.05, slide: 1479.98, attack: 0.03, lp: 4200, echo: true });
  }
  // Triumphant resonant fifth + golden plasma swoosh for Oberth periapsis slingshots
  oberthSlingshot() {
    if (!this.running || this.muted) return;
    this.noise({ dur: 0.58, vol: 0.15, freq: 920, type: 'bandpass', q: 1.4 });
    this.noise({ dur: 0.42, vol: 0.08, freq: 2100, type: 'bandpass', at: 0.08, q: 2.0 });
    this.tone(146.83, { type: 'sine', dur: 0.52, vol: 0.17, slide: 293.66, attack: 0.015, lp: 640, echo: true });
    this.tone(293.66, { type: 'sine', dur: 0.65, vol: 0.11, at: 0.04, lp: 2800, echo: true });
    this.tone(440.00, { type: 'triangle', dur: 0.72, vol: 0.09, at: 0.10, lp: 3200, echo: true });
    this.tone(587.33, { type: 'sine', dur: 0.85, vol: 0.095, at: 0.16, lp: 3600, echo: true });
    this.tone(880.00, { type: 'sine', dur: 0.80, vol: 0.06, at: 0.23, lp: 4000, echo: true });
  }
  // Snappy electric turbine spool-up pop for hover-rover drift surges
  roverDriftSurge() {
    if (!this.running || this.muted) return;
    this.tone(160, { type: 'sine', dur: 0.14, vol: 0.16, slide: 72, attack: 0.006, lp: 420, dest: this.engineBus });
    this.noise({ dur: 0.11, vol: 0.12, freq: 2150, type: 'bandpass', q: 2.2 });
    this.tone(320, { type: 'triangle', dur: 0.30, vol: 0.08, at: 0.02, slide: 960, attack: 0.014, lp: 2800, dest: this.engineBus });
    this.tone(640, { type: 'sine', dur: 0.28, vol: 0.045, at: 0.04, slide: 1440, attack: 0.018, lp: 3400, dest: this.engineBus });
  }
  // Authentic 3-pulse 1000 Hz 1957 Sputnik 1 (20.005 MHz) telemetry beacon (0.3s on / 0.3s off)
  sputnikBeep() {
    if (!this.ctx) this.unlock();
    else this._tryResume();
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.02;
    const dest = this.master || ctx.destination;
    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.60;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1000, t0);
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(1000, t0);
      flt.Q.setValueAtTime(4.0, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.16, t0 + 0.008);
      g.gain.setValueAtTime(0.16, t0 + 0.286);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.30);
      osc.connect(flt); flt.connect(g); g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.32);
    }
    // Faint archival shortwave band whisper behind the three 1957 pulses
    if (this.noiseBuf) {
      this.noise({ dur: 1.65, vol: 0.018, freq: 1450, type: 'bandpass', q: 2.6 });
    }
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

  // --- v11 RPG Progression & Traversal Procedural D-Lydian SFX (0 KB) -------
  levelUp(level = 2) {
    if (!this.running || this.muted) return;
    const isRankJump = level === 4 || level === 8 || level === 13 || level === 17 || level >= 20;
    // Warm D3 foundation + luminous D Lydian arpeggio (D4 F#4 A4 C#5 D5 F#5)
    this.tone(146.83, { type: 'sine', dur: 0.95, vol: 0.14, attack: 0.02, lp: 480, echo: true });
    const seq = isRankJump
      ? [293.66, 369.99, 440.00, 554.37, 587.33, 739.99, 880.00, 1174.66]
      : [293.66, 369.99, 440.00, 554.37, 587.33, 739.99];
    seq.forEach((f, i) => {
      const at = i * 0.068;
      this.tone(f, { type: 'sine', dur: 0.85, vol: 0.105, at, attack: 0.015, lp: 3400, echo: true });
      this.tone(f * 2, { type: 'triangle', dur: 0.38, vol: 0.032, at: at + 0.015, attack: 0.012, lp: 3600 });
    });
  }

  upgradeInstall(pillarId = 'ship', tier = 2) {
    if (!this.running || this.muted) return;
    const tIdx = Math.max(1, Math.min(4, Math.floor(Number(tier) || 2)));
    // Tactile hardware latch click + low pneumatic lock-in thump
    this.noise({ dur: 0.09, vol: 0.13, freq: 1850 + tIdx * 240, type: 'bandpass', q: 2.2 });
    this.tone(110, { type: 'sine', dur: 0.24, vol: 0.17, slide: 73.42, attack: 0.006, lp: 340 });
    // Rising D-Lydian harmonic lock chord scaled by tier brilliance
    const chord = tIdx >= 4
      ? [293.66, 440.00, 554.37, 739.99, 880.00]
      : tIdx === 3
        ? [293.66, 415.30, 587.33, 739.99]
        : [293.66, 369.99, 587.33];
    const pillarShift = pillarId === 'science' ? 1.122 : pillarId === 'drone' ? 1.25 : pillarId === 'rover' ? 0.89 : 1.0;
    chord.forEach((f, i) => {
      const freq = Math.min(2200, f * (i === chord.length - 1 ? pillarShift : 1));
      this.tone(freq, { type: 'sine', dur: 0.72, vol: 0.10, at: 0.06 + i * 0.062, attack: 0.014, lp: 3400, echo: true });
      this.tone(freq * 1.5, { type: 'triangle', dur: 0.34, vol: 0.03, at: 0.08 + i * 0.062, lp: 3200 });
    });
  }

  // Distinct ~0.6s D-Lydian audio signature per hardware pillar
  previewUpgradeSound(pillarId = 'ship', tier = 2) {
    if (!this.running || this.muted) return;
    const tK = 1 + (Math.max(1, Math.min(4, Number(tier) || 2)) - 1) * 0.09;
    if (pillarId === 'ship') {
      // Sleek rising ion plasma turbine sweep
      this.noise({ dur: 0.42, vol: 0.085, freq: 950 * tK, type: 'bandpass', q: 1.5 });
      this.tone(146.83 * tK, { type: 'sine', dur: 0.56, vol: 0.12, slide: 440.00 * tK, attack: 0.02, lp: 1800, echo: true });
      this.tone(293.66 * tK, { type: 'triangle', dur: 0.48, vol: 0.055, at: 0.06, slide: 587.33 * tK, attack: 0.02, lp: 2600, echo: true });
    } else if (pillarId === 'rover') {
      // Punchy electric repulsor hum + hover bounce
      this.tone(110 * tK, { type: 'triangle', dur: 0.28, vol: 0.13, slide: 220 * tK, attack: 0.008, lp: 900 });
      this.noise({ dur: 0.16, vol: 0.09, freq: 1450, type: 'bandpass', at: 0.04, q: 2.0 });
      this.tone(329.63 * tK, { type: 'sine', dur: 0.34, vol: 0.085, at: 0.12, slide: 440.00 * tK, lp: 2200, echo: true });
      this.tone(554.37 * tK, { type: 'sine', dur: 0.28, vol: 0.055, at: 0.24, lp: 2800, echo: true });
    } else if (pillarId === 'suit') {
      // Airy PLSS lift hiss + bright D-Lydian #4 glide bell (D5 -> G#5 -> A5)
      this.noise({ dur: 0.24, vol: 0.075, freq: 2100, type: 'highpass' });
      this.tone(587.33, { type: 'sine', dur: 0.34, vol: 0.09, at: 0.04, lp: 3200, echo: true });
      this.tone(830.61 * (0.96 + 0.04 * tK), { type: 'sine', dur: 0.36, vol: 0.08, at: 0.16, lp: 3600, echo: true });
      this.tone(880.00, { type: 'triangle', dur: 0.32, vol: 0.05, at: 0.28, lp: 3600, echo: true });
    } else if (pillarId === 'science') {
      // Crystalline resonance interferometer triad
      this.tone(739.99, { type: 'sine', dur: 0.38, vol: 0.09, at: 0.0, lp: 3800, echo: true });
      this.tone(1108.73, { type: 'sine', dur: 0.36, vol: 0.075, at: 0.14, lp: 4200, echo: true });
      this.tone(880.00 * tK, { type: 'triangle', dur: 0.34, vol: 0.055, at: 0.26, lp: 4000, echo: true });
    } else {
      // Drone: agile dual-tone autonomous wingman chirp
      this.tone(659.25, { type: 'sine', dur: 0.14, vol: 0.09, at: 0.0, slide: 987.77, lp: 3400, echo: true });
      this.tone(987.77, { type: 'sine', dur: 0.16, vol: 0.085, at: 0.16, slide: 1318.51, lp: 3800, echo: true });
      this.tone(739.99 * tK, { type: 'triangle', dur: 0.26, vol: 0.055, at: 0.32, lp: 3600, echo: true });
    }
  }

  // Suit Mk.III zero-fuel holographic glider wing deployment
  wingDeploy() {
    if (!this.running || this.muted) return;
    this.noise({ dur: 0.22, vol: 0.09, freq: 2400, type: 'highpass' });
    this.tone(415.30, { type: 'sine', dur: 0.28, vol: 0.08, slide: 587.33, attack: 0.01, lp: 3200, echo: true });
    this.tone(880.00, { type: 'triangle', dur: 0.26, vol: 0.045, at: 0.05, slide: 1174.66, lp: 3800, echo: true });
  }

  // Suit Mk.IV directional 3D air-dash impulse
  airDash() {
    if (!this.running || this.muted) return;
    this.tone(146.83, { type: 'sine', dur: 0.22, vol: 0.17, slide: 58, attack: 0.005, lp: 360 });
    this.noise({ dur: 0.20, vol: 0.14, freq: 1800, type: 'bandpass', q: 1.2 });
    this.tone(587.33, { type: 'sine', dur: 0.26, vol: 0.09, at: 0.015, slide: 1174.66, attack: 0.008, lp: 3600, echo: true });
  }

  // Rover Mk.III mid-air ventral repulsor kick
  roverHop() {
    if (!this.running || this.muted) return;
    this.tone(110, { type: 'sine', dur: 0.20, vol: 0.17, slide: 246.94, attack: 0.006, lp: 540, dest: this.engineBus });
    this.noise({ dur: 0.12, vol: 0.11, freq: 1350, type: 'bandpass', q: 1.6 });
    this.tone(440.00, { type: 'triangle', dur: 0.22, vol: 0.065, at: 0.02, slide: 659.25, lp: 2800, echo: true });
  }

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

  // Shared seamlessly-looped warm brown & silky pink noise buffers (built lazily once per AudioContext)
  _ensureWarmNoiseBuf() {
    if (this.warmNoiseBuf || !this.ctx) return this.warmNoiseBuf;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 2.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let acc = 0;
    for (let i = 0; i < len; i++) {
      acc = (acc + 0.035 * (Math.random() * 2 - 1)) * 0.985;
      ch[i] = Math.max(-1, Math.min(1, acc * 4.5));
    }
    const fade = Math.min(4096, len >> 2);
    for (let i = 0; i < fade; i++) {
      const u = i / fade;
      ch[len - fade + i] = ch[len - fade + i] * (1 - u) + ch[i] * u;
    }
    this.warmNoiseBuf = buf;
    return buf;
  }

  _ensurePinkNoiseBuf() {
    if (this.pinkNoiseBuf || !this.ctx) return this.pinkNoiseBuf;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 2.8);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
      ch[i] = Math.max(-1, Math.min(1, pink));
    }
    const fade = Math.min(4096, len >> 2);
    for (let i = 0; i < fade; i++) {
      const u = i / fade;
      ch[len - fade + i] = ch[len - fade + i] * (1 - u) + ch[i] * u;
    }
    this.pinkNoiseBuf = buf;
    return buf;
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
    this._ensureWarmNoiseBuf();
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

  updateEngineHum({ active = false, speedRatio = 0, thrust = 0, boost = false, turn = 0, inCockpit = false, warp = 0, soft = false, proximityStrength = undefined, proximityPitch = undefined } = {}) {
    if (!active || !this.running || this.muted) {
      if (this._engine && this.ctx) {
        this._engine.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.22);
        this._engine.state = 'silent';
      }
      if (this._proxHarmonic && this.ctx) {
        this._proxHarmonic.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.22);
      }
      return;
    }
    const e = this._ensureEngine();
    if (!e) return;
    const now = this.ctx.currentTime;
    // Keep live EngineConfig volume sliders synced smoothly with zero allocations
    const mCfg = this._cfgVol('musicVolume');
    const vCfg = this._cfgVol('voiceVolume');
    const eCfg = this._cfgVol('engineVolume');
    if (mCfg !== this._lastCfgMusicVol || vCfg !== this._lastCfgVoiceVol || eCfg !== this._lastCfgEngVol) {
      this.syncVolumes();
    }
    const spd = Math.max(0, Math.min(1.4, speedRatio || 0));
    const thr = Math.max(0, Math.min(1.0, thrust || 0));
    const trn = Math.max(0, Math.min(1.0, Math.abs(turn || 0)));
    const bst = boost ? 1 : 0;
    const wp = Math.max(0, Math.min(1, warp || 0));
    const accel = Math.max(0, Math.min(1, (spd - (e.prevSpd || 0)) * 12));
    e.prevSpd = spd;

    const move = Math.min(1.25, Math.max(spd * 0.94, thr * 0.85) + bst * 0.32);
    const scale = (soft ? 0.52 : 1.0) * (1 - wp * 0.65);

    // Nearly silent when parked in orbit; rises smoothly into a tactile, velvety glide in flight
    const masterLevel = (0.045 + Math.pow(Math.min(1, move), 1.08) * 0.82 + bst * 0.22) * scale;
    e.out.gain.setTargetAtTime(masterLevel, now, 0.16);

    // 1. Deep warm warp-core purr: A1 (55 Hz) -> D2 (73.42 Hz) -> F#2/G2 (~92 Hz overdrive lift)
    const baseFreq = 55 + Math.min(1, spd * 0.72 + thr * 0.35) * 19.5 + bst * 16.5 + wp * 12;
    e.subOsc.frequency.setTargetAtTime(baseFreq, now, 0.16);
    e.subG.gain.setTargetAtTime(0.014 + Math.min(1, move) * 0.048 + thr * 0.016 + bst * 0.014 + (inCockpit ? 0.014 : 0), now, 0.16);

    // 2. Silky detuned octave harmonic glide (110 Hz -> 184 Hz on overdrive, strictly pure sine)
    const whirFreq = baseFreq * 2;
    e.whirA.frequency.setTargetAtTime(whirFreq, now, 0.16);
    e.whirB.frequency.setTargetAtTime(whirFreq, now, 0.16);
    const cut = (inCockpit ? 260 : 350) + Math.min(1, spd + thr * 0.3) * 185 + bst * 185;
    e.whirFlt.frequency.setTargetAtTime(cut, now, 0.14);
    const whirLevel = Math.max(0.0001, (move - 0.03) * 0.026 + thr * 0.010 + bst * 0.016);
    e.whirG.gain.setTargetAtTime(whirLevel, now, 0.16);
    e.lfo.frequency.setTargetAtTime(0.65 + Math.min(1, spd + thr * 0.3) * 0.65 + bst * 0.65, now, 0.22);
    e.lfoG.gain.setTargetAtTime(whirLevel * 0.14, now, 0.20);

    // 3. Soft shimmering fifth overtone through cosmic echo (only while gliding smoothly)
    e.fifthOsc.frequency.setTargetAtTime(baseFreq * 3, now, 0.20);
    e.fifthG.gain.setTargetAtTime(Math.max(0.0001, (move - 0.12) * 0.011 + bst * 0.015), now, 0.20);

    // 4. Gentle low-pass sub-velvet breath during thrust surge, boost, or smooth banking
    const breathCut = (inCockpit ? 125 : 155) + thr * 75 + bst * 135 + accel * 70 + trn * 50;
    e.nFlt.frequency.setTargetAtTime(breathCut, now, 0.14);
    e.nFlt2.frequency.setTargetAtTime(breathCut * 1.25, now, 0.14);
    const breathLevel = Math.max(0.0001, thr * (0.011 + spd * 0.010) + bst * 0.026 + accel * 0.014 + trn * spd * 0.010);
    e.nG.gain.setTargetAtTime(breathLevel, now, 0.14);

    // 5. Delicate spatial slipstream whoosh rising with velocity, banking & afterburner
    if (e.slipFlt && e.slipG) {
      const slipCut = (inCockpit ? 220 : 280) + Math.min(1.2, spd + thr * 0.4) * 380 + trn * 180 + bst * 340;
      e.slipFlt.frequency.setTargetAtTime(slipCut, now, 0.14);
      const slipLvl = Math.max(0.0001, (thr * 0.011 + spd * 0.009 + trn * 0.008 + bst * 0.022) * (inCockpit ? 0.65 : 1.0));
      e.slipG.gain.setTargetAtTime(slipLvl, now, 0.14);
    }
    if (proximityStrength !== undefined) {
      this.setSpaceProximityHarmonic(proximityStrength, proximityPitch);
    }
    e.state = move > 0.12 ? (bst ? 'boost' : 'fly') : 'idle';
  }

  // Subtle warm D-Lydian sub-octave fifth harmonic swell (gain <= 0.03) when gliding close
  // to massive worlds (Jupiter, Saturn, Sun). Accepts worldPitch as a multiplier (~0.5..2.0)
  // or direct root frequency in Hz (>= 28 Hz). Safe no-op when muted or AudioContext suspended.
  setSpaceProximityHarmonic(strength = 0, worldPitch = 1.0) {
    const rawK = (typeof strength === 'number' && Number.isFinite(strength))
      ? Math.max(0, Math.min(1, strength))
      : 0;
    if (!this.running || this.muted || !this.engineBus || rawK <= 0.005) {
      if (this._proxHarmonic && this.ctx) {
        try {
          this._proxHarmonic.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.28);
        } catch {}
      }
      return;
    }
    try {
      const ctx = this.ctx;
      if (!this._proxHarmonic) {
        const out = ctx.createGain();
        out.gain.value = 0.0001;
        out.connect(this.engineBus);

        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 240;
        flt.Q.value = 0.7;
        flt.connect(out);

        // Warm sub-octave root + pure 3:2 fifth (both pure sine, strictly D-Lydian friendly)
        const subOsc = ctx.createOscillator();
        subOsc.type = 'sine';
        subOsc.frequency.value = 73.42;
        const subG = ctx.createGain();
        subG.gain.value = 0.62;
        subOsc.connect(subG); subG.connect(flt);

        const fifthOsc = ctx.createOscillator();
        fifthOsc.type = 'sine';
        fifthOsc.frequency.value = 110.13;
        const fifthG = ctx.createGain();
        fifthG.gain.value = 0.38;
        fifthOsc.connect(fifthG); fifthG.connect(flt);

        subOsc.start();
        fifthOsc.start();
        this._proxHarmonic = { out, flt, subOsc, fifthOsc };
      }
      const p = this._proxHarmonic;
      const now = ctx.currentTime;
      const wp = (typeof worldPitch === 'number' && Number.isFinite(worldPitch) && worldPitch > 0) ? worldPitch : 1.0;
      const rootHz = wp >= 28
        ? Math.max(36.71, Math.min(146.83, wp))
        : Math.max(36.71, Math.min(146.83, 73.42 * Math.max(0.5, Math.min(2.0, wp))));
      const smoothK = rawK * rawK * (3 - 2 * rawK);
      const gainGoal = Math.min(0.028, 0.0001 + smoothK * 0.028);
      p.subOsc.frequency.setTargetAtTime(rootHz, now, 0.25);
      p.fifthOsc.frequency.setTargetAtTime(rootHz * 1.5, now, 0.25);
      p.flt.frequency.setTargetAtTime(185 + smoothK * 95, now, 0.25);
      p.out.gain.setTargetAtTime(gainGoal, now, 0.26);
    } catch {}
  }

  stopSpaceProximityHarmonic() {
    if (!this._proxHarmonic || !this.ctx) return;
    const p = this._proxHarmonic;
    this._proxHarmonic = null;
    const now = this.ctx.currentTime;
    try {
      p.out.gain.setTargetAtTime(0.0001, now, 0.08);
      const stopAt = now + 0.35;
      p.subOsc.stop(stopAt);
      p.fifthOsc.stop(stopAt);
      setTimeout(() => { try { p.out.disconnect(); } catch {} }, 420);
    } catch {}
  }

  stopEngineHum() {
    this.stopSpaceProximityHarmonic();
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

  // Whisper-subtle, biome-tailored planetary surface ambience (gain ~0.025–0.045, ~0.8s smooth fade).
  // Automatically ducks with engineBus during narration, respects mute & suspended AudioContext,
  // and cleanly releases all nodes on stopSurfaceAmbience().
  setSurfaceAmbience(bodyId) {
    const id = String(bodyId || '').toLowerCase().trim();
    if (!id) { this.stopSurfaceAmbience(); return false; }
    this._desiredSurfBody = id;
    if (!this.running || this.muted || !this.engineBus) return false;
    if (this._surfAmb && this._surfAmbBody === id) {
      try {
        this._surfAmb.out.gain.setTargetAtTime(this._surfAmb.targetVol, this.ctx.currentTime, 0.26);
      } catch {}
      return true;
    }
    if (this._surfAmb) {
      this.stopSurfaceAmbience({ keepDesired: true });
    }
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const warmBuf = this._ensureWarmNoiseBuf() || this.noiseBuf;
      const pinkBuf = this._ensurePinkNoiseBuf() || warmBuf;

      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, now);
      out.connect(this.engineBus);

      const sources = [];
      let targetVol = 0.028;

      const isWind = id === 'mars' || id === 'venus' || id === 'titan'
        || id === 'jupiter' || id === 'saturn' || id === 'uranus' || id === 'neptune';
      const isIce = id === 'europa' || id === 'enceladus' || id === 'triton' || id === 'pluto'
        || id === 'ganymede' || id === 'callisto' || id === 'miranda' || id === 'ariel'
        || id === 'oberon' || id === 'titania' || id === 'umbriel' || id === 'rhea'
        || id === 'iapetus' || id === 'dione' || id === 'tethys' || id === 'mimas'
        || id === 'charon' || id === 'haumea' || id === 'makemake' || id === 'eris';
      const isGeo = id === 'io' || id === 'sun';
      const isOcean = id === 'earth' || id === 'exo_trappist1e' || id === 'trappist1e'
        || id === 'exo_kepler186f' || id === 'kepler186f'
        || id === 'exo_proxima_b' || id === 'proxima_b';

      if (isWind) {
        // Mars / Venus / Titan (+ gas-giant decks): filtered pink/brown wind breath
        const isTitan = id === 'titan';
        const isMars = id === 'mars';
        targetVol = isTitan ? 0.038 : isMars ? 0.032 : 0.035;

        const nSrc = ctx.createBufferSource();
        nSrc.buffer = isTitan ? warmBuf : pinkBuf;
        nSrc.loop = true;

        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = isTitan ? 158 : isMars ? 280 : 215;
        bp.Q.value = isTitan ? 0.72 : isMars ? 1.15 : 0.72;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = isTitan ? 240 : isMars ? 620 : 390;

        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = isTitan ? 0.09 : isMars ? 0.14 : 0.17;
        const lfoG = ctx.createGain();
        lfoG.gain.value = isTitan ? 34 : isMars ? 76 : 56;
        lfo.connect(lfoG);
        lfoG.connect(bp.frequency);

        const windG = ctx.createGain();
        windG.gain.value = isTitan ? 0.88 : 0.92;
        nSrc.connect(bp); bp.connect(lp); lp.connect(windG); windG.connect(out);
        nSrc.start(now); lfo.start(now);
        sources.push(nSrc, lfo);

        if (isTitan || id === 'venus') {
          // Dense-atmosphere warm low haze bed (deeper on Titan's 1.5-bar nitrogen-methane air)
          const hazeOsc = ctx.createOscillator();
          hazeOsc.type = 'sine';
          hazeOsc.frequency.value = isTitan ? 58 : 64;
          const hazeG = ctx.createGain();
          hazeG.gain.value = isTitan ? 0.22 : 0.15;
          hazeOsc.connect(hazeG); hazeG.connect(out);
          hazeOsc.start(now);
          sources.push(hazeOsc);
        }
      } else if (isIce) {
        // Europa / Enceladus / Triton / Pluto: soft crystalline high-pass shimmer & sub-glacial pulse
        targetVol = (id === 'europa' || id === 'enceladus') ? 0.032 : 0.028;

        // 1. Airy high-passed crystalline ice-dust shimmer
        const iceSrc = ctx.createBufferSource();
        iceSrc.buffer = pinkBuf;
        iceSrc.loop = true;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2300;
        const iceBp = ctx.createBiquadFilter();
        iceBp.type = 'bandpass';
        iceBp.frequency.value = 3100;
        iceBp.Q.value = 2.0;
        const iceG = ctx.createGain();
        iceG.gain.value = 0.15;
        iceSrc.connect(hp); hp.connect(iceBp); iceBp.connect(iceG); iceG.connect(out);
        iceSrc.start(now);
        sources.push(iceSrc);

        // 2. Delicate crystalline D-Lydian bell harmonics (D5 + A5) breathing gently
        const shimLp = ctx.createBiquadFilter();
        shimLp.type = 'lowpass';
        shimLp.frequency.value = 1450;
        const shimG = ctx.createGain();
        shimG.gain.value = 0.14;
        shimLp.connect(shimG); shimG.connect(out);

        const s1 = ctx.createOscillator(); s1.type = 'sine'; s1.frequency.value = 587.33;
        const s2 = ctx.createOscillator(); s2.type = 'sine'; s2.frequency.value = 880.00;
        const s2G = ctx.createGain(); s2G.gain.value = 0.55;
        s1.connect(shimLp); s2.connect(s2G); s2G.connect(shimLp);

        const shimLfo = ctx.createOscillator();
        shimLfo.type = 'sine'; shimLfo.frequency.value = 0.11;
        const shimLfoG = ctx.createGain(); shimLfoG.gain.value = 0.05;
        shimLfo.connect(shimLfoG); shimLfoG.connect(shimG.gain);

        s1.start(now); s2.start(now); shimLfo.start(now);
        sources.push(s1, s2, shimLfo);

        // 3. Faint sub-glacial tidal pulse beneath the ice crust
        const subOsc = ctx.createOscillator();
        subOsc.type = 'sine';
        subOsc.frequency.value = (id === 'europa' || id === 'enceladus') ? 54 : 48;
        const subG = ctx.createGain();
        subG.gain.value = 0.34;
        const subLfo = ctx.createOscillator();
        subLfo.type = 'sine'; subLfo.frequency.value = 0.17;
        const subLfoG = ctx.createGain(); subLfoG.gain.value = 0.12;
        subLfo.connect(subLfoG); subLfoG.connect(subG.gain);
        subOsc.connect(subG); subG.connect(out);
        subOsc.start(now); subLfo.start(now);
        sources.push(subOsc, subLfo);
      } else if (isGeo) {
        // Io (+ solar corona): deep distant geothermal sub-rumble (42 Hz filtered warmth)
        targetVol = 0.038;

        const geoLp = ctx.createBiquadFilter();
        geoLp.type = 'lowpass';
        geoLp.frequency.value = 112;
        geoLp.Q.value = 0.85;
        geoLp.connect(out);

        const rOsc = ctx.createOscillator();
        rOsc.type = 'sine';
        rOsc.frequency.value = 42;
        const rG = ctx.createGain();
        rG.gain.value = 0.60;
        rOsc.connect(rG); rG.connect(geoLp);

        const hOsc = ctx.createOscillator();
        hOsc.type = 'triangle';
        hOsc.frequency.value = 84;
        const hG = ctx.createGain();
        hG.gain.value = 0.16;
        hOsc.connect(hG); hG.connect(geoLp);

        const nSrc = ctx.createBufferSource();
        nSrc.buffer = warmBuf;
        nSrc.loop = true;
        const nFlt = ctx.createBiquadFilter();
        nFlt.type = 'lowpass';
        nFlt.frequency.value = 92;
        nFlt.Q.value = 0.75;
        const nLfo = ctx.createOscillator();
        nLfo.type = 'sine'; nLfo.frequency.value = 0.15;
        const nLfoG = ctx.createGain(); nLfoG.gain.value = 24;
        nLfo.connect(nLfoG); nLfoG.connect(nFlt.frequency);
        const nG = ctx.createGain(); nG.gain.value = 0.54;
        nSrc.connect(nFlt); nFlt.connect(nG); nG.connect(out);

        rOsc.start(now); hOsc.start(now); nSrc.start(now); nLfo.start(now);
        sources.push(rOsc, hOsc, nSrc, nLfo);
      } else if (isOcean) {
        // Earth / TRAPPIST-1e / Kepler-186f / Proxima b: gentle ocean-breeze airy D-Lydian chord pad
        targetVol = 0.034;

        // 1. Soft ocean-breeze surf whisper
        const breezeSrc = ctx.createBufferSource();
        breezeSrc.buffer = pinkBuf;
        breezeSrc.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 390; bp.Q.value = 0.72;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 920;
        const breezeG = ctx.createGain();
        breezeG.gain.value = 0.40;
        const waveLfo = ctx.createOscillator();
        waveLfo.type = 'sine'; waveLfo.frequency.value = 0.12;
        const waveFltG = ctx.createGain(); waveFltG.gain.value = 115;
        const waveAmpG = ctx.createGain(); waveAmpG.gain.value = 0.12;
        waveLfo.connect(waveFltG); waveFltG.connect(bp.frequency);
        waveLfo.connect(waveAmpG); waveAmpG.connect(breezeG.gain);
        breezeSrc.connect(bp); bp.connect(lp); lp.connect(breezeG); breezeG.connect(out);
        breezeSrc.start(now); waveLfo.start(now);
        sources.push(breezeSrc, waveLfo);

        // 2. Airy D-Lydian harmonic chord pad
        const chord = (id === 'exo_kepler186f' || id === 'kepler186f')
          ? [123.47, 185.00, 293.66]       // Bm warmth
          : (id === 'exo_proxima_b' || id === 'proxima_b')
            ? [110.00, 164.81, 277.18]     // A6/9 glow
            : (id === 'exo_trappist1e' || id === 'trappist1e')
              ? [146.83, 220.00, 329.63]   // Dsus2 ocean expanse
              : [146.83, 220.00, 369.99];  // Earth Dmaj luminous breeze
        const padLp = ctx.createBiquadFilter();
        padLp.type = 'lowpass'; padLp.frequency.value = 620; padLp.Q.value = 0.5;
        const padG = ctx.createGain();
        padG.gain.value = 0.24;
        padLp.connect(padG); padG.connect(out);
        for (let i = 0; i < chord.length; i++) {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = chord[i];
          const g = ctx.createGain();
          g.gain.value = i === 0 ? 0.45 : i === 1 ? 0.34 : 0.21;
          osc.connect(g); g.connect(padLp);
          osc.start(now);
          sources.push(osc);
        }
      } else {
        // Moon / Mercury / Ceres / Comet (and airless bodies): hushed spacesuit cabin quiet hum (68 Hz)
        targetVol = 0.026;

        const humG = ctx.createGain();
        humG.gain.value = 0.64;
        humG.connect(out);

        const o1 = ctx.createOscillator();
        o1.type = 'sine'; o1.frequency.value = 68;
        const o2 = ctx.createOscillator();
        o2.type = 'sine'; o2.frequency.value = 136;
        const o2G = ctx.createGain(); o2G.gain.value = 0.16;
        o1.connect(humG); o2.connect(o2G); o2G.connect(humG);

        // Ultra-slow spacesuit PLSS cabin ventilation breath
        const breathLfo = ctx.createOscillator();
        breathLfo.type = 'sine'; breathLfo.frequency.value = 0.20;
        const breathLfoG = ctx.createGain(); breathLfoG.gain.value = 0.07;
        breathLfo.connect(breathLfoG); breathLfoG.connect(humG.gain);

        const airSrc = ctx.createBufferSource();
        airSrc.buffer = warmBuf;
        airSrc.loop = true;
        const airLp = ctx.createBiquadFilter();
        airLp.type = 'lowpass'; airLp.frequency.value = 155;
        const airG = ctx.createGain(); airG.gain.value = 0.14;
        airSrc.connect(airLp); airLp.connect(airG); airG.connect(out);

        o1.start(now); o2.start(now); breathLfo.start(now); airSrc.start(now);
        sources.push(o1, o2, breathLfo, airSrc);
      }

      // Smooth ~0.8s fade-in (tau = 0.26s -> 95% in 0.78s)
      out.gain.setTargetAtTime(targetVol, now, 0.26);
      this._surfAmb = { out, sources, targetVol };
      this._surfAmbBody = id;
      return true;
    } catch {
      return false;
    }
  }

  // Backwards-compatible wrapper used by SurfaceWorld.enter() / exit()
  updateSurfaceAmbience(worldId, active = false) {
    if (!active || !worldId) {
      this.stopSurfaceAmbience();
      return;
    }
    this.setSurfaceAmbience(worldId);
  }

  stopSurfaceAmbience({ keepDesired = false } = {}) {
    if (!keepDesired) this._desiredSurfBody = null;
    this._surfAmbBody = null;
    if (!this._surfAmb || !this.ctx) {
      this._surfAmb = null;
      return;
    }
    const a = this._surfAmb;
    this._surfAmb = null;
    const now = this.ctx.currentTime;
    try {
      a.out.gain.cancelScheduledValues?.(now);
      a.out.gain.setTargetAtTime(0.0001, now, 0.24);
      const stopAt = now + 1.05;
      const srcs = a.sources || [];
      for (let i = 0; i < srcs.length; i++) {
        try { srcs[i].stop(stopAt); } catch {}
      }
      setTimeout(() => { try { a.out.disconnect(); } catch {} }, 1150);
    } catch {}
  }

  // Procedural NASA Magnetosphere & Plasma-Wave Radio Soundscapes (3-node Web Audio synth:
  // osc -> resonant bandpass filter -> gain; 0 KB assets, 0 gain when idle/muted, 20% ducked on speech).
  updateMagnetosphereRadio(bodyId, intensity = 0) {
    const k = (typeof intensity === 'number' && Number.isFinite(intensity)) ? Math.max(0, Math.min(1, intensity)) : 0;
    if (!bodyId || k < 0.02 || !this.running || this.muted) {
      this._magTargetVol = 0;
      if (this._magRadio && this.ctx) {
        this._magRadio.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }
    const ctx = this.ctx;
    if (!this._magRadio) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 340;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 420;
      flt.Q.value = 5.0;
      const out = ctx.createGain();
      out.gain.value = 0;
      osc.connect(flt);
      flt.connect(out);
      out.connect(this.master);
      osc.start();
      this._magRadio = { osc, flt, out, wave: 'sine' };
    }
    const r = this._magRadio;
    const now = ctx.currentTime;
    let wave = 'sine';
    let freq = 360;
    let fltFreq = 480;
    let q = 5.0;
    let baseVol = 0.024;
    let env = 1.0;

    if (bodyId === 'jupiter') {
      // Voyager/Juno decametric whistler sweeps & Io flux-tube bursts
      wave = 'sawtooth';
      const p = (now * 0.54) % 1;
      freq = 920 * Math.pow(0.28, p) + 32 * Math.sin(now * 14.0);
      fltFreq = freq * 1.18;
      q = 5.5;
      env = 0.35 + 0.65 * Math.sin(p * Math.PI);
      baseVol = 0.030;
    } else if (bodyId === 'saturn') {
      // Cassini Saturn Kilometric Radiation (SKR) eerie sweeping aurora glides
      wave = 'triangle';
      freq = 360 + 215 * Math.sin(now * 0.58) + 95 * Math.sin(now * 1.47);
      fltFreq = Math.max(140, freq * 1.12);
      q = 7.2;
      env = 0.55 + 0.45 * Math.sin(now * 0.92 + 0.8);
      baseVol = 0.032;
    } else if (bodyId === 'earth') {
      // Van Allen Probes rising Dawn Chorus chirps
      wave = 'sine';
      const p = (now * 1.65) % 1;
      freq = 560 + 1120 * p * p;
      fltFreq = freq;
      q = 3.2;
      const s = Math.sin(p * Math.PI);
      env = s * s;
      baseVol = 0.022;
    } else if (bodyId === 'uranus' || bodyId === 'neptune') {
      // Voyager 2 crystalline ice-giant bow-shock hum
      wave = 'sine';
      const root = bodyId === 'uranus' ? 432 : 384;
      freq = root + 54 * Math.sin(now * (bodyId === 'uranus' ? 0.86 : 0.71)) + 19 * Math.sin(now * 2.85);
      fltFreq = freq * 1.05;
      q = 6.5;
      env = 0.65 + 0.35 * Math.sin(now * 1.3);
      baseVol = 0.024;
    } else {
      // Voyager PWS interstellar plasma tone + subtle rhythmic pulsar tick
      wave = 'triangle';
      const p = (now * 1.33) % 1;
      const tick = p < 0.07 ? (1 - p / 0.07) : 0;
      freq = 311 + tick * 310 + 12 * Math.sin(now * 0.45);
      fltFreq = 340 + tick * 560;
      q = 8.0;
      env = 0.38 + tick * 0.62;
      baseVol = 0.022;
    }

    if (r.wave !== wave) {
      r.osc.type = wave;
      r.wave = wave;
    }
    const cfgScale = this._cfgVol('engineVolume');
    const rawVol = baseVol * k * env * cfgScale;
    this._magTargetVol = rawVol;
    const duckMul = this._duck ? 0.20 : 1.0;
    r.osc.frequency.setTargetAtTime(Math.max(40, freq), now, 0.045);
    r.flt.frequency.setTargetAtTime(Math.max(60, fltFreq), now, 0.055);
    r.flt.Q.setTargetAtTime(q, now, 0.12);
    r.out.gain.setTargetAtTime(rawVol * duckMul, now, 0.06);
  }

  stopMagnetosphereRadio() {
    this._magTargetVol = 0;
    if (!this._magRadio || !this.ctx) return;
    const r = this._magRadio;
    this._magRadio = null;
    const now = this.ctx.currentTime;
    try {
      r.out.gain.setTargetAtTime(0, now, 0.06);
      r.osc.stop(now + 0.22);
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
    engineConfig: null,   // v10 EngineConfig user tuning overrides
    // v11 RPG Progression Spine
    upgrades: { ship: 1, rover: 1, suit: 1, science: 1, drone: 1 },
    cores: { ship: 'apex', rover: 'drifter', suit: 'glider' },
    unlockedCores: { ship: ['apex'], rover: ['drifter'], suit: ['glider'] },
    relics: {},
    equippedRelics: [],
    xp: 0,
    rankLevel: 1,
    educatorRevealAll: false,
    eleven: { enabled: false, proxyUrl: 'http://localhost:3847/api/tts', voiceId: 'JBFqnCBsd6RMkjVDRZzb', modelId: 'eleven_flash_v2_5' }
  };
}

function loadSave() {
  const def = defaultSave();
  let merged = def;
  try {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(SAVE_KEY_V4) || localStorage.getItem(SAVE_KEY_V3) || localStorage.getItem(SAVE_KEY_V1);
    if (raw) {
      const parsed = JSON.parse(raw);
      const parsedUC = (parsed.unlockedCores && typeof parsed.unlockedCores === 'object') ? parsed.unlockedCores : {};
      merged = {
        ...def,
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
        tracks: Array.isArray(parsed.tracks) ? parsed.tracks : { ...def.tracks, ...(parsed.tracks || {}) },
        trackMastery: parsed.trackMastery || {},
        launchedMissions: parsed.launchedMissions || {},
        coresDrilled: parsed.coresDrilled || {},
        seismicDone: parsed.seismicDone || {},
        visitedStars: parsed.visitedStars || {},
        missionsDone: parsed.missionsDone || [],
        engineConfig: parsed.engineConfig || null,
        upgrades: { ...def.upgrades, ...(parsed.upgrades && typeof parsed.upgrades === 'object' ? parsed.upgrades : {}) },
        cores: { ...def.cores, ...(parsed.cores && typeof parsed.cores === 'object' ? parsed.cores : {}) },
        unlockedCores: {
          ship: Array.isArray(parsedUC.ship) && parsedUC.ship.length ? parsedUC.ship : def.unlockedCores.ship.slice(),
          rover: Array.isArray(parsedUC.rover) && parsedUC.rover.length ? parsedUC.rover : def.unlockedCores.rover.slice(),
          suit: Array.isArray(parsedUC.suit) && parsedUC.suit.length ? parsedUC.suit : def.unlockedCores.suit.slice()
        },
        relics: (parsed.relics && typeof parsed.relics === 'object' && !Array.isArray(parsed.relics)) ? parsed.relics : {},
        equippedRelics: Array.isArray(parsed.equippedRelics) ? parsed.equippedRelics : [],
        xp: Math.max(0, Number(parsed.xp) || 0),
        rankLevel: Math.max(1, Math.min(20, Math.round(Number(parsed.rankLevel) || 1))),
        educatorRevealAll: !!parsed.educatorRevealAll
      };
    }
  } catch {}
  try {
    const rpg = typeof RPGProgression !== 'undefined'
      ? RPGProgression
      : (typeof window !== 'undefined' ? window.RPGProgression : null);
    rpg?.ensureMigrated?.(merged);
  } catch {}
  return merged;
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
