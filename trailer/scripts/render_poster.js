#!/usr/bin/env node
/**
 * YouTube / GitHub 1920x1080 Trailer Poster Thumbnail Generator
 * for Odyssey (v13.1) Official Cinema Trailer (V3).
 *
 * Usage:
 *   node trailer/scripts/render_poster.js <bgImagePath> <outJpgPath>
 *
 * Composites high-contrast Odyssey editorial poster typography and a glowing
 * circular play button over a captured 1920x1080 Hero Eclipse still.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFileSync } = require('child_process');

const { CHROME, MAGICK } = require('./env_bins');

const WIDTH = 1920;
const HEIGHT = 1080;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function guessMime(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
}

function buildPosterHtml(bgDataUri) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    overflow: hidden;
    background: #02050E;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: geometricPrecision;
  }

  .bg-image {
    position: fixed;
    inset: 0;
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    object-fit: cover;
    filter: contrast(1.04) saturate(1.07);
    z-index: 1;
  }

  /* Sculpted dual-band optical scrim preserving bright central eclipse drama */
  .scrim-bands {
    position: fixed;
    inset: 0;
    z-index: 2;
    background: linear-gradient(
      180deg,
      rgba(2, 5, 14, 0.80) 0%,
      rgba(2, 5, 14, 0.62) 22%,
      rgba(2, 5, 14, 0.24) 38%,
      rgba(2, 5, 14, 0.08) 54%,
      rgba(2, 5, 14, 0.22) 72%,
      rgba(2, 5, 14, 0.72) 90%,
      rgba(2, 5, 14, 0.84) 100%
    );
  }

  .scrim-vignette {
    position: fixed;
    inset: 0;
    z-index: 2;
    background: radial-gradient(
      ellipse 78% 72% at 50% 54%,
      rgba(2, 5, 14, 0.0) 48%,
      rgba(2, 5, 14, 0.46) 100%
    );
  }

  /* Subtle top badge */
  .badge-shell {
    position: fixed;
    left: 50%;
    top: 112px;
    transform: translate(-50%, -50%);
    z-index: 6;
    padding: 1.5px;
    border-radius: 999px;
    background: linear-gradient(
      95deg,
      rgba(56, 189, 248, 0.78) 0%,
      rgba(248, 250, 252, 0.65) 45%,
      rgba(251, 191, 36, 0.92) 100%
    );
    box-shadow:
      0 8px 28px rgba(2, 5, 14, 0.72),
      0 0 24px rgba(251, 191, 36, 0.20);
  }

  .badge-inner {
    display: inline-flex;
    align-items: center;
    gap: 13px;
    height: 44px;
    padding: 0 26px;
    border-radius: 999px;
    background: linear-gradient(
      180deg,
      rgba(10, 22, 46, 0.88) 0%,
      rgba(5, 12, 28, 0.90) 100%
    );
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
    white-space: nowrap;
  }

  .badge-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #FBBF24;
    box-shadow:
      0 0 10px rgba(251, 191, 36, 0.95),
      0 0 20px rgba(251, 191, 36, 0.65);
    flex: 0 0 auto;
  }

  .badge-text {
    font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: 0.22em;
    padding-left: 0.22em;
    color: #FEF3C7;
    text-transform: uppercase;
    text-shadow: 0 1px 4px rgba(2, 5, 14, 0.9);
  }

  /* Monumental hero title lockup */
  .title-wrap {
    position: fixed;
    left: 50%;
    top: 222px;
    transform: translate(-50%, -50%);
    z-index: 6;
    display: inline-grid;
    place-items: center;
  }

  .title-shadow,
  .title-fill {
    grid-area: 1 / 1;
    font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
    font-size: 116px;
    font-weight: 600;
    line-height: 1.02;
    letter-spacing: 0.24em;
    padding-left: 0.24em;
    white-space: nowrap;
    text-transform: uppercase;
  }

  .title-shadow {
    color: transparent;
    text-shadow:
      0 5px 14px rgba(2, 5, 14, 0.96),
      0 14px 48px rgba(2, 5, 14, 0.85),
      0 0 40px rgba(251, 191, 36, 0.28),
      0 0 76px rgba(56, 189, 248, 0.16);
  }

  .title-fill {
    background: linear-gradient(
      180deg,
      #FFFFFF 0%,
      #F8FAFC 34%,
      #FEF3C7 70%,
      #F5C44F 100%
    );
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 2px 3px rgba(2, 5, 14, 0.45));
  }

  /* Tapered accent rule directly under hero title */
  .title-rule {
    position: fixed;
    left: 50%;
    top: 298px;
    transform: translate(-50%, -50%);
    z-index: 6;
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .rule-wing-l {
    width: 240px;
    height: 2px;
    background: linear-gradient(90deg, rgba(56, 189, 248, 0) 0%, rgba(56, 189, 248, 0.82) 70%, #FFFFFF 100%);
  }

  .rule-wing-r {
    width: 240px;
    height: 2px;
    background: linear-gradient(90deg, #FFFFFF 0%, rgba(251, 191, 36, 0.88) 30%, rgba(251, 191, 36, 0) 100%);
  }

  .rule-diamond {
    width: 9px;
    height: 9px;
    transform: rotate(45deg);
    background: #FFFFFF;
    border: 1.5px solid #FBBF24;
    box-shadow:
      0 0 12px rgba(251, 191, 36, 0.95),
      0 0 24px rgba(56, 189, 248, 0.55);
  }

  /* Center sweet-spot glowing circular play button nestled squarely inside the open volumetric shadow cone well clear of Earth & Moon */
  .play-anchor {
    position: fixed;
    left: 55.2%;
    top: 56%;
    transform: translate(-50%, -50%);
    width: 212px;
    height: 212px;
    z-index: 7;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .play-orbit-svg {
    position: absolute;
    inset: 0;
    width: 212px;
    height: 212px;
    pointer-events: none;
  }

  .play-button {
    position: relative;
    width: 144px;
    height: 144px;
    border-radius: 50%;
    padding: 3px;
    background: linear-gradient(
      135deg,
      #38BDF8 0%,
      #E0F2FE 34%,
      #FFFFFF 52%,
      #FDE68A 72%,
      #FBBF24 100%
    );
    box-shadow:
      0 18px 54px rgba(2, 5, 14, 0.84),
      0 0 42px rgba(251, 191, 36, 0.36),
      0 0 64px rgba(56, 189, 248, 0.30);
  }

  .play-button-core {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    background: radial-gradient(
      circle at 36% 28%,
      rgba(22, 42, 78, 0.72) 0%,
      rgba(7, 15, 34, 0.68) 58%,
      rgba(4, 9, 22, 0.82) 100%
    );
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    box-shadow:
      inset 0 2px 4px rgba(255, 255, 255, 0.34),
      inset 0 -3px 10px rgba(56, 189, 248, 0.22);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  .play-button-core::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.18) 0%,
      rgba(255, 255, 255, 0.03) 44%,
      rgba(255, 255, 255, 0.0) 52%
    );
    pointer-events: none;
  }

  .play-icon-svg {
    width: 56px;
    height: 56px;
    margin-left: 8px; /* Optical centroid compensation for right-pointing triangle */
    filter:
      drop-shadow(0 3px 10px rgba(2, 5, 14, 0.85))
      drop-shadow(0 0 18px rgba(254, 243, 199, 0.65));
    position: relative;
    z-index: 2;
  }

  /* High-contrast zero-clutter footer (centered well clear of YouTube bottom-right badge) */
  .footer-row {
    position: fixed;
    left: 50%;
    top: 938px;
    transform: translate(-50%, -50%);
    z-index: 6;
    display: inline-flex;
    align-items: center;
    gap: 26px;
    white-space: nowrap;
  }

  .foot-line-l {
    width: 118px;
    height: 1.5px;
    background: linear-gradient(90deg, rgba(56, 189, 248, 0) 0%, rgba(125, 211, 252, 0.78) 100%);
  }

  .foot-line-r {
    width: 118px;
    height: 1.5px;
    background: linear-gradient(90deg, rgba(251, 191, 36, 0.82) 0%, rgba(251, 191, 36, 0) 100%);
  }

  .foot-text {
    display: inline-flex;
    align-items: center;
    gap: 20px;
    font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
    font-size: 28px;
    font-weight: 700;
    letter-spacing: 0.20em;
    padding-left: 0.20em;
    color: #F8FAFC;
    text-shadow:
      0 2px 10px rgba(2, 5, 14, 0.96),
      0 4px 26px rgba(2, 5, 14, 0.85);
  }

  .foot-accent {
    color: #7DD3FC;
    text-shadow:
      0 2px 10px rgba(2, 5, 14, 0.96),
      0 0 22px rgba(56, 189, 248, 0.48);
  }

  .foot-dot {
    color: #FBBF24;
    font-size: 32px;
    line-height: 1;
    letter-spacing: 0;
    text-shadow: 0 0 14px rgba(251, 191, 36, 0.92);
    transform: translateY(-1px);
  }
</style>
</head>
<body>
  <img class="bg-image" src="${bgDataUri}" alt="Odyssey Hero Eclipse" />
  <div class="scrim-bands"></div>
  <div class="scrim-vignette"></div>

  <div class="badge-shell">
    <div class="badge-inner">
      <span class="badge-dot"></span>
      <span class="badge-text">OFFICIAL CINEMA TRAILER · 2:30</span>
    </div>
  </div>

  <div class="title-wrap">
    <div class="title-shadow" aria-hidden="true">ODYSSEY</div>
    <div class="title-fill">ODYSSEY</div>
  </div>

  <div class="title-rule">
    <span class="rule-wing-l"></span>
    <span class="rule-diamond"></span>
    <span class="rule-wing-r"></span>
  </div>

  <div class="play-anchor">
    <svg class="play-orbit-svg" viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="playAura" cx="50%" cy="50%" r="50%">
          <stop offset="46%" stop-color="#FBBF24" stop-opacity="0.22" />
          <stop offset="72%" stop-color="#38BDF8" stop-opacity="0.12" />
          <stop offset="100%" stop-color="#02050E" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="outerArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.72" />
          <stop offset="50%" stop-color="#F8FAFC" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#FBBF24" stop-opacity="0.78" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="120" r="118" fill="url(#playAura)" />
      <circle cx="120" cy="120" r="94" fill="none" stroke="url(#outerArcGrad)" stroke-width="1.35" stroke-dasharray="140 24 80 24" transform="rotate(-35 120 120)" />
      <circle cx="120" cy="120" r="106" fill="none" stroke="rgba(186, 230, 253, 0.24)" stroke-width="0.9" stroke-dasharray="3 9" />
      <!-- Two subtle orbital pips on outer ring -->
      <circle cx="187" cy="54" r="3.4" fill="#FDE68A" />
      <circle cx="53" cy="186" r="3.2" fill="#7DD3FC" />
    </svg>

    <div class="play-button">
      <div class="play-button-core">
        <svg class="play-icon-svg" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="triGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFFFFF" />
              <stop offset="68%" stop-color="#F8FAFC" />
              <stop offset="100%" stop-color="#FEF3C7" />
            </linearGradient>
          </defs>
          <path d="M14 9.5 C14 6.6 17.1 4.9 19.6 6.3 L54.4 28.8 C56.8 30.3 56.8 33.7 54.4 35.2 L19.6 57.7 C17.1 59.1 14 57.4 14 54.5 Z" fill="url(#triGrad)" />
        </svg>
      </div>
    </div>
  </div>

  <!-- Exact casing preserved: lowercase 'i' in iPAD -->
  <div class="footer-row">
    <span class="foot-line-l"></span>
    <div class="foot-text">
      <span>BROWSER &amp; iPAD</span>
      <span class="foot-dot">&middot;</span>
      <span class="foot-accent">PLAY FREE</span>
    </div>
    <span class="foot-line-r"></span>
  </div>
</body>
</html>`;
}

async function renderPoster(bgImagePath, outPath) {
  const absBg = path.resolve(bgImagePath);
  const absOut = path.resolve(outPath);

  if (!fs.existsSync(absBg)) {
    throw new Error(`Background image not found: ${absBg}`);
  }

  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const mime = guessMime(absBg);
  const bgDataUri = `data:${mime};base64,${fs.readFileSync(absBg).toString('base64')}`;
  const html = buildPosterHtml(bgDataUri);

  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sso-poster-'));
  const port = 9450 + Math.floor(Math.random() * 450);

  const proc = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDir}`,
    '--disable-extensions',
    '--no-first-run',
    '--no-default-browser-check',
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${WIDTH},${HEIGHT}`,
    'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });

  let ws = null;
  try {
    let wsUrl = null;
    for (let i = 0; i < 60 && !wsUrl; i++) {
      await sleep(150);
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
        const page = list.find(p => p.type === 'page');
        if (page) wsUrl = page.webSocketDebuggerUrl;
      } catch {}
    }
    if (!wsUrl) throw new Error('Failed to connect to headless Chromium DevTools Protocol');

    ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    let msgId = 0;
    const pending = new Map();
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    };

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++msgId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false
    });

    const frameTree = await send('Page.getFrameTree');
    const frameId = frameTree.frameTree.frame.id;
    await send('Page.setDocumentContent', { frameId, html });
    await send('Runtime.evaluate', {
      expression: `(async () => {
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        const imgs = Array.from(document.images);
        await Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(r => { img.onload = r; img.onerror = r; })));
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        return true;
      })()`,
      awaitPromise: true
    });

    const outExt = path.extname(absOut).toLowerCase();
    const wantsJpg = outExt === '.jpg' || outExt === '.jpeg';

    if (wantsJpg && fs.existsSync(MAGICK)) {
      // Capture lossless PNG and encode 4:4:4 progressive JPEG via ImageMagick for crisp typography
      const tmpPng = path.join(userDir, 'poster.png');
      const shot = await send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 }
      });
      fs.writeFileSync(tmpPng, Buffer.from(shot.data, 'base64'));
      execFileSync(MAGICK, [
        tmpPng,
        '-sampling-factor', '4:4:4',
        '-quality', '94',
        '-interlace', 'Plane',
        '-strip',
        absOut
      ]);
    } else {
      const shot = await send('Page.captureScreenshot', {
        format: wantsJpg ? 'jpeg' : 'png',
        quality: wantsJpg ? 94 : undefined,
        fromSurface: true,
        clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 }
      });
      fs.writeFileSync(absOut, Buffer.from(shot.data, 'base64'));
    }

    const stat = fs.statSync(absOut);
    console.log(`[render_poster] Saved ${absOut} (${WIDTH}x${HEIGHT}, ${(stat.size / 1024).toFixed(1)} KB)`);
  } finally {
    try { if (ws) ws.close(); } catch {}
    try { proc.kill('SIGTERM'); } catch {}
    await sleep(150);
    try { proc.kill('SIGKILL'); } catch {}
    fs.rmSync(userDir, { recursive: true, force: true });
  }
}

async function main() {
  const [, , bgImagePath, outJpgPath] = process.argv;
  if (!bgImagePath || !outJpgPath) {
    console.error('Usage: node trailer/scripts/render_poster.js <bgImagePath> <outJpgPath>');
    process.exit(1);
  }
  await renderPoster(bgImagePath, outJpgPath);
}

main().catch(err => {
  console.error('[render_poster] FATAL:', err);
  process.exit(1);
});
