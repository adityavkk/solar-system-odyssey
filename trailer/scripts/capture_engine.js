#!/usr/bin/env node
/**
 * Deterministic 60 FPS Metal-GPU 1080p Gameplay Capture Engine for Solar System Odyssey.
 *
 * Launches Chrome for Testing with Metal GPU acceleration, serves the game over
 * an ephemeral localhost HTTP server, locks requestAnimationFrame + performance.now()
 * to exact fixed timesteps (1/60s per frame) during capture, and pipes lossless-stepped
 * 1920x1080 frames directly into ffmpeg to produce zero-drop, zero-stutter intermediate clips.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const { CHROME, FFMPEG } = require('./env_bins');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2'
};

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let rel = decodeURIComponent(cleanUrl === '/' ? '/index.html' : cleanUrl);
      const abs = path.resolve(rootDir, '.' + rel);
      if (!abs.startsWith(rootDir) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(abs).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(abs).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, url: `http://127.0.0.1:${addr.port}/index.html` });
    });
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// Injected before page scripts run: supports switching cleanly between live real-time
// mode (for boot/setup) and deterministic frame-stepped mode (exact 1/fps per frame!).
const VIRTUAL_TIME_PRELOAD = `
(() => {
  const realPerfNow = performance.now.bind(performance);
  const realDateNow = Date.now.bind(Date);
  const realRAF = window.requestAnimationFrame.bind(window);
  const realCancelRAF = window.cancelAnimationFrame.bind(window);

  let locked = false;
  let vPerf = 0;
  let vDate = 0;
  let nextId = 1;
  const rafQueue = new Map();

  Object.defineProperty(performance, 'now', {
    configurable: true,
    value: () => (locked ? vPerf : realPerfNow())
  });
  Date.now = () => (locked ? Math.round(vDate) : realDateNow());

  window.requestAnimationFrame = (cb) => {
    if (!locked) return realRAF(cb);
    const id = nextId++;
    rafQueue.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (rafQueue.has(id)) { rafQueue.delete(id); return; }
    return realCancelRAF(id);
  };

  window.__recTime = {
    lock() {
      if (locked) return;
      vPerf = realPerfNow();
      vDate = realDateNow();
      locked = true;
    },
    unlock() {
      if (!locked) return;
      locked = false;
      const pending = Array.from(rafQueue.values());
      rafQueue.clear();
      for (const cb of pending) realRAF(cb);
    },
    step(dtMs) {
      if (!locked) this.lock();
      vPerf += dtMs;
      vDate += dtMs;
      const batch = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of batch) {
        try { cb(vPerf); } catch (err) { console.error('[rec-step]', err); }
      }
      return vPerf;
    },
    waitPaint() {
      return new Promise(res => realRAF(() => res(true)));
    },
    get isLocked() { return locked; },
    get now() { return locked ? vPerf : realPerfNow(); }
  };
})();
`;

async function createSession({ width = 1920, height = 1080, dpr = 1 } = {}) {
  const srv = await startStaticServer(ROOT);
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sso-rec-'));
  const port = 9300 + Math.floor(Math.random() * 550);

  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDir}`,
    '--disable-extensions',
    '--no-first-run',
    '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required',
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--mute-audio',
    `--window-size=${width},${height}`,
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let wsUrl = null;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const pg = list.find(p => p.type === 'page');
      if (pg) wsUrl = pg.webSocketDebuggerUrl;
    } catch {}
  }
  if (!wsUrl) {
    proc.kill('SIGKILL');
    srv.server.close();
    throw new Error('Failed to connect to Chrome DevTools Protocol');
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });

  let msgId = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { r, j } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) j(new Error(JSON.stringify(m.error)));
      else r(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      errors.push('EXC: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('ERR: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 400));
    }
  };

  const send = (method, params = {}) => new Promise((r, j) => {
    const i = ++msgId;
    pending.set(i, { r, j });
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: dpr, mobile: false
  });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: VIRTUAL_TIME_PRELOAD });

  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    }
    return r.result?.value;
  };

  // Navigate to game & wait until fully booted
  await send('Page.navigate', { url: srv.url });
  for (let i = 0; i < 80; i++) {
    await sleep(150);
    const ready = await evalJs(`Boolean(window.__cosmicGame && window.__cosmicGame.world && window.__cosmicGame.G)`);
    if (ready) break;
  }

  // Force HIGH quality tier, disable touch UI, silence narration/speech, unlock full explorer profile
  await evalJs(`(() => {
    const g = window.__cosmicGame;
    if (!g) throw new Error('Game not initialized');
    if (g.G?.pos?.constructor) {
      window.__Vec3 = g.G.pos.constructor;
      if (typeof window.THREE === 'undefined') {
        window.THREE = { Vector3: window.__Vec3 };
      }
    }
    g.quality?.set?.(0); // highest quality tier if 0 or find 'high'
    if (typeof QUALITY_TIERS !== 'undefined') {
      const hi = QUALITY_TIERS.findIndex(q => q.id === 'high');
      if (hi >= 0) { g.quality.forced = 'high'; g.quality.set(hi); }
    }
    if (g.SAVE) {
      g.SAVE.touchMode = 'off';
      g.SAVE.muted = true;
      g.SAVE.narrationOn = false;
      g.SAVE.descentQuizOn = false;
      g.SAVE.crystals = 9999;
      g.SAVE.xp = 16500;
      g.SAVE.level = 18;
      g.SAVE.upgrades = { thruster: 4, warp: 4, shield: 4, scanner: 4, rover: 4, suit: 4, jetpack: 4 };
      g.SAVE.launchedMissions = { apollo11: true, falcon9: true, ariane5: true, voyager1: true, chandrayaan3: true, parker: true };
      g.SAVE.coresDrilled = { mars: true, moon: true, titan: true, enceladus: true, io: true, europa: true, venus: true, mercury: true };
      g.SAVE.completed = {
        earth: true, moon: true, mars: true, saturn: true, titan: true,
        jupiter: true, io: true, enceladus: true, europa: true, pluto: true,
        mercury: true, venus: true, uranus: true, neptune: true
      };
      g.SAVE.visited = Object.assign({}, g.SAVE.completed);
    }
    if (g.RPGProgression) {
      try { g.RPGProgression.unlockAllGadgets?.(); } catch {}
      try { g.RPGProgression.setTier?.('ship', 4); } catch {}
      try { g.RPGProgression.setTier?.('rover', 4); } catch {}
      try { g.RPGProgression.setTier?.('suit', 4); } catch {}
    }
    try { g.orbitalStation?.syncProgress?.(); } catch {}
    try { window.applyUpgradeVisuals?.(g.ship, g.astronaut, { ship: 4, rover: 4, suit: 4 }); } catch {}
    // Install optional pre-render cinematic camera hook (leaves native physics & shaders 100% active)
    if (g.composer && typeof g.composer.render === 'function' && !g.composer.__trailerHooked) {
      const _origRender = g.composer.render.bind(g.composer);
      g.composer.render = (sc, cam) => {
        if (typeof window.__trailerPreRender === 'function') {
          try { window.__trailerPreRender(sc, cam); } catch (e) { console.error('[trailerPreRender]', e); }
        }
        return _origRender(sc, cam);
      };
      g.composer.__trailerHooked = true;
    }
    g.pointer?.setTouchMode?.('off', { persist: false });
    document.body.classList.remove('touch-ui');
    // Inject clean cinema helper stylesheet
    const st = document.createElement('style');
    st.id = 'trailer-cinema-css';
    st.textContent = \`
      html, body, canvas { cursor: none !important; }
      body.trailer-pure-cinema > *:not(#game):not(#entry-flash):not(.trailer-keep) {
        display: none !important;
        opacity: 0 !important;
        visibility: hidden !important;
      }
      .trailer-force-hide {
        display: none !important;
        opacity: 0 !important;
        visibility: hidden !important;
      }
      /* Hide transient toasts/hints even when gameplay HUD is kept */
      body.trailer-clean-ui #banner,
      body.trailer-clean-ui #v7-caption-bar,
      body.trailer-clean-ui #v12-xp-toast,
      body.trailer-clean-ui #v12-toast,
      body.trailer-clean-ui #first-light-overlay,
      body.trailer-clean-ui #v7-key-hint,
      body.trailer-clean-ui .key-hints,
      body.trailer-clean-ui #v7-cam-bar,
      body.trailer-clean-ui .v7-first-light,
      body.trailer-clean-ui #v7-fl-bar,
      body.trailer-clean-ui #v7-director-bar,
      body.trailer-clean-ui #v7-atmo-badge {
        display: none !important;
      }
    \`;
    document.head.appendChild(st);
    return {
      dpr: window.devicePixelRatio,
      w: window.innerWidth,
      h: window.innerHeight,
      quality: g.quality?.tier?.id
    };
  })()`);

  /**
   * Record a single deterministic clip at locked `fps` (default 60) into `outMp4`.
   * - `setupFn`: JS string executed in real-time mode to position scene / enter mode
   * - `warmupFrames`: deterministic frames stepped before recording starts (lets shaders/cameras settle)
   * - `durationSec`: clip duration in seconds
   * - `onFrameFn`: optional JS expression `(frameIdx, tSec, totalFrames, dtSec) => { ... }` run every frame!
   * - `pureCinema`: hide all game HUD overlays cleanly (default true)
   * - `stillPath`: optional path to save a crisp PNG still frame (captured at `stillAt` fraction, default 0.5)
   */
  async function recordShot({
    name,
    outMp4,
    stillPath = null,
    stillAt = 0.5,
    fps = 60,
    durationSec = 4.0,
    warmupFrames = 15,
    pureCinema = true,
    cleanUi = true,
    hideAllDom = false,
    keepSelectors = [],
    hideSelectors = [],
    hideSurfaceTags = false,
    settleFirstFrame = false,
    totalFramesOverride = null,
    setupJs = '',
    onFrameJs = null,
    crf = 15
  }) {
    fs.mkdirSync(path.dirname(outMp4), { recursive: true });
    if (stillPath) fs.mkdirSync(path.dirname(stillPath), { recursive: true });

    const totalFrames = totalFramesOverride || Math.round(durationSec * fps);
    const dtMs = 1000 / fps;
    const stillFrame = Math.min(totalFrames - 1, Math.max(0, Math.round(totalFrames * stillAt)));

    // Unlock real-time for setup, set DOM classes, run setupJs
    await evalJs(`(() => {
      window.__recTime.unlock();
      window.__trailerPreRender = null;
      document.querySelectorAll('.trailer-keep').forEach(el => el.classList.remove('trailer-keep'));
      document.querySelectorAll('.trailer-force-hide').forEach(el => el.classList.remove('trailer-force-hide'));
      document.body.classList.toggle('trailer-pure-cinema', ${Boolean(pureCinema)});
      document.body.classList.toggle('trailer-clean-ui', ${Boolean(cleanUi)});
      if (${Boolean(hideAllDom)}) {
        document.body.setAttribute('data-hud', 'cinematic');
      } else {
        document.body.removeAttribute('data-hud');
      }
      window.__onFrameShot = ${onFrameJs ? onFrameJs : 'null'};
    })()`);

    if (setupJs) {
      await evalJs(`(async () => { ${setupJs} })()`);
    }
    if ((keepSelectors && keepSelectors.length) || (hideSelectors && hideSelectors.length) || hideSurfaceTags) {
      await evalJs(`(() => {
        const keeps = ${JSON.stringify(keepSelectors || [])};
        for (const sel of keeps) {
          document.querySelectorAll(sel).forEach(el => el.classList.add('trailer-keep'));
        }
        const hides = ${JSON.stringify(hideSelectors || [])};
        for (const sel of hides) {
          document.querySelectorAll(sel).forEach(el => el.classList.add('trailer-force-hide'));
        }
        if (${Boolean(hideSurfaceTags)} && window.__cosmicGame?.surface?.scene) {
          window.__cosmicGame.surface.scene.traverse(obj => {
            if (obj && obj.isSprite && (obj.userData?.badgeKind || obj.userData?.badgeAspect || obj.userData?.isBadge || obj.material?.map?.image?.tagName === 'CANVAS')) {
              obj.visible = false;
            }
          });
        }
      })()`);
    }
    await sleep(300);

    // Lock deterministic virtual clock, flush 1 real paint so tick() enters rafQueue, then run warmup frames
    await evalJs(`(async () => {
      window.__recTime.lock();
      await window.__recTime.waitPaint();
      for (let i = 0; i < ${warmupFrames}; i++) {
        if (${Boolean(settleFirstFrame)} && window.__onFrameShot) {
          window.__onFrameShot(0, 0, ${totalFrames}, ${1 / fps});
        }
        window.__recTime.step(${dtMs});
      }
      await window.__recTime.waitPaint();
    })()`);

    // Spawn ffmpeg receiving raw JPEG frames over stdin
    const ffArgs = [
      '-y',
      '-loglevel', 'error',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-framerate', String(fps),
      '-i', 'pipe:0',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', String(crf),
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outMp4
    ];
    const ff = spawn(FFMPEG, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', d => { ffErr += d.toString(); });

    const t0 = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      const tSec = f / fps;
      await evalJs(`(() => {
        if (window.__onFrameShot) {
          window.__onFrameShot(${f}, ${tSec}, ${totalFrames}, ${1 / fps});
        }
        window.__recTime.step(${dtMs});
        return window.__recTime.waitPaint();
      })()`);

      if (stillPath && f === stillFrame) {
        const pngShot = await send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(stillPath, Buffer.from(pngShot.data, 'base64'));
      }

      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 96 });
      const buf = Buffer.from(shot.data, 'base64');
      if (!ff.stdin.write(buf)) {
        await new Promise(res => ff.stdin.once('drain', res));
      }
    }

    ff.stdin.end();
    await new Promise((resolve, reject) => {
      ff.on('close', code => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited ${code}: ${ffErr}`));
      });
    });

    await evalJs(`window.__recTime.unlock()`);
    const elapsedSec = ((Date.now() - t0) / 1000).toFixed(1);
    const msPerFrame = ((Date.now() - t0) / totalFrames).toFixed(1);
    const mb = (fs.statSync(outMp4).size / (1024 * 1024)).toFixed(2);
    console.log(`[REC OK] ${name}: ${totalFrames} frames (${durationSec}s @ ${fps}fps) in ${elapsedSec}s (${msPerFrame} ms/f) -> ${mb} MB`);
    return { name, outMp4, stillPath, totalFrames, elapsedSec, msPerFrame, mb };
  }

  async function close() {
    try { ws.close(); } catch {}
    try { proc.kill('SIGKILL'); } catch {}
    try { srv.server.close(); } catch {}
    try { fs.rmSync(userDir, { recursive: true, force: true }); } catch {}
  }

  return { send, evalJs, recordShot, close, errors, url: srv.url };
}

module.exports = { createSession, CHROME, FFMPEG, ROOT };
