#!/usr/bin/env node
/**
 * Prestige Aerospace Motion Graphics & Title Overlay Renderer
 * for Solar System Odyssey (v12.2) Official Cinema Teaser Trailer (1920x1080, 60 FPS).
 *
 * Reads trailer/docs/storyboard.json and renders razor-sharp, anti-aliased
 * 1920x1080 transparent RGBA PNG overlays via headless Chromium CDP:
 *   - trailer/titles/T01.png .. T06.png       (Kinetic aerospace super-titles + subtitles)
 *   - trailer/titles/T09_vignette.png         (Feathered atmospheric cosmic scrim)
 *   - trailer/titles/T09_headline.png         (Monumental title lockup + orbital halo)
 *   - trailer/titles/T09_subtitle.png         (Tracked feature subtitle + gold hairlines)
 *   - trailer/titles/T09_cta.png              (Glassmorphic aerospace CTA pill)
 *   - trailer/titles/T09_url.png              (Clean monospace live URL)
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
  const clean = String(hex || '#38BDF8').replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgba(hex, a) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function blendWithWhite(hex, ratio, alpha = 0.92) {
  const { r, g, b } = hexToRgb(hex);
  const mr = Math.round(r + (255 - r) * ratio);
  const mg = Math.round(g + (255 - g) * ratio);
  const mb = Math.round(b + (255 - b) * ratio);
  return `rgba(${mr}, ${mg}, ${mb}, ${alpha})`;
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
 * Super-Title HTML generator (T01 - T06)
 * Prestige aerospace telemetry aesthetic driven directly by storyboard.json:
 * - Wide ultra-soft feathered elliptical radial contrast scrim (never a hard box)
 * - Micro eyebrow telemetry index (eyebrowNum // eyebrowLabel) with glowing diamond pip
 * - Crisp luminous cool-white geometric uppercase display headline (+0.16em tracking)
 * - Sleek 2px glowing accent gradient hairline rule + optical anchor pip
 * - Clean tracked subtitle line (titleObj.sub) beneath the accent rule
 */
function buildSuperTitleHtml(titleObj) {
  const accent = titleObj.accentHex || titleObj.accentColor || '#38BDF8';
  const eyebrowTint = blendWithWhite(accent, 0.70, 0.92);
  const subTint = blendWithWhite(accent, 0.84, 0.92);
  const eyebrowNum = String(titleObj.eyebrowNum || titleObj.id.replace(/\D+/g, '') || '00');
  const eyebrowLabel = String(titleObj.eyebrowLabel || 'TELEMETRY');
  const subText = String(titleObj.sub || '').trim();

  // Compute safe-margin anchor coordinates based on position or explicit safeCoordsPct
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

  // Estimate visual width from both headline and subtitle so scrim & rule fit cleanly
  const estHeadWidth = Math.max(460, Math.round(String(titleObj.text || '').length * 44));
  const estSubWidth = Math.round(subText.length * 16.5);
  const estLockupWidth = Math.max(estHeadWidth, estSubWidth);

  const scrimCx = Math.round(anchorX + estLockupWidth * 0.45);
  const scrimCy = anchorY + 8;
  const scrimRx = Math.round(Math.max(660, estLockupWidth * 0.56 + 400));
  const scrimRy = 395;

  const ruleWidth = Math.min(820, Math.max(390, Math.round(estLockupWidth * 0.80)));

  const styles = `
    .scrim {
      position: fixed;
      inset: 0;
      pointer-events: none;
      background: radial-gradient(
        ellipse ${scrimRx}px ${scrimRy}px at ${scrimCx}px ${scrimCy}px,
        rgba(2, 5, 14, 0.80) 0%,
        rgba(2, 5, 14, 0.66) 24%,
        rgba(2, 5, 14, 0.40) 48%,
        rgba(2, 5, 14, 0.16) 72%,
        rgba(2, 5, 14, 0.04) 88%,
        rgba(2, 5, 14, 0.0) 100%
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
        0 1px 4px rgba(2, 5, 14, 0.92),
        0 2px 14px rgba(2, 5, 14, 0.68);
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
      display: inline-flex;
      align-items: center;
      gap: 18px;
      font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
      font-size: 56px;
      font-weight: 700;
      line-height: 1.08;
      letter-spacing: 0.16em;
      color: #F8FAFC;
      white-space: nowrap;
      text-transform: uppercase;
      text-shadow:
        0 2px 6px rgba(2, 5, 14, 0.96),
        0 6px 26px rgba(2, 5, 14, 0.84),
        0 0 18px rgba(2, 5, 14, 0.74),
        0 0 28px ${rgba(accent, 0.22)};
    }

    .headline-dot {
      color: ${accent};
      font-size: 54px;
      line-height: 1;
      letter-spacing: 0;
      margin-left: -0.16em;
      text-shadow:
        0 0 12px ${rgba(accent, 0.85)},
        0 2px 8px rgba(2, 5, 14, 0.85);
    }

    .rule-row {
      margin-top: 11px;
      display: flex;
      align-items: center;
      position: relative;
      height: 14px;
    }

    .rule-pip {
      width: 7px;
      height: 7px;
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
      height: 22px;
      width: ${Math.round(ruleWidth * 1.15)}px;
      overflow: visible;
      display: block;
    }

    .subline {
      margin-top: 10px;
      padding-left: 2px;
      display: inline-flex;
      align-items: center;
      gap: 12px;
      font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
      font-size: 18px;
      font-weight: 600;
      line-height: 1.15;
      letter-spacing: 0.22em;
      color: ${subTint};
      white-space: nowrap;
      text-transform: uppercase;
      text-shadow:
        0 1px 5px rgba(2, 5, 14, 0.94),
        0 3px 16px rgba(2, 5, 14, 0.72),
        0 0 16px ${rgba(accent, 0.22)};
    }

    .sub-dot {
      color: ${accent};
      font-size: 22px;
      line-height: 1;
      letter-spacing: 0;
      margin-left: -0.16em;
      text-shadow: 0 0 10px ${rgba(accent, 0.85)};
    }
  `;

  const headlineHtml = renderSegmentedText(titleObj.text, 'headline-dot');
  const subHtml = subText
    ? `<div class="subline">${renderSegmentedText(subText, 'sub-dot')}</div>`
    : '';

  const body = `
    <div class="scrim"></div>
    <div class="lockup" id="measure-target">
      <div class="eyebrow">
        <span class="eyebrow-pip"></span>
        <span class="eyebrow-num">${escapeHtml(eyebrowNum)}</span>
        <span class="eyebrow-sep">//</span>
        <span class="eyebrow-label">${escapeHtml(eyebrowLabel)}</span>
      </div>
      <div class="headline">${headlineHtml}</div>
      <div class="rule-row">
        <span class="rule-pip"></span>
        <svg class="rule-svg" viewBox="0 0 ${Math.round(ruleWidth * 1.15)} 22" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="ruleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1" />
              <stop offset="10%" stop-color="${accent}" stop-opacity="1" />
              <stop offset="48%" stop-color="${accent}" stop-opacity="0.82" />
              <stop offset="78%" stop-color="${accent}" stop-opacity="0.22" />
              <stop offset="100%" stop-color="${accent}" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="traceGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#F8FAFC" stop-opacity="0.24" />
              <stop offset="68%" stop-color="#F8FAFC" stop-opacity="0.09" />
              <stop offset="100%" stop-color="#F8FAFC" stop-opacity="0" />
            </linearGradient>
            <filter id="ruleGlow" x="-4%" y="-250%" width="110%" height="600%">
              <feGaussianBlur stdDeviation="4.5" />
            </filter>
          </defs>
          <rect x="0" y="10.5" width="${Math.round(ruleWidth * 1.15)}" height="1" fill="url(#traceGrad)" />
          <rect x="0" y="9.5" width="${ruleWidth}" height="3" rx="1.5" fill="url(#ruleGrad)" filter="url(#ruleGlow)" opacity="0.72" />
          <rect x="0" y="10" width="${ruleWidth}" height="2" rx="1" fill="url(#ruleGrad)" />
        </svg>
      </div>
      ${subHtml}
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
  const cy = Math.round(HEIGHT * 0.33);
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
      padding-left: 0.16em;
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
          <rect x="240" y="${cy - 54}" width="1440" height="108" rx="44" fill="#3a3a3a" />
        </mask>
      </defs>

      <ellipse cx="960" cy="${cy}" rx="560" ry="120" fill="url(#coreGlow)" />

      <g mask="url(#ringCutoutMask)">
        <circle cx="960" cy="${cy - 4}" r="96" fill="none" stroke="url(#eclipseRingGrad)" stroke-width="1.35" />
        <circle cx="960" cy="${cy - 4}" r="112" fill="none" stroke="rgba(186, 230, 253, 0.16)" stroke-width="0.9" stroke-dasharray="4 9" />

        <g transform="rotate(-3.6 960 ${cy})">
          <ellipse cx="960" cy="${cy}" rx="545" ry="68" fill="none" stroke="url(#orbitEllipseGrad)" stroke-width="1.35" />
          <ellipse cx="960" cy="${cy}" rx="600" ry="78" fill="none" stroke="rgba(125, 211, 252, 0.10)" stroke-width="0.85" />
        </g>
      </g>

      <line x1="960" y1="${cy - 134}" x2="960" y2="${cy - 114}" stroke="rgba(253, 230, 138, 0.58)" stroke-width="1.2" />
      <polygon points="960,${cy - 104} 964,${cy - 100} 960,${cy - 96} 956,${cy - 100}" fill="#FDE68A" opacity="0.90" />

      <g transform="translate(${960 + 70}, ${cy - 70})">
        <circle cx="0" cy="0" r="24" fill="url(#flareGlow)" />
        <line x1="-22" y1="0" x2="22" y2="0" stroke="#FFFBEB" stroke-width="1.15" opacity="0.78" />
        <line x1="0" y1="-16" x2="0" y2="16" stroke="#FFFBEB" stroke-width="1.05" opacity="0.68" />
        <circle cx="0" cy="0" r="2.8" fill="#FFFFFF" />
      </g>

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
 * Reads endSlate.subtitle (EXPLORE · LEARN · DISCOVER), centered at y = 44% (475px)
 */
function buildT09SubtitleHtml(subtitleText) {
  const cy = Math.round(HEIGHT * 0.44);
  const segments = String(subtitleText || 'EXPLORE \u00B7 LEARN \u00B7 DISCOVER')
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
      width: 120px;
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
      gap: 24px;
      font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
      font-size: 25px;
      font-weight: 600;
      letter-spacing: 0.26em;
      padding-left: 0.26em;
      color: #CFE8FF;
      text-shadow:
        0 2px 8px rgba(2, 5, 14, 0.90),
        0 0 18px rgba(56, 189, 248, 0.24);
    }

    .dot {
      color: #FBBF24;
      font-size: 28px;
      line-height: 1;
      letter-spacing: 0;
      margin-left: -0.26em;
      text-shadow: 0 0 12px rgba(251, 191, 36, 0.85);
      transform: translateY(-1px);
    }
  `;

  const innerHtml = segments
    .map(seg => `<span>${escapeHtml(seg)}</span>`)
    .join('<span class="dot">&middot;</span>');

  const body = `
    <div class="subtitle-row" id="measure-target">
      <span class="hairline hairline-left"></span>
      <span class="wing-pip"></span>
      <div class="subtitle-text">${innerHtml}</div>
      <span class="wing-pip"></span>
      <span class="hairline hairline-right"></span>
    </div>
  `;
  return baseDoc(styles, body);
}

/**
 * T09 Layer 4: Irresistible glowing glassmorphic aerospace CTA pill
 * Reads endSlate.ctaPill dynamically (preserving exact 'iPAD' casing!).
 * Centered at y = 56% (605px).
 */
function buildT09CtaHtml(ctaText) {
  const cy = Math.round(HEIGHT * 0.56);
  const raw = String(ctaText || 'PLAY FREE NOW  |  BROWSER & iPAD');
  const pipeParts = raw.split(/\s*\|\s*/).map(s => s.trim()).filter(Boolean);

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
      gap: 20px;
      height: 68px;
      padding: 0 40px 0 22px;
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
      gap: 20px;
      font-family: 'Avenir Next', 'Inter', 'Helvetica Neue', sans-serif;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: #F8FAFC;
      text-shadow: 0 1px 6px rgba(2, 5, 14, 0.85);
    }

    .cta-primary {
      color: #FFFFFF;
    }

    .cta-secondary {
      color: #E2E8F0;
      font-weight: 600;
    }

    .cta-sep {
      width: 1.5px;
      height: 22px;
      background: linear-gradient(180deg, rgba(251, 191, 36, 0.2), #FBBF24 50%, rgba(251, 191, 36, 0.2));
      box-shadow: 0 0 10px rgba(251, 191, 36, 0.65);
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
            <path d="M3.2 1.8 L14.0 8.0 L3.2 14.2 Z" fill="#040A18" />
          </svg>
        </span>
        <div class="cta-copy">${copyInner}</div>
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
  const cy = Math.round(HEIGHT * 0.66);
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
 * Shows T01..T06 Super-Titles, T09 Combined End Slate over Earth horizon,
 * T09 Typography-Only proof on pure dark void, and V2 Spec Summary card.
 */
function buildPreviewSheetHtml(tiles, summarySpec) {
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
      color: rgba(226, 232, 240, 0.88);
      background: rgba(3, 6, 14, 0.76);
      border: 1px solid rgba(148, 163, 184, 0.28);
      border-radius: 4px;
      padding: 2px 7px;
    }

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

    .spec-card {
      position: relative;
      z-index: 6;
      padding: 28px 34px;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 10px;
      font-family: 'SF Mono', Menlo, monospace;
      color: #CBD5E1;
    }

    .spec-title {
      font-family: 'Avenir Next', 'Inter', sans-serif;
      font-size: 19px;
      font-weight: 700;
      letter-spacing: 0.16em;
      color: #F8FAFC;
      text-transform: uppercase;
      margin-bottom: 4px;
    }

    .spec-line {
      font-size: 12px;
      line-height: 1.5;
      color: #94A3B8;
    }

    .spec-line strong {
      color: #38BDF8;
      font-weight: 600;
    }
  `;

  const sceneBackdrops = [
    'radial-gradient(ellipse 90% 80% at 68% 74%, #0f446b 0%, #0a1b36 46%, #030712 100%)', // T01 Bridge over Earth
    'radial-gradient(ellipse 85% 75% at 72% 76%, #7d5324 0%, #2a1a0d 44%, #040712 100%)', // T02 Jupiter / Saturn voyage
    'radial-gradient(ellipse 80% 70% at 62% 55%, #0c3b5e 0%, #091326 52%, #03060e 100%)', // T03 J2000 Real Astronomy
    'radial-gradient(ellipse 75% 70% at 56% 42%, #312357 0%, #0d1326 54%, #03060e 100%)', // T04 3D Scale Lab
    'linear-gradient(168deg, #4f281d 0%, #9a4a2a 44%, #a85631 74%, #3c1c16 100%)',       // T05 Mars Rover/Glider
    'radial-gradient(ellipse 82% 72% at 62% 58%, #163d66 0%, #0a1630 52%, #03050d 100%)', // T06 Beyond Oort Cloud
    'radial-gradient(ellipse 90% 70% at 50% 88%, #122c54 0%, #071226 48%, #02050d 100%)', // T09 Combined End Slate
    'radial-gradient(ellipse 85% 75% at 50% 50%, #081226 0%, #03060e 70%, #010308 100%)'  // T09 Typography Isolation
  ];

  const cellsHtml = tiles.map((tile, idx) => {
    const imgs = tile.layers
      .map(src => `<img class="overlay-img" src="${src}" alt="${escapeHtml(tile.tag)}" />`)
      .join('\n');
    const horizon = tile.showHorizon ? '<div class="eclipse-horizon"></div>' : '';
    const bg = sceneBackdrops[idx] || sceneBackdrops[0];
    return `
      <div class="cell">
        <div class="bg-space" style="background: ${bg};"></div>
        <div class="stars"></div>
        ${horizon}
        <div class="safe-guide"></div>
        ${tile.isEndSlate ? '' : '<div class="yt-avoid"></div>'}
        ${imgs}
        <div class="cell-tag">${escapeHtml(tile.tag)}</div>
      </div>
    `;
  });

  // 9th cell: Clean V2 typography & margin verification spec card
  cellsHtml.push(`
    <div class="cell">
      <div class="bg-space" style="background: radial-gradient(ellipse 90% 80% at 25% 25%, #0b1c36 0%, #03060e 75%);"></div>
      <div class="spec-card">
        <div class="spec-title">Solar System Odyssey v${escapeHtml(summarySpec.version)}</div>
        <div class="spec-line"><strong>EDITION:</strong> ${escapeHtml(summarySpec.durationSec)}s | ${escapeHtml(summarySpec.bars)} Bars @ ${escapeHtml(summarySpec.bpm)} BPM</div>
        <div class="spec-line"><strong>SUPER-TITLES:</strong> ${escapeHtml(summarySpec.superCount)} RGBA PNGs (T01..T06)</div>
        <div class="spec-line"><strong>END SLATE:</strong> 5 Staged Layers (T09 Vignette/Headline/Sub/CTA/URL)</div>
        <div class="spec-line"><strong>MARGINS:</strong> Strict 10% Broadcast Safe (192..1728 x 108..972)</div>
        <div class="spec-line"><strong>STATUS:</strong> ALL ${escapeHtml(summarySpec.totalAssets)} OVERLAYS VERIFIED PASS</div>
      </div>
      <div class="cell-tag">SPEC · V2 CINEMA</div>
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

  // Clean up any stale super-title PNGs no longer present in storyboard.json (e.g. old T07.png, T08.png)
  const activeSuperIds = new Set(superTitles.map(t => t.id));
  for (const name of fs.readdirSync(OUT_DIR)) {
    const m = /^T(\d{2})\.png$/.exec(name);
    if (m && !activeSuperIds.has(`T${m[1]}`)) {
      fs.unlinkSync(path.join(OUT_DIR, name));
      console.log(`  [CLEAN] Removed stale ${name}`);
    }
  }

  console.log(`Launching headless Chromium CDP for 1920x1080 transparent RGBA title rendering (${superTitles.length} super-titles + 5-layer End Slate)...`);
  const session = await launchCdpSession();

  try {
    // 1. Render Super-Titles (T01..T06)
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
        html: buildT09SubtitleHtml(endSlate.subtitle || 'EXPLORE \u00B7 LEARN \u00B7 DISCOVER'),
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
      tag: `${t.id} · ${t.shotId} · ${t.accentHex || t.accentColor || '#38BDF8'}`,
      isEndSlate: false,
      showHorizon: false,
      layers: [toDataUri(path.join(OUT_DIR, `${t.id}.png`))]
    }));
    tiles.push({
      tag: `T09 · ${endSlate.shotId || 'S27'} · COMBINED END SLATE`,
      isEndSlate: true,
      showHorizon: true,
      layers: t09Layers.map(l => toDataUri(l.file))
    });
    tiles.push({
      tag: 'T09 · TYPOGRAPHY LAYERS PROOF',
      isEndSlate: true,
      showHorizon: false,
      layers: t09Layers.slice(1).map(l => toDataUri(l.file))
    });

    const previewPath = path.join(OUT_DIR, 'titles_preview_sheet.png');
    await session.renderHtmlToPng(
      buildPreviewSheetHtml(tiles, {
        version: storyboard.version || '12.2',
        durationSec: storyboard.totalDurationSec || 165,
        bars: storyboard.totalBars || 77,
        bpm: storyboard.bpm || 112,
        superCount: superTitles.length,
        totalAssets: superTitles.length + t09Layers.length
      }),
      previewPath,
      { transparent: false }
    );
    console.log(`  [OK] titles_preview_sheet.png (1920x1080 3x3 visual proof)`);
  } finally {
    await session.close();
  }

  console.log(`\nAll ${superTitles.length + 6} motion-graphics PNG assets rendered successfully to trailer/titles/.`);
}

main().catch(err => {
  console.error('[render_titles] FATAL:', err);
  process.exit(1);
});
