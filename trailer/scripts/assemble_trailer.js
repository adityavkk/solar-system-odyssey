#!/usr/bin/env node
/**
 * Master Video Editor, Continuous Xfade Compositor & Preview Generator
 * for Odyssey (v13.1) Official Cinema Trailer (V3, 150.000 s, 1080p60).
 *
 * 1. Chains all 25 locked-60fps takes (S01..S25) through silky FFmpeg xfade transitions
 *    (optical fade, fadeblack, symmetric warp bell) with exact overlapping handles and an
 *    exact frame-locked hard beat cut at the 136.067 s Silence Drop -> Eclipse climax bloom.
 * 2. Applies a cohesive filmic color grade, subtle cinema vignette, frame-exact post-cut
 *    golden eclipse bloom, 5 Odyssey chapter super-titles (T01..T05), and the 5-layer
 *    staged End Slate (T09).
 * 3. Encodes the mastered -14 LUFS broadcast audio track via 2-pass VBR H.264 High L4.2
 *    BT.709 TV-range (+faststart) with exact transition-aligned IDR keyframes.
 * 4. Builds crisp 13-second highlight previews (trailer-preview.webp & .gif) showcasing
 *    all 4 acts including volumetric auroras, Saturn V, Ceres, Triton, 3D Science & Eclipse.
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

  const shots = STORYBOARD.shots;
  const audioIn = fs.existsSync(AUDIO_WAV) ? AUDIO_WAV : AUDIO_M4A;
  if (!fs.existsSync(audioIn)) {
    throw new Error(`Missing mastered audio file: ${AUDIO_WAV} or ${AUDIO_M4A}`);
  }

  // 1. Verify all shot clips exist
  const inputs = [];
  for (const shot of shots) {
    const p = path.join(CLIPS_DIR, `${shot.id}.mp4`);
    if (!fs.existsSync(p)) {
      throw new Error(`Missing shot clip: ${p}`);
    }
    inputs.push('-i', p);
  }

  const totalDur = Number(STORYBOARD.totalDurationSec || 150.0);
  const totalFrames = Number(STORYBOARD.totalFrames || Math.round(totalDur * 60));

  // 2. Build continuous xfade transition filter graph across all storyboard clips
  const filterParts = [];
  for (let i = 0; i < shots.length; i++) {
    filterParts.push(
      `[${i}:v]fps=60,scale=1920:1080:flags=lanczos,settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[c${i}]`
    );
  }

  let accTag = 'c0';
  let accNetFrames = shots[0].netFrames60fps;
  const keyframeIndices = [];
  const warpPulseMids = [];
  let climaxCutFrame = null;

  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1];
    const nextTag = `x${i}`;
    const cutFrame = accNetFrames;
    keyframeIndices.push(cutFrame);

    if (prev.xfadeOutFrames && prev.xfadeOutFrames > 0 && prev.xfadeOutType && prev.xfadeOutType !== 'cut' && prev.xfadeOutType !== 'none') {
      const offsetSec = (cutFrame / 60).toFixed(6);
      const durSec = (prev.xfadeOutFrames / 60).toFixed(6);
      // Use silky linear optical cross-dissolve ('fade') for both 'dissolve' and 'fadewhite'
      // (pairing 'fadewhite' with a perfectly symmetric Gaussian warp-bloom bell centered on the midpoint!).
      const ffTrans = (prev.xfadeOutType === 'dissolve' || prev.xfadeOutType === 'fadewhite') ? 'fade' : prev.xfadeOutType;
      if (prev.xfadeOutType === 'fadewhite') {
        warpPulseMids.push((cutFrame + prev.xfadeOutFrames * 0.5) / 60);
      }
      filterParts.push(
        `[${accTag}][c${i}]xfade=transition=${ffTrans}:duration=${durSec}:offset=${offsetSec},settb=1/60[${nextTag}]`
      );
    } else {
      // Exact frame-locked hard beat cut (used exclusively for Silence Drop -> Total Solar Eclipse Climax!)
      climaxCutFrame = cutFrame;
      filterParts.push(
        `[${accTag}][c${i}]concat=n=2:v=1:a=0,fps=60,settb=1/60[${nextTag}]`
      );
    }
    accTag = nextTag;
    accNetFrames += shots[i].netFrames60fps;
  }

  // Exact frame-locked Silence Drop -> Hero Eclipse Climax beat timestamp (frame 8164 -> 136.0667 s)
  const silenceWin = STORYBOARD.audioMaster?.silenceDropWindowSec || [135.0, 136.0667];
  const climaxBeat = climaxCutFrame !== null ? (climaxCutFrame / 60) : Number(silenceWin[1] || 136.0667);
  const climaxGate = climaxBeat - 0.002;

  // Cohesive filmic grade + subtle theatrical vignette + frame-exact highlight-anchored golden eclipse bloom
  // + symmetric Gaussian optical warp-flash bells at S19->S20 and S20->S21 midpoints!
  // Keeps gamma near 1.0 so deep-space 8-bit shadows remain velvet-black with zero nebula banding on frame 8164.
  const bloomExpr = `if(gte(t,${climaxGate.toFixed(4)}),0.24*exp(-pow((t-${climaxBeat.toFixed(4)})/0.095,2)),0)`;
  const warpBellExpr = warpPulseMids.length
    ? warpPulseMids.map(m => `0.58*exp(-pow((t-${m.toFixed(3)})/0.185,2))`).join('+')
    : '0';
  filterParts.push(
    `[${accTag}]trim=start_frame=0:end_frame=${totalFrames},setpts=PTS-STARTPTS,` +
    `eq=contrast='1.05+0.42*(${bloomExpr})+0.18*(${warpBellExpr})':` +
    `saturation='1.07+0.25*(${bloomExpr})':` +
    `brightness='0.05*(${bloomExpr})+0.34*(${warpBellExpr})':` +
    `gamma='1.0+0.12*(${bloomExpr})+0.18*(${warpBellExpr})':` +
    `gamma_r='1.0+0.24*(${bloomExpr})+0.18*(${warpBellExpr})':` +
    `gamma_g='1.0+0.15*(${bloomExpr})+0.20*(${warpBellExpr})':` +
    `gamma_b='1.0+0.04*(${bloomExpr})+0.28*(${warpBellExpr})':eval=frame,` +
    `vignette=angle=PI/5.2:mode=forward,format=rgba[vbase]`
  );

  let curV = 'vbase';
  let inputIdx = shots.length;

  // 3. Composite prestige super-titles (T01..T06) with silky upward rise & soft alpha fades
  const superTitles = STORYBOARD.titles.filter(t => t.kind === 'super_title');
  for (const t of superTitles) {
    const pngPath = path.join(TITLES_DIR, `${t.id}.png`);
    if (!fs.existsSync(pngPath)) {
      console.warn(`[WARN] Missing super-title PNG: ${pngPath}`);
      continue;
    }
    inputs.push('-loop', '1', '-framerate', '60', '-t', totalDur.toFixed(3), '-i', pngPath);
    const inTag = `${inputIdx}:v`;
    const ovTag = `ov_${t.id}`;
    const nextV = `v_${t.id}`;
    const fadeIn = 0.36;
    const fadeOut = 0.30;
    const st = t.startSec;
    const en = t.endSec;
    const outSt = Math.max(st + fadeIn, en - fadeOut);
    const yExpr = `if(lt(t,${st.toFixed(3)}),16,if(lt(t,${(st + 0.42).toFixed(3)}),16*pow(1-(t-${st.toFixed(3)})/0.42,3),0))`;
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

  // 4. Composite 5-Layer Staged Prestige End Slate (T09)
  const endSlate = STORYBOARD.titles.find(t => t.kind === 'end_slate');
  if (endSlate) {
    const stg = endSlate.staggerSec || {};
    const endFadeOut = stg.fadeTailStart || (totalDur - 1.0);
    const endFadeDur = Math.max(0.65, totalDur - endFadeOut);
    const layers = [
      { file: 'T09_vignette.png', start: (stg.headlineIn || 143.6) - 0.40, fadeIn: 0.70, slidePx: 0 },
      { file: 'T09_headline.png', start: stg.headlineIn || 143.6, fadeIn: 0.48, slidePx: 18 },
      { file: 'T09_subtitle.png', start: stg.subtitleIn || 144.3, fadeIn: 0.40, slidePx: 12 },
      { file: 'T09_cta.png',      start: stg.ctaPillIn || 145.0,  fadeIn: 0.40, slidePx: 12 },
      { file: 'T09_url.png',      start: stg.urlIn || 145.35,     fadeIn: 0.36, slidePx: 8 }
    ];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      const pngPath = path.join(TITLES_DIR, L.file);
      if (!fs.existsSync(pngPath)) {
        console.warn(`[WARN] Missing End Slate layer: ${pngPath}`);
        continue;
      }
      inputs.push('-loop', '1', '-framerate', '60', '-t', totalDur.toFixed(3), '-i', pngPath);
      const inTag = `${inputIdx}:v`;
      const ovTag = `ov_end_${li}`;
      const nextV = `v_end_${li}`;
      const yExpr = L.slidePx > 0
        ? `if(lt(t,${L.start.toFixed(3)}),${L.slidePx},if(lt(t,${(L.start + 0.45).toFixed(3)}),${L.slidePx}*pow(1-(t-${L.start.toFixed(3)})/0.45,3),0))`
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

  // Smooth fade-to-black tail over the final 0.90s + broadcast BT.709 TV-range yuv420p output
  const tailStart = Math.max(0, totalDur - 0.90);
  filterParts.push(
    `[${curV}]fade=t=out:st=${tailStart.toFixed(3)}:d=0.90:color=#02040a,` +
    `scale=1920:1080:in_color_matrix=bt709:out_color_matrix=bt709:out_range=tv,format=yuv420p[vout]`
  );

  const filterGraph = filterParts.join(';\n');
  const filterScriptPath = path.join(TMP_DIR, 'master_filter_v2.txt');
  fs.writeFileSync(filterScriptPath, filterGraph + '\n');

  // Step 1: Render the full continuous xfade + grade + titles composite ONCE into a visually lossless mezzanine
  const compMp4 = path.join(TMP_DIR, 'master_composited.mp4');
  runFF([
    '-y', '-loglevel', 'warning', '-stats',
    ...inputs,
    '-filter_complex', filterGraph,
    '-map', '[vout]',
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '13',
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-color_range', 'tv',
    compMp4
  ], `Step 1: Compositing ${shots.length}-clip continuous xfade cinema mezzanine`);

  const compDur = parseFloat(
    execFileSync(FFPROBE, [
      '-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', compMp4
    ]).toString().trim()
  );
  console.log(`[INFO] Composited continuous cinema duration: ${compDur.toFixed(3)} s`);

  // Step 2: 2-pass VBR H.264 High L4.2 BT.709 TV-range master with exact transition-aligned IDR keyframes
  const keyframeExpr = 'expr:' + keyframeIndices.map(fn => `eq(n,${fn})`).join('+');
  const passLog = path.join(TMP_DIR, 'x264_2pass_v2');

  const commonVideoFlags = [
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-level', '4.2',
    '-preset', 'medium',
    '-b:v', '3600k',
    '-maxrate', '6800k',
    '-bufsize', '13600k',
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-color_range', 'tv',
    '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off:aq-mode=3:aq-strength=1.08:deblock=-1,-1',
    '-bf', '2',
    '-g', '120',
    '-force_key_frames', keyframeExpr,
    '-passlogfile', passLog
  ];

  runFF([
    '-y', '-loglevel', 'warning', '-stats',
    '-i', compMp4,
    ...commonVideoFlags,
    '-pass', '1',
    '-an',
    '-f', 'null',
    process.platform === 'win32' ? 'NUL' : '/dev/null'
  ], 'Step 2a: 2-Pass VBR Analysis (Pass 1)');

  runFF([
    '-y', '-loglevel', 'warning', '-stats',
    '-i', compMp4,
    '-i', audioIn,
    '-map', '0:v:0',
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
  ], 'Step 2b: Final 1080p60 Master Encode (solar-system-odyssey-trailer.mp4)');

  const sizeBytes = fs.statSync(OUT_MP4).size;
  console.log(`[MASTER OK] ${OUT_MP4} -> ${sizeBytes.toLocaleString()} B (${(sizeBytes / (1024 * 1024)).toFixed(2)} MiB)`);

  // Step 3: Smooth cross-dissolved 13-second highlight loop for GitHub README (WebP + GIF fallback)
  // Showcases Odyssey v14.0 pillars: Earth Aurora (S01), Solar Flare (S02), Jupiter & Io (S05), Saturn Rings (S06),
  // Bespoke Ceres (S08), Bespoke Triton & Neptune (S10), Gravity Drop (S13), 93 Gly Universe (S14), Witness Points (S15), Eclipse (S24)
  const previewShots = [
    { id: 'S01', ss: 2.2, dur: 1.45 },
    { id: 'S02', ss: 2.8, dur: 1.40 },
    { id: 'S05', ss: 2.6, dur: 1.45 },
    { id: 'S06', ss: 3.0, dur: 1.45 },
    { id: 'S08', ss: 2.2, dur: 1.45 },
    { id: 'S10', ss: 2.8, dur: 1.45 },
    { id: 'S13', ss: 3.4, dur: 1.45 },
    { id: 'S14', ss: 8.1, dur: 1.40 },
    { id: 'S15', ss: 1.10, dur: 1.50 },
    { id: 'S24', ss: 2.4, dur: 1.65 }
  ];
  const prevInputs = [];
  const prevFilter = [];
  for (let i = 0; i < previewShots.length; i++) {
    const { id, ss, dur } = previewShots[i];
    prevInputs.push('-ss', String(ss), '-t', String(dur), '-i', path.join(CLIPS_DIR, `${id}.mp4`));
    prevFilter.push(
      `[${i}:v]fps=15,scale=800:450:flags=lanczos,settb=1/15,setpts=PTS-STARTPTS,eq=contrast=1.05:saturation=1.08,format=yuv420p[p${i}]`
    );
  }
  const pFade = 0.20;
  let pAcc = 'p0';
  let pOff = previewShots[0].dur - pFade;
  for (let i = 1; i < previewShots.length; i++) {
    const pNext = `px${i}`;
    prevFilter.push(`[${pAcc}][p${i}]xfade=transition=fade:duration=${pFade.toFixed(2)}:offset=${pOff.toFixed(2)},settb=1/15[${pNext}]`);
    pAcc = pNext;
    pOff += previewShots[i].dur - pFade;
  }
  const prevMp4 = path.join(TMP_DIR, 'prev_loop_v2.mp4');
  runFF([
    '-y', '-loglevel', 'error',
    ...prevInputs,
    '-filter_complex', prevFilter.join(';'),
    '-map', `[${pAcc}]`,
    '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
    prevMp4
  ], 'Building cross-dissolved README highlight preview loop');

  // Crisp 2-pass palettegen/paletteuse GIF fallback (< 4.8 MB decimal)
  const palPng = path.join(TMP_DIR, 'palette_v2.png');
  runFF([
    '-y', '-loglevel', 'error',
    '-i', prevMp4,
    '-vf', 'fps=8,scale=448:252:flags=lanczos,palettegen=max_colors=116:stats_mode=diff',
    palPng
  ], 'Generating optimal GIF color palette');
  runFF([
    '-y', '-loglevel', 'error',
    '-i', prevMp4, '-i', palPng,
    '-lavfi', 'fps=8,scale=448:252:flags=lanczos[x];[x][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle',
    OUT_GIF
  ], 'Encoding GitHub README preview GIF');

  // Animated WebP (< 3.0 MB)
  runFF([
    '-y', '-loglevel', 'error',
    '-i', prevMp4,
    '-vf', 'fps=14,scale=768:432:flags=lanczos',
    '-vcodec', 'libwebp', '-lossless', '0', '-compression_level', '5', '-q:v', '58', '-loop', '0',
    OUT_WEBP
  ], 'Encoding animated WebP preview');

  console.log(`[PREVIEW OK] GIF: ${fs.statSync(OUT_GIF).size.toLocaleString()} B | WebP: ${fs.statSync(OUT_WEBP).size.toLocaleString()} B`);
}

main();
