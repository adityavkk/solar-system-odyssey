'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function whichBin(name) {
  try {
    const out = execFileSync('which', [name], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    if (out && fs.existsSync(out)) return out;
  } catch {}
  return null;
}

function resolveBin(envKey, cmdName, extraCandidates = []) {
  if (process.env[envKey] && fs.existsSync(process.env[envKey])) return process.env[envKey];
  const fromPath = whichBin(cmdName);
  if (fromPath) return fromPath;
  for (const c of extraCandidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return cmdName;
}

const CHROME = resolveBin('CHROME_BIN', 'google-chrome', [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  whichBin('chromium'),
  whichBin('chromium-browser')
]);

const FFMPEG = resolveBin('FFMPEG_BIN', 'ffmpeg');
const FFPROBE = resolveBin('FFPROBE_BIN', 'ffprobe');
const MAGICK = resolveBin('MAGICK_BIN', 'magick', [whichBin('convert')]);

module.exports = { CHROME, FFMPEG, FFPROBE, MAGICK };
