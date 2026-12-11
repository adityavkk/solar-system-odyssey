#!/usr/bin/env node
/**
 * Prestige Aerospace Motion Graphics & Title Overlay Renderer
 * for Solar System Odyssey (v12.2) Official Teaser Trailer (1920x1080, 60 FPS).
 *
 * Reads trailer/docs/storyboard.json and renders razor-sharp, anti-aliased
 * 1920x1080 transparent RGBA PNG overlays via headless Chromium CDP:
 *   - trailer/titles/T01.png .. T08.png     (Kinetic aerospace super-titles)
 *   - trailer/titles/T09_vignette.png       (Feathered atmospheric cosmic scrim)
 *   - trailer/titles/T09_headline.png       (Monumental title lockup + orbital halo)
 *   - trailer/titles/T09_subtitle.png       (Tracked feature subtitle + gold hairlines)
 *   - trailer/titles/T09_cta.png            (Glassmorphic aerospace CTA pill)
 *   - trailer/titles/T09_url.png            (Clean monospace live URL)
 *   - trailer/titles/titles_preview_sheet.png (3x3 visual proof contact sheet)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const STORYBOARD_PATH = path.join(ROOT, 'trailer', 'docs', 'storyboard.json');
const OUT_DIR = path.join(ROOT, 'trailer', 'titles');

const { CHROME } = require('./env_bins');

const WIDTH = 1920;
const HEIGHT = 1080;

// Micro eyebrow telemetry indices mapped to T01-T08
const EYEBROW_MAP = {
  T01: { num: '01', label: 'ORBIT' },
  T02: { num: '02', label: 'JOVIAN ORBITS' },
  T03: { num: '03', label: 'FLIGHT' },
  T04: { num: '04', label: 'EXPLORATION' },
  T05: { num: '05', label: 'DEEP SPACE' },
  T06: { num: '06', label: 'COSMIC ZOOM' },
  T07: { num: '07', label: 'PHYSICS LAB' },
  T08: { num: '08', label: 'ORBITAL STATION' }
};

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(hex, a) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

async function launchCdpSession() {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sso-titles-'));
  const port = 9400 + Math.floor(Math.random() * 500);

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

  let wsUrl = null;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    await sleep(150);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find(p => p.type === 'page');
      if (page) wsUrl = page.webSocketDebuggerUrl;
    } catch {}
  }
  if (!wsUrl) {
    proc.kill('SIGKILL');
    fs.rmSync(userDir, { recursive: true, force: true });
    throw new Error('Failed to connect to headless Chromium DevTools Protocol');
  }

  const ws = new WebSocket(wsUrl);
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
  await send('Emulation.setDefaultBackgroundColorOverride', {
    color: { r: 0, g: 0, b: 0, a: 0 }
  });

  const frameTree = await send('Page.getFrameTree');
  const frameId = frameTree.frameTree.frame.id;

  async function renderHtmlToPng(html, outPath, { transparent = true, measureSelector = null } = {}) {
    await send('Emulation.setDefaultBackgroundColorOverride', transparent
      ? { color: { r: 0, g: 0, b: 0, a: 0 } }
      : { color: { r: 3, g: 6, b: 14, a: 1 } }
    );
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

    let bounds = null;
    if (measureSelector) {
      const res = await send('Runtime.evaluate', {
        expression: `(() => {
          const el = document.querySelector(${JSON.stringify(measureSelector)});
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return {
            left: Math.round(b.left),
            top: Math.round(b.top),
            right: Math.round(b.right),
            bottom: Math.round(b.bottom),
            width: Math.round(b.width),
            height: Math.round(b.height)
          };
        })()`,
        returnByValue: true
      });
      bounds = res.result.value;
    }

    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
      clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 }
    });
    fs.writeFileSync(outPath, Buffer.from(shot.data, 'base64'));
    return bounds;
  }

  async function close() {
    try { ws.close(); } catch {}
    try { proc.kill('SIGTERM'); } catch {}
    await sleep(150);
    try { proc.kill('SIGKILL'); } catch {}
    fs.rmSync(userDir, { recursive: true, force: true });
  }

  return { renderHtmlToPng, close };
}

function baseDoc(styles, bodyHtml) {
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
    background: transparent !important;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: geometricPrecision;
  }
  ${styles}
</style>
</head>
<body>${bodyHtml}</body>
</html>`;
}

/**
 * Super-Title HTML generator (T01 - T08)
 * Prestige aerospace telemetry aesthetic with:
 * - Wide ultra-soft feathered elliptical radial contrast scrim (never a box)
 * - Micro eyebrow telemetry index (01 // ORBIT, etc.) with glowing diamond pip
 * - Crisp luminous cool-white geometric uppercase display headline (+0.18em tracking)
 * - Sleek 2px glowing accent gradient hairline rule + optical anchor pip
 */
function buildSuperTitleHtml(titleObj) {
  const accent = titleObj.accentColor || '#38BDF8';
  const isGold = accent.toUpperCase() === '#FBBF24';
  const eyebrowTint = isGold ? 'rgba(254, 240, 199, 0.88)' : 'rgba(186, 230, 253, 0.90)';
  const eyebrow = EYEBROW_MAP[titleObj.id] || { num: '00', label: 'TELEMETRY' };

  const xPct = titleObj.safeCoordsPct?.x ?? 12;
  const yPct = titleObj.safeCoordsPct?.y ?? 18;
  const anchorX = Math.round((xPct / 100) * WIDTH);
  const anchorY = Math.round((yPct / 100) * HEIGHT);

  // Tailored ultra-soft feathered elliptical scrim centered optically behind the lockup.
  // Drawn across the full 1920x1080 canvas so it NEVER clips at any box boundary.
  const estTextWidth = Math.max(540, Math.round(titleObj.text.length * 46));
  const scrimCx = Math.round(anchorX + estTextWidth * 0.44);
  const scrimCy = anchorY;
  const scrimRx = Math.round(Math.max(660, estTextWidth * 0.55 + 410));
  const scrimRy = 380;

  // Rule spans cleanly across ~78% of headline visual width
  const ruleWidth = Math.min(820, Math.max(380, Math.round(estTextWidth * 0.84)));

  const styles = `
    .scrim {
      position: fixed;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(
        ellipse ${scrimRx}px ${scrimRy}px at ${scrimCx}px ${scrimCy}px,
        rgba(3, 6, 14, 0.56) 0%,
        rgba(3, 6, 14, 0.48) 22%,
        rgba(3, 6, 14, 0.28) 46%,
        rgba(3, 6, 14, 0.10) 70%,
        rgba(3, 6, 14, 0.02) 86%,
        rgba(3, 6, 14, 0.0) 100%
      );
    }

    .lockup {
      position: fixed;
      left: ${anchorX}px;
      top: ${anchorY}px;
      transform: translateY(-50%);
      display: inline-flex;
      flex-direction: column;
      align-items: flex-start;
    }

    .eyebrow {
      display: inline-flex;
      align-items: center;
      gap: 11px;
      margin-bottom: 10px;
      padding-left: 2px;
      font-family: 'SF Mono', 'Avenir Next', Menlo, ui-monospace, monospace;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.28em;
      line-height: 1;
      text-transform: uppercase;
      text-shadow:
        0 1px 4px rgba(2, 5, 14, 0.90),
        0 2px 14px rgba(2, 5, 14, 0.65);
    }

    .eyebrow-pip {
      width: 7px;
      height: 7px;
      flex: 0 0 auto;
      transform: rotate(45deg);
      background: ${accent};
      box-shadow:
        0 0 8px ${rgba(accent, 0.95)},
        0 0 18px ${rgba(accent, 0.55)};
      margin-right: 2px;
    }

    .eyebrow-num {
      color: ${accent};
    }

    .eyebrow-sep {
      color: ${rgba(accent, 0.65)};
      font-weight: 500;
      margin: 0 -2px;
    }

    .eyebrow-label {
      color: ${eyebrowTint};
    }

    .headline {
      font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
      font-size: 58px;
      font-weight: 700;
      line-height: 1.08;
      letter-spacing: 0.18em;
      color: #F8FAFC;
      white-space: nowrap;
      text-transform: uppercase;
      text-shadow:
        0 2px 5px rgba(2, 5, 14, 0.82),
        0 6px 24px rgba(2, 5, 14, 0.52),
        0 0 28px ${rgba(accent, 0.18)};
    }

    .rule-row {
      margin-top: 13px;
      display: flex;
      align-items: center;
      position: relative;
      height: 16px;
    }

    .rule-pip {
      width: 8px;
      height: 8px;
      transform: rotate(45deg);
      background: #FFFFFF;
      border: 1.5px solid ${accent};
      box-shadow:
        0 0 8px ${rgba(accent, 0.95)},
        0 0 20px ${rgba(accent, 0.62)};
      flex: 0 0 auto;
      z-index: 2;
    }

    .rule-svg {
      margin-left: 6px;
      height: 24px;
      width: ${Math.round(ruleWidth * 1.18)}px;
      overflow: visible;
      display: block;
    }
  `;

  const body = `
    <div class="scrim"></div>
    <div class="lockup" id="measure-target">
      <div class="eyebrow">
        <span class="eyebrow-pip"></span>
        <span class="eyebrow-num">${escapeHtml(eyebrow.num)}</span>
        <span class="eyebrow-sep">//</span>
        <span class="eyebrow-label">${escapeHtml(eyebrow.label)}</span>
      </div>
      <div class="headline">${escapeHtml(titleObj.text)}</div>
      <div class="rule-row">
        <span class="rule-pip"></span>
        <svg class="rule-svg" viewBox="0 0 ${Math.round(ruleWidth * 1.18)} 24" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="ruleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1" />
              <stop offset="10%" stop-color="${accent}" stop-opacity="1" />
              <stop offset="46%" stop-color="${accent}" stop-opacity="0.82" />
              <stop offset="76%" stop-color="${accent}" stop-opacity="0.22" />
              <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="traceGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#F8FAFC" stop-opacity="0.26" />
              <stop offset="68%" stop-color="#F8FAFC" stop-opacity="0.10" />
              <stop offset="100%" stop-color="#F8FAFC" stop-opacity="0" />
            </linearGradient>
            <filter id="ruleGlow" x="-4%" y="-250%" width="110%" height="600%">
              <feGaussianBlur stdDeviation="4.5" />
            </filter>
          </defs>
          <!-- Faint optical trace hairline extending beyond main bar -->
          <rect x="0" y="11.5" width="${Math.round(ruleWidth * 1.18)}" height="1" fill="url(#traceGrad)" />
          <!-- Tapered luminous bloom (fades seamlessly to 0 with zero hard cap) -->
          <rect x="0" y="10.5" width="${ruleWidth}" height="3" rx="1.5" fill="url(#ruleGrad)" filter="url(#ruleGlow)" opacity="0.72" />
          <!-- Razor-sharp 2px glowing accent rule -->
          <rect x="0" y="11" width="${ruleWidth}" height="2" rx="1" fill="url(#ruleGrad)" />
        </svg>
      </div>
    </div>
  `;

  return baseDoc(styles, body);
}

/**
 * T09 Layer 1: Feathered atmospheric dark cosmic gradient scrim
 * Preserves live shimmering Earth/Eclipse horizon in the lower third.
 */
function buildT09VignetteHtml() {
  const styles = `
    .vignette-base {
      position: fixed;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(3, 6, 14, 0.76) 0%,
        rgba(3, 6, 14, 0.72) 24%,
        rgba(3, 6, 14, 0.68) 46%,
        rgba(3, 6, 14, 0.50) 64%,
        rgba(3, 6, 14, 0.28) 80%,
        rgba(3, 6, 14, 0.18) 100%
      );
    }
    .vignette-center-lift {
      position: fixed;
      inset: 0;
      background: radial-gradient(
        ellipse 66% 42% at 50% 44%,
        rgba(2, 5, 13, 0.26) 0%,
        rgba(2, 5, 13, 0.12) 52%,
        rgba(2, 5, 13, 0.0) 100%
      );
    }
    .vignette-edges {
      position: fixed;
      inset: 0;
      background: radial-gradient(
        ellipse 82% 88% at 50% 62%,
        rgba(3, 6, 14, 0.0) 58%,
        rgba(2, 4, 11, 0.34) 100%
      );
    }
  `;
  return baseDoc(styles, `
    <div class="vignette-base"></div>
    <div class="vignette-center-lift"></div>
    <div class="vignette-edges"></div>
  `);
}

/**
 * T09 Layer 2: Monumental End Slate Headline + Celestial Orbital Halo Ring SVG
 * Centered upper-middle (y = 33% -> 356px)
 */
function buildT09HeadlineHtml(headlineText) {
  const cy = Math.round(HEIGHT * 0.33); // 356 px
  const styles = `
    .halo-svg {
      position: fixed;
      left: 0;
      top: 0;
      width: ${WIDTH}px;
      height: ${HEIGHT}px;
      pointer-events: none;
    }

    .headline-wrap {
      position: fixed;
      left: 50%;
      top: ${cy}px;
      transform: translate(-50%, -50%);
      display: inline-grid;
      place-items: center;
    }

    .headline-shadow,
    .headline-fill {
      grid-area: 1 / 1;
      font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
      font-size: 86px;
      font-weight: 700;
      line-height: 1.05;
      letter-spacing: 0.16em;
      padding-left: 0.16em; /* Optical centering compensation for trailing tracking */
      white-space: nowrap;
      text-transform: uppercase;
    }

    .headline-shadow {
      color: transparent;
      text-shadow:
        0 4px 12px rgba(2, 5, 14, 0.92),
        0 12px 42px rgba(2, 5, 14, 0.72),
        0 0 38px rgba(251, 191, 36, 0.24),
        0 0 72px rgba(56, 189, 248, 0.14);
    }

    .headline-fill {
      background: linear-gradient(
        180deg,
        #FFFFFF 0%,
        #F8FAFC 34%,
        #FEF3C7 68%,
        #F5C85B 100%
      );
      -webkit-background-clip: text;
      background-clip: text;
      -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 1px 0 rgba(255, 255, 255, 0.12));
    }
  `;

  const svgFlourish = `
    <svg class="halo-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="coreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FDE68A" stop-opacity="0.16" />
          <stop offset="42%" stop-color="#38BDF8" stop-opacity="0.06" />
          <stop offset="100%" stop-color="#03060E" stop-opacity="0" />
        </radialGradient>

        <linearGradient id="eclipseRingGrad" x1="18%" y1="8%" x2="82%" y2="92%">
          <stop offset="0%" stop-color="#7DD3FC" stop-opacity="0.14" />
          <stop offset="32%" stop-color="#F8FAFC" stop-opacity="0.28" />
          <stop offset="56%" stop-color="#FDE68A" stop-opacity="0.52" />
          <stop offset="78%" stop-color="#FBBF24" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.06" />
        </linearGradient>

        <linearGradient id="orbitEllipseGrad" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.0" />
          <stop offset="16%" stop-color="#7DD3FC" stop-opacity="0.42" />
          <stop offset="50%" stop-color="#FDE68A" stop-opacity="0.18" />
          <stop offset="84%" stop-color="#FBBF24" stop-opacity="0.48" />
          <stop offset="100%" stop-color="#FBBF24" stop-opacity="0.0" />
        </linearGradient>

        <radialGradient id="flareGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.98" />
          <stop offset="28%" stop-color="#FDE68A" stop-opacity="0.72" />
          <stop offset="62%" stop-color="#FBBF24" stop-opacity="0.18" />
          <stop offset="100%" stop-color="#FBBF24" stop-opacity="0" />
        </radialGradient>

        <radialGradient id="cyanPipGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95" />
          <stop offset="38%" stop-color="#38BDF8" stop-opacity="0.65" />
          <stop offset="100%" stop-color="#38BDF8" stop-opacity="0" />
        </radialGradient>

        <mask id="ringCutoutMask">
          <rect width="${WIDTH}" height="${HEIGHT}" fill="white" />
          <!-- Softly dim orbital lines directly behind the headline letterforms for maximum legibility -->
          <rect x="240" y="${cy - 54}" width="1440" height="108" rx="44" fill="#3a3a3a" />
        </mask>
      </defs>

      <!-- Subtle celestial warmth bloom centered behind the title -->
      <ellipse cx="960" cy="${cy}" rx="560" ry="120" fill="url(#coreGlow)" />

      <g mask="url(#ringCutoutMask)">
        <!-- Primary concentric eclipse halo ring (cleanly above subtitle zone) -->
        <circle cx="960" cy="${cy - 4}" r="96" fill="none" stroke="url(#eclipseRingGrad)" stroke-width="1.35" />
        <!-- Delicate outer astrolabe arc ticks -->
        <circle cx="960" cy="${cy - 4}" r="112" fill="none" stroke="rgba(186, 230, 253, 0.16)" stroke-width="0.9" stroke-dasharray="4 9" />

        <!-- Wide tilted planetary orbital ring sweeping gracefully around the headline -->
        <g transform="rotate(-3.6 960 ${cy})">
          <ellipse cx="960" cy="${cy}" rx="545" ry="68" fill="none" stroke="url(#orbitEllipseGrad)" stroke-width="1.35" />
          <ellipse cx="960" cy="${cy}" rx="600" ry="78" fill="none" stroke="rgba(125, 211, 252, 0.10)" stroke-width="0.85" />
        </g>
      </g>

      <!-- Subtle top zenith tick above eclipse ring -->
      <line x1="960" y1="${cy - 134}" x2="960" y2="${cy - 114}" stroke="rgba(253, 230, 138, 0.58)" stroke-width="1.2" />
      <polygon points="960,${cy - 104} 964,${cy - 100} 960,${cy - 96} 956,${cy - 100}" fill="#FDE68A" opacity="0.90" />

      <!-- Diamond-ring glint on upper-right arc of the eclipse halo (echoing S31/S32 totality) -->
      <g transform="translate(${960 + 70}, ${cy - 70})">
        <circle cx="0" cy="0" r="24" fill="url(#flareGlow)" />
        <line x1="-22" y1="0" x2="22" y2="0" stroke="#FFFBEB" stroke-width="1.15" opacity="0.78" />
        <line x1="0" y1="-16" x2="0" y2="16" stroke="#FFFBEB" stroke-width="1.05" opacity="0.68" />
        <circle cx="0" cy="0" r="2.8" fill="#FFFFFF" />
      </g>

      <!-- Tiny orbiting cyan star pip cleanly positioned on lower-left orbital track -->
      <g transform="translate(${960 - 442}, ${cy + 65})">
        <circle cx="0" cy="0" r="13" fill="url(#cyanPipGlow)" />
        <circle cx="0" cy="0" r="2.5" fill="#FFFFFF" />
      </g>
    </svg>
  `;

  const body = `
    ${svgFlourish}
    <div class="headline-wrap" id="measure-target">
      <div class="headline-shadow" aria-hidden="true">${escapeHtml(headlineText)}</div>
      <div class="headline-fill">${escapeHtml(headlineText)}</div>
    </div>
  `;

  return baseDoc(styles, body);
}

/**
 * T09 Layer 3: Crisp tracked subtitle with subtle gold hairline dividers
 * Centered at y = 44% (475px)
 */
function buildT09SubtitleHtml() {
  const cy = Math.round(HEIGHT * 0.44); // 475 px
  const styles = `
    .subtitle-row {
      position: fixed;
      left: 50%;
      top: ${cy}px;
      transform: translate(-50%, -50%);
      display: inline-flex;
      align-items: center;
      gap: 24px;
      white-space: nowrap;
    }

    .hairline {
      width: 112px;
      height: 1.5px;
      border-radius: 2px;
    }
    .hairline-left {
      background: linear-gradient(90deg, rgba(251, 191, 36, 0) 0%, rgba(251, 191, 36, 0.72) 85%, #FDE68A 100%);
    }
    .hairline-right {
      background: linear-gradient(90deg, #FDE68A 0%, rgba(251, 191, 36, 0.72) 15%, rgba(251, 191, 36, 0) 100%);
    }

    .wing-pip {
      width: 5px;
      height: 5px;
      transform: rotate(45deg);
      background: #FBBF24;
      box-shadow: 0 0 8px rgba(251, 191, 36, 0.85);
      margin: 0 -10px;
    }

    .subtitle-text {
      display: inline-flex;
      align-items: center;
      gap: 22px;
      font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
      font-size: 24px;
      font-weight: 600;
      letter-spacing: 0.22em;
      padding-left: 0.22em;
      color: #CFE8FF;
      text-shadow:
        0 2px 8px rgba(2, 5, 14, 0.90),
        0 0 18px rgba(56, 189, 248, 0.22);
    }

    .dot {
      color: #FBBF24;
      font-size: 28px;
      line-height: 1;
      letter-spacing: 0;
      text-shadow: 0 0 12px rgba(251, 191, 36, 0.85);
      transform: translateY(-1px);
    }
  `;

  const body = `
    <div class="subtitle-row" id="measure-target">
      <span class="hairline hairline-left"></span>
      <span class="wing-pip"></span>
      <div class="subtitle-text">
        <span>40+ WORLDS</span>
        <span class="dot">&middot;</span>
        <span>REAL PHYSICS</span>
        <span class="dot">&middot;</span>
        <span>1,647 NARRATED LINES</span>
      </div>
      <span class="wing-pip"></span>
      <span class="hairline hairline-right"></span>
    </div>
  `;
  return baseDoc(styles, body);
}

/**
 * T09 Layer 4: Irresistible glowing glassmorphic aerospace CTA pill
 * Centered at y = 56% (605px). Preserves exact 'iPAD' casing!
 */
function buildT09CtaHtml() {
  const cy = Math.round(HEIGHT * 0.56); // 605 px
  const styles = `
    .cta-shell {
      position: fixed;
      left: 50%;
      top: ${cy}px;
      transform: translate(-50%, -50%);
      padding: 2px;
      border-radius: 999px;
      background: linear-gradient(
        102deg,
        #38BDF8 0%,
        #BAE6FD 24%,
        #F8FAFC 48%,
        #FDE68A 72%,
        #FBBF24 100%
      );
      box-shadow:
        0 14px 44px rgba(2, 5, 14, 0.78),
        0 0 28px rgba(56, 189, 248, 0.28),
        0 0 42px rgba(251, 191, 36, 0.20);
    }

    .cta-inner {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 18px;
      height: 68px;
      padding: 0 38px 0 22px;
      border-radius: 999px;
      background: linear-gradient(
        180deg,
        rgba(15, 31, 62, 0.88) 0%,
        rgba(8, 17, 38, 0.88) 54%,
        rgba(11, 24, 48, 0.90) 100%
      );
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.30),
        inset 0 -1px 0 rgba(56, 189, 248, 0.16);
      overflow: hidden;
      white-space: nowrap;
    }

    .cta-inner::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: 999px;
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.14) 0%,
        rgba(255, 255, 255, 0.04) 42%,
        rgba(255, 255, 255, 0.0) 50%
      );
      pointer-events: none;
    }

    .play-badge {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: linear-gradient(135deg, #38BDF8 0%, #FBBF24 100%);
      box-shadow:
        0 0 16px rgba(251, 191, 36, 0.45),
        inset 0 1px 1px rgba(255, 255, 255, 0.55);
      flex: 0 0 auto;
      position: relative;
      z-index: 2;
    }

    .play-tri {
      width: 15px;
      height: 15px;
      margin-left: 3px;
      display: block;
    }

    .cta-copy {
      position: relative;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      gap: 16px;
      font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
      font-size: 21px;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #F8FAFC;
      text-shadow: 0 1px 6px rgba(2, 5, 14, 0.85);
    }

    .cta-primary {
      color: #FFFFFF;
    }

    .cta-secondary {
      color: #F1F5F9;
      font-weight: 600;
    }

    .cta-dot {
      color: #FBBF24;
      font-size: 24px;
      line-height: 1;
      letter-spacing: 0;
      text-shadow: 0 0 10px rgba(251, 191, 36, 0.85);
      transform: translateY(-1px);
    }
  `;

  // IMPORTANT: No text-transform: uppercase so 'iPAD' renders with exact lowercase 'i'
  const body = `
    <div class="cta-shell" id="measure-target">
      <div class="cta-inner">
        <span class="play-badge">
          <svg class="play-tri" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
            <path d="M3.2 1.8 L14.0 8.0 L3.2 14.2 Z" fill="#040A18" />
          </svg>
        </span>
        <div class="cta-copy">
          <span class="cta-primary">PLAY FREE IN BROWSER &amp; iPAD</span>
          <span class="cta-dot">&middot;</span>
          <span class="cta-secondary">ZERO INSTALL</span>
          <span class="cta-dot">&middot;</span>
          <span class="cta-secondary">OFFLINE PWA</span>
        </div>
      </div>
    </div>
  `;
  return baseDoc(styles, body);
}

/**
 * T09 Layer 5: Clean aerospace monospace URL
 * Centered at y = 66% (713px)
 */
function buildT09UrlHtml(urlText) {
  const cy = Math.round(HEIGHT * 0.66); // 713 px
  const styles = `
    .url-row {
      position: fixed;
      left: 50%;
      top: ${cy}px;
      transform: translate(-50%, -50%);
      display: inline-flex;
      align-items: center;
      gap: 12px;
      font-family: 'SF Mono', Menlo, Monaco, ui-monospace, monospace;
      font-size: 28px;
      font-weight: 600;
      letter-spacing: 0.08em;
      padding-left: 0.08em;
      color: #BAE6FD;
      white-space: nowrap;
      text-shadow:
        0 2px 10px rgba(2, 6, 16, 0.94),
        0 0 22px rgba(56, 189, 248, 0.34);
    }
  `;
  return baseDoc(styles, `
    <div class="url-row" id="measure-target">${escapeHtml(urlText)}</div>
  `);
}

/**
 * 3x3 Visual Proof Contact Sheet (1920x1080)
 * Composites the actual rendered transparent PNG files over rich dark space gradients
 * with subtle 10% title-safe margin guides so every overlay can be verified pixel-by-pixel.
 */
function buildPreviewSheetHtml(tiles) {
  const styles = `
    body {
      background: #03060E !important;
      display: grid;
      grid-template-columns: repeat(3, 640px);
      grid-template-rows: repeat(3, 360px);
      width: 1920px;
      height: 1080px;
    }

    .cell {
      position: relative;
      width: 640px;
      height: 360px;
      overflow: hidden;
      border: 1px solid rgba(125, 211, 252, 0.18);
    }

    .bg-space {
      position: absolute;
      inset: 0;
    }

    .stars {
      position: absolute;
      inset: 0;
      background-image:
        radial-gradient(1.3px 1.3px at 14% 22%, rgba(255,255,255,0.85), transparent),
        radial-gradient(1px 1px at 31% 14%, rgba(186,230,253,0.72), transparent),
        radial-gradient(1.5px 1.5px at 54% 28%, rgba(255,255,255,0.75), transparent),
        radial-gradient(1px 1px at 78% 18%, rgba(254,240,199,0.78), transparent),
        radial-gradient(1.2px 1.2px at 88% 42%, rgba(255,255,255,0.68), transparent),
        radial-gradient(1px 1px at 22% 68%, rgba(186,230,253,0.60), transparent),
        radial-gradient(1.4px 1.4px at 66% 58%, rgba(255,255,255,0.65), transparent),
        radial-gradient(1px 1px at 42% 84%, rgba(254,240,199,0.55), transparent),
        radial-gradient(1px 1px at 91% 78%, rgba(255,255,255,0.58), transparent);
      opacity: 0.78;
    }

    /* Subtle 10% title-safe rectangle guide (contact sheet proof only!) */
    .safe-guide {
      position: absolute;
      left: 10%;
      top: 10%;
      width: 80%;
      height: 80%;
      border: 1px dashed rgba(56, 189, 248, 0.24);
      pointer-events: none;
      z-index: 4;
    }

    /* Subtle YouTube bottom-right chrome avoidance zone indicator (x > 65%, y > 78%) */
    .yt-avoid {
      position: absolute;
      left: 65%;
      top: 78%;
      right: 0;
      bottom: 0;
      border-top: 1px dotted rgba(248, 113, 113, 0.28);
      border-left: 1px dotted rgba(248, 113, 113, 0.28);
      background: rgba(248, 113, 113, 0.04);
      pointer-events: none;
      z-index: 4;
    }

    .overlay-img {
      position: absolute;
      inset: 0;
      width: 640px;
      height: 360px;
      object-fit: contain;
      z-index: 5;
    }

    .cell-tag {
      position: absolute;
      right: 10px;
      top: 8px;
      z-index: 10;
      font-family: 'SF Mono', Menlo, monospace;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.10em;
      color: rgba(226, 232, 240, 0.85);
      background: rgba(3, 6, 14, 0.72);
      border: 1px solid rgba(148, 163, 184, 0.28);
      border-radius: 4px;
      padding: 2px 7px;
    }

    /* Simulated glowing Earth/Eclipse horizon in lower third for T09 preview */
    .eclipse-horizon {
      position: absolute;
      left: -18%;
      right: -18%;
      bottom: -245px;
      height: 335px;
      border-radius: 50%;
      background: radial-gradient(
        ellipse 60% 44% at 50% 6%,
        rgba(253, 224, 71, 0.80) 0%,
        rgba(56, 189, 248, 0.72) 22%,
        rgba(14, 74, 148, 0.65) 45%,
        rgba(4, 12, 32, 0.96) 78%
      );
      box-shadow:
        0 -8px 28px rgba(56, 189, 248, 0.55),
        0 -2px 14px rgba(251, 191, 36, 0.65);
      z-index: 2;
    }
  `;

  // Varied cosmic backdrops approximating each shot's real scene lighting
  const sceneBackdrops = [
    'radial-gradient(ellipse 90% 80% at 68% 72%, #0c3b3e 0%, #0a1b36 45%, #030712 100%)', // T01 Aurora night sky
    'linear-gradient(155deg, #1b3b6f 0%, #3a5b88 38%, #7c4d2b 72%, #f59e0b 100%)',       // T02 Saturn V coastal sky & plume
    'radial-gradient(ellipse 85% 75% at 72% 76%, #6e4f28 0%, #24190f 42%, #040712 100%)', // T03 Saturn golden rings
    'linear-gradient(168deg, #4b2a22 0%, #8f4731 44%, #a75336 74%, #3c1c16 100%)',       // T04 Mars sky & dunes
    'radial-gradient(circle at 50% 42%, #38bdf8 0%, #3b2d7a 28%, #101633 62%, #03050d 100%)', // T05 Interstellar Starbow
    'radial-gradient(ellipse 75% 70% at 55% 42%, #192d4f 0%, #091326 52%, #03060e 100%)', // T06 3D Size Comparison Lab
    'radial-gradient(ellipse 75% 70% at 56% 40%, #2b2645 0%, #0d1326 52%, #03060e 100%)', // T07 Gravity Drop Lab
    'radial-gradient(ellipse 95% 72% at 68% 85%, #165b8c 0%, #0a1f3d 42%, #03060f 100%)', // T08 LEO Orbital Station
    'radial-gradient(ellipse 90% 70% at 50% 88%, #122c54 0%, #071226 48%, #02050d 100%)'  // T09 Eclipsed Earth horizon
  ];

  const cellsHtml = tiles.map((tile, idx) => {
    const imgs = tile.layers
      .map(src => `<img class="overlay-img" src="${src}" alt="${escapeHtml(tile.tag)}" />`)
      .join('\n');
    const horizon = tile.isEndSlate ? '<div class="eclipse-horizon"></div>' : '';
    return `
      <div class="cell">
        <div class="bg-space" style="background: ${sceneBackdrops[idx]};"></div>
        <div class="stars"></div>
        ${horizon}
        <div class="safe-guide"></div>
        ${tile.isEndSlate ? '' : '<div class="yt-avoid"></div>'}
        ${imgs}
        <div class="cell-tag">${escapeHtml(tile.tag)}</div>
      </div>
    `;
  }).join('\n');

  return baseDoc(styles, cellsHtml);
}

async function main() {
  if (!fs.existsSync(STORYBOARD_PATH)) {
    throw new Error(`Storyboard not found: ${STORYBOARD_PATH}`);
  }
  const storyboard = JSON.parse(fs.readFileSync(STORYBOARD_PATH, 'utf8'));
  const titles = storyboard.titles || [];
  const superTitles = titles.filter(t => t.kind === 'super_title');
  const endSlate = titles.find(t => t.kind === 'end_slate');

  if (superTitles.length !== 8 || !endSlate) {
    throw new Error(`Unexpected titles layout in storyboard.json: ${superTitles.length} super-titles, endSlate=${Boolean(endSlate)}`);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log('Launching headless Chromium CDP for 1920x1080 transparent RGBA title rendering...');
  const session = await launchCdpSession();
  const report = [];

  try {
    // 1. Render T01 - T08 Super-Titles
    for (const t of superTitles) {
      const outPath = path.join(OUT_DIR, `${t.id}.png`);
      const html = buildSuperTitleHtml(t);
      const bounds = await session.renderHtmlToPng(html, outPath, {
        transparent: true,
        measureSelector: '#measure-target'
      });

      // Assert strict 10% title-safe margins and YouTube chrome clearance
      const safeOk = bounds &&
        bounds.left >= 192 &&
        bounds.right <= 1728 &&
        bounds.top >= 108 &&
        bounds.bottom <= 972;
      const ytClear = bounds && !(bounds.right > 1248 && bounds.bottom > 842);

      report.push({ id: t.id, file: outPath, text: t.text, bounds, safeOk, ytClear });
      console.log(
        `  [OK] ${t.id}.png | "${t.text}" | box=(${bounds.left},${bounds.top})->(${bounds.right},${bounds.bottom}) [${bounds.width}x${bounds.height}] | safe=${safeOk} ytClear=${ytClear}`
      );
      if (!safeOk || !ytClear) {
        throw new Error(`Title ${t.id} violated safe margins or YouTube clearance: ${JSON.stringify(bounds)}`);
      }
    }

    // 2. Render T09 Staged Prestige End Slate (5 Separate Layers)
    const t09Layers = [
      {
        id: 'T09_vignette',
        file: path.join(OUT_DIR, 'T09_vignette.png'),
        html: buildT09VignetteHtml(),
        measure: null
      },
      {
        id: 'T09_headline',
        file: path.join(OUT_DIR, 'T09_headline.png'),
        html: buildT09HeadlineHtml(endSlate.headline || 'SOLAR SYSTEM ODYSSEY'),
        measure: '#measure-target'
      },
      {
        id: 'T09_subtitle',
        file: path.join(OUT_DIR, 'T09_subtitle.png'),
        html: buildT09SubtitleHtml(),
        measure: '#measure-target'
      },
      {
        id: 'T09_cta',
        file: path.join(OUT_DIR, 'T09_cta.png'),
        html: buildT09CtaHtml(),
        measure: '#measure-target'
      },
      {
        id: 'T09_url',
        file: path.join(OUT_DIR, 'T09_url.png'),
        html: buildT09UrlHtml(endSlate.url || 'adityavkk.github.io/solar-system-odyssey'),
        measure: '#measure-target'
      }
    ];

    const t09Bounds = {};
    for (const layer of t09Layers) {
      const bounds = await session.renderHtmlToPng(layer.html, layer.file, {
        transparent: true,
        measureSelector: layer.measure
      });
      t09Bounds[layer.id] = bounds;
      if (bounds) {
        const centerX = Math.round((bounds.left + bounds.right) / 2);
        const safeOk = bounds.left >= 192 && bounds.right <= 1728 && bounds.top >= 108 && bounds.bottom <= 972;
        console.log(
          `  [OK] ${layer.id}.png | box=(${bounds.left},${bounds.top})->(${bounds.right},${bounds.bottom}) [${bounds.width}x${bounds.height}] cx=${centerX} safe=${safeOk}`
        );
        if (!safeOk) {
          throw new Error(`End slate layer ${layer.id} violated safe margins: ${JSON.stringify(bounds)}`);
        }
      } else {
        console.log(`  [OK] ${layer.id}.png | full-frame atmospheric scrim (${WIDTH}x${HEIGHT})`);
      }
    }

    // Verify zero vertical overlap between stacked T09 text/CTA layers
    const verticalOrder = ['T09_headline', 'T09_subtitle', 'T09_cta', 'T09_url'];
    for (let i = 0; i < verticalOrder.length - 1; i++) {
      const a = t09Bounds[verticalOrder[i]];
      const b = t09Bounds[verticalOrder[i + 1]];
      const gap = b.top - a.bottom;
      console.log(`  [GAP] ${verticalOrder[i]} -> ${verticalOrder[i + 1]}: ${gap}px`);
      if (gap < 24) {
        throw new Error(`Insufficient vertical spacing (${gap}px) between ${verticalOrder[i]} and ${verticalOrder[i + 1]}`);
      }
    }

    // 3. Render 3x3 Visual Proof Contact Sheet from the actual saved PNGs
    const toDataUri = filePath => `data:image/png;base64,${fs.readFileSync(filePath).toString('base64')}`;
    const tiles = superTitles.map(t => ({
      tag: `${t.id} · ${t.shotId} · ${t.accentColor}`,
      isEndSlate: false,
      layers: [toDataUri(path.join(OUT_DIR, `${t.id}.png`))]
    }));
    tiles.push({
      tag: 'T09 · S33 · COMBINED END SLATE',
      isEndSlate: true,
      layers: t09Layers.map(l => toDataUri(l.file))
    });

    const previewPath = path.join(OUT_DIR, 'titles_preview_sheet.png');
    await session.renderHtmlToPng(buildPreviewSheetHtml(tiles), previewPath, {
      transparent: false
    });
    console.log(`  [OK] titles_preview_sheet.png (1920x1080 3x3 visual proof)`);
  } finally {
    await session.close();
  }

  console.log('\nAll 14 motion-graphics PNG assets rendered successfully to trailer/titles/.');
}

main().catch(err => {
  console.error('[render_titles] FATAL:', err);
  process.exit(1);
});
