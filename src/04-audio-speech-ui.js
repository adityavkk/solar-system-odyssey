// ============================================================================
// 04-audio-speech-ui.js — Space Synth Audio, Speech, Save, Keyboard, Hangar & Codex
// ============================================================================

// D Lydian cinematic scale (D4..F#5) for lush cosmic chimes & generative motifs
const SCALE_NOTES = [293.66, 329.63, 369.99, 415.30, 440.00, 493.88, 554.37, 587.33, 659.25, 739.99];

class SpaceAudio {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.muted = false;
    this._padTimer = null;
    this._motifTimer = null;
    this._chordIdx = 0;
    this._crystalChain = 0;
    this._lastCrystal = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // Master bus with gentle warmth
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.master.connect(this.ctx.destination);

    // Music bus -> Dry + Lush Dual-Tap Space Echo / Ambient Reverb Network
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.34;
    this.musicBus.connect(this.master);

    this.echoSend = this.ctx.createGain();
    this.echoSend.gain.value = 0.52;

    const d1 = this.ctx.createDelay(1.2); d1.delayTime.value = 0.37;
    const d2 = this.ctx.createDelay(1.2); d2.delayTime.value = 0.59;
    const fb1 = this.ctx.createGain(); fb1.gain.value = 0.42;
    const fb2 = this.ctx.createGain(); fb2.gain.value = 0.38;
    const damp = this.ctx.createBiquadFilter();
    damp.type = 'lowpass'; damp.frequency.value = 1650;

    this.echoSend.connect(d1);
    d1.connect(damp);
    damp.connect(d2);
    d2.connect(fb1); fb1.connect(d1);
    d1.connect(fb2); fb2.connect(d2);
    damp.connect(this.master);
    d2.connect(this.master);

    this.musicBus.connect(this.echoSend);

    // Precompute smooth noise buffer for thrusters, warp sweeps, pops
    const len = Math.floor(this.ctx.sampleRate * 0.8);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.72, this.ctx.currentTime, 0.05);
    }
  }

  tone(freq, { type = 'sine', dur = 0.24, vol = 0.2, at = 0, slide = null, dest = null, attack = 0.012, lp = 3200, echo = false } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + at;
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

  noise({ dur = 0.18, vol = 0.18, freq = 900, type = 'bandpass', at = 0 } = {}) {
    if (!this.ctx || this.muted || !this.noiseBuf) return;
    const t0 = this.ctx.currentTime + at;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(freq, t0);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + dur + 0.06);
  }

  // Lush warm breathing poly-synth pad chord (Interstellar / Stellardrone vibe!)
  _playAmbientChord(chord) {
    if (!this.ctx || !this.musicOn || this.muted) return;
    const t0 = this.ctx.currentTime + 0.08;
    const dur = 8.4;

    // Deep warm sub-bass root
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(chord.bass, t0);
    subG.gain.setValueAtTime(0.0001, t0);
    subG.gain.linearRampToValueAtTime(0.24, t0 + 2.2);
    subG.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    sub.connect(subG); subG.connect(this.musicBus);
    sub.start(t0); sub.stop(t0 + dur + 0.1);

    // Rich detuned analog pad voices swept through a slow breathing lowpass filter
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

    padFilter.connect(padEnv);
    padEnv.connect(this.musicBus);

    for (const freq of chord.notes) {
      for (const detune of [-6, 6]) {
        const osc = this.ctx.createOscillator();
        osc.type = detune < 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        osc.detune.setValueAtTime(detune, t0);
        osc.connect(padFilter);
        osc.start(t0);
        osc.stop(t0 + dur + 0.1);
      }
    }
  }

  // Delicate crystalline bell / Rhodes-like starlight note drifting through echo
  _playStarlightNote(freq, vol = 0.085, dur = 2.4) {
    if (!this.ctx || !this.musicOn || this.muted) return;
    this.tone(freq, { type: 'sine', dur, vol, attack: 0.03, lp: 2400, dest: this.musicBus, echo: true });
    this.tone(freq * 2, { type: 'triangle', dur: dur * 0.45, vol: vol * 0.22, attack: 0.02, lp: 2000, dest: this.musicBus });
  }

  laserLetter(idx) {
    const f = SCALE_NOTES[Math.min(idx, SCALE_NOTES.length - 1)] * 1.5;
    this.tone(f, { type: 'sine', dur: 0.34, vol: 0.18, lp: 2600, echo: true });
    this.tone(f * 2, { type: 'triangle', dur: 0.18, vol: 0.06, at: 0.02, lp: 2400 });
  }

  hit() { this.tone(880, { type: 'sine', dur: 0.14, vol: 0.1, slide: 1320, lp: 2400 }); }

  boop() {
    this.tone(220, { type: 'sine', dur: 0.24, vol: 0.16, slide: 155, lp: 900 });
  }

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

  slingshot() {
    this.tone(293.66, { type: 'sine', dur: 0.32, vol: 0.16, slide: 739.99, lp: 2200, echo: true });
  }

  land() {
    this.noise({ dur: 0.28, vol: 0.18, freq: 280, type: 'lowpass' });
    this.tone(140, { type: 'sine', dur: 0.3, vol: 0.18, slide: 62, lp: 500 });
  }

  liftoff() {
    this.noise({ dur: 0.5, vol: 0.18, freq: 720, type: 'bandpass' });
    this.tone(180, { type: 'triangle', dur: 0.42, vol: 0.12, slide: 520, lp: 1400 });
  }

  pop() {
    this.tone(440, { type: 'sine', dur: 0.22, vol: 0.14, slide: 659.25, lp: 2200, echo: true });
  }

  smash() {
    this.noise({ dur: 0.28, vol: 0.24, freq: 480, type: 'lowpass' });
    this.tone(130, { type: 'triangle', dur: 0.24, vol: 0.14, slide: 55, lp: 700 });
  }

  fanfare() {
    // Warm cinematic Dmaj9 shimmer chord instead of toy fanfare!
    const notes = [293.66, 369.99, 440.00, 554.37, 659.25, 739.99];
    notes.forEach((f, i) => {
      this.tone(f, { type: 'sine', dur: 1.35, vol: 0.12, at: i * 0.075, attack: 0.02, lp: 2800, echo: true });
      this.tone(f * 2, { type: 'triangle', dur: 0.65, vol: 0.035, at: i * 0.075 + 0.02, lp: 2400 });
    });
  }

  startMusic() {
    if (!this.ctx || this._padTimer) return;

    // 4-chord D Lydian cinematic ambient space progression (Interstellar / Mass Effect atmosphere!)
    const chords = [
      { bass: 73.42, notes: [146.83, 220.00, 277.18, 329.63, 369.99] }, // Dmaj9
      { bass: 61.74, notes: [123.47, 185.00, 220.00, 277.18, 293.66] }, // Bm9
      { bass: 98.00, notes: [146.83, 196.00, 246.94, 277.18, 369.99] }, // Gmaj7#11 (Lydian shimmer!)
      { bass: 55.00, notes: [110.00, 164.81, 220.00, 246.94, 277.18] }  // A6/9
    ];

    const triggerPad = () => {
      const ch = chords[this._chordIdx % chords.length];
      this._chordIdx++;
      this._playAmbientChord(ch);
    };

    // Start first lush chord immediately, then swell into next chord every 6.8s (seamless crossfade!)
    triggerPad();
    this._padTimer = setInterval(triggerPad, 6800);

    // Generative drifting starlight motif — sparse, organic, never repetitive!
    const motifPool = [587.33, 659.25, 739.99, 880.00, 987.77, 1108.73, 1174.66];
    let step = 0;
    this._motifTimer = setInterval(() => {
      if (!this.musicOn || this.muted || !this.ctx) return;
      step++;
      // Leave generous airy rests (~40% silent steps) so the cosmos breathes!
      if (Math.random() < 0.42) return;
      const freq = motifPool[(step * 3 + Math.floor(Math.random() * 3)) % motifPool.length];
      this._playStarlightNote(freq, 0.048 + Math.random() * 0.028, 2.2 + Math.random() * 1.4);
      // Occasional delicate harmonic answer note 0.42s later
      if (Math.random() < 0.35) {
        const answer = motifPool[Math.floor(Math.random() * motifPool.length)];
        setTimeout(() => this._playStarlightNote(answer, 0.036, 2.0), 420);
      }
    }, 1150);
  }
}

// ============================================================================
// Web Speech Narrator (Graceful fallback if unavailable)
// ============================================================================
const PREFERRED_VOICES = [
  'Google US English', 'Samantha', 'Microsoft Aria', 'Microsoft Jenny',
  'Karen', 'Moira', 'Tessa', 'Google UK English Female'
];

const ELEVEN_VOICES = [
  { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George (Documentary Narrator)' },
  { id: 'nPczCjzI2devNBz1zQrb', name: 'Brian (Deep Cosmos)' },
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Sarah (Ship AI Computer)' },
  { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel (Mission Control)' },
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam (Expedition Brief)' }
];

class SpaceSpeech {
  constructor() {
    this.synth = window.speechSynthesis || null;
    this.voice = null;
    this.muted = false;
    this._seq = 0;
    this._audioEl = null;
    this._blobCache = new Map();
    if (!this.synth) return;
    const pick = () => {
      const list = this.synth.getVoices();
      if (!list.length) return;
      for (const name of PREFERRED_VOICES) {
        const hit = list.find(v => v.name.startsWith(name));
        if (hit) { this.voice = hit; return; }
      }
      this.voice = list.find(v => v.lang === 'en-US') || list.find(v => v.lang.startsWith('en')) || list[0];
    };
    pick();
    this.synth.addEventListener?.('voiceschanged', pick);
  }

  stop() {
    this._seq++;
    if (this._audioEl) {
      try { this._audioEl.pause(); this._audioEl.currentTime = 0; } catch {}
      this._audioEl = null;
    }
    this.synth?.cancel();
    clearTimeout(this._fallback);
  }

  _tryStaticAudio(fullText, seq) {
    const map = (typeof STATIC_NARRATION_MAP !== 'undefined' && STATIC_NARRATION_MAP) ? STATIC_NARRATION_MAP : null;
    if (!map) return Promise.resolve(false);
    const key = String(fullText || '').trim().replace(/\s+/g, ' ');
    let url = map[key];
    if (!url && /^Welcome aboard, Captain\b/i.test(key)) {
      url = map['Welcome aboard, Captain.'];
    }
    if (!url) return Promise.resolve(false);
    return new Promise(resolve => {
      if (seq !== this._seq || this.muted) return resolve(true);
      const a = new Audio(url);
      this._audioEl = a;
      a.onended = () => resolve(true);
      a.onerror = () => resolve(false);
      a.play().catch(() => resolve(false));
    });
  }

  async _tryElevenLabs(fullText, seq) {
    const cfg = SAVE.eleven || {};
    if (!cfg.enabled) return false;
    const voiceId = (cfg.voiceId || ELEVEN_VOICES[0].id).trim();
    const modelId = cfg.modelId || 'eleven_flash_v2_5';
    const cacheKey = `${voiceId}:${modelId}:${fullText}`;

    const playBlobUrl = url => new Promise(resolve => {
      if (seq !== this._seq || this.muted) return resolve(true);
      const a = new Audio(url);
      this._audioEl = a;
      a.onended = () => resolve(true);
      a.onerror = () => resolve(false);
      a.play().catch(() => resolve(false));
    });

    if (this._blobCache.has(cacheKey)) {
      return await playBlobUrl(this._blobCache.get(cacheKey));
    }

    try {
      const endpoint = (cfg.proxyUrl || 'http://localhost:3847/api/tts').trim();
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: fullText, voiceId, modelId })
      });
      if (!resp.ok || seq !== this._seq) return false;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      this._blobCache.set(cacheKey, url);
      return await playBlobUrl(url);
    } catch {
      return false;
    }
  }

  say(lines, { rate = 0.94, pitch = 1.12, onend = null, interrupt = true } = {}) {
    if (!Array.isArray(lines)) lines = [lines];
    if (this.muted) { onend?.(); return; }
    if (interrupt) this.stop();
    const seq = ++this._seq;
    const fullText = lines.map(x => typeof x === 'string' ? x : x.text).join(' ');

    this._tryStaticAudio(fullText, seq).then(ok => {
      if (ok) { if (seq === this._seq) onend?.(); return; }
      if (seq !== this._seq) return;
      if (SAVE.eleven?.enabled) {
        this._tryElevenLabs(fullText, seq).then(elOk => {
          if (elOk) { if (seq === this._seq) onend?.(); return; }
          if (seq === this._seq) this._sayWebSpeech(lines, { rate, pitch, onend, seq });
        });
        return;
      }
      this._sayWebSpeech(lines, { rate, pitch, onend, seq });
    });
  }

  _sayWebSpeech(lines, { rate, pitch, onend, seq }) {
    let done = false;
    const finish = () => {
      if (done || seq !== this._seq) return;
      done = true;
      clearTimeout(this._fallback);
      onend?.();
    };
    if (!this.synth || this.muted) { setTimeout(finish, 300); return; }
    let estMs = 450;
    lines.forEach((item, idx) => {
      const obj = typeof item === 'string' ? { text: item } : item;
      const utt = new SpeechSynthesisUtterance(obj.text);
      if (this.voice) utt.voice = this.voice;
      utt.lang = this.voice?.lang || 'en-US';
      utt.rate = obj.rate ?? rate;
      utt.pitch = obj.pitch ?? pitch;
      utt.volume = 1;
      estMs += (obj.text.length * 68) / utt.rate + 280;
      if (idx === lines.length - 1) { utt.onend = finish; utt.onerror = finish; }
      this.synth.speak(utt);
    });
    clearTimeout(this._fallback);
    this._fallback = setTimeout(finish, estMs + 1600);
  }
}

// ============================================================================
// Persistent Save Store (localStorage)
// ============================================================================
const SAVE_KEY = 'cse.save.v2';

function defaultSave() {
  return {
    name: '',
    look: { ...DEFAULT_LOOK },
    owned: {},
    stars: 0,
    crystals: 25,
    runs: 0,
    friends: {},
    worldStamps: {}, // bodyId -> { mini: bool, quiz: bool }
    order: [],
    diff: 'medium',
    kb: 'abc',
    speed: 'fast',
    powers: ['boost', 'altitude', 'magnet', 'warp'],
    rescuedTotal: 0,
    muted: false,
    eleven: { enabled: false, proxyUrl: 'http://localhost:3847/api/tts', voiceId: 'JBFqnCBsd6RMkjVDRZzb', modelId: 'eleven_flash_v2_5' }
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...defaultSave(),
        ...parsed,
        look: { ...DEFAULT_LOOK, ...(parsed.look || {}) },
        powers: ['boost', 'altitude', 'magnet', 'warp'],
        worldStamps: parsed.worldStamps || {}
      };
    }
  } catch {}
  return defaultSave();
}

const SAVE = loadSave();

function persistSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch {}
}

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

function hasPower(id) {
  return true; // All 4 Starship Powers unlocked immediately!
}

function nextUnlockablePower() {
  return null;
}

function grantPower(id) {
  SAVE.powers = SAVE.powers || [];
  if (!SAVE.powers.includes(id)) SAVE.powers.push(id);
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

// ============================================================================
// Spelling & Number On-Screen Keyboard
// ============================================================================
const KB_LAYOUTS = {
  abc: ['abcdefghi', 'jklmnopqr', 'stuvwxyz'],
  qwerty: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  num: ['12345', '67890']
};

class SpellKeyboard {
  constructor({ wordEl, kbEl, onInput, layout = 'abc' }) {
    this.wordEl = wordEl;
    this.kbEl = kbEl;
    this.onInput = onInput;
    this.word = '';
    this.i = 0;
    this.misses = 0;
    this.slots = [];
    this.glowing = null;
    this.keys = {};
    this.setLayout(layout);
  }

  setLayout(layout) {
    layout = KB_LAYOUTS[layout] ? layout : 'abc';
    if (layout === this.layout && Object.keys(this.keys).length) return;
    this.layout = layout;
    this.kbEl.innerHTML = '';
    this.kbEl.dataset.layout = layout;
    this.keys = {};
    for (const rowStr of KB_LAYOUTS[layout]) {
      const row = document.createElement('div');
      row.className = 'krow';
      for (const ch of rowStr) {
        const btn = document.createElement('button');
        btn.className = 'key';
        btn.textContent = ch;
        btn.setAttribute('aria-label', ch);
        btn.addEventListener('pointerdown', e => {
          e.preventDefault();
          navigator.vibrate?.(8);
          this.onInput(ch);
        });
        row.appendChild(btn);
        this.keys[ch] = btn;
      }
      this.kbEl.appendChild(row);
    }
    const wasGlow = !!this.glowing;
    this.glowing = null;
    if (wasGlow) this.setGlow(true);
  }

  start(word) {
    this.word = String(word).toLowerCase();
    this.i = 0;
    this.misses = 0;
    this.wordEl.innerHTML = '';
    this.wordEl.classList.remove('done', 'hidden');
    this.wordEl.style.setProperty('--n', this.word.length);
    this.slots = [...this.word].map(() => {
      const d = document.createElement('div');
      d.className = 'slot';
      this.wordEl.appendChild(d);
      return d;
    });
    this.markCurrent();
  }

  get expected() { return this.word[this.i]; }
  get done() { return this.i >= this.word.length; }

  markCurrent() {
    this.slots.forEach((s, idx) => s.classList.toggle('current', idx === this.i));
  }

  input(ch) {
    if (this.done) return null;
    this.flashKey(ch);
    if (ch === this.expected) {
      const s = this.slots[this.i];
      s.classList.remove('current');
      s.classList.add('filled');
      s.textContent = ch;
      this.i++;
      this.misses = 0;
      this.setGlow(false);
      this.markCurrent();
      if (this.done) {
        this.wordEl.classList.add('done');
        return 'done';
      }
      return 'correct';
    }
    this.misses++;
    const s = this.slots[this.i];
    s.querySelector('.wrong')?.remove();
    const w = document.createElement('span');
    w.className = 'wrong';
    w.textContent = ch;
    s.appendChild(w);
    setTimeout(() => w.remove(), 620);
    const k = this.keys[ch];
    if (k) {
      k.classList.add('bad');
      setTimeout(() => k.classList.remove('bad'), 320);
    }
    return 'wrong';
  }

  flashKey(ch) {
    const k = this.keys[ch];
    if (k) {
      k.classList.add('press');
      setTimeout(() => k.classList.remove('press'), 120);
    }
  }

  setGlow(on) {
    const target = on && !this.done ? this.expected : null;
    if (target !== this.glowing) {
      if (this.glowing && this.keys[this.glowing]) this.keys[this.glowing].classList.remove('glow');
      if (target && this.keys[target]) this.keys[target].classList.add('glow');
      this.glowing = target;
    }
  }

  place(x, y) {
    this.wordEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  }

  hide() {
    this.wordEl.classList.add('hidden');
    this.setGlow(false);
  }
}

// ============================================================================
// Hangar Customization UI ("My Astronaut & Ship")
// ============================================================================
function paintSwatch(el, cat, item) {
  el.textContent = '';
  el.style.background = '';
  el.classList.remove('emoji');
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  if (cat === 'suit' || cat === 'visor') {
    el.style.background = item.prism
      ? 'linear-gradient(135deg,#ff7ec8,#ffd24a,#52de97,#55d8ff,#a378ff)'
      : hex(item.color);
  } else if (cat === 'hull') {
    el.style.background = `linear-gradient(135deg, ${hex(item.color)} 55%, ${hex(item.accent)} 55%)`;
  } else if (cat === 'thruster') {
    el.style.background = `linear-gradient(135deg, ${item.colors.map(hex).join(', ')})`;
  } else {
    el.textContent = item.emoji || '✨';
    el.classList.add('emoji');
  }
}

class HangarUI {
  constructor({ el, onChange, onLocked, onName, onDone }) {
    this.el = el;
    this.onChange = onChange;
    this.onLocked = onLocked;
    this.onName = onName;
    this.tab = 'suit';
    this.tabsEl = el.querySelector('.hangar-tabs');
    this.itemsEl = el.querySelector('.hangar-items');
    this.nameInput = el.querySelector('.hangar-name-input');
    this.doneBtn = el.querySelector('.hangar-done');
    this.doneBtn.addEventListener('click', onDone);

    for (const [cat, def] of Object.entries(CATALOG)) {
      const btn = document.createElement('button');
      btn.className = 'tab';
      btn.dataset.tab = cat;
      btn.innerHTML = `<span class="ti">${def.icon}</span><span>${def.label}</span>`;
      btn.addEventListener('click', () => { this.tab = cat; this.render(); });
      this.tabsEl.appendChild(btn);
    }

    this.nameInput.addEventListener('input', () => {
      const clean = this.nameInput.value.replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 14);
      SAVE.name = clean;
      this.onName(clean, true);
    });
    this.nameInput.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') this.nameInput.blur();
    });
  }

  open() {
    this.nameInput.value = SAVE.name || '';
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    this.el.classList.add('hidden');
    this.nameInput.blur();
  }

  render() {
    for (const b of this.tabsEl.children) b.classList.toggle('on', b.dataset.tab === this.tab);
    const cat = this.tab;
    this.itemsEl.innerHTML = '';
    for (const item of CATALOG[cat].items) {
      const locked = !isOwned(cat, item.id);
      const btn = document.createElement('button');
      btn.className = 'item' + (SAVE.look[cat] === item.id ? ' on' : '') + (locked ? ' locked' : '');
      const sw = document.createElement('span');
      sw.className = 'sw';
      paintSwatch(sw, cat, item);
      const lbl = document.createElement('span');
      lbl.className = 'il';
      lbl.textContent = locked ? 'Locked' : item.name;
      btn.append(sw, lbl);
      if (locked) {
        const lk = document.createElement('span');
        lk.className = 'lock';
        lk.textContent = '🎁 Pod';
        btn.appendChild(lk);
      }
      btn.addEventListener('click', () => {
        if (locked) {
          this.onLocked(item);
          btn.classList.remove('shake');
          btn.offsetWidth;
          btn.classList.add('shake');
          return;
        }
        SAVE.look[cat] = item.id;
        this.render();
        this.onChange(cat, item);
      });
      this.itemsEl.appendChild(btn);
    }
  }
}

// ============================================================================
// 3D Friend Portrait Renderer + Cosmic Codex ("Space Log & Astronomy Guide")
// ============================================================================
class PortraitRenderer {
  constructor(size = 180) {
    this.size = size;
    this.cache = new Map();
    this.queue = [];
    this.r = null;
  }

  init() {
    if (this.r) return;
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.r.setPixelRatio(1);
    this.r.setSize(this.size, this.size);
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xd8ecff, 0x3b2c66, 1.8));
    const dl = new THREE.DirectionalLight(0xffffff, 2.2);
    dl.position.set(3, 5, 6);
    this.scene.add(dl);
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  }

  render(entry) {
    if (this.cache.has(entry.word)) return this.cache.get(entry.word);
    this.init();
    const obj = buildCosmicFriend(entry);
    obj.rotation.y = -0.35;
    obj.userData.update(0.3, 'idle');
    this.scene.add(obj);
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const dist = (Math.max(size.x, size.y, size.z) * 0.65) / Math.tan((this.cam.fov * Math.PI) / 360) + 0.4;
    this.cam.position.set(center.x + dist * 0.15, center.y + dist * 0.14, center.z + dist);
    this.cam.lookAt(center);
    this.r.render(this.scene, this.cam);
    const url = this.r.domElement.toDataURL('image/png');
    this.scene.remove(obj);
    this.cache.set(entry.word, url);
    return url;
  }

  fill(imgs) {
    this.queue = [...imgs];
    const step = () => {
      const t0 = performance.now();
      while (this.queue.length && performance.now() - t0 < 14) {
        const img = this.queue.shift();
        const entry = COSMIC_FRIENDS.find(f => f.word === img.dataset.word);
        if (entry) {
          img.src = this.render(entry);
          img.classList.add('ready');
        }
      }
      if (this.queue.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

class CodexUI {
  constructor({ el, onSay, onClose }) {
    this.el = el;
    this.onSay = onSay;
    this.grid = el.querySelector('.codex-grid');
    this.countEl = el.querySelector('.codex-count');
    this.factPanel = el.querySelector('.codex-fact');
    this.portraits = new PortraitRenderer(180);
    el.querySelector('.codex-close').addEventListener('click', onClose);
    el.addEventListener('click', e => { if (e.target === el) onClose(); });
  }

  open(newWords = []) {
    const foundCount = Object.keys(SAVE.friends).length;
    this.countEl.textContent = `${foundCount} / ${COSMIC_FRIENDS.length}`;
    this.factPanel.classList.add('hidden');
    this.grid.innerHTML = '';
    const imgs = [];

    for (const entry of COSMIC_FRIENDS) {
      const rec = SAVE.friends[entry.word];
      const locked = !rec;
      const card = document.createElement('button');
      card.className = 'card' + (locked ? ' locked' : '');
      const img = document.createElement('img');
      img.dataset.word = entry.word;
      img.alt = locked ? 'Unknown cosmic friend' : entry.word;
      imgs.push(img);

      const nm = document.createElement('span');
      nm.className = 'name';
      nm.textContent = entry.worldName || entry.word;

      const sub = document.createElement('span');
      sub.className = 'card-sub';
      const st = SAVE.worldStamps?.[entry.bodyId] || {};
      const stamps = (st.mini ? '🎮' : '') + (st.quiz ? '🧠' : '');
      sub.textContent = locked ? entry.miniGame.landmark : (stamps ? `${stamps} ${entry.baseName}` : entry.baseName);

      card.append(img, nm, sub);
      if (rec) {
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = `×${rec.n}`;
        card.appendChild(badge);
      }
      if (newWords.includes(entry.word)) {
        const nt = document.createElement('span');
        nt.className = 'new-tag';
        nt.textContent = 'NEW';
        card.appendChild(nt);
      }

      card.addEventListener('click', () => {
        card.classList.remove('boing');
        card.offsetWidth;
        card.classList.add('boing');
        this.onSay(entry, !locked);
        if (!locked) this.showFact(entry);
      });
      this.grid.appendChild(card);
    }

    this.el.classList.remove('hidden');
    this.portraits.fill(imgs);
  }

  showFact(entry) {
    // Look up astronomical body metadata!
    let bodyDef = SOLAR_BODIES.find(b => b.id === entry.bodyId);
    if (!bodyDef) {
      for (const p of SOLAR_BODIES) {
        const m = (p.moons || []).find(x => x.id === entry.bodyId);
        if (m) { bodyDef = m; break; }
      }
    }
    const stats = bodyDef && bodyDef.au
      ? `<div class="fact-stats">
          <span>☀ ${bodyDef.au}</span>
          <span>📏 ${bodyDef.diameter}</span>
          <span>🌙 Moons: ${bodyDef.moonsCount}</span>
          <span>⚖ Gravity: ${bodyDef.gravity}</span>
          <span>🌡 ${bodyDef.temp}</span>
        </div>`
      : '';
    this.factPanel.innerHTML = `
      <div class="fact-head">
        <b>✨ ${entry.word.toUpperCase()}</b> — ${entry.friendName} at <i>${entry.baseName}</i>
      </div>
      <div class="fact-text">🔭 ${entry.fact}</div>
      ${stats}
    `;
    this.factPanel.classList.remove('hidden');
  }

  close() {
    this.el.classList.add('hidden');
  }
}
