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
//   3. Optional dev ElevenLabs proxy; never falls back to robotic Chrome/browser
//      speechSynthesis — every line uses rich Kokoro v1.0 multi-cast voices
//      (with a calm timed caption if audio files are unreachable).
// Music is ducked while any narrator speaks.
// ============================================================================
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

const VOICE_PRIORITY = Object.freeze({ ambient: 0, standard: 1, urgent: 2 });
const VOICE_AMBIENT_TTL_MS = 4000;
const VOICE_MAX_QUEUE_DEPTH = 3;

function normalizeVoicePriority(priority, opts) {
  if (priority === 0 || priority === 1 || priority === 2) return priority;
  if (typeof priority === 'string') {
    const k = priority.toLowerCase().trim();
    if (k === 'ambient' || k === 'low' || k === '0') return VOICE_PRIORITY.ambient;
    if (k === 'standard' || k === 'normal' || k === '1') return VOICE_PRIORITY.standard;
    if (k === 'urgent' || k === 'high' || k === '2') return VOICE_PRIORITY.urgent;
  }
  if (opts && opts.forceInterrupt === true) return VOICE_PRIORITY.urgent;
  if (opts && opts.interrupt === false) return VOICE_PRIORITY.ambient;
  return VOICE_PRIORITY.standard;
}

class NarrationPlayer {
  constructor(audio) {
    this.audio = audio;
    this.muted = false;
    this._seq = 0;
    this._finish = null;
    this._src = null;
    this._fallback = 0;
    this._mutedCapTimer = 0;
    this.primed = false;
    this.lastSpoken = '';
    this.speakCount = 0;
    this.mode = NARRATION_DATA ? 'embedded' : NARRATION_MAP ? 'sibling' : 'caption';
    this.siblingState = 'unknown'; // unknown | ok | missing
    this._buffers = new Map();     // url -> Promise<AudioBuffer> (small LRU)
    this._blobUrls = new Map();
    this._elevenCache = new Map();

    // 3-Priority VoiceQueue state (0 = ambient [4s TTL], 1 = standard, 2 = urgent)
    this._speaking = false;
    this._currentPriority = null;
    this._currentText = '';
    this._currentStartedAt = 0;
    this._currentOnend = null;
    this._queue = [];
    this._droppedExpiredCount = 0;
    this._totalQueued = 0;

    const el = (typeof document !== 'undefined' && document.createElement) ? document.createElement('audio') : null;
    if (el) {
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
    }
    this.el = el;
    // Browser/Chrome speechSynthesis is intentionally disabled — always use rich Kokoro v1.0 voices
    this.synth = null;
    this.voice = null;
  }

  get clipCount() { return NARRATION_MAP ? Object.keys(NARRATION_MAP).length : 0; }

  getQueueState() {
    return {
      speaking: !!this._speaking,
      currentPriority: this._speaking ? this._currentPriority : null,
      currentText: this._speaking ? this._currentText : '',
      queueLength: this._queue.length,
      droppedExpiredCount: this._droppedExpiredCount,
      totalQueued: this._totalQueued
    };
  }

  // Call from an activation-triggering event. Unlocks the persistent <audio>
  // element for Kokoro v1.0 playback across the rest of the session on iOS.
  prime() {
    if (this.primed) return;
    this.primed = true;
    if (this.el) {
      try {
        this.el.muted = false;
        this.el.src = SILENT_WAV;
        const p = this.el.play();
        if (p && p.catch) p.catch(() => { this.primed = false; });
      } catch { this.primed = false; }
    }
  }

  _stopCurrentOnly(fireCurrentOnend = false) {
    this._seq++;
    if (this._src) { try { this._src.onended = null; this._src.stop(); } catch {} this._src = null; }
    if (this.el) { try { if (!this.el.paused) this.el.pause(); } catch {} }
    const fin = this._finish; this._finish = null;
    fin?.(true); // settle the pending promise; its seq check discards it
    clearTimeout(this._fallback);
    clearTimeout(this._mutedCapTimer);
    const prevOnend = this._currentOnend;
    this._currentOnend = null;
    this._speaking = false;
    this._currentPriority = null;
    this._currentText = '';
    this._currentStartedAt = 0;
    if (fireCurrentOnend && typeof prevOnend === 'function') {
      try { prevOnend(); } catch {}
    }
  }

  // Public stop(): immediately halts active speech AND flushes the VoiceQueue.
  stop() {
    this._queue.length = 0;
    this._stopCurrentOnly();
    this.audio?.duck?.(false);
    if (typeof window !== 'undefined') window.ComfortUI?.clearCaption?.();
  }

  _pruneExpiredQueue(nowMs = Date.now()) {
    if (!this._queue.length) return;
    let w = 0;
    for (let i = 0; i < this._queue.length; i++) {
      const it = this._queue[i];
      if (it.priority === VOICE_PRIORITY.ambient && (nowMs - it.enqueuedAt) > VOICE_AMBIENT_TTL_MS) {
        this._droppedExpiredCount++;
        try { it.onend?.(); } catch {}
      } else {
        this._queue[w++] = it;
      }
    }
    this._queue.length = w;
  }

  _enqueueItem(item, nowMs = Date.now()) {
    this._pruneExpiredQueue(nowMs);
    // Deduplicate identical line currently speaking or already queued
    if (item.fullText === this._currentText) {
      try { item.onend?.(); } catch {}
      return false;
    }
    for (let i = 0; i < this._queue.length; i++) {
      if (this._queue[i].fullText === item.fullText) {
        // Upgrade existing queued item's priority if the duplicate arrived at a higher tier
        if (item.priority > this._queue[i].priority) {
          this._queue[i].priority = item.priority;
          this._queue[i].enqueuedAt = nowMs;
        }
        try { item.onend?.(); } catch {}
        return false;
      }
    }
    if (this._queue.length >= VOICE_MAX_QUEUE_DEPTH) {
      // Find the oldest lowest-priority queued item to evict if incoming priority >= it
      let evictIdx = -1;
      let minPrio = Infinity;
      for (let i = 0; i < this._queue.length; i++) {
        if (this._queue[i].priority < minPrio) {
          minPrio = this._queue[i].priority;
          evictIdx = i;
        }
      }
      if (evictIdx >= 0 && minPrio <= item.priority) {
        const [evicted] = this._queue.splice(evictIdx, 1);
        try { evicted?.onend?.(); } catch {}
      } else {
        // Queue full with strictly higher-priority lines; drop incoming low-priority line cleanly
        try { item.onend?.(); } catch {}
        return false;
      }
    }
    this._queue.push(item);
    this._totalQueued++;
    return true;
  }

  _drainQueue() {
    if (this.muted) {
      const dropped = this._queue.splice(0);
      this._speaking = false;
      this._currentPriority = null;
      this._currentText = '';
      this._currentStartedAt = 0;
      this.audio?.duck?.(false);
      if (typeof window !== 'undefined') window.ComfortUI?.clearCaption?.();
      for (let i = 0; i < dropped.length; i++) {
        try { dropped[i].onend?.(); } catch {}
      }
      return;
    }
    this._pruneExpiredQueue(Date.now());
    if (!this._queue.length) {
      this._speaking = false;
      this._currentPriority = null;
      this._currentText = '';
      this._currentStartedAt = 0;
      this.audio?.duck?.(false);
      if (typeof window !== 'undefined') window.ComfortUI?.clearCaption?.();
      return;
    }
    // Pop highest-priority item (FIFO within same priority tier)
    let bestIdx = 0;
    for (let i = 1; i < this._queue.length; i++) {
      if (this._queue[i].priority > this._queue[bestIdx].priority) bestIdx = i;
    }
    const [nextItem] = this._queue.splice(bestIdx, 1);
    this._startItem(nextItem, false);
  }

  _startItem(item, wasSynthSpeaking = false) {
    const seq = ++this._seq;
    this._speaking = true;
    this._currentPriority = item.priority;
    this._currentText = item.fullText;
    this._currentStartedAt = Date.now();
    this._currentOnend = item.onend || null;
    this.lastSpoken = item.fullText;
    this.speakCount++;
    if (typeof window !== 'undefined') window.ComfortUI?.showCaption?.(item.fullText);

    let settled = false;
    const onComplete = () => {
      if (settled || seq !== this._seq) return;
      settled = true;
      this._currentOnend = null;
      try { item.onend?.(); } catch {}
      if (seq !== this._seq) return; // onend may have triggered urgent speech or stop()
      this._drainQueue();
    };

    (async () => {
      if (await this._tryClip(item.fullText, seq)) return onComplete();
      if (seq !== this._seq) return;
      if (typeof SAVE !== 'undefined' && SAVE.eleven?.enabled && await this._tryElevenLabs(item.fullText, seq)) return onComplete();
      if (seq !== this._seq) return;
      // Never use robotic browser/Chrome speechSynthesis — keep calm timed caption only
      this._holdCaptionOnly(item.fullText, onComplete, seq);
    })();
  }

  _urlFor(fullText) {
    if (!NARRATION_MAP) return null;
    const key = narrationKey(fullText);
    let url = NARRATION_MAP[key];
    if (!url && /^Welcome aboard, Captain\b/i.test(key)) url = NARRATION_MAP['Welcome aboard, Captain.'];
    if (!url && /^Touchdown on .+?\. Explore \d+ uncharted signals? to unlock discoveries!$/i.test(key)) {
      const normTouch = key.replace(/Explore \d+ uncharted signals? to unlock discoveries!/i, 'Explore uncharted signals to unlock discoveries!');
      url = NARRATION_MAP[normTouch] || (NARRATION_LOOSE_MAP && NARRATION_LOOSE_MAP[narrationLooseKey(normTouch)]);
    }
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
      if (!el) return resolve(false);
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
      this.audio?.duck?.(true);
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
      if (this.audio?.running) {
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
    const cfg = (typeof SAVE !== 'undefined' && SAVE.eleven) ? SAVE.eleven : {};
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

  say(lines, opts = {}) {
    const { rate = 0.94, pitch = 1.12, onend = null, priority = undefined, forceInterrupt = false } = opts || {};
    if (!Array.isArray(lines)) lines = [lines];
    const fullText = lines.map(x => typeof x === 'string' ? x : x.text).join(' ').trim();
    if (!fullText) { onend?.(); return; }

    if (this.muted) {
      this.lastSpoken = fullText;
      this.speakCount++;
      clearTimeout(this._mutedCapTimer);
      if (typeof window !== 'undefined') window.ComfortUI?.showCaption?.(fullText);
      const readMs = Math.max(1800, Math.min(9000, fullText.length * 52));
      this._mutedCapTimer = setTimeout(() => { if (typeof window !== 'undefined') window.ComfortUI?.clearCaption?.(); }, readMs);
      onend?.();
      return;
    }

    const nowMs = Date.now();
    const prio = normalizeVoicePriority(priority, opts);
    const shouldPreempt = prio === VOICE_PRIORITY.urgent || forceInterrupt === true;
    const item = { lines, fullText, rate, pitch, onend, priority: prio, enqueuedAt: nowMs };

    if (!this._speaking) {
      this._startItem(item, false);
      return;
    }

    if (shouldPreempt) {
      // Urgent user speech preempts active line immediately and drops stale lower-priority items,
      // ALWAYS invoking dropped items' onend callbacks so async callers (e.g. challenge chains) never stall!
      this._pruneExpiredQueue(nowMs);
      const dropped = [];
      let w = 0;
      for (let i = 0; i < this._queue.length; i++) {
        if (this._queue[i].priority >= VOICE_PRIORITY.urgent) this._queue[w++] = this._queue[i];
        else dropped.push(this._queue[i]);
      }
      this._queue.length = w;
      this._stopCurrentOnly(true);
      for (let i = 0; i < dropped.length; i++) {
        try { dropped[i].onend?.(); } catch {}
      }
      this._startItem(item, false);
      return;
    }

    // Priority 0 (ambient, 4s TTL) and Priority 1 (standard) queue cleanly without chopping active speech
    this._enqueueItem(item, nowMs);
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
    const explicitPrio = opts.priority !== undefined
      ? opts.priority
      : (opts.interrupt === false ? VOICE_PRIORITY.standard : VOICE_PRIORITY.urgent);
    this.say(clean, {
      rate: opts.rate ?? 0.96,
      pitch: opts.pitch ?? 1.06,
      priority: explicitPrio,
      interrupt: opts.interrupt !== false,
      forceInterrupt: explicitPrio === VOICE_PRIORITY.urgent || opts.forceInterrupt === true,
      onend: opts.onend || null
    });
  }

  _holdCaptionOnly(fullText, onend, seq) {
    let done = false;
    const finish = () => {
      if (done || seq !== this._seq) return;
      done = true;
      clearTimeout(this._fallback);
      onend?.();
    };
    const holdMs = Math.max(1200, Math.min(6000, String(fullText || '').length * 40));
    clearTimeout(this._fallback);
    this._fallback = setTimeout(finish, holdMs);
  }
}

const SpeechManager = NarrationPlayer;
