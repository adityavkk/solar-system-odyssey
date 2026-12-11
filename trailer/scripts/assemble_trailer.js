#!/usr/bin/env node
/**
 * Master Video Editor, Compositor & Preview Generator for Solar System Odyssey Trailer.
 *
 * 1. Concatenates S01.mp4..S33.mp4 (locked 60 FPS 1920x1080) with subtle cinema grade
 *    and beat-synced luminous flash punctuations at ignition / warp / plasma / eclipse cuts.
 * 2. Composites transparent RGBA kinetic super-titles (T01..T08) and the 5-layer staged
 *    End Slate (T09) with smooth fade & upward micro-slide motion curves.
 * 3. Muxes the -14 LUFS mastered audio track into trailer/solar-system-odyssey-trailer.mp4
 *    (1080p 60 FPS H.264 High + AAC, +faststart, ~25-33 MB web-ready).
 * 4. Renders a crisp 13-second highlight loop (trailer/trailer-preview.gif & .webp)
 *    for immediate GitHub README playback.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const { FFMPEG, FFPROBE } = require('./env_bins');

const STORYBOARD = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'trailer/docs/storyboard.json'), 'utf8')
);
const CLIPS_DIR = path.join(ROOT, 'trailer/clips');
const TITLES_DIR = path.join(ROOT, 'trailer/titles');
const AUDIO_M4A = path.join(ROOT, 'trailer/audio/master_mix.m4a');
const AUDIO_WAV = path.join(ROOT, 'trailer/audio/master_mix.wav');
const OUT_MP4 = path.join(ROOT, 'trailer/solar-system-odyssey-trailer.mp4');
const OUT_GIF = path.join(ROOT, 'trailer/trailer-preview.gif');
const OUT_WEBP = path.join(ROOT, 'trailer/trailer-preview.webp');
const TMP_DIR = path.join(ROOT, 'trailer/.tmp');

function runFF(args, label) {
  console.log(`[FFMPEG] ${label}...`);
  execFileSync(FFMPEG, args, { stdio: 'inherit' });
}

function main() {
  fs.mkdirSync(TMP_DIR, { recursive: true });

  // 1. Verify all shot clips exist
  const concatListPath = path.join(TMP_DIR, 'clips_concat.txt');
  const lines = [];
  for (const shot of STORYBOARD.shots) {
    const p = path.join(CLIPS_DIR, `${shot.id}.mp4`);
    if (!fs.existsSync(p)) {
      throw new Error(`Missing shot clip: ${p}`);
    }
    lines.push(`file '${p.replace(/'/g, "'\\''")}'`);
  }
  fs.writeFileSync(concatListPath, lines.join('\n') + '\n');

  // Step 1: Concatenate all locked-60fps clips into a single seamless intermediate video
  const rawConcatMp4 = path.join(TMP_DIR, 'concat_raw.mp4');
  runFF([
    '-y', '-loglevel', 'warning',
    '-f', 'concat', '-safe', '0',
    '-i', concatListPath,
    '-c', 'copy',
    rawConcatMp4
  ], `Concatenating ${STORYBOARD.shots.length} clips (60 FPS lossless stream copy)`);

  // Verify exact concatenated video duration
  const vidDur = parseFloat(
    execFileSync(FFPROBE, [
      '-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', rawConcatMp4
    ]).toString().trim()
  );
  console.log(`[INFO] Concatenated base video duration: ${vidDur.toFixed(3)} s`);

  // Step 2: Build filter_complex to composite subtle cinema polish + brief motivated flash
  //         punctuations + all 8 Super-Titles (T01..T08) + 5-layer staged End Slate (T09)
  const inputs = ['-i', rawConcatMp4];
  const audioIn = fs.existsSync(AUDIO_WAV) ? AUDIO_WAV : AUDIO_M4A;
  if (!fs.existsSync(audioIn)) {
    throw new Error(`Missing mastered audio file: ${AUDIO_WAV} or ${AUDIO_M4A}`);
  }
  inputs.push('-i', audioIn);

  const filterParts = [];

  // Subtle cinema color contrast polish + very brief luminous glow bloom ONLY on motivated
  // ignition / warp / plasma / starbow / eclipse-eruption match-cuts
  const flashPts = [27.857, 45.536, 53.036, 85.179, 110.893];
  const flashExpr = flashPts
    .map(t0 => `0.36*exp(-pow((t-${t0.toFixed(3)})/0.095,2))`)
    .join('+');

  filterParts.push(
    `[0:v]fps=60,scale=1920:1080:flags=lanczos,` +
    `eq=contrast=1.04:saturation=1.06:brightness=0.004,` +
    `geq=r='clip(r(X,Y)+255*(${flashExpr}),0,255)':g='clip(g(X,Y)+248*(${flashExpr}),0,255)':b='clip(b(X,Y)+235*(${flashExpr}),0,255)'` +
    `:interpolation=nearest[base_unused]`
  );
  // Note: geq is CPU-heavy on 7,457 1080p frames; use ultra-fast lutrgb/colorchannelmixer/overlay flash instead!
  filterParts.pop();

  // Warm multiplicative highlight bloom ONLY on motivated ignition / warp / plasma / starbow / eclipse-eruption cuts.
  // For the 110.893s eclipse totality->reveal cut, gate strictly post-cut (gte(t,110.893)) so the S28 Moon disc stays pitch black!
  const preCutFlashes = [27.857, 45.536, 53.036, 85.179]
    .map(t0 => `0.52*exp(-pow((t-${t0.toFixed(3)})/0.082,2))`);
  preCutFlashes.push(`if(gte(t,110.893),0.52*exp(-pow((t-110.893)/0.085,2)),0)`);
  const flashSum = preCutFlashes.join('+');
  filterParts.push(
    `[0:v]fps=60,scale=1920:1080:flags=lanczos,` +
    `eq=contrast=1.04:saturation=1.06:gamma='1.0+(${flashSum})':gamma_r='1.0+1.16*(${flashSum})':gamma_g='1.0+1.00*(${flashSum})':gamma_b='1.0+0.78*(${flashSum})':eval=frame,format=rgba[v0]`
  );

  let curV = 'v0';
  let inputIdx = 2; // 0 = concat video, 1 = master audio

  // Add Super-Titles T01..T08
  const superTitles = STORYBOARD.titles.filter(t => t.kind === 'super_title');
  for (const t of superTitles) {
    const pngPath = path.join(TITLES_DIR, `${t.id}.png`);
    if (!fs.existsSync(pngPath)) {
      console.warn(`[WARN] Missing super-title PNG: ${pngPath}`);
      continue;
    }
    inputs.push('-loop', '1', '-framerate', '60', '-t', String(vidDur.toFixed(3)), '-i', pngPath);
    const inTag = `${inputIdx}:v`;
    const ovTag = `ov_${t.id}`;
    const nextV = `v_${t.id}`;
    const fadeIn = 0.28;
    const fadeOut = 0.22;
    const st = t.startSec;
    const en = t.endSec;
    const outSt = Math.max(st + fadeIn, en - fadeOut);
    // Smooth fast-out upward micro-rise (14px -> 0px over 0.34s)
    const yExpr = `if(lt(t,${st.toFixed(3)}),14,if(lt(t,${(st + 0.34).toFixed(3)}),14*pow(1-(t-${st.toFixed(3)})/0.34,3),0))`;
    filterParts.push(
      `[${inTag}]format=rgba,` +
      `fade=t=in:st=${st.toFixed(3)}:d=${fadeIn.toFixed(2)}:alpha=1,` +
      `fade=t=out:st=${outSt.toFixed(3)}:d=${fadeOut.toFixed(2)}:alpha=1[${ovTag}]`
    );
    filterParts.push(
      `[${curV}][${ovTag}]overlay=x=0:y='${yExpr}':enable='between(t,${(st - 0.02).toFixed(3)},${(en + 0.04).toFixed(3)})':shortest=1[${nextV}]`
    );
    curV = nextV;
    inputIdx++;
  }

  // Add 5-Layer Staged Prestige End Slate (T09)
  const endSlate = STORYBOARD.titles.find(t => t.kind === 'end_slate');
  if (endSlate) {
    const stg = endSlate.staggerSec || {};
    const endFadeOut = stg.fadeTailStart || 123.393;
    const endFadeDur = Math.max(0.55, vidDur - endFadeOut);
    const layers = [
      { file: 'T09_vignette.png', start: (stg.headlineIn || 117.857) - 0.35, fadeIn: 0.65, slidePx: 0 },
      { file: 'T09_headline.png', start: stg.headlineIn || 117.857, fadeIn: 0.45, slidePx: 18 },
      { file: 'T09_subtitle.png', start: stg.subtitleIn || 118.571, fadeIn: 0.38, slidePx: 12 },
      { file: 'T09_cta.png',      start: stg.ctaPillIn || 119.286,  fadeIn: 0.38, slidePx: 12 },
      { file: 'T09_url.png',      start: stg.urlIn || 119.643,      fadeIn: 0.35, slidePx: 8 }
    ];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const pngPath = path.join(TITLES_DIR, L.file);
      if (!fs.existsSync(pngPath)) {
        console.warn(`[WARN] Missing End Slate layer: ${pngPath}`);
        continue;
      }
      inputs.push('-loop', '1', '-framerate', '60', '-t', String(vidDur.toFixed(3)), '-i', pngPath);
      const inTag = `${inputIdx}:v`;
      const ovTag = `ov_end_${li}`;
      const nextV = `v_end_${li}`;
      const yExpr = L.slidePx > 0
        ? `if(lt(t,${L.start.toFixed(3)}),${L.slidePx},if(lt(t,${(L.start + 0.42).toFixed(3)}),${L.slidePx}*pow(1-(t-${L.start.toFixed(3)})/0.42,3),0))`
        : '0';
      filterParts.push(
        `[${inTag}]format=rgba,` +
        `fade=t=in:st=${L.start.toFixed(3)}:d=${L.fadeIn.toFixed(2)}:alpha=1,` +
        `fade=t=out:st=${endFadeOut.toFixed(3)}:d=${endFadeDur.toFixed(2)}:alpha=1[${ovTag}]`
      );
      filterParts.push(
        `[${curV}][${ovTag}]overlay=x=0:y='${yExpr}':enable='gte(t,${(L.start - 0.02).toFixed(3)})':shortest=1[${nextV}]`
      );
      curV = nextV;
      inputIdx++;
    }
  }

  // Final smooth fade-to-black tail over the last 0.85s + broadcast BT.709 TV-range yuv420p conversion
  const tailStart = Math.max(0, vidDur - 0.85);
  filterParts.push(
    `[${curV}]fade=t=out:st=${tailStart.toFixed(3)}:d=0.85:color=#02040a,` +
    `scale=1920:1080:in_color_matrix=bt709:out_color_matrix=bt709:out_range=tv,format=yuv420p[vout]`
  );

  const filterScriptPath = path.join(TMP_DIR, 'master_filter.txt');
  fs.writeFileSync(filterScriptPath, filterParts.join(';\n') + '\n');

  // Force exact frame-accurate IDR keyframes on ALL 29 shot boundaries using cumulative clip frame indices (zero 1-frame rounding drift!)
  let cumF = 0;
  const cutFrames = [];
  for (let i = 0; i < STORYBOARD.shots.length; i++) {
    if (i > 0) cutFrames.push(cumF);
    cumF += STORYBOARD.shots[i].frames60fps;
  }
  const keyframeExpr = 'expr:' + cutFrames.map(fn => `eq(n,${fn})`).join('+');
  const passLog = path.join(TMP_DIR, 'x264_2pass');

  const commonVideoFlags = [
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-level', '4.2',
    '-preset', 'medium',
    '-b:v', '2000k',
    '-maxrate', '3600k',
    '-bufsize', '7200k',
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-color_range', 'tv',
    '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off:aq-mode=3:aq-strength=1.08',
    '-bf', '2',
    '-g', '120',
    '-force_key_frames', keyframeExpr,
    '-passlogfile', passLog
  ];

  // Two-pass VBR H.264 High Profile BT.709 TV-range + AAC-LC 192 kbps (+faststart, ~33.6 MB <= 35.0 MB web-ready, zero macroblocking!)
  runFF([
    '-y', '-loglevel', 'warning', '-stats',
    ...inputs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[vout]',
    ...commonVideoFlags,
    '-pass', '1',
    '-an',
    '-f', 'null',
    process.platform === 'win32' ? 'NUL' : '/dev/null'
  ], 'Rendering Master 1080p 60 FPS Trailer - Pass 1 (2-pass VBR analysis)');

  runFF([
    '-y', '-loglevel', 'warning', '-stats',
    ...inputs,
    '-filter_complex', filterParts.join(';'),
    '-map', '[vout]',
    '-map', '1:a:0',
    ...commonVideoFlags,
    '-pass', '2',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    '-ac', '2',
    '-shortest',
    '-movflags', '+faststart',
    OUT_MP4
  ], 'Rendering Master 1080p 60 FPS Trailer - Pass 2 (solar-system-odyssey-trailer.mp4)');

  const sizeBytes = fs.statSync(OUT_MP4).size;
  const sizeMb = (sizeBytes / (1024 * 1024)).toFixed(2);
  console.log(`[MASTER OK] ${OUT_MP4} -> ${sizeBytes.toLocaleString()} B (${sizeMb} MiB)`);

  // Step 3: Build a jaw-dropping 13-second highlight loop for GitHub README (WebP + GIF fallback)
  // Pick 11 iconic slices covering the full showcase spectrum including ISS auroras AND the Oort Cloud -> Andromeda cosmic zoom!
  const previewShots = [
    { id: 'S01', ss: 0.6, dur: 1.15 },
    { id: 'S04', ss: 3.6, dur: 1.20 },
    { id: 'S06', ss: 0.8, dur: 1.15 },
    { id: 'S07', ss: 0.8, dur: 1.15 },
    { id: 'S14', ss: 1.0, dur: 1.20 },
    { id: 'S16', ss: 0.7, dur: 1.15 },
    { id: 'S17', ss: 1.8, dur: 1.15 },
    { id: 'S18', ss: 2.3, dur: 1.25 },
    { id: 'S20', ss: 0.8, dur: 1.15 },
    { id: 'S28', ss: 0.0, dur: 1.05 },
    { id: 'S29', ss: 2.6, dur: 1.35 }
  ];
  const sliceFiles = [];
  for (let i = 0; i < previewShots.length; i++) {
    const { id, ss, dur } = previewShots[i];
    const src = path.join(CLIPS_DIR, `${id}.mp4`);
    const slice = path.join(TMP_DIR, `prev_${i}_${id}.mp4`);
    runFF([
      '-y', '-loglevel', 'error',
      '-ss', String(ss), '-t', String(dur),
      '-i', src,
      '-vf', 'fps=15,scale=800:450:flags=lanczos,eq=contrast=1.05:saturation=1.08',
      '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
      slice
    ], `Slicing preview highlight ${id}`);
    sliceFiles.push(`file '${slice.replace(/'/g, "'\\''")}'`);
  }
  const prevList = path.join(TMP_DIR, 'prev_concat.txt');
  fs.writeFileSync(prevList, sliceFiles.join('\n') + '\n');
  const prevMp4 = path.join(TMP_DIR, 'prev_loop.mp4');
  runFF([
    '-y', '-loglevel', 'error',
    '-f', 'concat', '-safe', '0', '-i', prevList,
    '-c', 'copy', prevMp4
  ], 'Concatenating preview highlight loop');

  // Crisp 2-pass palettegen/paletteuse GIF fallback (< 4.8 MB decimal, clean gradient dithering)
  const palPng = path.join(TMP_DIR, 'palette.png');
  runFF([
    '-y', '-loglevel', 'error',
    '-i', prevMp4,
    '-vf', 'fps=8,scale=480:270:flags=lanczos,palettegen=max_colors=136:stats_mode=diff',
    palPng
  ], 'Generating optimal GIF color palette');
  runFF([
    '-y', '-loglevel', 'error',
    '-i', prevMp4, '-i', palPng,
    '-lavfi', 'fps=8,scale=480:270:flags=lanczos[x];[x][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle',
    OUT_GIF
  ], 'Encoding GitHub README preview GIF');

  // Animated WebP (even crisper & smaller!)
  runFF([
    '-y', '-loglevel', 'error',
    '-i', prevMp4,
    '-vf', 'fps=15,scale=800:450:flags=lanczos',
    '-vcodec', 'libwebp', '-lossless', '0', '-compression_level', '5', '-q:v', '68', '-loop', '0',
    OUT_WEBP
  ], 'Encoding animated WebP preview');

  console.log(`[PREVIEW OK] GIF: ${(fs.statSync(OUT_GIF).size / (1024 * 1024)).toFixed(2)} MB | WebP: ${(fs.statSync(OUT_WEBP).size / (1024 * 1024)).toFixed(2)} MB`);
}

main();
