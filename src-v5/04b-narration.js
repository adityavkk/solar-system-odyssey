// ============================================================================
// 04b-narration.js — Bulletproof narration for iOS Safari & every desktop.
//
// Priority per line:
//   1. Embedded clip (portable build): decoded via the shared AudioContext and
//      played on the voice bus (no media-element gesture rules at all), with a
//      Blob-URL fallback on the single primed <audio> element.
//   2. Sibling clip (narration-audio/ next to the HTML): ONE persistent
//      <audio> element, primed inside the first user gesture so later lines
//      started from the game loop are allowed on iOS. A missing folder is
//      detected once and never retried.
//   3. Optional ElevenLabs proxy, then Web Speech (also primed in a gesture).
// Music is ducked while any narrator speaks.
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

const NARRATION_MAP = (typeof STATIC_NARRATION_MAP !== 'undefined' && STATIC_NARRATION_MAP) || null;
const NARRATION_DATA = (typeof STATIC_NARRATION_DATA !== 'undefined' && STATIC_NARRATION_DATA) || null;

// 60 ms of 8 kHz mono silence as a WAV data URI (primes the media element).
const SILENT_WAV = (() => {
  const n = 480, b = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) b.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true);
  w(36, 'data'); b.setUint32(40, n * 2, true);
  let bin = ''; const u8 = new Uint8Array(b.buffer);
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  return 'data:audio/wav;base64,' + btoa(bin);
})();

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function narrationKey(text) {
  return String(text || '').trim().replace(/\s+/g, ' ');
}

function narrationLooseKey(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[—–]/g, ' ')
    .replace(/\bkm\/s\b/gi, 'kilometers per second')
    .replace(/\bm\/s[²2]\b/gi, 'meters per second squared')
    .replace(/\bkm\/h\b/gi, 'kilometers per hour')
    .replace(/\b(\d+)\s*°\s*C\b/g, '$1 degrees Celsius')
    .replace(/\b(\d+(?:\.\d+)?)\s*AU\b/g, '$1 astronomical units')
    .replace(/[^a-zA-Z0-9']+/g, ' ')
    .trim()
    .toLowerCase();
}

const NARRATION_LOOSE_MAP = (() => {
  if (!NARRATION_MAP) return null;
  const m = Object.create(null);
  for (const [k, v] of Object.entries(NARRATION_MAP)) {
    const lk = narrationLooseKey(k);
    if (lk && !m[lk]) m[lk] = v;
  }
  return m;
})();

class NarrationPlayer {
  constructor(audio) {
    this.audio = audio;
    this.muted = false;
    this._seq = 0;
    this._finish = null;
    this._src = null;
    this._fallback = 0;
    this.primed = false;
    this.lastSpoken = '';
    this.speakCount = 0;
    this.mode = NARRATION_DATA ? 'embedded' : NARRATION_MAP ? 'sibling' : 'speech';
    this.siblingState = 'unknown'; // unknown | ok | missing
    this._buffers = new Map();     // url -> Promise<AudioBuffer> (small LRU)
    this._blobUrls = new Map();
    this._elevenCache = new Map();

    const el = document.createElement('audio');
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    this.el = el;

    this.synth = window.speechSynthesis || null;
    this.voice = null;
    if (this.synth) {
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
  }

  get clipCount() { return NARRATION_MAP ? Object.keys(NARRATION_MAP).length : 0; }

  // Call from an activation-triggering event. Unlocks the media element and
  // Web Speech for the rest of the session on iOS.
  prime() {
    if (this.primed) return;
    this.primed = true;
    try {
      this.el.muted = false;
      this.el.src = SILENT_WAV;
      const p = this.el.play();
      if (p && p.catch) p.catch(() => { this.primed = false; });
    } catch { this.primed = false; }
    if (this.synth && !this._synthPrimed) {
      try {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        this.synth.speak(u);
        this._synthPrimed = true;
      } catch {}
    }
  }

  stop() {
    this._seq++;
    if (this._src) { try { this._src.onended = null; this._src.stop(); } catch {} this._src = null; }
    try { if (!this.el.paused) this.el.pause(); } catch {}
    const fin = this._finish; this._finish = null;
    fin?.(true); // settle the pending promise; its seq check discards it
    this.synth?.cancel();
    clearTimeout(this._fallback);
    clearTimeout(this._mutedCapTimer);
    this.audio.duck(false);
    window.ComfortUI?.clearCaption?.();
  }

  _urlFor(fullText) {
    if (!NARRATION_MAP) return null;
    const key = narrationKey(fullText);
    let url = NARRATION_MAP[key];
    if (!url && /^Welcome aboard, Captain\b/i.test(key)) url = NARRATION_MAP['Welcome aboard, Captain.'];
    if (!url && NARRATION_LOOSE_MAP) {
      url = NARRATION_LOOSE_MAP[narrationLooseKey(key)];
      if (!url && /^Correct\.\s+/i.test(key)) {
        url = NARRATION_LOOSE_MAP[narrationLooseKey(key.replace(/^Correct\.\s+/i, ''))];
      }
    }
    return url || null;
  }

  _decode(url) {
    if (this._buffers.has(url)) {
      const p = this._buffers.get(url);
      this._buffers.delete(url); this._buffers.set(url, p); // LRU bump
      return p;
    }
    const bytes = b64ToBytes(NARRATION_DATA[url]);
    const ctx = this.audio.ctx;
    const p = new Promise((res, rej) => {
      const r = ctx.decodeAudioData(bytes.buffer, res, rej); // callback form for older Safari
      if (r && r.then) r.then(res, rej);
    });
    p.catch(() => this._buffers.delete(url));
    this._buffers.set(url, p);
    if (this._buffers.size > 24) this._buffers.delete(this._buffers.keys().next().value);
    return p;
  }

  _blobUrl(url) {
    if (!this._blobUrls.has(url)) {
      this._blobUrls.set(url, URL.createObjectURL(new Blob([b64ToBytes(NARRATION_DATA[url])], { type: 'audio/mp4' })));
    }
    return this._blobUrls.get(url);
  }

  _playBuffer(buf, seq) {
    return new Promise(resolve => {
      if (seq !== this._seq) return resolve(true);
      const ctx = this.audio.ctx;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
      const vSpd = Math.max(0.5, Math.min(2.0, (ec && typeof ec.voiceSpeed === 'number') ? ec.voiceSpeed : 1));
      const vVol = Math.max(0, Math.min(2.0, (ec && typeof ec.voiceVolume === 'number') ? ec.voiceVolume : 1));
      src.playbackRate.value = vSpd;
      if (this.audio.voiceBus) {
        this.audio.voiceBus.gain.setTargetAtTime(vVol, ctx.currentTime, 0.02);
      }
      src.connect(this.audio.voiceBus);
      this._src = src;
      this._finish = resolve;
      src.onended = () => { if (this._src === src) this._src = null; if (this._finish === resolve) this._finish = null; resolve(true); };
      this.audio.duck(true);
      src.start();
    });
  }

  _playEl(src, seq, { sibling = false } = {}) {
    return new Promise(resolve => {
      if (seq !== this._seq) return resolve(true);
      const el = this.el;
      const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
      const vSpd = Math.max(0.5, Math.min(2.0, (ec && typeof ec.voiceSpeed === 'number') ? ec.voiceSpeed : 1));
      const vVol = Math.max(0, Math.min(1.0, (ec && typeof ec.voiceVolume === 'number') ? ec.voiceVolume : 1));
      const onEnded = () => done(true);
      const onError = () => {
        if (sibling && this.siblingState === 'unknown') this.siblingState = 'missing';
        done(false);
      };
      // Only detach our own handlers: a late rejection from an older play()
      // must not strip the handlers of the line that replaced it.
      const done = ok => {
        if (this._finish === done) this._finish = null;
        if (el.onended === onEnded) el.onended = null;
        if (el.onerror === onError) el.onerror = null;
        resolve(ok);
      };
      this._finish = done;
      el.onended = onEnded;
      el.onerror = onError;
      el.defaultPlaybackRate = vSpd;
      el.volume = vVol;
      el.src = src;
      el.playbackRate = vSpd;
      this.audio.duck(true);
      const p = el.play();
      if (p && p.then) {
        p.then(() => { if (sibling) this.siblingState = 'ok'; })
          .catch(() => done(false)); // NotAllowedError etc. (not proof the file is missing)
      }
    });
  }

  async _tryClip(fullText, seq) {
    const url = this._urlFor(fullText);
    if (!url) return false;
    if (NARRATION_DATA && NARRATION_DATA[url]) {
      if (this.audio.running) {
        try {
          const buf = await this._decode(url);
          if (seq !== this._seq) return true;
          return await this._playBuffer(buf, seq);
        } catch { /* fall through to the media element */ }
      }
      return this._playEl(this._blobUrl(url), seq);
    }
    if (this.siblingState === 'missing') return false;
    return this._playEl(url, seq, { sibling: true });
  }

  async _tryElevenLabs(fullText, seq) {
    const cfg = SAVE.eleven || {};
    if (!cfg.enabled) return false;
    const voiceId = (cfg.voiceId || ELEVEN_VOICES[0].id).trim();
    const modelId = cfg.modelId || 'eleven_flash_v2_5';
    const cacheKey = `${voiceId}:${modelId}:${fullText}`;
    try {
      let url = this._elevenCache.get(cacheKey);
      if (!url) {
        const endpoint = (cfg.proxyUrl || 'http://localhost:3847/api/tts').trim();
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: fullText, voiceId, modelId })
        });
        if (!resp.ok || seq !== this._seq) return false;
        url = URL.createObjectURL(await resp.blob());
        this._elevenCache.set(cacheKey, url);
      }
      return await this._playEl(url, seq);
    } catch {
      return false;
    }
  }

  say(lines, { rate = 0.94, pitch = 1.12, onend = null, interrupt = true } = {}) {
    if (!Array.isArray(lines)) lines = [lines];
    const fullText = lines.map(x => typeof x === 'string' ? x : x.text).join(' ').trim();
    if (!fullText) { onend?.(); return; }
    this.lastSpoken = fullText;
    this.speakCount++;
    if (this.muted) {
      clearTimeout(this._mutedCapTimer);
      window.ComfortUI?.showCaption?.(fullText);
      const readMs = Math.max(1800, Math.min(9000, fullText.length * 52));
      this._mutedCapTimer = setTimeout(() => window.ComfortUI?.clearCaption?.(), readMs);
      onend?.();
      return;
    }
    const wasSpeaking = !!(this.synth && (this.synth.speaking || this.synth.pending));
    if (interrupt) this.stop();
    const seq = ++this._seq;
    window.ComfortUI?.showCaption?.(fullText);
    const finish = () => { if (seq === this._seq) { this.audio.duck(false); window.ComfortUI?.clearCaption?.(); onend?.(); } };

    (async () => {
      if (await this._tryClip(fullText, seq)) return finish();
      if (seq !== this._seq) return;
      if (SAVE.eleven?.enabled && await this._tryElevenLabs(fullText, seq)) return finish();
      if (seq !== this._seq) return;
      if (wasSpeaking) {
        setTimeout(() => { if (seq === this._seq) this._sayWebSpeech(lines, { rate, pitch, onend: finish, seq }); }, 35);
      } else {
        this._sayWebSpeech(lines, { rate, pitch, onend: finish, seq });
      }
    })();
  }

  speakQuestion(rawText, opts = {}) {
    const clean = String(rawText || '')
      .replace(/<[^>]*>/g, ' ')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/\bkm\/s\b/gi, 'kilometers per second')
      .replace(/\bm\/s[²2]\b/gi, 'meters per second squared')
      .replace(/\bkm\/h\b/gi, 'kilometers per hour')
      .replace(/\b(\d+)\s*°\s*C\b/g, '$1 degrees Celsius')
      .replace(/\b(\d+(?:\.\d+)?)\s*AU\b/g, '$1 astronomical units')
      .replace(/[·•◆★▸→←]/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return;
    this.say(clean, { rate: opts.rate ?? 0.96, pitch: opts.pitch ?? 1.06, interrupt: opts.interrupt !== false, onend: opts.onend || null });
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
    const ec = typeof window !== 'undefined' ? window.EngineConfig?.v : null;
    const vSpd = Math.max(0.5, Math.min(2.0, (ec && typeof ec.voiceSpeed === 'number') ? ec.voiceSpeed : 1));
    const vVol = Math.max(0, Math.min(1.0, (ec && typeof ec.voiceVolume === 'number') ? ec.voiceVolume : 1));
    this.audio.duck(true);
    lines.forEach((item, idx) => {
      const obj = typeof item === 'string' ? { text: item } : item;
      const utt = new SpeechSynthesisUtterance(obj.text);
      if (this.voice) utt.voice = this.voice;
      utt.lang = this.voice?.lang || 'en-US';
      utt.rate = Math.max(0.5, Math.min(2.5, (obj.rate ?? rate) * vSpd));
      utt.pitch = obj.pitch ?? pitch;
      utt.volume = vVol;
      estMs += (obj.text.length * 68) / utt.rate + 280;
      if (idx === lines.length - 1) { utt.onend = finish; utt.onerror = finish; }
      this.synth.speak(utt);
    });
    clearTimeout(this._fallback);
    this._fallback = setTimeout(finish, estMs + 1600);
  }
}
