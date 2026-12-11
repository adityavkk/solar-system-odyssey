#!/usr/bin/env node
/**
 * Editorial Brand Motion Graphics & Title Overlay Renderer
 * for Odyssey (v13.1) - Official Cinema Trailer (V3) (1920x1080, 60 FPS).
 *
 * Reads trailer/docs/storyboard.json and renders anti-aliased 1920x1080
 * transparent RGBA PNG overlays via headless Chromium CDP:
 *   - trailer/titles/T01.png .. T05.png       (Editorial chapter super-titles)
 *   - trailer/titles/T09_vignette.png         (Feathered obsidian atmospheric scrim)
 *   - trailer/titles/T09_headline.png         (ODYSSEY wordmark + 1px cyan hairline rule)
 *   - trailer/titles/T09_subtitle.png         (Tracked tagline + subtle cyan hairlines)
 *   - trailer/titles/T09_cta.png              (Obsidian-glass luminous cyan CTA pill)
 *   - trailer/titles/T09_url.png              (Clean monospace live URL)
 *   - trailer/titles/T09_composite.png        (Combined transparent RGBA End Slate proof)
 *   - trailer/titles/titles_preview_sheet.png (3x3 visual verification contact sheet)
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

const BRAND = {
  spaceBg: '#02040a',
  headline: '#f0f8ff',
  cyan: '#6ee7ff',
  cyanRgb: '110, 231, 255',
  subInk: 'rgba(224, 240, 255, 0.92)',
  urlInk: '#a8e6ff'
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
  const clean = String(hex || BRAND.cyan).replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(hex, a) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function renderSegmentedText(rawText, dotClass) {
  const parts = String(rawText || '')
    .split(/\s*\u00B7\s*/)
    .map(s => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return escapeHtml(rawText || '');
  }
  return parts
    .map(p => `<span>${escapeHtml(p)}</span>`)
    .join(`<span class="${dotClass}">&middot;</span>`);
}

async function launchCdpSession() {
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'odyssey-titles-'));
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
      : { color: { r: 2, g: 4, b: 10, a: 1 } }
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
 * Super-Title HTML generator (T01..T05)
 * Matches Odyssey v13.1 editorial brand identity:
 * - Feathered obsidian radial + top-left directional scrim (legible over bright clouds and deep space)
 * - Uppercase eyebrow with 2.8px tracking in shot accentHex (#6ee7ff default)
 * - Crisp #f0f8ff editorial headline (0.20em tracking on ODYSSEY, 0.12em on chapter cards)
 *   with subtle luminous cyan halo (0 0 28px rgba(110, 231, 255, 0.28))
 * - Signature 1px centered gradient cyan hairline rule with soft cyan glow
 * - Clean tracked uppercase subtitle with accent-tinted middots
 */
function buildSuperTitleHtml(titleObj) {
  const accent = titleObj.accentHex || titleObj.accentColor || BRAND.cyan;
  const eyebrowNum = String(titleObj.eyebrowNum || titleObj.id.replace(/\D+/g, '') || '01');
  const eyebrowLabel = String(titleObj.eyebrowLabel || 'CHAPTER');
  const headlineText = String(titleObj.text || '').trim();
  const subText = String(titleObj.sub || '').trim();
  const isWordmark = headlineText.toUpperCase() === 'ODYSSEY';

  const pos = titleObj.position || 'top_left';
  let defaultX = 11.5;
  let defaultY = 19.0;
  if (pos === 'bottom_left') {
    defaultX = 11.5;
    defaultY = 78.0;
  }
  const xPct = titleObj.safeCoordsPct?.x ?? defaultX;
  const yPct = titleObj.safeCoordsPct?.y ?? defaultY;
  const anchorX = Math.round((xPct / 100) * WIDTH);
  const anchorY = Math.round((yPct / 100) * HEIGHT);

  const headSize = isWordmark ? 68 : 54;
  const headTracking = isWordmark ? '0.20em' : '0.12em';

  // Estimate visual lockup width so the feathered radial contrast scrim wraps smoothly
  const charStep = isWordmark ? 58 : 42;
  const estHeadWidth = Math.max(420, Math.round(headlineText.length * charStep));
  const estSubWidth = Math.round(subText.length * 14.5);
  const estLockupWidth = Math.max(estHeadWidth, estSubWidth);

  const scrimCx = Math.round(anchorX + estLockupWidth * 0.44);
  const scrimCy = anchorY + 4;
  const scrimRx = Math.round(Math.max(620, estLockupWidth * 0.56 + 340));
  const scrimRy = 325;

  const washDir = pos === 'bottom_left' ? '34deg' : '146deg';

  const styles = `
    .scrim-wash {
      position: fixed;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(
        ${washDir},
        rgba(2, 4, 10, 0.68) 0%,
        rgba(2, 4, 10, 0.42) 14%,
        rgba(2, 4, 10, 0.14) 28%,
        rgba(2, 4, 10, 0.02) 38%,
        rgba(2, 4, 10, 0.0) 46%
      );
    }

    .scrim-pillow {
      position: fixed;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(
        ellipse ${scrimRx}px ${scrimRy}px at ${scrimCx}px ${scrimCy}px,
        rgba(2, 4, 10, 0.80) 0%,
        rgba(2, 4, 10, 0.66) 28%,
        rgba(2, 4, 10, 0.38) 52%,
        rgba(2, 4, 10, 0.14) 76%,
        rgba(2, 4, 10, 0.03) 90%,
        rgba(2, 4, 10, 0.0) 100%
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
      gap: 10px;
      margin-bottom: 11px;
      font-family: 'Avenir Next', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif;
      font-size: 13.5px;
      font-weight: 700;
      letter-spacing: 2.8px;
      line-height: 1;
      text-transform: uppercase;
      color: ${accent};
      text-shadow:
        0 1px 5px rgba(2, 4, 10, 0.96),
        0 2px 14px rgba(2, 4, 10, 0.80),
        0 0 14px ${rgba(accent, 0.28)};
    }

    .eyebrow-pip {
      width: 6px;
      height: 6px;
      flex: 0 0 auto;
      transform: rotate(45deg);
      background: ${accent};
      box-shadow:
        0 0 8px ${rgba(accent, 0.90)},
        0 0 18px ${rgba(accent, 0.45)};
    }

    .eyebrow-num {
      font-variant-numeric: tabular-nums;
      color: ${accent};
    }

    .eyebrow-dot {
      color: ${rgba(accent, 0.72)};
      letter-spacing: 0;
      margin-left: -2.8px;
    }

    .eyebrow-label {
      color: ${accent};
    }

    .headline {
      display: inline-flex;
      align-items: center;
      gap: 16px;
      font-family: 'Avenir Next', -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', sans-serif;
      font-size: ${headSize}px;
      font-weight: 600;
      line-height: 1.06;
      letter-spacing: ${headTracking};
      color: ${BRAND.headline};
      white-space: nowrap;
      text-transform: uppercase;
      text-shadow:
        0 2px 8px rgba(2, 4, 10, 0.96),
        0 6px 26px rgba(2, 4, 10, 0.82),
        0 0 28px rgba(${BRAND.cyanRgb}, 0.28);
    }

    .headline-dot {
      color: ${accent};
      font-size: ${headSize}px;
      line-height: 1;
      letter-spacing: 0;
      margin-left: -${headTracking};
      text-shadow:
        0 0 12px ${rgba(accent, 0.82)},
        0 2px 8px rgba(2, 4, 10, 0.88);
    }

    .odyssey-rule-wrap {
      width: 100%;
      min-width: 360px;
      margin: 15px 0 14px;
      filter: drop-shadow(0 1px 4px rgba(2, 4, 10, 0.80));
    }

    .odyssey-rule {
      width: 100%;
      height: 1px;
      background: linear-gradient(
        90deg,
        rgba(${BRAND.cyanRgb}, 0) 0%,
        rgba(${BRAND.cyanRgb}, 0.78) 50%,
        rgba(${BRAND.cyanRgb}, 0) 100%
      );
      box-shadow:
        0 0 12px rgba(${BRAND.cyanRgb}, 0.56),
        0 0 26px rgba(${BRAND.cyanRgb}, 0.28);
    }

    .subline {
      display: inline-flex;
      align-items: center;
      gap: 11px;
      font-family: 'Avenir Next', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif;
      font-size: 16.5px;
      font-weight: 600;
      line-height: 1.18;
      letter-spacing: 0.18em;
      color: ${BRAND.subInk};
      white-space: nowrap;
      text-transform: uppercase;
      text-shadow:
        0 1px 5px rgba(2, 4, 10, 0.96),
        0 3px 16px rgba(2, 4, 10, 0.78),
        0 0 16px rgba(${BRAND.cyanRgb}, 0.16);
    }

    .sub-dot {
      color: ${accent};
      font-size: 20px;
      line-height: 1;
      letter-spacing: 0;
      margin-left: -0.18em;
      text-shadow:
        0 0 10px ${rgba(accent, 0.80)},
        0 1px 4px rgba(2, 4, 10, 0.85);
    }
  `;

  const headlineHtml = renderSegmentedText(headlineText, 'headline-dot');
  const subHtml = subText
    ? `<div class="subline">${renderSegmentedText(subText, 'sub-dot')}</div>`
    : '';

  const body = `
    <div class="scrim-wash"></div>
    <div class="scrim-pillow"></div>
    <div class="lockup" id="measure-target">
      <div class="eyebrow">
        <span class="eyebrow-pip"></span>
        <span class="eyebrow-num">${escapeHtml(eyebrowNum)}</span>
        <span class="eyebrow-dot">&middot;</span>
        <span class="eyebrow-label">${escapeHtml(eyebrowLabel)}</span>
      </div>
      <div class="headline">${headlineHtml}</div>
      <div class="odyssey-rule-wrap"><div class="odyssey-rule"></div></div>
      ${subHtml}
    </div>
  `;

  return baseDoc(styles, body);
}

/**
 * T09 Layer 1: Feathered obsidian atmospheric cosmic scrim
 * Keeps ODYSSEY, tagline, CTA pill, and URL crisp over bright clouds or aurora
 * while preserving Earth's luminous emerald aurora horizon in the lower third.
 */
function buildT09VignetteHtml() {
  const styles = `
    .vignette-base {
      position: fixed;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(2, 4, 10, 0.80) 0%,
        rgba(2, 4, 10, 0.76) 24%,
        rgba(2, 4, 10, 0.72) 48%,
        rgba(2, 4, 10, 0.56) 66%,
        rgba(2, 4, 10, 0.28) 82%,
        rgba(2, 4, 10, 0.14) 100%
      );
    }
    .vignette-center-pillow {
      position: fixed;
      inset: 0;
      background: radial-gradient(
        ellipse 64% 44% at 50% 48%,
        rgba(2, 4, 10, 0.44) 0%,
        rgba(2, 4, 10, 0.24) 48%,
        rgba(2, 4, 10, 0.0) 100%
      );
    }
    .vignette-edges {
      position: fixed;
      inset: 0;
      background: radial-gradient(
        ellipse 84% 88% at 50% 60%,
        rgba(2, 4, 10, 0.0) 56%,
        rgba(2, 4, 10, 0.38) 100%
      );
    }
  `;
  return baseDoc(styles, `
    <div class="vignette-base"></div>
    <div class="vignette-center-pillow"></div>
    <div class="vignette-edges"></div>
  `);
}

/**
 * T09 Layer 2: Monumental ODYSSEY wordmark + Signature 1px Centered Gradient Cyan Hairline Rule
 * Centered upper-middle (y = 33.5% -> 362px)
 */
function buildT09HeadlineHtml(headlineText) {
  const cy = Math.round(HEIGHT * 0.335);
  const styles = `
    .halo-svg {
      position: fixed;
      left: 0;
      top: 0;
      width: ${WIDTH}px;
      height: ${HEIGHT}px;
      pointer-events: none;
    }

    .headline-block {
      position: fixed;
      left: 50%;
      top: ${cy}px;
      transform: translate(-50%, -50%);
      display: inline-flex;
      flex-direction: column;
      align-items: center;
    }

    .headline-wordmark {
      font-family: 'Avenir Next', -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', sans-serif;
      font-size: 98px;
      font-weight: 600;
      line-height: 1.04;
      letter-spacing: 0.20em;
      padding-left: 0.20em;
      color: ${BRAND.headline};
      white-space: nowrap;
      text-transform: uppercase;
      text-shadow:
        0 3px 10px rgba(2, 4, 10, 0.96),
        0 10px 38px rgba(2, 4, 10, 0.80),
        0 0 28px rgba(${BRAND.cyanRgb}, 0.28),
        0 0 64px rgba(${BRAND.cyanRgb}, 0.14);
    }

    .headline-rule {
      width: 440px;
      height: 1px;
      margin-top: 22px;
      background: linear-gradient(
        90deg,
        rgba(${BRAND.cyanRgb}, 0) 0%,
        rgba(${BRAND.cyanRgb}, 0.78) 50%,
        rgba(${BRAND.cyanRgb}, 0) 100%
      );
      box-shadow:
        0 0 12px rgba(${BRAND.cyanRgb}, 0.56),
        0 0 28px rgba(${BRAND.cyanRgb}, 0.28);
    }
  `;

  const svgHalo = `
    <svg class="halo-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="odysseyCoreGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#6EE7FF" stop-opacity="0.14" />
          <stop offset="48%" stop-color="#6EE7FF" stop-opacity="0.04" />
          <stop offset="100%" stop-color="#02040A" stop-opacity="0" />
        </radialGradient>

        <linearGradient id="orbitalTrace" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stop-color="#6EE7FF" stop-opacity="0" />
          <stop offset="22%" stop-color="#6EE7FF" stop-opacity="0.26" />
          <stop offset="50%" stop-color="#F0F8FF" stop-opacity="0.18" />
          <stop offset="78%" stop-color="#6EE7FF" stop-opacity="0.26" />
          <stop offset="100%" stop-color="#6EE7FF" stop-opacity="0" />
        </linearGradient>

        <mask id="wordmarkClearMask">
          <rect width="${WIDTH}" height="${HEIGHT}" fill="white" />
          <rect x="610" y="${cy - 68}" width="700" height="106" rx="44" fill="#282828" />
          <rect x="680" y="${cy + 34}" width="560" height="60" fill="black" />
        </mask>
      </defs>

      <ellipse cx="960" cy="${cy - 8}" rx="490" ry="105" fill="url(#odysseyCoreGlow)" />

      <g mask="url(#wordmarkClearMask)">
        <g transform="rotate(-1.8 960 ${cy - 10})">
          <ellipse cx="960" cy="${cy - 10}" rx="480" ry="42" fill="none" stroke="url(#orbitalTrace)" stroke-width="1" />
        </g>
      </g>
    </svg>
  `;

  const body = `
    ${svgHalo}
    <div class="headline-block" id="measure-target">
      <div class="headline-wordmark">${escapeHtml(headlineText)}</div>
      <div class="headline-rule"></div>
    </div>
  `;

  return baseDoc(styles, body);
}

/**
 * T09 Layer 3: Crisp tracked tagline (SOL · MILKY WAY · DEEP COSMOS)
 * Centered at y = 45.5% (491px) with whisper-thin Odyssey cyan hairlines.
 */
function buildT09SubtitleHtml(subtitleText) {
  const cy = Math.round(HEIGHT * 0.455);
  const segments = String(subtitleText || 'SOL \u00B7 MILKY WAY \u00B7 DEEP COSMOS')
    .split(/\s*\u00B7\s*/)
    .map(s => s.trim())
    .filter(Boolean);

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
      width: 96px;
      height: 1px;
    }

    .hairline-left {
      background: linear-gradient(
        90deg,
        rgba(${BRAND.cyanRgb}, 0) 0%,
        rgba(${BRAND.cyanRgb}, 0.68) 100%
      );
      box-shadow: 0 0 10px rgba(${BRAND.cyanRgb}, 0.30);
    }

    .hairline-right {
      background: linear-gradient(
        90deg,
        rgba(${BRAND.cyanRgb}, 0.68) 0%,
        rgba(${BRAND.cyanRgb}, 0) 100%
      );
      box-shadow: 0 0 10px rgba(${BRAND.cyanRgb}, 0.30);
    }

    .subtitle-text {
      display: inline-flex;
      align-items: center;
      gap: 22px;
      font-family: 'Avenir Next', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif;
      font-size: 21px;
      font-weight: 600;
      letter-spacing: 0.24em;
      padding-left: 0.24em;
      color: #dbeeff;
      text-transform: uppercase;
      text-shadow:
        0 2px 8px rgba(2, 4, 10, 0.96),
        0 0 20px rgba(${BRAND.cyanRgb}, 0.24);
    }

    .dot {
      color: ${BRAND.cyan};
      font-size: 24px;
      line-height: 1;
      letter-spacing: 0;
      margin-left: -0.24em;
      text-shadow: 0 0 12px rgba(${BRAND.cyanRgb}, 0.82);
      transform: translateY(-1px);
    }
  `;

  const innerHtml = segments
    .map(seg => `<span>${escapeHtml(seg)}</span>`)
    .join('<span class="dot">&middot;</span>');

  const body = `
    <div class="subtitle-row" id="measure-target">
      <span class="hairline hairline-left"></span>
      <div class="subtitle-text">${innerHtml}</div>
      <span class="hairline hairline-right"></span>
    </div>
  `;
  return baseDoc(styles, body);
}

/**
 * T09 Layer 4: Odyssey Obsidian-Glass Luminous Cyan CTA Pill
 * Reads endSlate.ctaPill dynamically while preserving exact 'iPAD' casing.
 * Centered at y = 57.5% (621px).
 */
function buildT09CtaHtml(ctaText) {
  const cy = Math.round(HEIGHT * 0.575);
  const raw = String(ctaText || 'PLAY FREE NOW  |  BROWSER & iPAD');
  const pipeParts = raw.split(/\s*\|\s*/).map(s => s.trim()).filter(Boolean);

  const styles = `
    .cta-shell {
      position: fixed;
      left: 50%;
      top: ${cy}px;
      transform: translate(-50%, -50%);
      padding: 1.5px;
      border-radius: 999px;
      background: linear-gradient(
        104deg,
        rgba(${BRAND.cyanRgb}, 0.85) 0%,
        rgba(240, 248, 255, 0.92) 48%,
        rgba(${BRAND.cyanRgb}, 0.72) 100%
      );
      box-shadow:
        0 14px 44px rgba(2, 4, 10, 0.86),
        0 0 28px rgba(${BRAND.cyanRgb}, 0.28),
        0 0 56px rgba(${BRAND.cyanRgb}, 0.12);
    }

    .cta-inner {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 20px;
      height: 66px;
      padding: 0 40px 0 20px;
      border-radius: 999px;
      background: linear-gradient(
        180deg,
        rgba(9, 19, 38, 0.92) 0%,
        rgba(4, 10, 22, 0.94) 55%,
        rgba(7, 15, 31, 0.94) 100%
      );
      box-shadow:
        inset 0 1px 0 rgba(240, 248, 255, 0.26),
        inset 0 -1px 0 rgba(${BRAND.cyanRgb}, 0.18);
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
        rgba(240, 248, 255, 0.11) 0%,
        rgba(240, 248, 255, 0.03) 42%,
        rgba(240, 248, 255, 0.0) 50%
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
      background: linear-gradient(135deg, #6EE7FF 0%, #CFF6FF 100%);
      box-shadow:
        0 0 18px rgba(${BRAND.cyanRgb}, 0.56),
        inset 0 1px 1px rgba(255, 255, 255, 0.72);
      flex: 0 0 auto;
      position: relative;
      z-index: 2;
    }

    .play-tri {
      width: 14px;
      height: 14px;
      margin-left: 3px;
      display: block;
    }

    .cta-copy {
      position: relative;
      z-index: 2;
      display: inline-flex;
      align-items: center;
      gap: 20px;
      font-family: 'Avenir Next', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif;
      font-size: 21px;
      font-weight: 700;
      letter-spacing: 0.13em;
      color: ${BRAND.headline};
      text-shadow: 0 1px 6px rgba(2, 4, 10, 0.90);
    }

    .cta-primary {
      color: ${BRAND.headline};
    }

    .cta-secondary {
      color: #c9e4fb;
      font-weight: 600;
    }

    .cta-sep {
      width: 1px;
      height: 22px;
      background: linear-gradient(
        180deg,
        rgba(${BRAND.cyanRgb}, 0) 0%,
        rgba(${BRAND.cyanRgb}, 0.85) 50%,
        rgba(${BRAND.cyanRgb}, 0) 100%
      );
      box-shadow: 0 0 10px rgba(${BRAND.cyanRgb}, 0.55);
      flex: 0 0 auto;
    }
  `;

  const copyInner = pipeParts
    .map((seg, i) => `<span class="${i === 0 ? 'cta-primary' : 'cta-secondary'}">${escapeHtml(seg)}</span>`)
    .join('<span class="cta-sep" aria-hidden="true"></span>');

  const body = `
    <div class="cta-shell" id="measure-target">
      <div class="cta-inner">
        <span class="play-badge">
          <svg class="play-tri" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg">
            <path d="M3.2 1.8 L14.0 8.0 L3.2 14.2 Z" fill="#02040A" />
          </svg>
        </span>
        <div class="cta-copy">${copyInner}</div>
      </div>
    </div>
  `;
  return baseDoc(styles, body);
}

/**
 * T09 Layer 5: Clean aerospace monospace live URL
 * Centered at y = 67.5% (729px)
 */
function buildT09UrlHtml(urlText) {
  const cy = Math.round(HEIGHT * 0.675);
  const styles = `
    .url-row {
      position: fixed;
      left: 50%;
      top: ${cy}px;
      transform: translate(-50%, -50%);
      display: inline-flex;
      align-items: center;
      font-family: 'SF Mono', Menlo, Monaco, ui-monospace, monospace;
      font-size: 25px;
      font-weight: 500;
      letter-spacing: 0.08em;
      padding-left: 0.08em;
      color: ${BRAND.urlInk};
      white-space: nowrap;
      text-shadow:
        0 2px 10px rgba(2, 4, 10, 0.96),
        0 0 22px rgba(${BRAND.cyanRgb}, 0.30);
    }
  `;
  return baseDoc(styles, `
    <div class="url-row" id="measure-target">${escapeHtml(urlText)}</div>
  `);
}

/**
 * T09 Composite Proof: Transparent RGBA composite stacking all 5 T09 layers
 */
function buildT09CompositeHtml(layerDataUris) {
  const styles = `
    .layer {
      position: fixed;
      inset: 0;
      width: ${WIDTH}px;
      height: ${HEIGHT}px;
      object-fit: contain;
    }
  `;
  const imgs = layerDataUris
    .map(src => `<img class="layer" src="${src}" alt="T09 layer" />`)
    .join('\n');
  return baseDoc(styles, imgs);
}

/**
 * 3x3 Visual Proof Contact Sheet (1920x1080)
 * Verifies T01..T05 across dark space + bright sunlit cloud stress backdrops,
 * T09 Combined End Slate over Earth emerald aurora horizon,
 * T09 Typography Isolation proof, and V3 Odyssey Spec Summary card.
 */
function buildPreviewSheetHtml(tiles, summarySpec) {
  const styles = `
    body {
      background: ${BRAND.spaceBg} !important;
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
      border: 1px solid rgba(${BRAND.cyanRgb}, 0.16);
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
      opacity: 0.75;
    }

    .safe-guide {
      position: absolute;
      left: 10%;
      top: 10%;
      width: 80%;
      height: 80%;
      border: 1px dashed rgba(${BRAND.cyanRgb}, 0.24);
      pointer-events: none;
      z-index: 4;
    }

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
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.09em;
      color: rgba(240, 248, 255, 0.90);
      background: rgba(2, 4, 10, 0.80);
      border: 1px solid rgba(${BRAND.cyanRgb}, 0.26);
      border-radius: 4px;
      padding: 2px 7px;
    }

    .aurora-horizon {
      position: absolute;
      left: -18%;
      right: -18%;
      bottom: -242px;
      height: 335px;
      border-radius: 50%;
      background: radial-gradient(
        ellipse 62% 44% at 50% 6%,
        rgba(76, 227, 160, 0.78) 0%,
        rgba(110, 231, 255, 0.68) 24%,
        rgba(14, 74, 148, 0.62) 48%,
        rgba(3, 10, 26, 0.96) 78%
      );
      box-shadow:
        0 -8px 30px rgba(76, 227, 160, 0.45),
        0 -2px 16px rgba(110, 231, 255, 0.52);
      z-index: 2;
    }

    .spec-card {
      position: relative;
      z-index: 6;
      padding: 28px 34px;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 9px;
      font-family: 'SF Mono', Menlo, monospace;
      color: #cbd5e1;
    }

    .spec-title {
      font-family: 'Avenir Next', -apple-system, sans-serif;
      font-size: 22px;
      font-weight: 600;
      letter-spacing: 0.20em;
      color: ${BRAND.headline};
      text-transform: uppercase;
      text-shadow: 0 0 20px rgba(${BRAND.cyanRgb}, 0.28);
      margin-bottom: 2px;
    }

    .spec-rule {
      width: 180px;
      height: 1px;
      margin-bottom: 6px;
      background: linear-gradient(
        90deg,
        rgba(${BRAND.cyanRgb}, 0) 0%,
        rgba(${BRAND.cyanRgb}, 0.78) 50%,
        rgba(${BRAND.cyanRgb}, 0) 100%
      );
      box-shadow: 0 0 10px rgba(${BRAND.cyanRgb}, 0.40);
    }

    .spec-line {
      font-size: 11.5px;
      line-height: 1.5;
      color: #94a3b8;
    }

    .spec-line strong {
      color: ${BRAND.cyan};
      font-weight: 600;
    }
  `;

  const cellsHtml = tiles.map(tile => {
    const imgs = tile.layers
      .map(src => `<img class="overlay-img" src="${src}" alt="${escapeHtml(tile.tag)}" />`)
      .join('\n');
    const horizon = tile.showHorizon ? '<div class="aurora-horizon"></div>' : '';
    const stars = tile.hideStars ? '' : '<div class="stars"></div>';
    return `
      <div class="cell">
        <div class="bg-space" style="background: ${tile.bg};"></div>
        ${stars}
        ${horizon}
        <div class="safe-guide"></div>
        ${tile.isEndSlate ? '' : '<div class="yt-avoid"></div>'}
        ${imgs}
        <div class="cell-tag">${escapeHtml(tile.tag)}</div>
      </div>
    `;
  });

  cellsHtml.push(`
    <div class="cell">
      <div class="bg-space" style="background: radial-gradient(ellipse 90% 80% at 25% 25%, #08172e 0%, #02040a 75%);"></div>
      <div class="spec-card">
        <div class="spec-title">ODYSSEY v${escapeHtml(summarySpec.version)}</div>
        <div class="spec-rule"></div>
        <div class="spec-line"><strong>EDITION:</strong> ${escapeHtml(summarySpec.durationSec)}s | ${escapeHtml(summarySpec.bars)} Bars @ ${escapeHtml(summarySpec.bpm)} BPM</div>
        <div class="spec-line"><strong>SUPER-TITLES:</strong> ${escapeHtml(summarySpec.superCount)} RGBA PNGs (T01..T0${escapeHtml(summarySpec.superCount)})</div>
        <div class="spec-line"><strong>END SLATE:</strong> 5 Staged Layers + Composite (T09)</div>
        <div class="spec-line"><strong>MARGINS:</strong> Strict 10% Broadcast Safe (192..1728 x 108..972)</div>
        <div class="spec-line"><strong>BRAND:</strong> #F0F8FF + #6EE7FF 1px Hairline Rule</div>
        <div class="spec-line"><strong>STATUS:</strong> ALL ${escapeHtml(summarySpec.totalAssets)} OVERLAYS VERIFIED PASS</div>
      </div>
      <div class="cell-tag">SPEC · V3 ODYSSEY</div>
    </div>
  `);

  return baseDoc(styles, cellsHtml.join('\n'));
}

async function main() {
  if (!fs.existsSync(STORYBOARD_PATH)) {
    throw new Error(`Storyboard not found: ${STORYBOARD_PATH}`);
  }
  const storyboard = JSON.parse(fs.readFileSync(STORYBOARD_PATH, 'utf8'));
  const titles = storyboard.titles || [];
  const superTitles = titles.filter(t => t.kind === 'super_title');
  const endSlate = titles.find(t => t.kind === 'end_slate');

  if (superTitles.length === 0 || !endSlate) {
    throw new Error(`Unexpected titles layout in storyboard.json: ${superTitles.length} super-titles, endSlate=${Boolean(endSlate)}`);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Clean up any stale super-title PNGs no longer present in storyboard.json (e.g. old T06.png)
  const activeSuperIds = new Set(superTitles.map(t => t.id));
  for (const name of fs.readdirSync(OUT_DIR)) {
    const m = /^T(\d{2})\.png$/.exec(name);
    if (m && !activeSuperIds.has(`T${m[1]}`)) {
      fs.unlinkSync(path.join(OUT_DIR, name));
      console.log(`  [CLEAN] Removed stale ${name}`);
    }
  }

  console.log(`Launching headless Chromium CDP for 1920x1080 transparent RGBA title rendering (${superTitles.length} super-titles + 5-layer End Slate + composite)...`);
  const session = await launchCdpSession();

  try {
    // 1. Render Super-Titles (T01..T05)
    for (const t of superTitles) {
      const outPath = path.join(OUT_DIR, `${t.id}.png`);
      const html = buildSuperTitleHtml(t);
      const bounds = await session.renderHtmlToPng(html, outPath, {
        transparent: true,
        measureSelector: '#measure-target'
      });

      const safeOk = bounds &&
        bounds.left >= 192 &&
        bounds.right <= 1728 &&
        bounds.top >= 108 &&
        bounds.bottom <= 972;
      const ytClear = bounds && !(bounds.right > 1248 && bounds.bottom > 842);

      console.log(
        `  [OK] ${t.id}.png | "${t.text}" / "${t.sub || ''}" | box=(${bounds.left},${bounds.top})->(${bounds.right},${bounds.bottom}) [${bounds.width}x${bounds.height}] | safe=${safeOk} ytClear=${ytClear}`
      );
      if (!safeOk || !ytClear) {
        throw new Error(`Title ${t.id} violated safe margins or YouTube clearance: ${JSON.stringify(bounds)}`);
      }
    }

    // 2. Render T09 Staged Editorial End Slate (5 Separate Layers)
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
        html: buildT09HeadlineHtml(endSlate.headline || 'ODYSSEY'),
        measure: '#measure-target'
      },
      {
        id: 'T09_subtitle',
        file: path.join(OUT_DIR, 'T09_subtitle.png'),
        html: buildT09SubtitleHtml(endSlate.subtitle || 'SOL \u00B7 MILKY WAY \u00B7 DEEP COSMOS'),
        measure: '#measure-target'
      },
      {
        id: 'T09_cta',
        file: path.join(OUT_DIR, 'T09_cta.png'),
        html: buildT09CtaHtml(endSlate.ctaPill || 'PLAY FREE NOW  |  BROWSER & iPAD'),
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

    // Verify clean vertical rhythm and zero overlap between stacked T09 layers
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

    // 3. Render T09_composite.png (transparent RGBA composite of all 5 End Slate layers)
    const toDataUri = filePath => `data:image/png;base64,${fs.readFileSync(filePath).toString('base64')}`;
    const t09Uris = t09Layers.map(l => toDataUri(l.file));
    const t09CompositePath = path.join(OUT_DIR, 'T09_composite.png');
    await session.renderHtmlToPng(buildT09CompositeHtml(t09Uris), t09CompositePath, {
      transparent: true
    });
    console.log('  [OK] T09_composite.png (1920x1080 transparent 5-layer End Slate composite)');

    // 4. Render 3x3 Visual Proof Contact Sheet from the actual saved PNGs
    const sceneBackdrops = [
      'radial-gradient(ellipse 90% 80% at 68% 74%, #0f446b 0%, #091a34 46%, #02040a 100%)',          // T01 Spectral Starfield & Constellations
      'linear-gradient(155deg, #efe4cc 0%, #d9be8d 28%, #9e7642 62%, #241910 100%)',                 // T02 Bright Clouds / Saturn-Jupiter Stress Test
      'radial-gradient(ellipse 80% 70% at 62% 55%, #0c3b5e 0%, #081224 52%, #02040a 100%)',          // T03 J2000 Real Astronomy
      'radial-gradient(ellipse 75% 70% at 56% 42%, #312357 0%, #0c1224 54%, #02040a 100%)',          // T04 3D Universe Scale Lab
      'radial-gradient(ellipse 82% 72% at 62% 58%, #153c63 0%, #09152d 52%, #02040a 100%)'           // T05 Oort Cloud & Milky Way
    ];

    const tiles = superTitles.map((t, idx) => ({
      tag: `${t.id} · ${t.shotId} · ${t.accentHex || BRAND.cyan}`,
      bg: sceneBackdrops[idx] || sceneBackdrops[0],
      isEndSlate: false,
      showHorizon: false,
      hideStars: idx === 1,
      layers: [toDataUri(path.join(OUT_DIR, `${t.id}.png`))]
    }));

    // 6th cell: Bright cloud / Saturn-ring legibility proof for T01 ODYSSEY wordmark
    tiles.push({
      tag: 'T01 · BRIGHT CLOUD CONTRAST PROOF',
      bg: 'linear-gradient(160deg, #f4efe4 0%, #e4d8c0 34%, #b9a480 68%, #4b3d2c 100%)',
      isEndSlate: false,
      showHorizon: false,
      hideStars: true,
      layers: [toDataUri(path.join(OUT_DIR, `${superTitles[0].id}.png`))]
    });

    // 7th cell: T09 Combined End Slate over serene Earth emerald-cyan aurora horizon
    tiles.push({
      tag: `T09 · ${endSlate.shotId || 'S25'} · COMBINED END SLATE`,
      bg: 'radial-gradient(ellipse 90% 70% at 50% 88%, #0e2e4f 0%, #061124 48%, #02040a 100%)',
      isEndSlate: true,
      showHorizon: true,
      hideStars: false,
      layers: t09Uris
    });

    // 8th cell: T09 Typography Isolation Proof over pure dark cosmos
    tiles.push({
      tag: 'T09 · TYPOGRAPHY LAYERS PROOF',
      bg: 'radial-gradient(ellipse 85% 75% at 50% 50%, #071124 0%, #02040a 70%, #010206 100%)',
      isEndSlate: true,
      showHorizon: false,
      hideStars: false,
      layers: t09Uris.slice(1)
    });

    const previewPath = path.join(OUT_DIR, 'titles_preview_sheet.png');
    await session.renderHtmlToPng(
      buildPreviewSheetHtml(tiles, {
        version: storyboard.version || '13.1',
        durationSec: storyboard.totalDurationSec || 150,
        bars: storyboard.totalBars || 70,
        bpm: storyboard.bpm || 112,
        superCount: superTitles.length,
        totalAssets: superTitles.length + t09Layers.length + 1
      }),
      previewPath,
      { transparent: false }
    );
    console.log('  [OK] titles_preview_sheet.png (1920x1080 3x3 visual proof)');
  } finally {
    await session.close();
  }

  console.log(`\nAll ${superTitles.length + 7} motion-graphics PNG assets rendered successfully to trailer/titles/.`);
}

main().catch(err => {
  console.error('[render_titles] FATAL:', err);
  process.exit(1);
});
