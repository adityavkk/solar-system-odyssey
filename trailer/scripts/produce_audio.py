#!/usr/bin/env python3
"""
Solar System Odyssey (v12.2) - Official Gameplay Teaser Trailer Audio Producer.

Synthesizes and masters the complete 124.286 s (112 BPM, 58 bars) broadcast audio
suite strictly synced to trailer/docs/storyboard.json:
  1. 14 Kokoro-82M neural voiceover clips (V01..V14) with broadcast EQ,
     soft-knee compression, subtle narrator hall reverb, and cockpit radio
     filtering + comms squelch clicks on ship_ai lines.
  2. Original 124.286 s orchestral-electronic space score (score_stem.wav)
     spanning D Lydian (Acts 1-2) -> E Lydian +2 semitone lift (Acts 3-4),
     3-layer stacked climax riser hard-gated at 109.821 s (25 ms micro-fade),
     1.072 s Silence Drop vacuum, and towering Emaj9(#11) Hero Anthem Bloom
     with formant-filtered wordless choir and organic felt-piano resolve.
  3. All 24 beat-synced diegetic SFX cues (SFX01..SFX24) into sfx_stem.wav,
     strictly mono below 120 Hz and high-passed at 90 Hz for non-sub lanes.
  4. VO-keyed broadband (-3.2 dB) + spectral mid-carve (1.8-4.2 kHz, -3.5 dB)
     music ducking, SFX impact sub-ducking, two-pass ffmpeg EBU R128 loudnorm
     mastering (I=-14.0 LUFS, TP<=-1.0 dBTP, LRA ~9.5 LU), waveform visualization,
     and full verification report (audio_report.json).
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

# ---------------------------------------------------------------------------
# Constants & Timing Grid
# ---------------------------------------------------------------------------
SR = 48000
BPM = 112.0
BEAT_SEC = 60.0 / BPM          # 0.5357142857142857 s
BAR_SEC = 4.0 * BEAT_SEC       # 2.142857142857143 s

NOTE_SEMITONES = {
    "C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3,
    "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8,
    "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11,
}


def note_to_hz(note: str) -> float:
    m = re.match(r"^([A-G][#b]?)(-?\d+)$", note.strip())
    if not m:
        raise ValueError(f"Invalid note name: {note}")
    semi = NOTE_SEMITONES[m.group(1)]
    octave = int(m.group(2))
    midi = (octave + 1) * 12 + semi
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def db_to_lin(db: float) -> float:
    return float(10.0 ** (db / 20.0))


def lin_to_db(val: float, floor: float = -120.0) -> float:
    if val <= 0.0:
        return floor
    return float(max(floor, 20.0 * math.log10(val)))


def rms_db(arr: np.ndarray) -> float:
    if arr.size == 0:
        return -120.0
    val = float(np.sqrt(np.mean(np.square(arr, dtype=np.float64))))
    return lin_to_db(val)


# ---------------------------------------------------------------------------
# Pure-NumPy High-Precision DSP Toolkit
# ---------------------------------------------------------------------------
def _next_pow2(n: int) -> int:
    return 1 << (n - 1).bit_length()


def fft_filter(x: np.ndarray, mag_fn, sr: int = SR) -> np.ndarray:
    """Zero-phase smooth frequency-domain filter for mono or stereo arrays."""
    is_mono = x.ndim == 1
    data = x[:, None] if is_mono else x
    n = data.shape[0]
    pad = min(sr, max(4096, n // 8))
    n_fft = _next_pow2(n + 2 * pad)
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / sr)
    H = mag_fn(freqs).astype(np.float64)
    out = np.zeros_like(data, dtype=np.float64)
    for ch in range(data.shape[1]):
        padded = np.zeros(n_fft, dtype=np.float64)
        padded[pad:pad + n] = data[:, ch]
        spec = np.fft.rfft(padded)
        filt = np.fft.irfft(spec * H, n=n_fft)
        out[:, ch] = filt[pad:pad + n]
    return out[:, 0] if is_mono else out


def fft_lowpass(x: np.ndarray, cutoff_hz: float, sr: int = SR, order: int = 4) -> np.ndarray:
    def mag(f):
        return 1.0 / np.sqrt(1.0 + (f / max(cutoff_hz, 1.0)) ** (2 * order))
    return fft_filter(x, mag, sr)


def fft_highpass(x: np.ndarray, cutoff_hz: float, sr: int = SR, order: int = 4) -> np.ndarray:
    def mag(f):
        f_safe = np.maximum(f, 1e-6)
        h = 1.0 / np.sqrt(1.0 + (cutoff_hz / f_safe) ** (2 * order))
        h[0] = 0.0
        return h
    return fft_filter(x, mag, sr)


def fft_bandpass(x: np.ndarray, lo_hz: float, hi_hz: float, sr: int = SR, order: int = 4) -> np.ndarray:
    def mag(f):
        f_safe = np.maximum(f, 1e-6)
        hp = 1.0 / np.sqrt(1.0 + (lo_hz / f_safe) ** (2 * order))
        hp[0] = 0.0
        lp = 1.0 / np.sqrt(1.0 + (f / max(hi_hz, 1.0)) ** (2 * order))
        return hp * lp
    return fft_filter(x, mag, sr)


def fft_peaking_eq(x: np.ndarray, fc_hz: float, gain_db: float, q: float = 1.0, sr: int = SR) -> np.ndarray:
    def mag(f):
        f_safe = np.maximum(f, 1e-6)
        bw = max(fc_hz / max(q, 0.1), 1.0)
        bell = np.exp(-0.5 * ((f_safe - fc_hz) / (0.6 * bw)) ** 2)
        return 10.0 ** ((gain_db * bell) / 20.0)
    return fft_filter(x, mag, sr)


def fft_high_shelf(x: np.ndarray, fc_hz: float, gain_db: float, sr: int = SR) -> np.ndarray:
    def mag(f):
        t = 1.0 / (1.0 + (fc_hz / np.maximum(f, 1e-6)) ** 3)
        t[0] = 0.0
        return 10.0 ** ((gain_db * t) / 20.0)
    return fft_filter(x, mag, sr)


def mono_below(stereo: np.ndarray, cutoff_hz: float = 120.0, sr: int = SR) -> np.ndarray:
    """Phase-coherent Linkwitz-Riley-style mono summing strictly below cutoff_hz."""
    n = stereo.shape[0]
    n_fft = _next_pow2(n + 8192)
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / sr)
    # Smooth complementary split: lp + hp == 1.0 everywhere
    lp = 1.0 / (1.0 + (freqs / cutoff_hz) ** 6)
    hp = 1.0 - lp

    pad_l = np.zeros(n_fft, dtype=np.float64)
    pad_r = np.zeros(n_fft, dtype=np.float64)
    pad_l[:n] = stereo[:, 0]
    pad_r[:n] = stereo[:, 1]

    L = np.fft.rfft(pad_l)
    R = np.fft.rfft(pad_r)
    M_low = 0.5 * (L + R) * lp

    out_l = np.fft.irfft(M_low + L * hp, n=n_fft)[:n]
    out_r = np.fft.irfft(M_low + R * hp, n=n_fft)[:n]
    return np.column_stack([out_l, out_r])


def pan_mono_to_stereo(mono: np.ndarray, pan: float = 0.0) -> np.ndarray:
    """Equal-power stereo panning (-1.0 left .. +1.0 right)."""
    p = float(np.clip(pan, -1.0, 1.0))
    angle = (p + 1.0) * 0.25 * math.pi
    return np.column_stack([mono * math.cos(angle), mono * math.sin(angle)])


def stereo_widen(stereo: np.ndarray, width: float = 1.2) -> np.ndarray:
    """Mid/Side stereo width control."""
    mid = 0.5 * (stereo[:, 0] + stereo[:, 1])
    side = 0.5 * (stereo[:, 0] - stereo[:, 1]) * width
    return np.column_stack([mid + side, mid - side])


def resample_2x_sinc(x: np.ndarray) -> np.ndarray:
    """Exact band-limited 2x upsampling (24 kHz -> 48 kHz) via zero-padded FFT."""
    n = len(x)
    pad = 1024
    padded = np.zeros(n + 2 * pad, dtype=np.float64)
    padded[pad:pad + n] = x
    n_in = _next_pow2(len(padded))
    buf = np.zeros(n_in, dtype=np.float64)
    buf[:len(padded)] = padded
    spec = np.fft.rfft(buf)
    # Smooth roll-off near original Nyquist (10.8-12 kHz) to prevent ringing
    freqs_norm = np.linspace(0.0, 1.0, len(spec))
    taper = 1.0 / (1.0 + (freqs_norm / 0.94) ** 16)
    spec *= taper
    spec_2x = np.zeros(n_in + 1, dtype=np.complex128)
    spec_2x[:len(spec)] = spec * 2.0
    up = np.fft.irfft(spec_2x, n=2 * n_in)
    return up[2 * pad:2 * pad + 2 * n]


def make_pink_noise(n: int, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """True 1/f pink noise via FFT spectral shaping."""
    white = rng.standard_normal(n)
    n_fft = _next_pow2(n)
    spec = np.fft.rfft(white, n=n_fft)
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / sr)
    shape = 1.0 / np.sqrt(np.maximum(freqs, 20.0))
    shape[0] = 0.0
    pink = np.fft.irfft(spec * shape, n=n_fft)[:n]
    peak = np.max(np.abs(pink)) + 1e-12
    return pink / peak


def build_concert_hall_ir(
    dur_sec: float = 3.0,
    rt60_low: float = 2.8,
    rt60_mid: float = 2.0,
    rt60_high: float = 1.15,
    sr: int = SR,
    seed: int = 101,
) -> np.ndarray:
    """Lush stereo concert-hall impulse response with early reflections and frequency-damped velvet tail."""
    rng = np.random.default_rng(seed)
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr

    ir = np.zeros((n, 2), dtype=np.float64)

    # 18 prime-spaced stereo early reflections (12 ms .. 85 ms)
    er_ms = [12.3, 15.7, 19.1, 22.9, 26.3, 30.7, 34.9, 39.1, 43.7,
             48.1, 52.7, 57.3, 62.1, 67.7, 73.1, 78.3, 82.9, 86.7]
    for i, ms in enumerate(er_ms):
        idx = int(round((ms / 1000.0) * sr))
        if idx < n:
            amp = (0.36 * (0.88 ** i)) * (1.0 if i % 2 == 0 else -1.0)
            pan = -0.75 + 1.5 * ((i * 7) % 18) / 17.0
            angle = (pan + 1.0) * 0.25 * math.pi
            ir[idx, 0] += amp * math.cos(angle)
            ir[idx, 1] += amp * math.sin(angle)
    ir = fft_lowpass(ir, 6500.0, sr, order=2)

    # Multi-band frequency-damped diffuse velvet tail
    fade_in = np.clip((t - 0.018) / 0.055, 0.0, 1.0) ** 2
    env_low = fade_in * np.exp(-6.908 * t / rt60_low)
    env_mid = fade_in * np.exp(-6.908 * t / rt60_mid)
    env_hi = fade_in * np.exp(-6.908 * t / rt60_high)

    for ch in range(2):
        noise = rng.standard_normal(n)
        low = fft_bandpass(noise, 145.0, 950.0, sr, order=3) * env_low
        mid = fft_bandpass(noise, 950.0, 3600.0, sr, order=3) * env_mid
        hi = fft_bandpass(noise, 3600.0, 9200.0, sr, order=3) * env_hi
        ir[:, ch] += 0.26 * low + 0.20 * mid + 0.11 * hi

    # Smooth tail end to zero & HPF below 145 Hz so reverb stays airy and mud-free
    end_fade = int(round(0.15 * sr))
    ir[-end_fade:, :] *= np.linspace(1.0, 0.0, end_fade)[:, None]
    ir = fft_highpass(ir, 145.0, sr, order=3)

    # Normalize RMS energy cleanly
    energy = float(np.sqrt(np.mean(np.sum(ir ** 2, axis=0)))) + 1e-12
    ir /= energy
    return ir


def fft_convolve_stereo(stereo: np.ndarray, ir: np.ndarray) -> np.ndarray:
    """Fast stereo FFT convolution preserving input length."""
    n = stereo.shape[0]
    m = ir.shape[0]
    n_fft = _next_pow2(n + m - 1)
    out = np.zeros((n, 2), dtype=np.float64)
    for ch in range(2):
        S = np.fft.rfft(stereo[:, ch], n=n_fft)
        H = np.fft.rfft(ir[:, ch], n=n_fft)
        out[:, ch] = np.fft.irfft(S * H, n=n_fft)[:n]
    return out


def add_stereo_clip(buf: np.ndarray, clip: np.ndarray, start_sec: float, sr: int = SR) -> None:
    """Add stereo clip into buffer at start_sec with sample-safe clipping."""
    s0 = int(round(start_sec * sr))
    if s0 >= buf.shape[0]:
        return
    c0 = 0
    if s0 < 0:
        c0 = -s0
        s0 = 0
    avail = min(buf.shape[0] - s0, clip.shape[0] - c0)
    if avail > 0:
        buf[s0:s0 + avail] += clip[c0:c0 + avail]


def apply_fade(x: np.ndarray, fade_in_sec: float = 0.01, fade_out_sec: float = 0.02, sr: int = SR) -> np.ndarray:
    out = x.copy()
    n = out.shape[0]
    fi = min(n // 2, int(round(fade_in_sec * sr)))
    fo = min(n // 2, int(round(fade_out_sec * sr)))
    if fi > 0:
        ramp = 0.5 * (1.0 - np.cos(np.linspace(0.0, math.pi, fi)))
        if out.ndim == 2:
            out[:fi] *= ramp[:, None]
        else:
            out[:fi] *= ramp
    if fo > 0:
        ramp = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, fo)))
        if out.ndim == 2:
            out[-fo:] *= ramp[:, None]
        else:
            out[-fo:] *= ramp
    return out


def soft_clip(x: np.ndarray, drive: float = 1.0) -> np.ndarray:
    if drive <= 0:
        return x
    return np.tanh(x * drive) / math.tanh(drive)


def compute_envelope_ar_hold(
    signal: np.ndarray,
    attack_ms: float = 20.0,
    hold_ms: float = 65.0,
    release_ms: float = 320.0,
    sr: int = SR,
    block_ms: float = 2.0,
) -> np.ndarray:
    """Fast block-interpolated RMS envelope with exact attack, hold, and release."""
    mono = np.mean(np.abs(signal), axis=1) if signal.ndim == 2 else np.abs(signal)
    n = len(mono)
    bs = max(1, int(round((block_ms / 1000.0) * sr)))
    n_blocks = int(math.ceil(n / bs))
    padded = np.zeros(n_blocks * bs, dtype=np.float64)
    padded[:n] = mono
    blocks = padded.reshape(n_blocks, bs)
    rms_blocks = np.sqrt(np.mean(blocks ** 2, axis=1))

    dt = bs / sr
    atk_c = math.exp(-dt / max(attack_ms / 1000.0, 1e-4))
    rel_c = math.exp(-dt / max(release_ms / 1000.0, 1e-4))
    hold_blocks = int(round((hold_ms / 1000.0) / dt))

    env_b = np.zeros(n_blocks, dtype=np.float64)
    curr = 0.0
    hold_cnt = 0
    for i in range(n_blocks):
        x = float(rms_blocks[i])
        if x >= curr:
            curr = atk_c * curr + (1.0 - atk_c) * x
            hold_cnt = hold_blocks
        else:
            if hold_cnt > 0:
                hold_cnt -= 1
            else:
                curr = rel_c * curr + (1.0 - rel_c) * x
        env_b[i] = curr

    # Linearly upsample back to sample rate
    xp = (np.arange(n_blocks) + 0.5) * bs
    x_idx = np.arange(n, dtype=np.float64)
    return np.interp(x_idx, xp, env_b)


def compress_soft_knee(
    stereo: np.ndarray,
    threshold_db: float = -20.0,
    ratio: float = 2.8,
    knee_db: float = 6.0,
    attack_ms: float = 12.0,
    release_ms: float = 120.0,
    sr: int = SR,
) -> np.ndarray:
    """Broadcast-smooth soft-knee vocal compressor."""
    env = compute_envelope_ar_hold(stereo, attack_ms, 15.0, release_ms, sr=sr, block_ms=1.5)
    env_db = 20.0 * np.log10(np.maximum(env, 1e-7))
    half_k = 0.5 * knee_db
    diff = env_db - threshold_db

    gr_db = np.zeros_like(env_db)
    # Soft knee region
    in_knee = (diff > -half_k) & (diff < half_k)
    gr_db[in_knee] = ((1.0 / ratio - 1.0) * ((diff[in_knee] + half_k) ** 2)) / (2.0 * knee_db)
    # Above knee
    above = diff >= half_k
    gr_db[above] = (1.0 / ratio - 1.0) * diff[above]

    gain = 10.0 ** (gr_db / 20.0)
    return stereo * gain[:, None]


# ---------------------------------------------------------------------------
# 1. Kokoro-82M Neural Voiceover Synthesis & Broadcast Polish
# ---------------------------------------------------------------------------
def trim_silence_audio(x: np.ndarray, thresh_db: float = -48.0, pad_sec: float = 0.020, sr: int = SR) -> np.ndarray:
    peak = float(np.max(np.abs(x))) + 1e-12
    thresh = peak * db_to_lin(thresh_db)
    above = np.where(np.abs(x) >= thresh)[0]
    if len(above) == 0:
        return x
    pad = int(round(pad_sec * sr))
    i0 = max(0, int(above[0]) - pad)
    i1 = min(len(x), int(above[-1]) + pad)
    trimmed = x[i0:i1]
    return apply_fade(trimmed, fade_in_sec=0.020, fade_out_sec=0.020, sr=sr)


def make_comms_click(rng: np.random.Generator, is_start: bool = True, sr: int = SR) -> np.ndarray:
    """Clean 15 ms aerospace cockpit radio squelch click-in / click-out."""
    n = int(round(0.015 * sr))
    t = np.arange(n, dtype=np.float64) / sr
    burst = rng.standard_normal(n) * np.exp(-t / 0.0045)
    burst = fft_bandpass(burst, 700.0, 3200.0, sr, order=3)
    tone_hz = 1950.0 if is_start else 1480.0
    beep = np.sin(2.0 * math.pi * tone_hz * t) * np.exp(-t / 0.0055)
    click = 0.22 * (burst / (np.max(np.abs(burst)) + 1e-9)) + 0.14 * beep
    return apply_fade(click, 0.001, 0.004, sr)


def apply_cockpit_radio_fx(mono: np.ndarray, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """Aerospace cockpit radio bandpass (380-3400 Hz) + gentle mic warmth + 15 ms comms clicks."""
    filt = fft_bandpass(mono, 380.0, 3400.0, sr, order=4)
    filt = fft_peaking_eq(filt, 1650.0, 2.5, q=1.4, sr=sr)
    peak = float(np.max(np.abs(filt))) + 1e-12
    warm = soft_clip(filt / peak, drive=1.45) * peak
    # Subtle continuous cockpit mic carrier bed during speech
    carrier = fft_bandpass(rng.standard_normal(len(warm)), 600.0, 3100.0, sr, order=2)
    carrier = (carrier / (np.max(np.abs(carrier)) + 1e-9)) * (peak * 0.012)
    body = apply_fade(warm + carrier, 0.008, 0.012, sr)
    click_in = make_comms_click(rng, is_start=True, sr=sr) * (peak * 0.45)
    click_out = make_comms_click(rng, is_start=False, sr=sr) * (peak * 0.40)
    gap = np.zeros(int(round(0.012 * sr)), dtype=np.float64)
    return np.concatenate([click_in, gap, body, gap, click_out])


def tighten_internal_pauses(
    x: np.ndarray,
    sr: int = SR,
    max_pause_sec: float = 0.135,
    thresh_db: float = -38.0,
) -> np.ndarray:
    """Broadcast dialogue edit: gently trim overly long internal silences with 20 ms cosine crossfades."""
    pk = float(np.max(np.abs(x))) + 1e-12
    win = max(1, int(round(0.015 * sr)))
    rms = np.sqrt(np.convolve(x ** 2, np.ones(win) / win, mode="same"))
    silent = rms < pk * db_to_lin(thresh_db)

    n = len(x)
    max_s = int(round(max_pause_sec * sr))
    xfade = int(round(0.020 * sr))
    out: List[np.ndarray] = []
    i = 0
    while i < n:
        if silent[i]:
            j = i
            while j < n and silent[j]:
                j += 1
            run = j - i
            if i > 0 and j < n and run > max_s:
                keep_l = max_s // 2
                keep_r = max_s - keep_l
                left = x[i:min(j, i + keep_l + xfade)]
                right = x[max(i, j - keep_r - xfade):j]
                if len(left) >= xfade and len(right) >= xfade and (keep_l + keep_r + 2 * xfade) < run:
                    w = 0.5 * (1.0 - np.cos(np.linspace(0.0, math.pi, xfade)))
                    mid = left[-xfade:] * (1.0 - w) + right[:xfade] * w
                    out.append(left[:-xfade])
                    out.append(mid)
                    out.append(right[xfade:])
                else:
                    out.append(x[i:i + max_s])
            else:
                out.append(x[i:j])
            i = j
        else:
            j = i
            while j < n and not silent[j]:
                j += 1
            out.append(x[i:j])
            i = j
    return np.concatenate(out) if out else x


def ffmpeg_atempo_mono(x: np.ndarray, factor: float, ffmpeg_bin: str, tmp_dir: Path, sr: int = SR) -> np.ndarray:
    """Pitch-preserving WSOLA time-scale nudge via ffmpeg atempo."""
    if factor <= 1.001:
        return x
    in_p = tmp_dir / "_vo_atempo_in.wav"
    out_p = tmp_dir / "_vo_atempo_out.wav"
    sf.write(str(in_p), x.astype(np.float32), sr, subtype="PCM_24")
    run_cmd([
        ffmpeg_bin, "-hide_banner", "-y", "-i", str(in_p),
        "-af", f"atempo={factor:.5f}",
        "-ar", str(sr), "-ac", "1", "-c:a", "pcm_s24le",
        str(out_p),
    ])
    y, _ = sf.read(str(out_p), dtype="float64")
    in_p.unlink(missing_ok=True)
    out_p.unlink(missing_ok=True)
    return y


def produce_voiceover(
    storyboard: dict,
    kokoro: Kokoro,
    vo_dir: Path,
    hall_ir: np.ndarray,
    total_samples: int,
    rng: np.random.Generator,
    ffmpeg_bin: str,
) -> Tuple[np.ndarray, List[dict]]:
    """Synthesize all 14 VO clips, verify timing/gaps, and build processed stereo VO bus."""
    vo_dir.mkdir(parents=True, exist_ok=True)
    vo_items = storyboard["voiceover"]

    narrator_bus = np.zeros((total_samples, 2), dtype=np.float64)
    ai_bus = np.zeros((total_samples, 2), dtype=np.float64)
    vo_report: List[dict] = []

    print("[VO] Synthesizing 14 neural voiceover clips with Kokoro-82M...")
    for idx, item in enumerate(vo_items):
        vid = item["id"]
        role = item["role"]
        text = item["text"]
        start_sec = float(item["startSec"])
        max_dur = float(item["maxDurSec"])
        radio_filter = bool(item.get("radioFilter", role == "ship_ai"))

        if role == "ship_ai":
            voice = "bf_emma"
            speed_candidates = [1.02, 1.05, 1.08]
        else:
            voice = "bm_george"
            speed_candidates = [0.94, 0.98, 1.02, 1.05, 1.08]

        # Reserve ~68 ms for cockpit radio clicks if ship_ai, and guarantee >= 2.0 s gap when storyboard allows
        effective_max = max_dur
        if idx + 1 < len(vo_items):
            span_to_next = float(vo_items[idx + 1]["startSec"]) - start_sec
            if span_to_next >= 4.0:
                effective_max = min(effective_max, span_to_next - 2.04)
        target_dur = effective_max - (0.068 if radio_filter else 0.015)

        chosen_audio = None
        chosen_speed = speed_candidates[0]
        pauses_tightened = False
        atempo_used = 1.0

        for spd in speed_candidates:
            samples_24k, sr_in = kokoro.create(
                text,
                voice=voice,
                speed=spd,
                lang="en-gb",
                trim=True,
            )
            assert sr_in == 24000, f"Unexpected Kokoro sample rate: {sr_in}"
            up48 = resample_2x_sinc(samples_24k.astype(np.float64))
            trimmed = trim_silence_audio(up48, thresh_db=-48.0, pad_sec=0.020, sr=SR)
            if len(trimmed) / SR <= target_dur:
                chosen_audio = trimmed
                chosen_speed = spd
                pauses_tightened = False
                break
            tightened = tighten_internal_pauses(trimmed, sr=SR, max_pause_sec=0.135)
            tightened = trim_silence_audio(tightened, thresh_db=-48.0, pad_sec=0.018, sr=SR)
            chosen_audio = tightened
            chosen_speed = spd
            pauses_tightened = True
            if len(tightened) / SR <= target_dur:
                break

        # If still slightly over target_dur (e.g. dense multi-syllable line), balance gentle neural speed + WSOLA atempo
        cur_dur = len(chosen_audio) / SR
        if cur_dur > target_dur:
            if cur_dur / target_dur > 1.12 and role == "narrator":
                # Split gently between Kokoro neural duration (1.12x) and WSOLA atempo so neither sounds rushed
                samples_24k, _ = kokoro.create(text, voice=voice, speed=1.12, lang="en-gb", trim=True)
                up48 = resample_2x_sinc(samples_24k.astype(np.float64))
                chosen_audio = trim_silence_audio(tighten_internal_pauses(up48, sr=SR, max_pause_sec=0.125), -48.0, 0.016, SR)
                chosen_speed = 1.12
                cur_dur = len(chosen_audio) / SR
            if cur_dur > target_dur:
                atempo_used = (cur_dur / (target_dur - 0.012))
                chosen_audio = ffmpeg_atempo_mono(chosen_audio, atempo_used, ffmpeg_bin, vo_dir, sr=SR)
                chosen_audio = trim_silence_audio(chosen_audio, thresh_db=-48.0, pad_sec=0.016, sr=SR)

        clip = chosen_audio.copy()
        if radio_filter:
            clip = apply_cockpit_radio_fx(clip, rng, sr=SR)

        # Role & act-aware theatrical speech leveling (intimate wonder in Act 1 -> confident in Act 2 -> commanding in Acts 3-4)
        if radio_filter:
            target_rms_db = -19.5
        elif start_sec < 24.0:       # Act 1: warm, hushed documentary wonder
            target_rms_db = -21.0
        elif start_sec < 72.0:       # Act 2: buoyant, driving energy
            target_rms_db = -17.5
        else:                        # Acts 3-4: soaring, commanding resonance
            target_rms_db = -16.2
        cur_rms = rms_db(clip)
        clip *= db_to_lin(target_rms_db - cur_rms)
        # Gentle transparent peak taming on sharp vocal plosive spikes
        pk_ceil = db_to_lin(-5.0)
        clip = np.tanh(clip / (pk_ceil * 1.15)) * (pk_ceil * 1.15)
        pk = float(np.max(np.abs(clip))) + 1e-12
        if pk > db_to_lin(-4.0):
            clip *= db_to_lin(-4.0) / pk

        clip_dur = len(clip) / SR
        if clip_dur > max_dur:
            raise RuntimeError(
                f"VO {vid} duration {clip_dur:.3f}s exceeds maxDurSec {max_dur:.3f}s even after adaptation."
            )

        out_path = vo_dir / f"{vid}.wav"
        sf.write(str(out_path), clip.astype(np.float32), SR, subtype="PCM_24")

        stereo_clip = np.column_stack([clip, clip])
        if role == "ship_ai":
            add_stereo_clip(ai_bus, stereo_clip, start_sec, SR)
        else:
            add_stereo_clip(narrator_bus, stereo_clip, start_sec, SR)

        vo_report.append({
            "id": vid,
            "role": role,
            "voice": voice,
            "text": text,
            "startSec": round(start_sec, 3),
            "endSec": round(start_sec + clip_dur, 3),
            "actualDurSec": round(clip_dur, 3),
            "maxDurSec": max_dur,
            "speedUsed": chosen_speed,
            "pausesTightened": pauses_tightened,
            "atempoUsed": round(atempo_used, 3),
            "fitsMaxDur": clip_dur <= max_dur,
            "radioFilter": radio_filter,
            "file": f"trailer/audio/vo/{vid}.wav",
        })
        print(
            f"  {vid} [{voice} @{chosen_speed:.2f}x atempo={atempo_used:.2f}x] "
            f"{start_sec:6.3f}s -> {start_sec + clip_dur:6.3f}s "
            f"(dur={clip_dur:.3f}s / max={max_dur:.2f}s) | {text}"
        )

    # Compute breathing gaps between consecutive VO lines (and narrator-to-narrator gaps)
    for i, entry in enumerate(vo_report):
        if i == 0:
            entry["gapFromPrevSec"] = round(entry["startSec"], 3)
        else:
            gap = entry["startSec"] - vo_report[i - 1]["endSec"]
            entry["gapFromPrevSec"] = round(gap, 3)
            if gap <= 0.0:
                raise RuntimeError(
                    f"VO overlap between {vo_report[i-1]['id']} and {entry['id']} (gap={gap:.3f}s)!"
                )

    # VO Bus Processing:
    # 1. Narrator: 85 Hz HPF -> +2.0 dB warm presence bell @ 3.0 kHz -> +0.8 dB airy sheen @ 8 kHz -> soft-knee comp -> 10% warm concert-hall shimmer reverb
    narrator_proc = fft_highpass(narrator_bus, 85.0, SR, order=4)
    narrator_proc = fft_peaking_eq(narrator_proc, 3000.0, 2.0, q=1.1, sr=SR)
    narrator_proc = fft_high_shelf(narrator_proc, 8000.0, 0.8, sr=SR)
    narrator_proc = compress_soft_knee(narrator_proc, threshold_db=-20.0, ratio=2.6, knee_db=6.0, attack_ms=12.0, release_ms=120.0, sr=SR)

    # Subtle 10% warm hall reverb on narrator lines so voice sits naturally in cinematic space
    narr_wet = fft_convolve_stereo(narrator_proc, hall_ir)
    narr_wet = fft_bandpass(narr_wet, 240.0, 6200.0, SR, order=2)
    narrator_final = narrator_proc + 0.10 * narr_wet

    # 2. Ship AI: 85 Hz HPF (already 380-3400 Hz bandpassed) + gentle leveling compression (dry/intimate cockpit)
    ai_proc = fft_highpass(ai_bus, 85.0, SR, order=4)
    ai_proc = compress_soft_knee(ai_proc, threshold_db=-21.0, ratio=3.0, knee_db=5.0, attack_ms=8.0, release_ms=90.0, sr=SR)

    vo_bus = narrator_final + ai_proc

    # Guarantee absolute zero VO bleed inside forbidden windows (Cold open [0, 4.286), Silence drop [109.821, 110.893))
    for w_start, w_end in [(0.0, 4.286), (109.821, 110.893)]:
        i0 = int(round(w_start * SR))
        i1 = int(round(w_end * SR))
        vo_bus[i0:i1] = 0.0

    # Smooth broadcast vocal peak taming so sharp consonant transients never force loudnorm out of linear mode
    vo_bus = compress_soft_knee(vo_bus, threshold_db=-16.0, ratio=4.5, knee_db=4.0, attack_ms=4.0, release_ms=65.0, sr=SR)
    vo_bus = np.tanh(vo_bus * 1.35) / 1.35
    vo_bus *= db_to_lin(0.6)

    # Re-assert exact zero in forbidden windows after final bus limiter
    for w_start, w_end in [(0.0, 4.286), (109.821, 110.893)]:
        vo_bus[int(round(w_start * SR)):int(round(w_end * SR))] = 0.0

    return vo_bus, vo_report


# ---------------------------------------------------------------------------
# 2. Cinema-Grade Band-Limited Instrument Synthesizers (Zero Chiptune Buzz!)
# ---------------------------------------------------------------------------
def synth_felt_piano_note(
    freq: float,
    dur_sec: float,
    vel: float,
    rng: np.random.Generator,
    sr: int = SR,
) -> np.ndarray:
    """Warm, intimate Nils Frahm / Outer Wilds felt piano note (stereo)."""
    total_dur = dur_sec + 1.4
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr

    sig_l = np.zeros(n, dtype=np.float64)
    sig_r = np.zeros(n, dtype=np.float64)

    # Soft felt mallet attack (6 ms) & release envelope
    atk = np.minimum(1.0, t / 0.006) ** 1.3
    rel_start = dur_sec
    rel_env = np.where(t <= rel_start, 1.0, np.exp(-(t - rel_start) / 0.36))

    # Time-varying felt-damped cutoff: warm bloom at attack, mellow wood decay
    fc_t = 720.0 + (1750.0 * vel) * np.exp(-t / 0.14)

    max_k = min(14, int(0.42 * sr / max(freq, 20.0)))
    tau_base = 2.6 * (261.63 / max(freq, 55.0)) ** 0.32
    B_inharm = 0.00014

    # Dual slightly detuned unison piano strings for rich warmth
    for s_idx, (det_cents, w_l, w_r) in enumerate([(-1.4, 0.56, 0.44), (1.4, 0.44, 0.56)]):
        f0 = freq * (2.0 ** (det_cents / 1200.0))
        voice = np.zeros(n, dtype=np.float64)
        for k in range(1, max_k + 1):
            fk = k * f0 * math.sqrt(1.0 + B_inharm * k * k)
            if fk >= 0.44 * sr:
                break
            phi = rng.uniform(0.0, 2.0 * math.pi)
            tau_k = tau_base / (k ** 0.85)
            lp_k = 1.0 / np.sqrt(1.0 + (fk / fc_t) ** 4)
            # Even/odd natural felt piano weighting (strong warm fundamental & 2nd)
            base_w = (1.0 / (k ** 1.48)) * (1.15 if k <= 2 else 0.85)
            voice += base_w * lp_k * np.exp(-t / tau_k) * np.sin(2.0 * math.pi * fk * t + phi)
        sig_l += voice * w_l
        sig_r += voice * w_r

    # Soft wooden felt hammer thump (140-620 Hz)
    thump_n = min(n, int(round(0.060 * sr)))
    thump = rng.standard_normal(thump_n) * np.exp(-np.arange(thump_n) / (0.011 * sr))
    thump = fft_bandpass(thump, 140.0, 620.0, sr, order=2)
    thump *= 0.08 * vel / (np.max(np.abs(thump)) + 1e-9)
    sig_l[:thump_n] += thump
    sig_r[:thump_n] += thump

    env = atk * rel_env * vel * 0.24
    # Subtle natural keyboard stereo image (low notes slightly L, high slightly R)
    key_pan = float(np.clip((math.log2(max(freq, 40.0) / 330.0)) * 0.28, -0.45, 0.45))
    ang = (key_pan + 1.0) * 0.25 * math.pi
    out = np.column_stack([sig_l * env * math.cos(ang) * 1.35, sig_r * env * math.sin(ang) * 1.35])
    return apply_fade(out, 0.002, 0.06, sr)


def synth_strings_chord(
    freqs: List[float],
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    fc_start: float = 1600.0,
    fc_end: float = 3600.0,
    atk_sec: float = 0.45,
    rel_sec: float = 0.65,
    tremolo_hz: float = 0.0,
    sr: int = SR,
) -> np.ndarray:
    """Lush 6-voice unison bowed orchestral string ensemble with body formants & subtle rosin air."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)

    # Smooth bow envelope
    atk = np.minimum(1.0, t / max(atk_sec, 0.01))
    atk = 0.5 * (1.0 - np.cos(atk * math.pi))
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.42, 0.05)))
    env = atk * rel

    if tremolo_hz > 0.0:
        env *= 0.78 + 0.22 * np.sin(2.0 * math.pi * tremolo_hz * t)

    prog = np.clip(t / max(dur_sec, 0.01), 0.0, 1.0)
    fc_t = fc_start + (fc_end - fc_start) * (0.5 - 0.5 * np.cos(math.pi * prog))

    detunes = [-11.0, -6.0, -2.0, 2.0, 6.0, 11.0]
    pans = [-0.82, -0.52, -0.18, 0.18, 0.52, 0.82]

    per_note_scale = amp / max(math.sqrt(len(freqs)), 1.0) / len(detunes)

    for f_base in freqs:
        max_k = min(18, int(0.42 * sr / max(f_base, 30.0)))
        for det, pan in zip(detunes, pans):
            f0 = f_base * (2.0 ** (det / 1200.0))
            vib_rate = rng.uniform(4.7, 5.5)
            vib_phase = rng.uniform(0.0, 2.0 * math.pi)
            vib_onset = np.clip((t - 0.18) / 0.38, 0.0, 1.0)
            vib_depth = (0.0042 * vib_onset)  # ~7 cents natural string vibrato
            # Integrated instantaneous phase for smooth vibrato
            inst_phase = 2.0 * math.pi * f0 * (
                t + (vib_depth / (2.0 * math.pi * vib_rate)) * (1.0 - np.cos(2.0 * math.pi * vib_rate * t + vib_phase))
            )

            v = np.zeros(n, dtype=np.float64)
            for k in range(1, max_k + 1):
                fk = k * f0
                if fk >= 0.44 * sr:
                    break
                phi = rng.uniform(0.0, 2.0 * math.pi)
                # String body formant curve (warm 250 Hz chest, 550 Hz wood, 2.2 kHz silk)
                formant = (
                    1.0
                    + 0.45 * math.exp(-0.5 * ((fk - 260.0) / 110.0) ** 2)
                    + 0.35 * math.exp(-0.5 * ((fk - 540.0) / 180.0) ** 2)
                    + 0.30 * math.exp(-0.5 * ((fk - 2200.0) / 650.0) ** 2)
                )
                lp_k = 1.0 / np.sqrt(1.0 + (fk / fc_t) ** 4)
                w = (1.0 / (k ** 1.18)) * formant
                v += w * lp_k * np.sin(k * inst_phase + phi)

            angle = (pan + 1.0) * 0.25 * math.pi
            out[:, 0] += v * env * per_note_scale * math.cos(angle)
            out[:, 1] += v * env * per_note_scale * math.sin(angle)

    # Subtle rosiny bow-air breath layer
    air_l = fft_bandpass(make_pink_noise(n, rng, sr), 1500.0, 4600.0, sr, order=2)
    air_r = fft_bandpass(make_pink_noise(n, rng, sr), 1500.0, 4600.0, sr, order=2)
    out[:, 0] += air_l * env * amp * 0.022
    out[:, 1] += air_r * env * amp * 0.022
    return apply_fade(out, 0.008, 0.04, sr)


def synth_brass_chord(
    freqs: List[float],
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    flare_peak_hz: float = 2800.0,
    atk_sec: float = 0.22,
    rel_sec: float = 0.50,
    sr: int = SR,
) -> np.ndarray:
    """Heroic warm French horn & orchestral brass ensemble with authentic spectral flare."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)

    atk = np.minimum(1.0, t / max(atk_sec, 0.01)) ** 1.15
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.40, 0.05)))
    env = atk * rel

    # Brass spectral flare: upper harmonics bloom slightly after fundamental onset!
    flare = np.clip(t / max(min(dur_sec * 0.72, 1.4), 0.15), 0.0, 1.0)
    flare = 0.5 * (1.0 - np.cos(math.pi * flare))
    fc_t = 420.0 + (flare_peak_hz - 420.0) * flare * np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / 0.25))

    detunes = [-6.5, -2.2, 2.2, 6.5]
    pans = [-0.55, -0.18, 0.18, 0.55]
    scale = amp / max(math.sqrt(len(freqs)), 1.0) / len(detunes)

    for f_base in freqs:
        max_k = min(14, int(0.42 * sr / max(f_base, 30.0)))
        for det, pan in zip(detunes, pans):
            f0 = f_base * (2.0 ** (det / 1200.0))
            v = np.zeros(n, dtype=np.float64)
            for k in range(1, max_k + 1):
                fk = k * f0
                if fk >= 0.44 * sr:
                    break
                phi = rng.uniform(0.0, 2.0 * math.pi)
                # French horn bell formant (warm 400-1100 Hz resonance, gentle roll-off above 3 kHz)
                bell = 1.0 + 0.65 * math.exp(-0.5 * ((fk - 720.0) / 340.0) ** 2)
                lp_k = 1.0 / np.sqrt(1.0 + (fk / fc_t) ** 4)
                w = (1.0 / (k ** 1.08)) * bell * (1.15 if k in (2, 3, 4) else 0.92)
                v += w * lp_k * np.sin(2.0 * math.pi * fk * t + phi)
            # Subtle analog tape brass saturation
            v = soft_clip(v * 0.65, drive=1.25)
            angle = (pan + 1.0) * 0.25 * math.pi
            out[:, 0] += v * env * scale * math.cos(angle)
            out[:, 1] += v * env * scale * math.sin(angle)

    return apply_fade(out, 0.008, 0.04, sr)


def synth_velvet_pad(
    freqs: List[float],
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    fc_start: float = 950.0,
    fc_end: float = 2400.0,
    atk_sec: float = 0.6,
    rel_sec: float = 0.9,
    sr: int = SR,
) -> np.ndarray:
    """Lush wide stereo velvet analog polysynth pad with drifting chorused partials."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)

    atk = np.minimum(1.0, t / max(atk_sec, 0.01))
    atk = 0.5 * (1.0 - np.cos(math.pi * atk))
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.45, 0.06)))
    env = atk * rel

    prog = np.clip(t / max(dur_sec, 0.01), 0.0, 1.0)
    fc_t = fc_start + (fc_end - fc_start) * np.sin(math.pi * prog * 0.85)

    detunes = [-14.0, -7.5, -2.5, 2.5, 7.5, 14.0]
    pans = [-0.95, -0.60, -0.22, 0.22, 0.60, 0.95]
    scale = amp / max(math.sqrt(len(freqs)), 1.0) / len(detunes)

    for f_base in freqs:
        max_k = min(10, int(0.42 * sr / max(f_base, 30.0)))
        for det, pan in zip(detunes, pans):
            f0 = f_base * (2.0 ** (det / 1200.0))
            lfo_rate = rng.uniform(0.18, 0.36)
            lfo_phi = rng.uniform(0.0, 2.0 * math.pi)
            drift = 1.0 + 0.0018 * np.sin(2.0 * math.pi * lfo_rate * t + lfo_phi)
            ph = 2.0 * math.pi * f0 * np.cumsum(drift) / sr
            v = np.zeros(n, dtype=np.float64)
            for k in range(1, max_k + 1):
                fk = k * f0
                if fk >= 0.44 * sr:
                    break
                phi = rng.uniform(0.0, 2.0 * math.pi)
                lp_k = 1.0 / np.sqrt(1.0 + (fk / fc_t) ** 4)
                w = 1.0 / (k ** 1.32)
                v += w * lp_k * np.sin(k * ph + phi)
            angle = (pan + 1.0) * 0.25 * math.pi
            out[:, 0] += v * env * scale * math.cos(angle)
            out[:, 1] += v * env * scale * math.sin(angle)

    return apply_fade(out, 0.010, 0.05, sr)


def synth_choir_chord(
    freqs: List[float],
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    vowel: str = "ah",
    atk_sec: float = 0.55,
    rel_sec: float = 1.1,
    sr: int = SR,
) -> np.ndarray:
    """Celestial formant-filtered airy wordless choir ('ah' / 'ooh') for Hero Anthem Bloom."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)

    # Authentic vocal formant clusters (Hz, bandwidth, weight)
    if vowel == "ooh":
        formants = [(340.0, 75.0, 1.0), (800.0, 110.0, 0.55), (2450.0, 220.0, 0.22)]
    else:  # "ah"
        formants = [(700.0, 110.0, 1.0), (1160.0, 145.0, 0.72), (2650.0, 260.0, 0.30)]

    atk = np.minimum(1.0, t / max(atk_sec, 0.01))
    atk = 0.5 * (1.0 - np.cos(math.pi * atk))
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.45, 0.06)))
    env = atk * rel

    detunes = [-13.0, -7.0, -2.5, 2.5, 7.0, 13.0]
    pans = [-0.92, -0.58, -0.20, 0.20, 0.58, 0.92]
    scale = amp / max(math.sqrt(len(freqs)), 1.0) / len(detunes)

    for f_base in freqs:
        max_k = min(20, int(0.42 * sr / max(f_base, 60.0)))
        for det, pan in zip(detunes, pans):
            f0 = f_base * (2.0 ** (det / 1200.0))
            vib_rate = rng.uniform(5.0, 5.7)
            vib_phi = rng.uniform(0.0, 2.0 * math.pi)
            vib_on = np.clip((t - 0.20) / 0.45, 0.0, 1.0)
            vib_d = 0.0065 * vib_on
            inst_phase = 2.0 * math.pi * f0 * (
                t + (vib_d / (2.0 * math.pi * vib_rate)) * (1.0 - np.cos(2.0 * math.pi * vib_rate * t + vib_phi))
            )

            v = np.zeros(n, dtype=np.float64)
            for k in range(1, max_k + 1):
                fk = k * f0
                if fk >= 4800.0:
                    break
                phi = rng.uniform(0.0, 2.0 * math.pi)
                # Evaluate formant envelope at harmonic fk
                f_gain = 0.08
                for fc, bw, fw in formants:
                    f_gain += fw * math.exp(-0.5 * ((fk - fc) / bw) ** 2)
                w = (1.0 / (k ** 0.92)) * f_gain
                v += w * np.sin(k * inst_phase + phi)

            angle = (pan + 1.0) * 0.25 * math.pi
            out[:, 0] += v * env * scale * math.cos(angle)
            out[:, 1] += v * env * scale * math.sin(angle)

    # Breathy angelic choral air filtered through upper formants
    for ch in range(2):
        breath = make_pink_noise(n, rng, sr)
        breath = fft_bandpass(breath, 1100.0, 4200.0, sr, order=2)
        out[:, ch] += breath * env * amp * 0.055

    return apply_fade(out, 0.015, 0.08, sr)


def synth_warm_bass_note(
    freq: float,
    dur_sec: float,
    vel: float,
    rng: np.random.Generator,
    fc_peak: float = 1250.0,
    sr: int = SR,
) -> np.ndarray:
    """Driving warm muted analog synth bass (strictly mono sub foundation + warm upper punch)."""
    total_dur = dur_sec + 0.14
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr

    atk = np.minimum(1.0, t / 0.004)
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / 0.045))
    env = atk * rel * vel

    # Plucky warm analog filter decay
    fc_t = 185.0 + (fc_peak - 185.0) * np.exp(-t / 0.10)

    # Pure clean mono sub fundamental
    sub = 0.72 * np.sin(2.0 * math.pi * freq * t)

    # Warm analog harmonics (2..10) with slight stereo richness above 160 Hz
    upper_l = np.zeros(n, dtype=np.float64)
    upper_r = np.zeros(n, dtype=np.float64)
    for det, wl, wr in [(-3.5, 0.62, 0.38), (3.5, 0.38, 0.62)]:
        f0 = freq * (2.0 ** (det / 1200.0))
        v = np.zeros(n, dtype=np.float64)
        for k in range(2, 11):
            fk = k * f0
            if fk >= 0.42 * sr:
                break
            phi = rng.uniform(0.0, 2.0 * math.pi)
            lp_k = 1.0 / np.sqrt(1.0 + (fk / fc_t) ** 4)
            v += (1.0 / (k ** 1.15)) * lp_k * np.sin(2.0 * math.pi * fk * t + phi)
        upper_l += v * wl * 0.48
        upper_r += v * wr * 0.48

    sig_l = soft_clip((sub + upper_l) * env, drive=1.15) * 0.36
    sig_r = soft_clip((sub + upper_r) * env, drive=1.15) * 0.36
    return apply_fade(np.column_stack([sig_l, sig_r]), 0.002, 0.015, sr)


def synth_arp_pluck(
    freq: float,
    dur_sec: float,
    vel: float,
    pan: float,
    rng: np.random.Generator,
    fc_peak: float = 3400.0,
    sr: int = SR,
) -> np.ndarray:
    """Sparkling warm stereo 16th-note analog/crystalline pluck arpeggio note."""
    total_dur = max(dur_sec, 0.24)
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr

    atk = np.minimum(1.0, t / 0.003)
    env = atk * np.exp(-t / 0.115) * vel * 0.19
    fc_t = 520.0 + (fc_peak - 520.0) * np.exp(-t / 0.075)

    mono = np.zeros(n, dtype=np.float64)
    for k in range(1, 9):
        fk = k * freq
        if fk >= 0.44 * sr:
            break
        phi = rng.uniform(0.0, 2.0 * math.pi)
        lp_k = 1.0 / np.sqrt(1.0 + (fk / fc_t) ** 4)
        mono += (1.0 / (k ** 1.25)) * lp_k * np.sin(2.0 * math.pi * fk * t + phi)

    return apply_fade(pan_mono_to_stereo(mono * env, pan), 0.001, 0.015, sr)


def apply_pingpong_delay(stereo: np.ndarray, delay_sec: float, feedback: float = 0.38, wet: float = 0.42, sr: int = SR) -> np.ndarray:
    """Clean dotted-8th stereo ping-pong delay (lowpassed at 3.4 kHz for analog warmth)."""
    d = int(round(delay_sec * sr))
    n = stereo.shape[0]
    src = fft_lowpass(stereo, 3400.0, sr, order=2)
    out = np.zeros_like(stereo)
    cur_l = src[:, 0].copy()
    cur_r = src[:, 1].copy()
    gain = feedback
    for tap in range(1, 7):
        shift = tap * d
        if shift >= n:
            break
        if tap % 2 == 1:
            out[shift:, 0] += cur_r[:n - shift] * gain
            out[shift:, 1] += cur_l[:n - shift] * gain
        else:
            out[shift:, 0] += cur_l[:n - shift] * gain
            out[shift:, 1] += cur_r[:n - shift] * gain
        gain *= feedback * 0.85
    return stereo + wet * out


# ---------------------------------------------------------------------------
# Cinematic Percussion Synthesizers
# ---------------------------------------------------------------------------
def synth_taiko_boom(vel: float, rng: np.random.Generator, pitch_hz: float = 52.0, sr: int = SR) -> np.ndarray:
    """Massive cinematic orchestral taiko drum with tight mono sub membrane & warm leather slap."""
    n = int(round(0.75 * sr))
    t = np.arange(n, dtype=np.float64) / sr
    # Pitch drop from 2.4x pitch down to pitch_hz over 55 ms
    f_inst = pitch_hz + (pitch_hz * 1.45) * np.exp(-t / 0.032)
    phase = 2.0 * math.pi * np.cumsum(f_inst) / sr
    membrane = np.sin(phase) * np.exp(-t / 0.24) + 0.35 * np.sin(1.58 * phase) * np.exp(-t / 0.11)
    # Warm leather beater transient
    slap = fft_bandpass(rng.standard_normal(n), 320.0, 1750.0, sr, order=2)
    slap = (slap / (np.max(np.abs(slap)) + 1e-9)) * np.exp(-t / 0.022) * 0.48
    # Stereo hall shell resonance
    body_l = fft_bandpass(rng.standard_normal(n), 140.0, 480.0, sr, order=2) * np.exp(-t / 0.09)
    body_r = fft_bandpass(rng.standard_normal(n), 140.0, 480.0, sr, order=2) * np.exp(-t / 0.09)
    body_l /= (np.max(np.abs(body_l)) + 1e-9)
    body_r /= (np.max(np.abs(body_r)) + 1e-9)

    mono_core = soft_clip((membrane * 0.88 + slap) * vel, drive=1.45) * 0.56
    st = np.column_stack([mono_core + 0.14 * vel * body_l, mono_core + 0.14 * vel * body_r])
    return apply_fade(st, 0.001, 0.04, sr)


def synth_tom_hit(vel: float, pan: float, rng: np.random.Generator, pitch_hz: float = 115.0, sr: int = SR) -> np.ndarray:
    n = int(round(0.42 * sr))
    t = np.arange(n, dtype=np.float64) / sr
    f_inst = pitch_hz + (pitch_hz * 0.75) * np.exp(-t / 0.025)
    phase = 2.0 * math.pi * np.cumsum(f_inst) / sr
    body = np.sin(phase) * np.exp(-t / 0.14)
    snap = fft_bandpass(rng.standard_normal(n), 500.0, 2600.0, sr, order=2)
    snap = (snap / (np.max(np.abs(snap)) + 1e-9)) * np.exp(-t / 0.016) * 0.38
    mono = soft_clip((body * 0.82 + snap) * vel, drive=1.3) * 0.38
    return apply_fade(pan_mono_to_stereo(mono, pan), 0.001, 0.025, sr)


def synth_ensemble_snare(vel: float, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """Wide 4-player flammed cinematic orchestral snare + clap ensemble."""
    n = int(round(0.45 * sr))
    out = np.zeros((n, 2), dtype=np.float64)
    offsets_ms = [0.0, 6.5, 13.0, 19.5]
    pans = [-0.42, 0.35, -0.18, 0.45]
    for ms, pan in zip(offsets_ms, pans):
        s0 = int(round((ms / 1000.0) * sr))
        m = n - s0
        t = np.arange(m, dtype=np.float64) / sr
        shell = np.sin(2.0 * math.pi * (195.0 * t - 0.02 * 90.0 * np.exp(-t / 0.02))) * np.exp(-t / 0.065)
        wire = fft_bandpass(rng.standard_normal(m), 950.0, 6800.0, sr, order=2)
        wire = (wire / (np.max(np.abs(wire)) + 1e-9)) * np.exp(-t / 0.085)
        hit = soft_clip((0.45 * shell + 0.75 * wire) * vel * 0.36, drive=1.2)
        out[s0:] += pan_mono_to_stereo(hit, pan)
    return apply_fade(out, 0.001, 0.03, sr)


def synth_shaker_16th(vel: float, pan: float, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    n = int(round(0.065 * sr))
    t = np.arange(n, dtype=np.float64) / sr
    noise = fft_bandpass(rng.standard_normal(n), 4800.0, 11500.0, sr, order=3)
    noise /= (np.max(np.abs(noise)) + 1e-9)
    env = (np.minimum(1.0, t / 0.006) ** 1.5) * np.exp(-t / 0.018) * vel * 0.095
    return pan_mono_to_stereo(noise * env, pan)


def synth_cymbal_crash(vel: float, dur_sec: float, rng: np.random.Generator, reverse: bool = False, sr: int = SR) -> np.ndarray:
    """Lush wide bronze cinematic cymbal wash (forward crash or reverse shimmer swell)."""
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)
    # Inharmonic bronze partials + airy metallic shimmer
    modal_freqs = [3120.0, 4280.0, 5690.0, 6840.0, 8110.0, 9650.0]
    for ch in range(2):
        shimmer = fft_bandpass(rng.standard_normal(n), 2800.0, 12800.0, sr, order=3)
        shimmer /= (np.max(np.abs(shimmer)) + 1e-9)
        rings = np.zeros(n, dtype=np.float64)
        for mf in modal_freqs:
            f_ch = mf * (1.0 + rng.uniform(-0.012, 0.012))
            rings += 0.14 * np.sin(2.0 * math.pi * f_ch * t + rng.uniform(0, 2 * math.pi))
        out[:, ch] = 0.78 * shimmer + 0.22 * rings

    if reverse:
        prog = t / max(dur_sec, 1e-4)
        env = (prog ** 2.8) * np.minimum(1.0, (dur_sec - t) / 0.012)
        # Expand stereo width smoothly from 30% -> 100% across reverse swell!
        mid = 0.5 * (out[:, 0] + out[:, 1])
        side = 0.5 * (out[:, 0] - out[:, 1]) * (0.30 + 0.90 * prog)
        out = np.column_stack([mid + side, mid - side])
    else:
        env = np.minimum(1.0, t / 0.012) * np.exp(-t / (dur_sec * 0.36))

    return apply_fade(out * env[:, None] * vel * 0.22, 0.005, 0.025, sr)


def synth_crystalline_bell(freq: float, dur_sec: float, gain_db: float, sr: int = SR) -> np.ndarray:
    """Haunting ethereal crystalline harmonic bell (for Silence Drop E6 & Title Sting)."""
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    # Pure glassy sine fundamental + gentle octave shimmer overtone
    l_sig = (
        np.sin(2.0 * math.pi * freq * t) * np.exp(-t / (dur_sec * 0.62))
        + 0.22 * np.sin(2.0 * math.pi * (freq * 2.001) * t + 0.4) * np.exp(-t / (dur_sec * 0.38))
        + 0.08 * np.sin(2.0 * math.pi * (freq * 3.002) * t + 1.1) * np.exp(-t / (dur_sec * 0.25))
    )
    r_sig = (
        np.sin(2.0 * math.pi * (freq * 1.0008) * t + 0.25) * np.exp(-t / (dur_sec * 0.62))
        + 0.22 * np.sin(2.0 * math.pi * (freq * 1.999) * t + 1.3) * np.exp(-t / (dur_sec * 0.38))
        + 0.08 * np.sin(2.0 * math.pi * (freq * 2.998) * t + 2.0) * np.exp(-t / (dur_sec * 0.25))
    )
    st = np.column_stack([l_sig, r_sig])
    # Scale to exact target gain_db RMS-referenced peak
    st /= (float(np.max(np.abs(st))) + 1e-12)
    st *= db_to_lin(gain_db)
    return apply_fade(st, 0.012, 0.045, sr)


# ---------------------------------------------------------------------------
# 3. Original 124.286 s Orchestral-Electronic Space Score Composition
# ---------------------------------------------------------------------------
def produce_score(
    storyboard: dict,
    hall_ir: np.ndarray,
    total_samples: int,
    rng: np.random.Generator,
) -> np.ndarray:
    """Compose and render the complete 58-bar 112 BPM cinematic score."""
    print("[SCORE] Composing 124.286 s cinematic space score (D Lydian -> E Lydian)...")
    t_silence_start = float(storyboard["audioMaster"]["silenceDropWindowSec"][0])  # 109.821
    t_silence_end = float(storyboard["audioMaster"]["silenceDropWindowSec"][1])    # 110.893
    gate_fade_ms = float(storyboard["audioMaster"]["silenceDropGateFadeMs"])       # 25.0

    # Separate pre-silence (M01..M05) and post-silence (M07) buffers so hall reverb NEVER bleeds into M06!
    pre_dry = np.zeros((total_samples, 2), dtype=np.float64)
    pre_verb_send = np.zeros((total_samples, 2), dtype=np.float64)
    pre_arp = np.zeros((total_samples, 2), dtype=np.float64)
    pre_perc = np.zeros((total_samples, 2), dtype=np.float64)

    post_dry = np.zeros((total_samples, 2), dtype=np.float64)
    post_verb_send = np.zeros((total_samples, 2), dtype=np.float64)
    post_perc = np.zeros((total_samples, 2), dtype=np.float64)

    def b_sec(beat: float) -> float:
        return beat * BEAT_SEC

    # =========================================================================
    # M01: COLD OPEN (0.000 - 4.286 s, Beats 0..8, D Lydian)
    # Instant Frame-1 awe - NO silence fade-in delay!
    # =========================================================================
    # Warm instant sub breath (D2 + D1)
    n_m01 = int(round(4.4 * SR))
    t_m01 = np.arange(n_m01, dtype=np.float64) / SR
    sub_m01 = (0.55 * np.sin(2.0 * math.pi * note_to_hz("D2") * t_m01)
               + 0.35 * np.sin(2.0 * math.pi * note_to_hz("D1") * t_m01))
    sub_m01 *= np.minimum(1.0, t_m01 / 0.035) * np.exp(-np.maximum(0.0, t_m01 - 3.6) / 0.35) * 0.24
    add_stereo_clip(pre_dry, np.column_stack([sub_m01, sub_m01]), 0.0)

    # Shimmering instant airy Lydian pad (Dmaj7#11 -> E/D)
    pad_m01_a = synth_velvet_pad(
        [note_to_hz(x) for x in ["D3", "F#3", "A3", "C#4", "G#4"]],
        dur_sec=b_sec(4.0), amp=0.22, rng=rng, fc_start=1100.0, fc_end=2100.0, atk_sec=0.06, rel_sec=0.8
    )
    pad_m01_b = synth_velvet_pad(
        [note_to_hz(x) for x in ["D3", "G#3", "B3", "E4", "F#4"]],
        dur_sec=b_sec(4.0), amp=0.24, rng=rng, fc_start=1200.0, fc_end=2400.0, atk_sec=0.25, rel_sec=0.9
    )
    add_stereo_clip(pre_dry, pad_m01_a * 0.72, 0.0)
    add_stereo_clip(pre_verb_send, pad_m01_a * 0.60, 0.0)
    add_stereo_clip(pre_dry, pad_m01_b * 0.72, b_sec(4.0))
    add_stereo_clip(pre_verb_send, pad_m01_b * 0.60, b_sec(4.0))

    # Delicate felt-piano pickup arpeggio starting IMMEDIATELY at Frame 1 (0.00 s)!
    m01_piano = [
        (0.00, "D4", 1.6, 0.72), (0.60, "F#4", 1.5, 0.68), (1.20, "A4", 1.6, 0.74),
        (2.00, "C#5", 1.7, 0.78), (2.75, "G#5", 2.0, 0.70),
        (4.00, "E4", 1.6, 0.72), (4.75, "G#4", 1.5, 0.70), (5.50, "B4", 1.6, 0.74),
        (6.50, "F#5", 2.1, 0.76),
    ]
    for bt, nt, dur_b, vel in m01_piano:
        pnote = synth_felt_piano_note(note_to_hz(nt), b_sec(dur_b), vel, rng)
        add_stereo_clip(pre_dry, pnote * 0.78, b_sec(bt))
        add_stereo_clip(pre_verb_send, pnote * 0.52, b_sec(bt))

    # =========================================================================
    # M02: ACT 1 - WONDER TO PRE-LAUNCH TENSION (4.286 - 27.857 s, Bars 3..13)
    # Half-time 56 BPM warmth -> Bar 6 bass -> Bar 9 heartbeat -> Bars 12-13 taiko riser
    # =========================================================================
    act1_bars = [
        # (bar_num, bass_note, chord_notes, piano_arp_notes, energy)
        (3,  "D2",  ["D3", "F#3", "A3", "C#4"], ["D4", "A4", "F#4", "C#5", "A4", "G#4"], 0.30),
        (4,  "D2",  ["D3", "G#3", "B3", "E4"],  ["E4", "B4", "G#4", "F#5", "E5", "B4"],  0.34),
        (5,  "B1",  ["B2", "F#3", "A3", "C#4"], ["B3", "F#4", "D4", "C#5", "A4", "F#4"], 0.38),
        (6,  "G1",  ["G2", "D3", "F#3", "B3"],  ["G3", "D4", "B4", "C#5", "B4", "F#4"],  0.44),
        (7,  "D2",  ["D3", "F#3", "A3", "C#4"], ["D4", "A4", "F#5", "C#5", "A4", "F#4"], 0.48),
        (8,  "D2",  ["D3", "G#3", "B3", "E4"],  ["E4", "B4", "G#5", "F#5", "E5", "B4"],  0.52),
        (9,  "B1",  ["B2", "D3", "F#3", "A3"],  ["B3", "F#4", "A4", "D5", "C#5", "A4"],  0.58),
        (10, "G1",  ["G2", "D3", "F#3", "B3"],  ["G3", "D4", "B4", "F#5", "D5", "B4"],  0.64),
        (11, "A1",  ["A2", "D3", "E3", "A3"],   ["A3", "E4", "D5", "A4", "E5", "D5"],   0.72),
        (12, "A1",  ["A2", "D3", "E3", "B3"],   ["A3", "E4", "B4", "D5", "E5", "G#5"],  0.84),
        (13, "A1",  ["A2", "C#3", "E3", "G3"],  ["A4", "C#5", "E5", "G5", "A5", "C#6"], 0.96),
    ]

    for bar_num, bass_nt, chord_nts, arp_nts, energy in act1_bars:
        bar_start_beat = (bar_num - 1) * 4.0
        t0 = b_sec(bar_start_beat)

        # Warm cello drone + evolving velvet pad
        pad_c = synth_velvet_pad(
            [note_to_hz(x) for x in chord_nts],
            dur_sec=BAR_SEC, amp=0.16 + 0.14 * energy, rng=rng,
            fc_start=900.0 + 700.0 * energy, fc_end=1600.0 + 1400.0 * energy,
            atk_sec=0.35, rel_sec=0.75
        )
        add_stereo_clip(pre_dry, pad_c * 0.72, t0)
        add_stereo_clip(pre_verb_send, pad_c * 0.55, t0)

        # Warm bowed cello drone foundation
        cello_c = synth_strings_chord(
            [note_to_hz(bass_nt), note_to_hz(bass_nt) * 2.0],
            dur_sec=BAR_SEC, amp=0.18 + 0.14 * energy, rng=rng,
            fc_start=700.0 + 500.0 * energy, fc_end=1150.0 + 900.0 * energy,
            atk_sec=0.30, rel_sec=0.55
        )
        add_stereo_clip(pre_dry, cello_c * 0.76, t0)
        add_stereo_clip(pre_verb_send, cello_c * 0.42, t0)

        # Intimate felt piano motifs (6 expressive notes per bar)
        piano_beats = [0.0, 0.75, 1.5, 2.0, 2.75, 3.5]
        for idx, pb in enumerate(piano_beats):
            nt = arp_nts[idx % len(arp_nts)]
            vel = (0.58 + 0.24 * energy) * (1.0 if idx in (0, 3) else 0.78)
            pn = synth_felt_piano_note(note_to_hz(nt), b_sec(1.2), vel, rng)
            add_stereo_clip(pre_dry, pn * 0.76, b_sec(bar_start_beat + pb))
            add_stereo_clip(pre_verb_send, pn * 0.46, b_sec(bar_start_beat + pb))

        # Bar 6+: warm low analog bass pulse enters smoothly
        if bar_num >= 6:
            pulse_step = 1.0 if bar_num < 10 else 0.5
            steps = int(round(4.0 / pulse_step))
            for s in range(steps):
                vel = (0.42 + 0.42 * energy) * (1.0 if s % 2 == 0 else 0.65)
                bn = synth_warm_bass_note(
                    note_to_hz(bass_nt), b_sec(pulse_step * 0.85), vel, rng,
                    fc_peak=450.0 + 750.0 * energy
                )
                add_stereo_clip(pre_dry, bn, b_sec(bar_start_beat + s * pulse_step))

        # Bar 7+: upper bowed strings blossom warmly
        if bar_num >= 7:
            hi_nts = [note_to_hz(x) * 2.0 for x in chord_nts[-2:]]
            str_hi = synth_strings_chord(
                hi_nts, dur_sec=BAR_SEC, amp=0.14 + 0.22 * energy, rng=rng,
                fc_start=1500.0 + 900.0 * energy, fc_end=2600.0 + 1400.0 * energy,
                atk_sec=0.40, rel_sec=0.60
            )
            add_stereo_clip(pre_dry, str_hi * 0.68, t0)
            add_stereo_clip(pre_verb_send, str_hi * 0.56, t0)

        # Bar 9+: French horn pedal warmth + muted rhythmic heartbeat pulse
        if bar_num >= 9:
            horn_nt = "F#3" if bar_num in (9, 10) else "A3"
            horn = synth_brass_chord(
                [note_to_hz(horn_nt), note_to_hz(horn_nt) * 1.5],
                dur_sec=BAR_SEC, amp=0.14 + 0.22 * energy, rng=rng,
                flare_peak_hz=1200.0 + 1300.0 * energy, atk_sec=0.35, rel_sec=0.50
            )
            add_stereo_clip(pre_dry, horn * 0.72, t0)
            add_stereo_clip(pre_verb_send, horn * 0.48, t0)

        if 9 <= bar_num <= 11:
            # Muted 56 BPM heartbeat double-thump
            for hb, hv in [(0.0, 0.42), (0.5, 0.24), (2.0, 0.46), (2.5, 0.28)]:
                tk = synth_taiko_boom(hv * (0.75 + 0.35 * energy), rng, pitch_hz=50.0)
                add_stereo_clip(pre_perc, tk, b_sec(bar_start_beat + hb))

        # Bars 12-13: Accelerating cinematic taiko + snare roll & riser slamming into 27.857 s!
        if bar_num == 12:
            for s in range(8):  # 8th-note accelerating taiko build
                vel = 0.40 + 0.055 * s
                add_stereo_clip(pre_perc, synth_taiko_boom(vel, rng, pitch_hz=52.0), b_sec(bar_start_beat + s * 0.5))
                if s >= 4:
                    add_stereo_clip(pre_perc, synth_tom_hit(vel * 0.65, -0.4 + 0.2 * (s - 4), rng, 120.0), b_sec(bar_start_beat + s * 0.5))
        elif bar_num == 13:
            # 16th-note crescendo roll across Bar 13 slamming directly into Beat 52 (27.857 s)!
            for s in range(16):
                prog = s / 15.0
                vel = 0.45 + 0.52 * (prog ** 1.3)
                if s % 2 == 0:
                    add_stereo_clip(pre_perc, synth_taiko_boom(vel, rng, pitch_hz=54.0 + 8.0 * prog), b_sec(bar_start_beat + s * 0.25))
                if s >= 6:
                    add_stereo_clip(pre_perc, synth_ensemble_snare(vel * 0.68, rng), b_sec(bar_start_beat + s * 0.25))
            # Reverse cymbal swell into Liftoff (27.857 s)
            rc = synth_cymbal_crash(0.95, BAR_SEC, rng, reverse=True)
            add_stereo_clip(pre_perc, rc, t0)

    # =========================================================================
    # M03: ACT 2 - DRIVING 112 BPM PROPULSION (27.857 - 72.857 s, Bars 14..34)
    # Detonates on Beat 52 (27.857 s)! D Lydian heroic momentum.
    # =========================================================================
    # Exact 21-bar harmonic map (Bars 14..34)
    act2_chords = [
        # (bar, bass, pad_chord, arp_pool, horn_notes, groove_mode)
        (14, "D1",  ["D3", "F#3", "A3", "D4"],  ["D4", "F#4", "A4", "D5", "C#5", "A4"], ["D3", "A3", "D4"], "full"),
        (15, "D1",  ["D3", "F#3", "A3", "E4"],  ["D4", "F#4", "A4", "E5", "D5", "A4"],  ["F#3", "A3", "D4"], "full"),
        (16, "C#2", ["A2", "E3", "A3", "C#4"],  ["C#4", "E4", "A4", "C#5", "E5", "A4"], ["C#3", "A3", "E4"], "full"),
        (17, "B1",  ["B2", "D3", "F#3", "A3"],  ["B3", "D4", "F#4", "A4", "D5", "F#4"], ["B2", "F#3", "D4"], "full"),
        (18, "G1",  ["G2", "B2", "D3", "F#3", "A3"], ["G4", "B4", "D5", "F#5", "A5", "D5"], ["G3", "D4", "A4"], "full"),
        (19, "G#1", ["E2", "G#2", "B2", "E3", "F#3"], ["G#4", "B4", "E5", "F#5", "G#5", "B4"], ["G#3", "B3", "E4"], "full"),
        (20, "A1",  ["A2", "D3", "E3", "A3"],   ["A4", "D5", "E5", "A5", "E5", "D5"],   ["A3", "D4", "E4"], "build"),

        (21, "D1",  ["D3", "F#3", "A3", "C#4"], ["D4", "F#4", "A4", "C#5", "F#5", "A4"], ["D3", "A3", "F#4"], "full"),
        (22, "C#2", ["A2", "E3", "A3", "C#4"],  ["C#4", "E4", "A4", "E5", "C#5", "A4"], ["C#3", "E3", "A3"], "full"),
        (23, "B1",  ["B2", "D3", "F#3", "A3"],  ["B3", "F#4", "A4", "D5", "A4", "F#4"], ["B2", "F#3", "A3"], "light"),
        (24, "G1",  ["G2", "B2", "D3", "F#3", "A3"], ["G4", "A4", "B4", "D5", "F#5", "D5"], ["G3", "B3", "F#4"], "full"),
        (25, "G#1", ["E2", "G#2", "B2", "E3"],  ["E4", "G#4", "B4", "E5", "G#5", "B4"], ["G#3", "E4", "B4"], "full"),
        (26, "G1",  ["G2", "B2", "D3", "A3"],   ["G4", "B4", "D5", "A5", "F#5", "D5"],  ["G3", "D4", "F#4"], "full"),
        (27, "A1",  ["A2", "D3", "E3", "A3"],   ["A4", "D5", "E5", "A5", "G#5", "E5"],  ["A3", "E4", "A4"], "build"),

        (28, "D1",  ["D3", "F#3", "A3", "D4"],  ["D4", "F#4", "A4", "D5", "F#5", "A4"], ["D3", "A3", "D4"], "full"),
        (29, "C#2", ["A2", "E3", "A3", "C#4"],  ["C#4", "E4", "A4", "C#5", "E5", "A4"], ["C#3", "A3", "E4"], "full"),
        (30, "B1",  ["B2", "D3", "F#3", "A3"],  ["B3", "D4", "F#4", "A4", "D5", "A4"],  ["B2", "F#3", "D4"], "full"),
        (31, "G1",  ["G2", "B2", "D3", "F#3", "A3"], ["G4", "B4", "D5", "F#5", "A5", "F#5"], ["G3", "D4", "A4"], "full"),
        (32, "G#1", ["E2", "G#2", "B2", "E3"],  ["G#4", "B4", "E5", "G#5", "F#5", "E5"], ["G#3", "B3", "E4"], "full"),
        (33, "A1",  ["A2", "C#3", "E3", "A3"],  ["A4", "C#5", "E5", "A5", "E5", "C#5"], ["A3", "C#4", "E4"], "full"),
        (34, "B1",  ["B2", "E3", "F#3", "B3"],  ["B4", "D#5", "F#5", "B5", "A5", "F#5"], ["B3", "D#4", "F#4"], "pivot_fill"),
    ]

    # Crash on exact Liftoff (Beat 52 = 27.857 s)
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.95, 2.8, rng, reverse=False), b_sec(52.0))
    # Phrase crashes on Comet 67P arrival (Bar 21) & Mars/Glider lift (Bar 28)
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.75, 2.4, rng, reverse=False), b_sec(20 * 4.0))
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.78, 2.4, rng, reverse=False), b_sec(27 * 4.0))

    for bar_num, bass_nt, chord_nts, arp_pool, horn_nts, gmode in act2_chords:
        bs_beat = (bar_num - 1) * 4.0
        t0 = b_sec(bs_beat)
        e_lift = 0.78 + 0.22 * ((bar_num - 14) / 20.0)

        # Warm analog pad bed
        pad_c = synth_velvet_pad(
            [note_to_hz(x) for x in chord_nts],
            dur_sec=BAR_SEC, amp=0.22 * e_lift, rng=rng,
            fc_start=1500.0, fc_end=2800.0, atk_sec=0.14, rel_sec=0.45
        )
        add_stereo_clip(pre_dry, pad_c * 0.70, t0)
        add_stereo_clip(pre_verb_send, pad_c * 0.44, t0)

        # Driving 8th-note warm muted analog synth bassline + mono sub punch
        bass_hz = note_to_hz(bass_nt)
        if bass_hz < 36.0:
            bass_hz *= 2.0  # keep fundamental punchy 36-75 Hz
        for e8 in range(8):
            acc = [1.0, 0.56, 0.86, 0.58, 0.94, 0.58, 0.82, 0.64][e8]
            if gmode == "light" and e8 in (1, 3, 5, 7):
                acc *= 0.45
            bn = synth_warm_bass_note(bass_hz, b_sec(0.42), acc * 0.90 * e_lift, rng, fc_peak=1350.0)
            add_stereo_clip(pre_dry, bn, b_sec(bs_beat + e8 * 0.5))

        # Sparkling 16th-note stereo arpeggios (panning softly L/R into ping-pong delay)
        for s16 in range(16):
            nt = arp_pool[(s16 + (bar_num % 3)) % len(arp_pool)]
            vel = (0.72 if s16 % 4 == 0 else (0.54 if s16 % 2 == 0 else 0.38)) * e_lift
            pan = math.sin(s16 * 0.65) * 0.68
            plk = synth_arp_pluck(note_to_hz(nt), b_sec(0.24), vel, pan, rng, fc_peak=3200.0)
            add_stereo_clip(pre_arp, plk, b_sec(bs_beat + s16 * 0.25))

        # Heroic French horn swells on key chord changes
        if bar_num in (14, 15, 18, 19, 21, 25, 28, 30, 32, 34):
            h_amp = 0.26 * e_lift * (1.18 if bar_num in (14, 15, 34) else 0.95)
            h_ch = synth_brass_chord(
                [note_to_hz(x) for x in horn_nts],
                dur_sec=BAR_SEC * 0.92, amp=h_amp, rng=rng,
                flare_peak_hz=2600.0, atk_sec=0.18, rel_sec=0.45
            )
            add_stereo_clip(pre_dry, h_ch * 0.72, t0)
            add_stereo_clip(pre_verb_send, h_ch * 0.46, t0)

        # Punchy 112 BPM cinematic taiko / tom / snare groove
        if gmode == "light":
            # Breezy microgravity groove (Bar 23)
            add_stereo_clip(pre_perc, synth_taiko_boom(0.65, rng, 52.0), b_sec(bs_beat + 0.0))
            add_stereo_clip(pre_perc, synth_tom_hit(0.50, 0.35, rng, 130.0), b_sec(bs_beat + 2.0))
            add_stereo_clip(pre_perc, synth_tom_hit(0.45, -0.35, rng, 108.0), b_sec(bs_beat + 3.5))
        else:
            # Driving cinematic groove
            add_stereo_clip(pre_perc, synth_taiko_boom(0.92 * e_lift, rng, 50.0), b_sec(bs_beat + 0.0))
            add_stereo_clip(pre_perc, synth_tom_hit(0.62 * e_lift, -0.35, rng, 118.0), b_sec(bs_beat + 1.5))
            add_stereo_clip(pre_perc, synth_ensemble_snare(0.84 * e_lift, rng), b_sec(bs_beat + 2.0))
            add_stereo_clip(pre_perc, synth_taiko_boom(0.72 * e_lift, rng, 54.0), b_sec(bs_beat + 2.0))
            add_stereo_clip(pre_perc, synth_tom_hit(0.58 * e_lift, 0.40, rng, 105.0), b_sec(bs_beat + 3.0))
            add_stereo_clip(pre_perc, synth_taiko_boom(0.68 * e_lift, rng, 52.0), b_sec(bs_beat + 3.5))
            if gmode == "build":
                for q in [2.5, 3.25, 3.75]:
                    add_stereo_clip(pre_perc, synth_tom_hit(0.68, -0.3 + 0.2 * q, rng, 128.0), b_sec(bs_beat + q))
            elif gmode == "pivot_fill":
                # Bar 34 crisp cinematic drum fill launching UP +2 semitones into Act 3 (72.857 s)!
                for idx, q in enumerate([2.0, 2.5, 2.75, 3.0, 3.25, 3.5, 3.75]):
                    f_vel = 0.65 + 0.06 * idx
                    add_stereo_clip(pre_perc, synth_ensemble_snare(f_vel, rng), b_sec(bs_beat + q))
                    add_stereo_clip(pre_perc, synth_taiko_boom(f_vel * 0.85, rng, 56.0 + 4.0 * idx), b_sec(bs_beat + q))
                add_stereo_clip(pre_perc, synth_cymbal_crash(0.90, b_sec(2.0), rng, reverse=True), b_sec(bs_beat + 2.0))

        # Crisp subtle 16th-note stereo shaker shimmer
        for s16 in range(16):
            sh_vel = (0.65 if s16 % 4 == 2 else 0.35) * e_lift
            add_stereo_clip(pre_perc, synth_shaker_16th(sh_vel, -0.45 if s16 % 2 == 0 else 0.45, rng), b_sec(bs_beat + s16 * 0.25))

    # Soaring Bowed-String Countermelody (The Signature Odyssey D Lydian Theme across Act 2!)
    act2_melody = [
        # Liftoff heroic statement (Bars 14-17, no VO during Bars 14-15!)
        (52.0, ["D5", "D4"], 2.0, 0.34), (54.0, ["F#5", "F#4"], 1.0, 0.32), (55.0, ["A5", "A4"], 1.0, 0.34),
        (56.0, ["G#5", "G#4"], 1.5, 0.36), (57.5, ["A5", "A4"], 1.5, 0.35), (59.0, ["C#6", "C#5"], 1.0, 0.36),
        (60.0, ["E5", "E4"], 3.5, 0.26), (64.0, ["D5", "D4"], 3.5, 0.26),
        # Saturn Rings & Warp shimmer line (Bars 18-20)
        (68.0, ["B4", "B5"], 2.0, 0.28), (70.0, ["C#5", "C#6"], 2.0, 0.30),
        (72.0, ["B4", "B5"], 2.0, 0.30), (74.0, ["G#4", "G#5"], 2.0, 0.32),
        (76.0, ["A4", "A5"], 3.8, 0.34),
        # Mars / Titan / Io / Enceladus soaring arc (Bars 27-34)
        (108.0, ["D5", "D4"], 2.0, 0.28), (110.0, ["F#5", "F#4"], 2.0, 0.30),
        (112.0, ["E5", "E4"], 2.0, 0.30), (114.0, ["C#5", "C#4"], 2.0, 0.28),
        (116.0, ["D5", "D4"], 3.5, 0.30), (120.0, ["A4", "A5"], 3.5, 0.32),
        (124.0, ["B4", "B5"], 3.5, 0.34), (128.0, ["C#5", "C#6"], 3.5, 0.36),
        (132.0, ["D#5", "D#6"], 3.8, 0.40),  # Leading tone launching into E Lydian!
    ]
    for st_bt, nts, dur_b, amp in act2_melody:
        st_m = synth_strings_chord(
            [note_to_hz(x) for x in nts],
            dur_sec=b_sec(dur_b), amp=amp, rng=rng,
            fc_start=2000.0, fc_end=3800.0, atk_sec=0.14, rel_sec=0.38
        )
        add_stereo_clip(pre_dry, st_m * 0.68, b_sec(st_bt))
        add_stereo_clip(pre_verb_send, st_m * 0.56, b_sec(st_bt))

    # =========================================================================
    # M04: ACT 3 - E LYDIAN (+2 SEMITONES!) CRESCENDO (72.857 - 107.143 s, Bars 35..50)
    # Unmistakable euphoric key lift at exact Beat 136 (72.857 s)!
    # =========================================================================
    add_stereo_clip(pre_perc, synth_cymbal_crash(1.0, 2.8, rng, reverse=False), b_sec(136.0))
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.90, 2.4, rng, reverse=False), b_sec(168.0))  # Bar 43 lift

    act3_chords = [
        # (bar, bass_list_per_beat, chord_nts, arp_pool, brass_nts)
        (35, ["C#2"]*4, ["C#3", "E3", "G#3", "B3", "E4"],  ["E5", "G#5", "B5", "E6", "B5", "G#5"], ["C#3", "G#3", "E4"]),
        (36, ["A1"]*4,  ["A2", "E3", "G#3", "B3", "C#4"],  ["A4", "C#5", "E5", "G#5", "B5", "E5"], ["A2", "E3", "B3"]),
        (37, ["E1"]*4,  ["E2", "B2", "G#3", "B3", "F#4"],  ["E5", "F#5", "G#5", "B5", "E6", "B5"], ["E3", "B3", "G#4"]),
        (38, ["E1"]*4,  ["E2", "A#2", "C#3", "F#3", "A#3"],["F#5", "A#5", "C#6", "E6", "C#6", "A#5"],["F#3", "A#3", "C#4"]),
        (39, ["C#2"]*4, ["C#3", "E3", "G#3", "B3"],        ["C#5", "E5", "G#5", "B5", "E6", "B5"], ["C#3", "G#3", "B3"]),
        (40, ["A1"]*4,  ["A2", "E3", "G#3", "B3", "C#4"],  ["A4", "B4", "C#5", "E5", "G#5", "E5"], ["A2", "E3", "C#4"]),
        (41, ["B1"]*4,  ["B2", "E3", "F#3", "B3"],         ["B4", "E5", "F#5", "B5", "E6", "F#5"], ["B2", "F#3", "E4"]),
        (42, ["A#1"]*4, ["A#2", "E3", "G#3", "C#4"],       ["A#4", "C#5", "E5", "G#5", "C#6", "E5"],["A#2", "E3", "G#3"]),

        (43, ["C#2"]*4, ["C#3", "E3", "G#3", "B3", "E4"],  ["E5", "G#5", "B5", "D#6", "E6", "B5"], ["C#3", "G#3", "E4"]),
        (44, ["A1"]*4,  ["A2", "E3", "G#3", "B3", "C#4"],  ["A4", "C#5", "E5", "G#5", "B5", "E6"], ["A2", "E3", "B3"]),
        (45, ["E1"]*4,  ["E2", "B2", "G#3", "B3", "F#4"],  ["E5", "G#5", "B5", "F#6", "E6", "B5"], ["E3", "B3", "G#4"]),
        (46, ["E1"]*4,  ["E2", "A#2", "C#3", "F#3", "A#3"],["F#5", "A#5", "C#6", "F#6", "C#6", "A#5"],["F#3", "A#3", "F#4"]),
        (47, ["C#2"]*4, ["C#3", "E3", "G#3", "B3", "E4"],  ["C#5", "E5", "G#5", "B5", "E6", "G#5"],["C#3", "G#3", "E4"]),
        (48, ["A1"]*4,  ["A2", "E3", "G#3", "B3", "C#4"],  ["A4", "C#5", "E5", "G#5", "B5", "C#6"],["A2", "E3", "C#4"]),
        # Bars 49-50: Climbing chromatic bass tension ascent slamming into M05 Climax Riser!
        (49, ["G#1", "A1", "A#1", "B1"], ["B2", "E3", "F#3", "B3", "D#4"], ["B4", "E5", "F#5", "B5", "D#6", "F#5"], ["B2", "F#3", "D#4"]),
        (50, ["B1", "C2", "C#2", "D#2"], ["A#2", "E3", "G#3", "B3", "D#4"], ["A#4", "C#5", "E5", "G#5", "B5", "D#6"], ["B2", "F#3", "B3"]),
    ]

    for bar_num, bass_q, chord_nts, arp_pool, brass_nts in act3_chords:
        bs_beat = (bar_num - 1) * 4.0
        t0 = b_sec(bs_beat)
        e_grow = 0.88 + 0.18 * ((bar_num - 35) / 15.0)
        is_climb = bar_num >= 49

        # High-energy wide velvet synth pad
        pad_c = synth_velvet_pad(
            [note_to_hz(x) for x in chord_nts],
            dur_sec=BAR_SEC, amp=0.26 * e_grow, rng=rng,
            fc_start=1900.0, fc_end=3500.0, atk_sec=0.10, rel_sec=0.38
        )
        add_stereo_clip(pre_dry, pad_c * 0.72, t0)
        add_stereo_clip(pre_verb_send, pad_c * 0.48, t0)

        # Driving 8th-note bassline (climbing chromatically on Bars 49-50!)
        for e8 in range(8):
            b_nt = bass_q[e8 // 2]
            b_hz = note_to_hz(b_nt)
            if b_hz < 38.0:
                b_hz *= 2.0
            acc = [1.0, 0.72, 0.92, 0.72, 0.98, 0.72, 0.90, 0.78][e8]
            bn = synth_warm_bass_note(b_hz, b_sec(0.40), acc * 0.95 * e_grow, rng, fc_peak=1600.0)
            add_stereo_clip(pre_dry, bn, b_sec(bs_beat + e8 * 0.5))

        # Compounding 16th-note string/synth ostinato + shimmering stereo arps
        for s16 in range(16):
            nt = arp_pool[s16 % len(arp_pool)]
            vel = (0.82 if s16 % 4 == 0 else (0.62 if s16 % 2 == 0 else 0.45)) * e_grow
            pan = math.cos(s16 * 0.78) * 0.78
            plk = synth_arp_pluck(note_to_hz(nt), b_sec(0.22), vel, pan, rng, fc_peak=3900.0)
            add_stereo_clip(pre_arp, plk, b_sec(bs_beat + s16 * 0.25))

        # Motoric 16th-note bowed string ostinato bed (E Lydian pulse)
        ost_nts = [note_to_hz(x) for x in chord_nts[-3:]]
        str_ost = synth_strings_chord(
            ost_nts, dur_sec=BAR_SEC, amp=0.25 * e_grow, rng=rng,
            fc_start=2300.0, fc_end=4200.0, atk_sec=0.08, rel_sec=0.28,
            tremolo_hz=(BPM / 60.0) * 4.0  # locked 16th-note rhythmic bow pulse!
        )
        add_stereo_clip(pre_dry, str_ost * 0.65, t0)
        add_stereo_clip(pre_verb_send, str_ost * 0.48, t0)

        # Heroic brass stabs & swells
        br_dur = BAR_SEC * (0.45 if is_climb else 0.88)
        br = synth_brass_chord(
            [note_to_hz(x) for x in brass_nts],
            dur_sec=br_dur, amp=0.30 * e_grow, rng=rng,
            flare_peak_hz=3300.0, atk_sec=0.10, rel_sec=0.38
        )
        add_stereo_clip(pre_dry, br * 0.74, t0)
        add_stereo_clip(pre_verb_send, br * 0.48, t0)
        if is_climb:
            br2 = synth_brass_chord(
                [note_to_hz(x) * 1.122 for x in brass_nts],
                dur_sec=BAR_SEC * 0.45, amp=0.32 * e_grow, rng=rng,
                flare_peak_hz=3600.0, atk_sec=0.08, rel_sec=0.32
            )
            add_stereo_clip(pre_dry, br2 * 0.74, b_sec(bs_beat + 2.0))
            add_stereo_clip(pre_verb_send, br2 * 0.48, b_sec(bs_beat + 2.0))

        # Double-pulse syncopated taiko & wide ensemble snare/clap groove
        if not is_climb:
            for tb, tv in [(0.0, 1.0), (0.75, 0.62), (1.5, 0.72), (2.0, 0.85), (3.0, 0.78), (3.5, 0.82)]:
                add_stereo_clip(pre_perc, synth_taiko_boom(tv * e_grow, rng, 52.0), b_sec(bs_beat + tb))
            add_stereo_clip(pre_perc, synth_ensemble_snare(0.92 * e_grow, rng), b_sec(bs_beat + 1.0))
            add_stereo_clip(pre_perc, synth_ensemble_snare(0.96 * e_grow, rng), b_sec(bs_beat + 3.0))
            add_stereo_clip(pre_perc, synth_tom_hit(0.68 * e_grow, -0.45, rng, 132.0), b_sec(bs_beat + 2.5))
            add_stereo_clip(pre_perc, synth_tom_hit(0.72 * e_grow, 0.45, rng, 112.0), b_sec(bs_beat + 3.75))
        else:
            # Relentless Bars 49-50 tension ascent percussion
            step = 0.5 if bar_num == 49 else 0.25
            n_hits = int(round(4.0 / step))
            for k in range(n_hits):
                p = k / max(n_hits - 1, 1)
                v = (0.68 + 0.36 * p) * e_grow
                add_stereo_clip(pre_perc, synth_taiko_boom(v, rng, 54.0 + 10.0 * p), b_sec(bs_beat + k * step))
                if k % 2 == 0 or bar_num == 50:
                    add_stereo_clip(pre_perc, synth_ensemble_snare(v * 0.78, rng), b_sec(bs_beat + k * step))

        for s16 in range(16):
            add_stereo_clip(
                pre_perc,
                synth_shaker_16th((0.72 if s16 % 2 == 0 else 0.44) * e_grow, -0.55 if s16 % 2 == 0 else 0.55, rng),
                b_sec(bs_beat + s16 * 0.25)
            )

    # Soaring E Lydian (+2 semitones!) Odyssey Upper-Octave Melody across Act 3
    act3_melody = [
        (136.0, ["E5", "E6"], 2.0, 0.36), (138.0, ["G#5", "G#6"], 1.0, 0.34), (139.0, ["B5", "B4"], 1.0, 0.36),
        (140.0, ["A#5", "A#4"], 2.0, 0.36), (142.0, ["B5", "B4"], 2.0, 0.38),
        (144.0, ["E5", "G#5"], 3.5, 0.34), (148.0, ["F#5", "A#5"], 3.8, 0.36),
        (168.0, ["E5", "E6"], 2.0, 0.36), (170.0, ["G#5", "G#6"], 2.0, 0.38),
        (172.0, ["B5", "B4"], 2.0, 0.38), (174.0, ["A#5", "A#4"], 2.0, 0.40),
        (176.0, ["B5", "E6"], 3.8, 0.40), (180.0, ["D#6", "F#5"], 3.8, 0.40),
        (184.0, ["E6", "G#5"], 3.8, 0.42), (188.0, ["C#6", "E5"], 3.8, 0.40),
        (192.0, ["D#6", "F#5"], 3.8, 0.44), (196.0, ["E6", "B5"], 3.8, 0.46),
    ]
    for st_bt, nts, dur_b, amp in act3_melody:
        st_m = synth_strings_chord(
            [note_to_hz(x) for x in nts],
            dur_sec=b_sec(dur_b), amp=amp, rng=rng,
            fc_start=2300.0, fc_end=4500.0, atk_sec=0.10, rel_sec=0.30
        )
        add_stereo_clip(pre_dry, st_m * 0.70, b_sec(st_bt))
        add_stereo_clip(pre_verb_send, st_m * 0.56, b_sec(st_bt))

    # =========================================================================
    # M05: 3-LAYER STACKED CLIMAX RISER (107.143 - 109.821 s, Beats 200..205)
    # Hard-gates at EXACT 109.821 s with a clean 25 ms micro-fade!
    # =========================================================================
    riser_start = b_sec(200.0)   # 107.143 s
    riser_dur = t_silence_start - riser_start  # 2.678 s
    n_r = int(round(riser_dur * SR))
    t_r = np.arange(n_r, dtype=np.float64) / SR
    prog_r = t_r / max(riser_dur, 1e-6)

    # Layer 1: Mono sub pitch climb (40 Hz -> 95 Hz)
    f_sub_r = 40.0 * ((95.0 / 40.0) ** (prog_r ** 1.35))
    ph_sub_r = 2.0 * math.pi * np.cumsum(f_sub_r) / SR
    sub_climb = (0.78 * np.sin(ph_sub_r) + 0.28 * np.sin(2.0 * ph_sub_r)) * (0.28 + 0.72 * (prog_r ** 1.5)) * 0.42
    add_stereo_clip(pre_dry, np.column_stack([sub_climb, sub_climb]), riser_start)

    # Layer 2: Bowed string tremolo climb + harmonic ion whine climb (320 -> 1760 Hz)
    trem_l = np.zeros(n_r, dtype=np.float64)
    trem_r = np.zeros(n_r, dtype=np.float64)
    trem_mod = 0.76 + 0.24 * np.sin(2.0 * math.pi * (9.0 + 7.0 * prog_r) * t_r)
    for base_hz, det, pan in [
        (note_to_hz("B4"), -8, -0.75), (note_to_hz("B4"), 8, 0.75),
        (note_to_hz("E5"), -5, -0.45), (note_to_hz("E5"), 5, 0.45),
        (note_to_hz("A#4"), 0, 0.0),
    ]:
        # Climb a full octave into climax tension
        f_inst = base_hz * (2.0 ** (det / 1200.0)) * (2.0 ** (prog_r ** 1.6))
        ph = 2.0 * math.pi * np.cumsum(f_inst) / SR
        v = (np.sin(ph) + 0.45 * np.sin(2.0 * ph) + 0.22 * np.sin(3.0 * ph)) * trem_mod * (0.20 + 0.80 * (prog_r ** 1.4))
        ang = (pan + 1.0) * 0.25 * math.pi
        trem_l += v * math.cos(ang) * 0.085
        trem_r += v * math.sin(ang) * 0.085
    # Harmonic ion turbine climb (320 -> 1760 Hz)
    f_ion = 320.0 * ((1760.0 / 320.0) ** (prog_r ** 1.7))
    ph_ion = 2.0 * math.pi * np.cumsum(f_ion) / SR
    ion_sig = (0.7 * np.sin(ph_ion) + 0.3 * np.sin(1.5 * ph_ion)) * (prog_r ** 1.9) * 0.16
    riser_mid = np.column_stack([trem_l + ion_sig, trem_r + ion_sig])
    add_stereo_clip(pre_dry, riser_mid * 0.75, riser_start)
    add_stereo_clip(pre_verb_send, riser_mid * 0.55, riser_start)

    # Layer 3: Wide stereo reverse-cymbal shimmer expanding to 100% stereo width
    rc_climax = synth_cymbal_crash(1.25, riser_dur, rng, reverse=True)
    add_stereo_clip(pre_perc, rc_climax, riser_start)

    # Accelerating heartbeat taiko pulses underneath riser
    for rb, rv in [(0.0, 0.78), (1.0, 0.84), (2.0, 0.90), (2.5, 0.88), (3.0, 0.94),
                   (3.5, 0.96), (4.0, 1.00), (4.25, 0.96), (4.5, 1.02), (4.75, 1.05)]:
        add_stereo_clip(pre_perc, synth_taiko_boom(rv, rng, pitch_hz=56.0 + 3.0 * rb), b_sec(200.0 + rb))

    # Apply ping-pong delay to Act 2 & 3 Arp bus and sum pre-silence stems
    pre_arp_wet = apply_pingpong_delay(pre_arp, delay_sec=BEAT_SEC * 0.75, feedback=0.40, wet=0.46, sr=SR)
    pre_verb_in = pre_verb_send + 0.34 * pre_arp_wet + 0.24 * pre_perc
    pre_reverb = fft_convolve_stereo(pre_verb_in, hall_ir)

    score_pre = pre_dry + pre_arp_wet + pre_perc + 0.34 * pre_reverb
    score_pre = stereo_widen(score_pre, width=1.14)
    score_pre = mono_below(score_pre, 120.0, SR)

    # === RAZOR-CLEAN HARD GATE AT EXACT 109.821 s WITH 25 ms COSINE MICRO-FADE ===
    idx_s0 = int(round(t_silence_start * SR))
    idx_s1 = int(round(t_silence_end * SR))
    n_fade = int(round((gate_fade_ms / 1000.0) * SR))
    gate_curve = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, n_fade)))
    score_pre[idx_s0 - n_fade:idx_s0] *= gate_curve[:, None]
    score_pre[idx_s0:] = 0.0

    # =========================================================================
    # M06: THE SILENCE DROP (109.821 - 110.893 s, 1.072 s)
    # Total musical vacuum! ONLY a ghostly -28 dB crystalline high E6 bell tail!
    # =========================================================================
    score_silence = np.zeros((total_samples, 2), dtype=np.float64)
    bell_e6 = synth_crystalline_bell(note_to_hz("E6"), dur_sec=t_silence_end - t_silence_start, gain_db=-28.0, sr=SR)
    add_stereo_clip(score_silence, bell_e6, t_silence_start, SR)

    # =========================================================================
    # M07: HERO ANTHEM BLOOM & TITLE RESOLVE (110.893 - 124.286 s, E Lydian)
    # Towering Emaj9(#11) at exact 110.893 s -> Title Sting 117.857 s -> Felt Piano Resolve -> -inf dB
    # =========================================================================
    m07_chords = [
        # (start_beat, dur_beats, bass_nt, strings_nts, brass_nts, pad_nts, choir_nts, vowel, intensity)
        (207.0, 4.0, "E1",  ["E3", "B3", "G#4", "D#5", "F#5", "A#5"], ["E2", "B2", "G#3", "D#4", "F#4"],
         ["E3", "G#3", "B3", "D#4", "F#4", "A#4"], ["E4", "G#4", "B4", "F#5"], "ah", 1.00),
        (211.0, 3.0, "E1",  ["F#3", "A#3", "C#4", "F#4", "A#4", "C#5"], ["E2", "A#2", "C#3", "F#3", "A#3"],
         ["E3", "A#3", "C#4", "F#4"], ["F#4", "A#4", "C#5", "E5"], "ah", 0.96),
        (214.0, 3.0, "C#1", ["C#3", "G#3", "B3", "E4", "F#4", "G#4"], ["C#2", "G#2", "B2", "E3", "G#3"],
         ["C#3", "E3", "F#3", "G#3", "B3"], ["E4", "G#4", "B4", "E5"], "ooh", 0.88),
        (217.0, 3.0, "A1",  ["A2", "E3", "G#3", "B3", "C#4", "E4"], ["A2", "E3", "B3", "C#4"],
         ["A2", "C#3", "E3", "G#3", "B3"], ["E4", "G#4", "B4", "C#5"], "ooh", 0.84),
        # Title Sting (Beat 220 = 117.857 s): Brass & drums gracefully part -> glowing Emaj9 wash
        (220.0, 6.0, "E1",  ["E3", "B3", "F#4", "G#4", "B4"], ["E2", "B2", "G#3"],
         ["E3", "G#3", "B3", "D#4", "F#4"], ["E4", "G#4", "B4"], "ooh", 0.44),
    ]

    for st_bt, dur_b, b_nt, str_nts, br_nts, pd_nts, ch_nts, vow, inten in m07_chords:
        t0 = b_sec(st_bt)
        dur = b_sec(dur_b)
        is_bloom = (st_bt == 207.0)
        is_title = (st_bt == 220.0)

        # Deep lush sub foundation
        n_sub = int(round((dur + 0.6) * SR))
        t_sub = np.arange(n_sub, dtype=np.float64) / SR
        b_hz = note_to_hz(b_nt)
        if b_hz < 36.0:
            b_hz *= 2.0
        sub_env = np.minimum(1.0, t_sub / (0.015 if is_bloom else 0.12)) * np.where(t_sub <= dur, 1.0, np.exp(-(t_sub - dur) / 0.35))
        sub_sig = (0.72 * np.sin(2.0 * math.pi * b_hz * t_sub) + 0.28 * np.sin(4.0 * math.pi * b_hz * t_sub)) * sub_env * 0.36 * inten
        add_stereo_clip(post_dry, np.column_stack([sub_sig, sub_sig]), t0)

        # Wide octave bowed strings
        st_ch = synth_strings_chord(
            [note_to_hz(x) for x in str_nts],
            dur_sec=dur, amp=0.40 * inten, rng=rng,
            fc_start=2600.0 if is_bloom else 1800.0, fc_end=4800.0 if not is_title else 1400.0,
            atk_sec=0.05 if is_bloom else 0.22, rel_sec=1.3 if is_title else 0.65
        )
        add_stereo_clip(post_dry, st_ch * 0.68, t0)
        add_stereo_clip(post_verb_send, st_ch * 0.62, t0)

        # Soaring warm orchestral brass
        br_ch = synth_brass_chord(
            [note_to_hz(x) for x in br_nts],
            dur_sec=dur * (0.55 if is_title else 0.96), amp=0.42 * inten * (0.50 if is_title else 1.0), rng=rng,
            flare_peak_hz=3500.0 if not is_title else 1300.0,
            atk_sec=0.06 if is_bloom else 0.18, rel_sec=0.95
        )
        add_stereo_clip(post_dry, br_ch * 0.72, t0)
        add_stereo_clip(post_verb_send, br_ch * 0.56, t0)

        # Lush analog polysynth pad
        pd_ch = synth_velvet_pad(
            [note_to_hz(x) for x in pd_nts],
            dur_sec=dur, amp=0.30 * inten, rng=rng,
            fc_start=2400.0 if is_bloom else 1600.0, fc_end=3400.0 if not is_title else 1100.0,
            atk_sec=0.05 if is_bloom else 0.22, rel_sec=1.5 if is_title else 0.75
        )
        add_stereo_clip(post_dry, pd_ch * 0.70, t0)
        add_stereo_clip(post_verb_send, pd_ch * 0.54, t0)

        # Formant-filtered airy wordless choir ('Ah' -> 'Ooh')
        ch_sig = synth_choir_chord(
            [note_to_hz(x) for x in ch_nts],
            dur_sec=dur, amp=0.38 * inten * (0.65 if is_title else 1.0), rng=rng,
            vowel=vow, atk_sec=0.14 if is_bloom else 0.30, rel_sec=1.4 if is_title else 0.8
        )
        add_stereo_clip(post_dry, ch_sig * 0.62, t0)
        add_stereo_clip(post_verb_send, ch_sig * 0.74, t0)

    # Grand Final Statement of the E Lydian Odyssey Theme on High Strings + Horns
    hero_melody = [
        (207.0, ["E5", "E6"], 1.5, 0.36), (208.5, ["G#5", "G#6"], 1.0, 0.36), (209.5, ["B5", "B4"], 1.5, 0.38),
        (211.0, ["A#5", "A#4"], 1.5, 0.38), (212.5, ["B5", "B4"], 1.5, 0.38),
        (214.0, ["D#6", "D#5"], 1.5, 0.36), (215.5, ["E6", "E5"], 1.5, 0.36),
        (217.0, ["C#6", "E5"], 3.0, 0.34), (220.0, ["B5", "E5"], 3.5, 0.22),
    ]
    for st_bt, nts, dur_b, amp in hero_melody:
        hm = synth_strings_chord(
            [note_to_hz(x) for x in nts],
            dur_sec=b_sec(dur_b), amp=amp, rng=rng,
            fc_start=2600.0, fc_end=4600.0, atk_sec=0.06, rel_sec=0.55
        )
        add_stereo_clip(post_dry, hm * 0.66, b_sec(st_bt))
        add_stereo_clip(post_verb_send, hm * 0.64, b_sec(st_bt))

    # Broad half-time Anthem percussion & cymbal blooms (110.893, 113.036, 115.179, Title 117.857)
    add_stereo_clip(post_perc, synth_taiko_boom(1.15, rng, pitch_hz=44.0), b_sec(207.0))
    add_stereo_clip(post_perc, synth_cymbal_crash(1.10, 3.6, rng, reverse=False), b_sec(207.0))
    add_stereo_clip(post_perc, synth_taiko_boom(0.88, rng, pitch_hz=48.0), b_sec(211.0))
    add_stereo_clip(post_perc, synth_ensemble_snare(0.75, rng), b_sec(211.0))
    add_stereo_clip(post_perc, synth_taiko_boom(0.82, rng, pitch_hz=46.0), b_sec(214.0))
    add_stereo_clip(post_perc, synth_taiko_boom(0.78, rng, pitch_hz=46.0), b_sec(217.0))
    # Gentle radiant swell at Title Sting (117.857 s)
    add_stereo_clip(post_perc, synth_cymbal_crash(0.55, 3.2, rng, reverse=False), b_sec(220.0))

    # Shimmering Solo Felt-Piano Tonic Resolve (120.0 - 124.286 s, echoing Cold Open in E Lydian!)
    resolve_piano = [
        (224.5, "E4", 1.8, 0.54),
        (225.5, "B4", 1.8, 0.52),
        (226.5, "F#5", 2.0, 0.56),
        (227.5, "G#5", 2.2, 0.52),
        (228.5, "E5", 2.6, 0.48),
    ]
    for bt, nt, dur_b, vel in resolve_piano:
        pn = synth_felt_piano_note(note_to_hz(nt), b_sec(dur_b), vel, rng)
        add_stereo_clip(post_dry, pn * 0.76, b_sec(bt))
        add_stereo_clip(post_verb_send, pn * 0.65, b_sec(bt))

    # Process post-silence lush hall reverb STRICTLY from idx_s1 onward (ZERO backward pre-ring!)
    post_verb_in = post_verb_send + 0.30 * post_perc
    post_verb_in[:idx_s1] = 0.0
    post_reverb = fft_convolve_stereo(post_verb_in, hall_ir)
    post_reverb[:idx_s1] = 0.0
    post_dry[:idx_s1] = 0.0
    post_perc[:idx_s1] = 0.0

    score_post = post_dry + post_perc + 0.38 * post_reverb
    score_post = stereo_widen(score_post, width=1.18)
    score_post = mono_below(score_post, 120.0, SR)
    score_post[:idx_s1] = 0.0

    # Smooth 6 ms click-free onset at 110.893 s
    n_atk = int(round(0.006 * SR))
    score_post[idx_s1:idx_s1 + n_atk] *= np.linspace(0.0, 1.0, n_atk)[:, None]

    # Organic reverb tail decay to absolute -inf dB by exact 124.286 s (zero abrupt cutoff!)
    tail_fade = int(round(1.6 * SR))
    tail_curve = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, tail_fade))) ** 1.4
    score_post[-tail_fade:] *= tail_curve[:, None]
    score_post[-64:] = 0.0

    # Sculpt true theatrical macro-dynamic arc across all 4 Acts (LRA ~9.5 LU natural cinema sweep!)
    t_all = np.arange(total_samples, dtype=np.float64) / SR
    # Breakpoints (sec, gain_db) for pre-silence musical arc (sculpts natural ~9.5 LU LRA):
    # Cold Open (-4.0 dB intimate) -> Act 1 Early (-3.5 dB) -> Act 1 Build (-3.0 -> +1.0 dB)
    # -> Act 2 Liftoff & Drive (+3.2 -> +4.2 dB) -> Act 3 +2st E Lydian (+5.0 -> +6.4 dB) -> Riser peak (+7.0 dB)
    arc_t = np.array([0.0, 4.286, 15.0, 21.429, 27.60, 27.857, 45.0, 72.60, 72.857, 94.0, 107.143, 109.796])
    arc_db = np.array([-4.0, -3.5, -3.0, -1.5,  +1.0,  +3.2,  +3.8, +4.4,  +5.0,  +5.8,   +6.4,   +7.0])
    pre_arc_gain = 10.0 ** (np.interp(t_all, arc_t, arc_db) / 20.0)
    score_pre = score_pre * pre_arc_gain[:, None]
    # Re-enforce razor-clean 25 ms gate ending at exact 109.821 s
    score_pre[idx_s0 - n_fade:idx_s0] *= gate_curve[:, None]
    score_pre[idx_s0:] = 0.0

    # Hero Anthem Bloom M07 macro arc: towering +8.4 dB bloom (loudest climax!) -> graceful Title Sting (-0.5 dB) -> delicate Felt Piano Resolve (-4.5 dB)
    post_t = np.array([110.893, 115.5, 117.60, 118.20, 120.80, 121.40, 124.286])
    post_db = np.array([+8.4,   +7.8,  +6.5,   -0.5,   -2.0,   -4.5,   -5.5])
    post_arc_gain = 10.0 ** (np.interp(t_all, post_t, post_db) / 20.0)
    score_post = score_post * post_arc_gain[:, None]
    score_post[:idx_s1] = 0.0
    score_post[idx_s1:idx_s1 + n_atk] *= np.linspace(0.0, 1.0, n_atk)[:, None]
    score_post[-tail_fade:] *= tail_curve[:, None]
    score_post[-64:] = 0.0

    # Clean headroom scaling & gentle warm analog bus glue (strictly clip-free!)
    score_stem = np.tanh((score_pre + score_post) * 0.56) * 0.90

    # Re-assert razor-clean Silence Drop window (preserve ONLY the ghostly -28 dB E6 bell tail!)
    score_stem[idx_s0:idx_s1] = score_silence[idx_s0:idx_s1] * 0.50

    print(f"  [SCORE] Done. Overall RMS={rms_db(score_stem):.2f} dBFS, Peak={lin_to_db(float(np.max(np.abs(score_stem)))):.2f} dBFS")
    return score_stem


# ---------------------------------------------------------------------------
# 4. All 24 Beat-Synced Diegetic SFX Cues (SFX01..SFX24)
# ---------------------------------------------------------------------------
def synth_sfx_cue(cue: dict, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """Synthesize an individual diegetic SFX cue matching storyboard.json specs."""
    cid = cue["id"]
    dur = float(cue["durSec"])
    lane = cue["lane"]
    gain_db = float(cue["gainDb"])
    pan = float(cue["pan"])
    n = int(round(dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    prog = t / max(dur, 1e-6)

    st = np.zeros((n, 2), dtype=np.float64)

    if cid == "SFX01":
        # Warm orbital breath-in harmonic swell + D5/A5 chime + soft ion hum 110 Hz
        breath = fft_bandpass(make_pink_noise(n, rng, sr), 380.0, 2600.0, sr, order=3)
        b_env = np.minimum(1.0, t / 0.15) * np.exp(-np.maximum(0.0, t - 0.8) / 1.4)
        chime = (
            np.sin(2.0 * math.pi * note_to_hz("D5") * t) * np.exp(-t / 1.6)
            + 0.65 * np.sin(2.0 * math.pi * note_to_hz("A5") * t + 0.5) * np.exp(-t / 1.3)
        ) * np.minimum(1.0, t / 0.12) * 0.35
        ion = (0.7 * np.sin(2.0 * math.pi * 110.0 * t) + 0.3 * np.sin(2.0 * math.pi * 220.0 * t)) * (0.7 + 0.3 * np.sin(2.0 * math.pi * 0.45 * t)) * 0.25
        st = pan_mono_to_stereo(0.55 * breath * b_env + chime + ion * b_env, pan)

    elif cid == "SFX02":
        # Mountain meadow night breeze (600 Hz BP) + stereo shimmering aurora curtain bells (4-9 kHz)
        wind_l = fft_bandpass(make_pink_noise(n, rng, sr), 320.0, 1100.0, sr, order=3) * (0.65 + 0.35 * np.sin(2.0 * math.pi * 0.28 * t))
        wind_r = fft_bandpass(make_pink_noise(n, rng, sr), 320.0, 1100.0, sr, order=3) * (0.65 + 0.35 * np.cos(2.0 * math.pi * 0.24 * t))
        shim_l = np.zeros(n, dtype=np.float64)
        shim_r = np.zeros(n, dtype=np.float64)
        for f_sh, t_off, p_sh in [(4435.0, 0.5, -0.7), (5274.0, 1.3, 0.65), (6645.0, 2.2, -0.5), (7902.0, 3.1, 0.75), (8870.0, 4.0, 0.0)]:
            env_s = np.exp(-0.5 * ((t - t_off) / 0.55) ** 2) * 0.14
            ang = (p_sh + 1.0) * 0.25 * math.pi
            s = np.sin(2.0 * math.pi * f_sh * t) * env_s
            shim_l += s * math.cos(ang)
            shim_r += s * math.sin(ang)
        env = np.sin(math.pi * prog) ** 0.65
        st = np.column_stack([(0.48 * wind_l + shim_l) * env, (0.48 * wind_r + shim_r) * env])

    elif cid == "SFX03":
        # Tactile cockpit switch clicks + MFD telemetry boot ping 1760 Hz + cabin turbine hum 140 Hz
        mono = (0.65 * np.sin(2.0 * math.pi * 140.0 * t) + 0.28 * np.sin(2.0 * math.pi * 280.0 * t)) * 0.28 * np.sin(math.pi * prog) ** 0.5
        for c_t in [0.32, 0.62]:
            i0 = int(round(c_t * sr))
            m = min(int(round(0.025 * sr)), n - i0)
            if m > 0:
                tc = np.arange(m) / sr
                clk = fft_bandpass(rng.standard_normal(m), 1200.0, 4800.0, sr, order=3) * np.exp(-tc / 0.004)
                clk = clk / (np.max(np.abs(clk)) + 1e-9) * 0.75 + 0.35 * np.sin(2.0 * math.pi * 2600.0 * tc) * np.exp(-tc / 0.005)
                mono[i0:i0 + m] += clk
        # Clean dual-tone MFD telemetry ping (1760 -> 2217 Hz)
        for p_t, p_hz in [(0.82, 1760.0), (0.98, 2217.46)]:
            i0 = int(round(p_t * sr))
            m = min(int(round(0.32 * sr)), n - i0)
            if m > 0:
                tp = np.arange(m) / sr
                mono[i0:i0 + m] += 0.42 * np.sin(2.0 * math.pi * p_hz * tp) * np.minimum(1.0, tp / 0.005) * np.exp(-tp / 0.085)
        st = pan_mono_to_stereo(mono, pan)

    elif cid == "SFX04":
        # Venting LOX cryogenic steam hiss (HPF 2.2 kHz) + heavy gantry umbilical clamp clank at 20.8s (local 3.657s)
        steam = fft_bandpass(rng.standard_normal(n), 2200.0, 9500.0, sr, order=3)
        steam /= (np.max(np.abs(steam)) + 1e-9)
        steam_mod = (0.55 + 0.45 * np.sin(2.0 * math.pi * 0.55 * t + 0.4)) * np.sin(math.pi * prog) ** 0.45
        sig = 0.42 * steam * steam_mod
        # Heavy hydraulic metallic clank at local 3.657 s (world 20.8 s)
        i0 = int(round(3.657 * sr))
        m = min(int(round(0.75 * sr)), n - i0)
        if m > 0:
            tc = np.arange(m) / sr
            clank = (
                0.70 * np.sin(2.0 * math.pi * 420.0 * tc) * np.exp(-tc / 0.075)
                + 0.48 * np.sin(2.0 * math.pi * 685.0 * tc) * np.exp(-tc / 0.055)
                + 0.55 * np.sin(2.0 * math.pi * 165.0 * tc) * np.exp(-tc / 0.11)
            )
            hit_n = fft_bandpass(rng.standard_normal(m), 300.0, 2800.0, sr, order=2)
            hit_n = (hit_n / (np.max(np.abs(hit_n)) + 1e-9)) * np.exp(-tc / 0.032) * 0.72
            sig[i0:i0 + m] += soft_clip(clank + hit_n, drive=1.4)
        st = pan_mono_to_stereo(sig, pan)

    elif cid == "SFX05":
        # Rising Saturn V F-1 pre-ignition sub-bass rumble (38 -> 68 Hz) + crackling roar crescendo ending 27.857s
        f_r = 38.0 + 30.0 * (prog ** 1.4)
        ph = 2.0 * math.pi * np.cumsum(f_r) / sr
        sub = (0.75 * np.sin(ph) + 0.32 * np.sin(2.0 * ph)) * (0.20 + 0.80 * (prog ** 1.6))
        roar = fft_bandpass(make_pink_noise(n, rng, sr), 90.0, 1400.0, sr, order=3)
        crackle = (rng.uniform(0.0, 1.0, n) > 0.992).astype(np.float64) * rng.uniform(-1.0, 1.0, n)
        crackle = fft_bandpass(crackle, 240.0, 2400.0, sr, order=2)
        crackle /= (np.max(np.abs(crackle)) + 1e-9)
        env = 0.12 + 0.88 * (prog ** 1.8)
        mono = soft_clip((0.72 * sub + 0.52 * roar + 0.32 * crackle) * env, drive=1.35)
        st = np.column_stack([mono, mono])

    elif cid == "SFX06":
        # Thunderous F-1 liftoff mono sub-boom (42 Hz) + textured rocket exhaust crackle (120-1800 Hz)
        f_boom = 38.0 + 36.0 * np.exp(-t / 0.18)
        ph = 2.0 * math.pi * np.cumsum(f_boom) / sr
        sub_boom = np.sin(ph) * (0.48 + 0.52 * np.exp(-t / 0.45)) * np.exp(-np.maximum(0.0, t - 2.4) / 1.4)
        roar_l = fft_bandpass(make_pink_noise(n, rng, sr), 120.0, 1800.0, sr, order=3)
        roar_r = fft_bandpass(make_pink_noise(n, rng, sr), 120.0, 1800.0, sr, order=3)
        # Authentic Saturn V asymmetric acoustic shock-cell crackle!
        imp_l = np.where(rng.standard_normal(n) > 2.3, rng.uniform(0.5, 1.0, n), 0.0)
        imp_r = np.where(rng.standard_normal(n) > 2.3, rng.uniform(0.5, 1.0, n), 0.0)
        cr_l = fft_bandpass(imp_l, 280.0, 2600.0, sr, order=2)
        cr_r = fft_bandpass(imp_r, 280.0, 2600.0, sr, order=2)
        cr_l /= (np.max(np.abs(cr_l)) + 1e-9)
        cr_r /= (np.max(np.abs(cr_r)) + 1e-9)
        r_env = np.minimum(1.0, t / 0.025) * (0.88 - 0.35 * prog)
        st = np.column_stack([
            soft_clip(0.68 * sub_boom + (0.42 * roar_l + 0.34 * cr_l) * r_env, drive=1.35),
            soft_clip(0.68 * sub_boom + (0.42 * roar_r + 0.34 * cr_r) * r_env, drive=1.35),
        ])

    elif cid == "SFX07":
        # Crisp Stage-1 pneumatic explosive-bolt separation pop (1400 Hz) + high-altitude air whoosh fade
        pop = (
            0.75 * np.sin(2.0 * math.pi * 1400.0 * t) * np.exp(-t / 0.018)
            + 0.60 * np.sin(2.0 * math.pi * 310.0 * t) * np.exp(-t / 0.055)
        )
        burst = fft_bandpass(rng.standard_normal(n), 450.0, 4800.0, sr, order=2)
        burst = (burst / (np.max(np.abs(burst)) + 1e-9)) * np.exp(-t / 0.026) * 0.85
        whoosh = fft_bandpass(make_pink_noise(n, rng, sr), 600.0, 4200.0, sr, order=3) * np.minimum(1.0, t / 0.08) * np.exp(-t / 0.55) * 0.48
        st = pan_mono_to_stereo(soft_clip(pop + burst + whoosh, drive=1.2), pan)

    elif cid == "SFX08":
        # Overdrive plasma thruster spool (260 -> 520 Hz) + stereo L->R / R->L icy Doppler boulder whooshes
        f_tur = 260.0 + 260.0 * (prog ** 1.15)
        ph = 2.0 * math.pi * np.cumsum(f_tur) / sr
        turb = (0.60 * np.sin(ph) + 0.35 * np.sin(1.5 * ph) + 0.18 * np.sin(2.0 * ph)) * np.sin(math.pi * prog) ** 0.5 * 0.36
        st = pan_mono_to_stereo(turb, pan)
        # 3 vivid stereo panning icy boulder Doppler whooshes!
        for w_center, p_start, p_end in [(0.95, -0.95, 0.95), (2.15, 0.95, -0.95), (3.25, -0.90, 0.90)]:
            w_env = np.exp(-0.5 * ((t - w_center) / 0.22) ** 2)
            p_t = p_start + (p_end - p_start) * np.clip((t - (w_center - 0.45)) / 0.90, 0.0, 1.0)
            ang = (p_t + 1.0) * 0.25 * math.pi
            w_noise = fft_bandpass(make_pink_noise(n, rng, sr), 420.0, 4600.0, sr, order=3)
            doppler_tone = np.sin(2.0 * math.pi * np.cumsum(460.0 - 180.0 * np.tanh((t - w_center) * 5.0)) / sr) * 0.25
            w_sig = (0.85 * w_noise + doppler_tone) * w_env * 0.72
            st[:, 0] += w_sig * np.cos(ang)
            st[:, 1] += w_sig * np.sin(ang)

    elif cid == "SFX09":
        # Hyperspace Warp Tunnel harmonic charge-up (180 -> 1400 Hz) + stereo speed-streak noise swell
        f_w = 180.0 * ((1400.0 / 180.0) ** (prog ** 1.45))
        ph = 2.0 * math.pi * np.cumsum(f_w) / sr
        chord = (0.55 * np.sin(ph) + 0.38 * np.sin(1.5 * ph) + 0.25 * np.sin(2.0 * ph)) * (0.20 + 0.80 * (prog ** 1.6))
        sub_s = np.sin(2.0 * math.pi * np.cumsum(42.0 + 38.0 * prog) / sr) * (prog ** 1.4) * 0.55
        tun_l = fft_bandpass(make_pink_noise(n, rng, sr), 500.0, 7500.0, sr, order=2) * (prog ** 1.7) * 0.65
        tun_r = fft_bandpass(make_pink_noise(n, rng, sr), 500.0, 7500.0, sr, order=2) * (prog ** 1.7) * 0.65
        st = np.column_stack([sub_s + 0.55 * chord + tun_l, sub_s + 0.55 * chord + tun_r])

    elif cid == "SFX10":
        # Warp arrival mono sub-drop thump (55 -> 30 Hz) + Comet 67P crystalline cryo-jet hiss (3.5-12 kHz)
        f_drop = 30.0 + 25.0 * np.exp(-t / 0.12)
        ph = 2.0 * math.pi * np.cumsum(f_drop) / sr
        sub_drop = np.sin(ph) * np.minimum(1.0, t / 0.006) * np.exp(-t / 0.28) * 0.88
        hiss_l = fft_bandpass(rng.standard_normal(n), 3500.0, 12000.0, sr, order=3)
        hiss_r = fft_bandpass(rng.standard_normal(n), 3500.0, 12000.0, sr, order=3)
        hiss_l /= (np.max(np.abs(hiss_l)) + 1e-9)
        hiss_r /= (np.max(np.abs(hiss_r)) + 1e-9)
        h_env = np.minimum(1.0, t / 0.14) * np.exp(-np.maximum(0.0, t - 0.6) / 1.4) * (0.72 + 0.28 * np.sin(2.0 * math.pi * 1.8 * t))
        cryst = pan_mono_to_stereo(0.45 * hiss_l * h_env, pan) + np.column_stack([np.zeros(n, dtype=np.float64), 0.22 * hiss_r * h_env])
        st = np.column_stack([sub_drop, sub_drop]) + cryst

    elif cid == "SFX11":
        # Soft crunchy regolith push-off + weightless EVA N2 micro-thruster puff (450 ms)
        crunch_n = min(n, int(round(0.28 * sr)))
        tc = np.arange(crunch_n) / sr
        grains = np.where(rng.standard_normal(crunch_n) > 1.7, rng.standard_normal(crunch_n), 0.0)
        grains = fft_bandpass(grains, 650.0, 3800.0, sr, order=2)
        grains = (grains / (np.max(np.abs(grains)) + 1e-9)) * np.exp(-tc / 0.085) * 0.72
        mono = np.zeros(n, dtype=np.float64)
        mono[:crunch_n] += grains
        # N2 thruster gas puff at +0.35 s (450 ms)
        i0 = int(round(0.35 * sr))
        m = min(int(round(0.45 * sr)), n - i0)
        if m > 0:
            tp = np.arange(m) / sr
            puff = fft_bandpass(rng.standard_normal(m), 1800.0, 7600.0, sr, order=3)
            puff = (puff / (np.max(np.abs(puff)) + 1e-9)) * np.minimum(1.0, tp / 0.035) * np.exp(-np.maximum(0.0, tp - 0.14) / 0.12) * 0.56
            mono[i0:i0 + m] += puff
        st = pan_mono_to_stereo(mono, pan)

    elif cid == "SFX12":
        # Mars atmospheric entry plasma bow-shock roar (180-900 Hz) + hull creak + spark sizzle (6 kHz)
        roar_l = fft_bandpass(make_pink_noise(n, rng, sr), 180.0, 950.0, sr, order=3)
        roar_r = fft_bandpass(make_pink_noise(n, rng, sr), 180.0, 950.0, sr, order=3)
        buffet = (0.68 + 0.32 * np.sin(2.0 * math.pi * 6.5 * t) * np.sin(2.0 * math.pi * 1.9 * t)) * (0.28 + 0.72 * (prog ** 1.1))
        creak = np.sin(2.0 * math.pi * np.cumsum(210.0 + 45.0 * np.sin(2.0 * math.pi * 0.8 * t)) / sr) * np.exp(-0.5 * ((t - 1.8) / 0.45) ** 2) * 0.24
        sparks = fft_bandpass(np.where(rng.standard_normal(n) > 2.2, rng.standard_normal(n), 0.0), 4200.0, 10500.0, sr, order=2)
        sparks = (sparks / (np.max(np.abs(sparks)) + 1e-9)) * (0.3 + 0.7 * prog) * 0.38
        st = np.column_stack([
            soft_clip(0.75 * roar_l * buffet + creak + sparks, drive=1.3),
            soft_clip(0.75 * roar_r * buffet + creak - sparks * 0.8, drive=1.3),
        ])

    elif cid == "SFX13":
        # Hover-Rover repulsor hum (160 Hz) + rising Drift-Charge whine (440->1320 Hz) + golden boost surge at 57.2s (local 2.557s)
        hum = (0.65 * np.sin(2.0 * math.pi * 160.0 * t) + 0.32 * np.sin(2.0 * math.pi * 320.0 * t)) * 0.32 * np.sin(math.pi * prog) ** 0.35
        # Drift charge from 0.35 s -> 2.557 s
        ch_mask = (t >= 0.35) & (t <= 2.58)
        ch_p = np.clip((t - 0.35) / 2.207, 0.0, 1.0)
        f_ch = 440.0 * ((1320.0 / 440.0) ** (ch_p ** 1.25))
        ph_ch = 2.0 * math.pi * np.cumsum(f_ch) / sr
        charge = np.where(ch_mask, (0.65 * np.sin(ph_ch) + 0.28 * np.sin(2.0 * ph_ch)) * (0.15 + 0.85 * ch_p) * 0.42, 0.0)
        # Golden boost surge at local 2.557 s (world 57.2 s)
        boost_env = np.where(t >= 2.52, np.minimum(1.0, (t - 2.52) / 0.045) * np.exp(-(t - 2.52) / 0.48), 0.0)
        boost_n = fft_bandpass(make_pink_noise(n, rng, sr), 220.0, 3200.0, sr, order=3) * boost_env * 0.85
        boost_ton = np.sin(2.0 * math.pi * np.cumsum(380.0 - 160.0 * np.clip((t - 2.52) / 0.8, 0.0, 1.0)) / sr) * boost_env * 0.45
        st = pan_mono_to_stereo(hum + charge + boost_n + boost_ton, pan)

    elif cid == "SFX14":
        # Jet-Glider carbon wing-deploy snap (1800 Hz) + smooth Martian slipstream whistle (1200-3200 Hz)
        snap = np.zeros(n, dtype=np.float64)
        i0 = int(round(0.16 * sr))
        m = min(int(round(0.14 * sr)), n - i0)
        if m > 0:
            ts = np.arange(m) / sr
            sn = fft_bandpass(rng.standard_normal(m), 1100.0, 5200.0, sr, order=3)
            sn = (sn / (np.max(np.abs(sn)) + 1e-9)) * np.exp(-ts / 0.015) * 0.85
            snap[i0:i0 + m] = sn + 0.45 * np.sin(2.0 * math.pi * 1800.0 * ts) * np.exp(-ts / 0.022)
        wh_l = fft_bandpass(make_pink_noise(n, rng, sr), 1200.0, 3200.0, sr, order=4)
        wh_r = fft_bandpass(make_pink_noise(n, rng, sr), 1250.0, 3400.0, sr, order=4)
        wh_env = np.minimum(1.0, np.maximum(0.0, t - 0.16) / 0.25) * np.exp(-np.maximum(0.0, t - 1.8) / 0.9) * 0.55
        st = pan_mono_to_stereo(snap, pan) + np.column_stack([wh_l * wh_env, wh_r * wh_env])

    elif cid == "SFX15":
        # Titan methane shore lap (warm filtered wash) + panning coaxial NASA Dragonfly 8-rotor hum (190 Hz)
        shore_l = fft_bandpass(make_pink_noise(n, rng, sr), 160.0, 950.0, sr, order=3) * (0.55 + 0.45 * np.sin(2.0 * math.pi * 0.42 * t))
        shore_r = fft_bandpass(make_pink_noise(n, rng, sr), 160.0, 950.0, sr, order=3) * (0.55 + 0.45 * np.cos(2.0 * math.pi * 0.38 * t))
        # Coaxial 8-rotor pulse sweeping smoothly across stereo with subtle Doppler drop
        f_rot = 198.0 - 16.0 * prog
        ph_r = 2.0 * math.pi * np.cumsum(f_rot) / sr
        blade_am = 0.65 + 0.35 * np.sin(2.0 * math.pi * 24.0 * t)
        rotor = (0.62 * np.sin(ph_r) + 0.34 * np.sin(2.0 * ph_r) + 0.16 * np.sin(3.0 * ph_r)) * blade_am * np.sin(math.pi * prog) ** 0.7 * 0.52
        p_pan = -0.65 + 1.30 * prog
        ang = (p_pan + 1.0) * 0.25 * math.pi
        st = np.column_stack([0.38 * shore_l + rotor * np.cos(ang), 0.38 * shore_r + rotor * np.sin(ang)])

    elif cid == "SFX16":
        # Io Loki Patera molten magma deep bass rumble (48 Hz) + bubbling magma + sulfur plume hiss
        sub = (0.72 * np.sin(2.0 * math.pi * 48.0 * t + 1.2 * np.sin(2.0 * math.pi * 1.4 * t))
               + 0.30 * np.sin(2.0 * math.pi * 96.0 * t)) * (0.72 + 0.28 * np.sin(2.0 * math.pi * 0.85 * t)) * 0.65
        magma = fft_bandpass(make_pink_noise(n, rng, sr), 120.0, 560.0, sr, order=3) * (0.55 + 0.45 * np.sin(2.0 * math.pi * 4.2 * t)) * 0.52
        hiss = fft_bandpass(rng.standard_normal(n), 1800.0, 6800.0, sr, order=3)
        hiss = (hiss / (np.max(np.abs(hiss)) + 1e-9)) * 0.30 * (0.65 + 0.35 * np.sin(2.0 * math.pi * 1.1 * t))
        env = np.sin(math.pi * prog) ** 0.4
        st = np.column_stack([sub * env, sub * env]) + pan_mono_to_stereo((magma + hiss) * env, pan)

    elif cid == "SFX17":
        # Enceladus supersonic Tiger-Stripe cryo-geyser blast (2800 Hz) + glittering crystalline ice shimmer (8 kHz)
        blast_l = fft_bandpass(make_pink_noise(n, rng, sr), 1400.0, 6200.0, sr, order=3)
        blast_r = fft_bandpass(make_pink_noise(n, rng, sr), 1400.0, 6200.0, sr, order=3)
        b_env = np.minimum(1.0, t / 0.14) * (0.95 - 0.35 * prog) * (0.78 + 0.22 * np.sin(2.0 * math.pi * 2.6 * t))
        glitter_l = np.zeros(n, dtype=np.float64)
        glitter_r = np.zeros(n, dtype=np.float64)
        for f_gl, t_gl, p_gl in [(6272.0, 0.4, -0.6), (7458.0, 1.0, 0.7), (8372.0, 1.6, -0.4), (9400.0, 2.3, 0.5), (10548.0, 2.9, -0.7)]:
            eg = np.exp(-0.5 * ((t - t_gl) / 0.25) ** 2) * 0.22
            ang = (p_gl + 1.0) * 0.25 * math.pi
            g = np.sin(2.0 * math.pi * f_gl * t) * eg
            glitter_l += g * math.cos(ang)
            glitter_r += g * math.sin(ang)
        st = np.column_stack([0.62 * blast_l * b_env + glitter_l, 0.62 * blast_r * b_env + glitter_r])

    elif cid == "SFX18":
        # Interstellar Doppler Starbow rainbow hyper-warp tear + resonant deep sub-boom (36 Hz) at end (75.536 s)
        # Wide harmonic Doppler choir sweep in E Lydian
        sw_l = np.zeros(n, dtype=np.float64)
        sw_r = np.zeros(n, dtype=np.float64)
        for base_f, p_s in [(note_to_hz("E4"), -0.85), (note_to_hz("B4"), -0.35), (note_to_hz("F#5"), 0.35), (note_to_hz("G#5"), 0.85)]:
            f_d = base_f * (0.75 + 0.95 * (prog ** 1.35))
            ph = 2.0 * math.pi * np.cumsum(f_d) / sr
            v = (0.7 * np.sin(ph) + 0.3 * np.sin(2.0 * ph)) * (0.25 + 0.75 * prog) * 0.28
            ang = (p_s + 1.0) * 0.25 * math.pi
            sw_l += v * math.cos(ang)
            sw_r += v * math.sin(ang)
        whoosh_l = fft_bandpass(make_pink_noise(n, rng, sr), 400.0, 8800.0, sr, order=2) * (0.25 + 0.75 * (prog ** 1.4)) * 0.45
        whoosh_r = fft_bandpass(make_pink_noise(n, rng, sr), 400.0, 8800.0, sr, order=2) * (0.25 + 0.75 * (prog ** 1.4)) * 0.45
        # Deep mono sub-boom arriving across final 0.55 s peaking into 75.536 s
        b_env = np.exp(-0.5 * ((t - (dur - 0.18)) / 0.22) ** 2) + 0.45 * np.exp(-t / 0.32)
        sub_boom = np.sin(2.0 * math.pi * np.cumsum(48.0 - 12.0 * prog) / sr) * b_env * 0.82
        st = np.column_stack([sub_boom + sw_l + whoosh_l, sub_boom + sw_r + whoosh_r])

    elif cid == "SFX19":
        # Sagittarius A* relativistic gravity-well sub-bass drone (34 Hz) + eerie detuned glass photon-ring shimmer
        sub = (0.75 * np.sin(2.0 * math.pi * 34.0 * t + 0.6 * np.sin(2.0 * math.pi * 0.9 * t))
               + 0.32 * np.sin(2.0 * math.pi * 68.0 * t)) * 0.72
        gl_l = (np.sin(2.0 * math.pi * 1648.0 * t) + 0.6 * np.sin(2.0 * math.pi * 2480.0 * t)) * (0.6 + 0.4 * np.sin(2.0 * math.pi * 1.7 * t)) * 0.22
        gl_r = (np.sin(2.0 * math.pi * 1656.0 * t) + 0.6 * np.sin(2.0 * math.pi * 2469.0 * t)) * (0.6 + 0.4 * np.cos(2.0 * math.pi * 1.5 * t)) * 0.22
        env = np.sin(math.pi * prog) ** 0.45
        st = np.column_stack([(sub + gl_l) * env, (sub + gl_r) * env])

    elif cid == "SFX20":
        # Clean logarithmic holographic telemetry ticks (2400 Hz soft glass pings synced to 16th grid)
        step = BEAT_SEC * 0.25  # exact 16th-note grid
        k = 0
        while k * step < dur - 0.06:
            tk = k * step
            i0 = int(round(tk * sr))
            m = min(int(round(0.045 * sr)), n - i0)
            if m > 0:
                tt = np.arange(m) / sr
                # Gently ascend frequency slightly across orders of magnitude (2200 -> 3400 Hz)
                f_tick = 2200.0 + 1200.0 * (tk / dur)
                amp_t = 0.55 if k % 4 == 0 else (0.34 if k % 2 == 0 else 0.18)
                ping = np.sin(2.0 * math.pi * f_tick * tt) * np.minimum(1.0, tt / 0.002) * np.exp(-tt / 0.011) * amp_t
                p_k = math.sin(k * 0.7) * 0.45
                st[i0:i0 + m] += pan_mono_to_stereo(ping, p_k)
            k += 1

    elif cid == "SFX21":
        # Gravity Drop magnetic release chirp (1500 Hz) + 3 staggered tactile thuds:
        # Heavy Jupiter (88.6s -> local 0.743s), Medium Earth (89.4s -> local 1.543s), Soft Moon (90.5s -> local 2.643s)
        mono = np.zeros(n, dtype=np.float64)
        # Release chirp at t=0
        m0 = min(int(round(0.14 * sr)), n)
        tc = np.arange(m0) / sr
        mono[:m0] += 0.48 * np.sin(2.0 * math.pi * np.cumsum(1500.0 + 450.0 * tc / 0.14) / sr) * np.exp(-tc / 0.038)
        # 3 distinct planetary impact thuds!
        thuds = [
            (0.743, 105.0, 58.0, 0.95, 0.095, -0.35),  # Jupiter: heavy authoritative drop
            (1.543, 145.0, 82.0, 0.70, 0.065,  0.00),  # Earth: crisp medium impact
            (2.643, 210.0, 128.0, 0.45, 0.045, 0.35),  # Moon: delicate 1/6g touch
        ]
        st = pan_mono_to_stereo(mono, pan)
        for loc_t, f_hi, f_lo, amp_th, decay, p_th in thuds:
            i0 = int(round(loc_t * sr))
            m = min(int(round(0.32 * sr)), n - i0)
            if m > 0:
                tt = np.arange(m) / sr
                f_inst = f_lo + (f_hi - f_lo) * np.exp(-tt / 0.022)
                body = np.sin(2.0 * math.pi * np.cumsum(f_inst) / sr) * np.exp(-tt / decay)
                click = fft_bandpass(rng.standard_normal(m), 400.0, 2600.0, sr, order=2)
                click = (click / (np.max(np.abs(click)) + 1e-9)) * np.exp(-tt / 0.012) * 0.45
                st[i0:i0 + m] += pan_mono_to_stereo(soft_clip((body + click) * amp_th, drive=1.25), p_th)

    elif cid == "SFX22":
        # Aerospace Hangar hydraulic bay lock servo whir + rising Emaj9 power chime (E5-B5-F#6)
        whir_env = np.minimum(1.0, t / 0.08) * np.exp(-np.maximum(0.0, t - 0.55) / 0.25)
        f_wh = 280.0 + 180.0 * np.clip(t / 0.65, 0.0, 1.0)
        whir = (0.55 * np.sin(2.0 * math.pi * np.cumsum(f_wh) / sr) + 0.25 * fft_bandpass(make_pink_noise(n, rng, sr), 600.0, 2400.0, sr, order=2)) * whir_env * 0.38
        mono = whir
        # Rising Emaj9 power chime
        for t_ch, nt_ch, a_ch in [(0.55, "E5", 0.42), (0.72, "B5", 0.46), (0.90, "F#6", 0.52)]:
            i0 = int(round(t_ch * sr))
            m = min(int(round(1.4 * sr)), n - i0)
            if m > 0:
                tc = np.arange(m) / sr
                hz = note_to_hz(nt_ch)
                mono[i0:i0 + m] += (np.sin(2.0 * math.pi * hz * tc) + 0.25 * np.sin(4.0 * math.pi * hz * tc)) * np.minimum(1.0, tc / 0.010) * np.exp(-tc / 0.45) * a_ch
        st = pan_mono_to_stereo(mono, pan)

    elif cid == "SFX23":
        # Silence Drop crystalline diamond-ring glint (E6) + whisper-soft 180 ms astronaut breath
        glint = synth_crystalline_bell(note_to_hz("E6") * 2.0, dur_sec=dur, gain_db=-4.0, sr=SR)
        # Intimate 180 ms whisper breath centered at local 0.54 s
        br_env = np.exp(-0.5 * ((t - 0.54) / 0.09) ** 2)
        breath = fft_bandpass(make_pink_noise(n, rng, sr), 900.0, 3200.0, sr, order=3) * br_env * 0.36
        st = 0.55 * glint + pan_mono_to_stereo(breath, 0.0)

    elif cid == "SFX24":
        # Massive Eclipse mono sub-drop boom (45 -> 28 Hz at 110.893 s) + radiant Title Sting crystal bell (E5-B5-G#6 at 117.857 s -> local 6.964 s)
        f_drop = 28.0 + 19.0 * np.exp(-t / 0.38)
        ph = 2.0 * math.pi * np.cumsum(f_drop) / sr
        sub_env = np.minimum(1.0, t / 0.008) * np.exp(-t / 1.35)
        sub_drop = soft_clip((0.82 * np.sin(ph) + 0.28 * np.sin(2.0 * ph)) * sub_env, drive=1.25)
        impact_air = fft_bandpass(make_pink_noise(n, rng, sr), 120.0, 1200.0, sr, order=2) * np.exp(-t / 0.28) * 0.32
        st = np.column_stack([sub_drop + impact_air, sub_drop + impact_air])
        # Radiant Title Sting crystal bell at world 117.857 s (local 6.964 s)
        i_sting = int(round(6.964 * sr))
        m_sting = n - i_sting
        if m_sting > 0:
            ts = np.arange(m_sting) / sr
            bell_l = np.zeros(m_sting, dtype=np.float64)
            bell_r = np.zeros(m_sting, dtype=np.float64)
            for nt_b, amp_b, p_b in [("E5", 0.38, -0.30), ("B5", 0.36, 0.30), ("G#6", 0.26, 0.0)]:
                hz = note_to_hz(nt_b)
                b = (np.sin(2.0 * math.pi * hz * ts) + 0.22 * np.sin(2.0 * math.pi * hz * 2.0 * ts)) * np.minimum(1.0, ts / 0.015) * np.exp(-ts / 0.72) * amp_b
                ang = (p_b + 1.0) * 0.25 * math.pi
                bell_l += b * math.cos(ang)
                bell_r += b * math.sin(ang)
            st[i_sting:, 0] += bell_l
            st[i_sting:, 1] += bell_r
    else:
        raise ValueError(f"Unhandled SFX cue ID: {cid}")

    # Enforce lane filtering: HPF non-sub SFX at 90 Hz (preserve SFX10 explicit warp arrival sub-drop!)
    if lane != "sub" and cid != "SFX10":
        st = fft_highpass(st, 90.0, sr, order=4)

    # Normalize clip peak cleanly to 0 dBFS before applying exact storyboard gainDb
    pk = float(np.max(np.abs(st))) + 1e-12
    st = (st / pk) * db_to_lin(gain_db)
    return apply_fade(st, fade_in_sec=0.008, fade_out_sec=0.025, sr=sr)


def produce_sfx(
    storyboard: dict,
    hall_ir: np.ndarray,
    total_samples: int,
    rng: np.random.Generator,
) -> Tuple[np.ndarray, np.ndarray]:
    """Synthesize all 24 SFX cues into sfx_stem and return impact sub-duck key bus."""
    print("[SFX] Synthesizing all 24 beat-synced diegetic SFX cues...")
    t_s0 = float(storyboard["audioMaster"]["silenceDropWindowSec"][0])
    t_s1 = float(storyboard["audioMaster"]["silenceDropWindowSec"][1])
    idx_s0 = int(round(t_s0 * SR))
    idx_s1 = int(round(t_s1 * SR))

    sfx_pre = np.zeros((total_samples, 2), dtype=np.float64)
    sfx_silence = np.zeros((total_samples, 2), dtype=np.float64)
    sfx_post = np.zeros((total_samples, 2), dtype=np.float64)
    impact_sub_key = np.zeros((total_samples, 2), dtype=np.float64)

    major_impact_ids = {"SFX06", "SFX10", "SFX18", "SFX24"}

    for cue in storyboard["sfxCues"]:
        cid = cue["id"]
        start_sec = float(cue["startSec"])
        clip = synth_sfx_cue(cue, rng, sr=SR)
        if cid == "SFX23":
            add_stereo_clip(sfx_silence, clip, start_sec, SR)
        elif start_sec >= t_s1 - 0.01:
            add_stereo_clip(sfx_post, clip, start_sec, SR)
        else:
            add_stereo_clip(sfx_pre, clip, start_sec, SR)

        if cid in major_impact_ids:
            # Key envelope only from the impact transient sub portion
            add_stereo_clip(impact_sub_key, clip, start_sec, SR)

        print(f"  {cid} [{cue['lane']:8s}] @{start_sec:6.3f}s dur={cue['durSec']:4.2f}s gain={cue['gainDb']:+3} dB")

    # Subtle 12% spatial hall send on pre/post SFX (>240 Hz) so SFX sit inside the same cinematic space
    pre_verb = fft_convolve_stereo(fft_highpass(sfx_pre, 240.0, SR, order=3), hall_ir)
    sfx_pre_mix = sfx_pre + 0.12 * pre_verb
    # Hard-gate pre-SFX cleanly by 109.821 s
    n_fade = int(round(0.025 * SR))
    sfx_pre_mix[idx_s0 - n_fade:idx_s0] *= (0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, n_fade))))[:, None]
    sfx_pre_mix[idx_s0:] = 0.0

    post_verb = fft_convolve_stereo(fft_highpass(sfx_post, 240.0, SR, order=3), hall_ir)
    post_verb[:idx_s1] = 0.0
    sfx_post_mix = sfx_post + 0.14 * post_verb
    sfx_post_mix[:idx_s1] = 0.0
    # Smooth tail fade at 124.286 s
    t_fade = int(round(0.5 * SR))
    sfx_post_mix[-t_fade:] *= np.linspace(1.0, 0.0, t_fade)[:, None]

    # Strictly contain SFX23 inside Silence Drop window and keep hushed
    sfx_silence[:idx_s0] = 0.0
    sfx_silence[idx_s1:] = 0.0

    sfx_stem = sfx_pre_mix + sfx_silence + sfx_post_mix
    sfx_stem = mono_below(sfx_stem, 120.0, SR)
    sfx_stem[idx_s0:idx_s1] = sfx_silence[idx_s0:idx_s1]

    print(f"  [SFX] Done. Overall RMS={rms_db(sfx_stem):.2f} dBFS, Peak={lin_to_db(float(np.max(np.abs(sfx_stem)))):.2f} dBFS")
    return sfx_stem, impact_sub_key


# ---------------------------------------------------------------------------
# 5. Sidechain Ducking, Spectral Mid-Carve & Broadcast Mastering
# ---------------------------------------------------------------------------
def mix_stems_with_sidechain(
    score_stem: np.ndarray,
    sfx_stem: np.ndarray,
    vo_stem: np.ndarray,
    impact_sub_key: np.ndarray,
    storyboard: dict,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Apply Act-aware VO-keyed broad + 1-5 kHz spectral ducking and SFX sub-impact ducking."""
    print("[MIX] Applying Act-aware VO-keyed broadband & 1-5 kHz spectral ducking + SFX sub-ducking...")
    am = storyboard["audioMaster"]
    n = score_stem.shape[0]
    t_sec = np.arange(n, dtype=np.float64) / SR
    t_s0, t_s1 = am["silenceDropWindowSec"]
    idx_s0 = int(round(float(t_s0) * SR))
    idx_s1 = int(round(float(t_s1) * SR))

    def smooth_ramp(t_arr: np.ndarray, t0: float, t1: float) -> np.ndarray:
        u = np.clip((t_arr - t0) / max(t1 - t0, 1e-6), 0.0, 1.0)
        return u * u * (3.0 - 2.0 * u)

    # Smooth Act-progression ramps (Acts 1-2 -> late Act 2 / Act 3 -> Climax Tagline V14)
    w_act3 = smooth_ramp(t_sec, 56.0, 66.0)
    w_climax = smooth_ramp(t_sec, 112.5, 114.0)

    # 1. VO Sidechain Envelope (14 ms attack, 110 ms hold, 360 ms release)
    vo_env = compute_envelope_ar_hold(
        vo_stem,
        attack_ms=float(am.get("musicSidechainAttackMs", 14.0)),
        hold_ms=float(am.get("musicSidechainHoldMs", 110.0)),
        release_ms=float(am.get("musicSidechainReleaseMs", 360.0)),
        sr=SR,
        block_ms=2.0,
    )
    # Sensitive smooth detector so every spoken phrase carves a transparent pocket
    vo_amt = np.clip((vo_env - 0.004) / 0.032, 0.0, 1.0)
    vo_amt = np.sin(0.5 * math.pi * vo_amt)

    duck_a12 = float(am.get("musicSidechainDuckDb", -5.2))
    duck_a3 = float(am.get("musicSidechainDuckAct3Db", -9.2))
    duck_clx = float(am.get("musicSidechainDuckClimaxDb", -11.5))
    broad_duck_db = duck_a12 + (duck_a3 - duck_a12) * w_act3 + (duck_clx - duck_a3) * w_climax

    carve_a12 = float(am.get("musicSpectralCarveDb", -5.0))
    carve_a3 = float(am.get("musicSpectralCarveAct3Db", -7.5))
    carve_clx = float(am.get("musicSpectralCarveClimaxDb", -8.5))
    carve_duck_db = carve_a12 + (carve_a3 - carve_a12) * w_act3 + (carve_clx - carve_a3) * w_climax

    broad_duck_gain = 10.0 ** ((broad_duck_db * vo_amt) / 20.0)
    carve_duck_gain = 10.0 ** ((carve_duck_db * vo_amt) / 20.0)

    # Split Music into 1.0-5.0 kHz vocal presence pocket and rest
    carve_lo, carve_hi = am.get("musicSpectralCarveHz", [1000.0, 5000.0])
    score_mid = fft_bandpass(score_stem, float(carve_lo), float(carve_hi), SR, order=3)
    score_rest = score_stem - score_mid
    score_ducked = (
        score_rest * broad_duck_gain[:, None]
        + score_mid * (broad_duck_gain * carve_duck_gain)[:, None]
    )

    # Also duck SFX gently under narration so risers/whooshes never mask speech consonants
    sfx_duck_gain = 10.0 ** ((-5.8 * vo_amt) / 20.0)
    sfx_ducked = sfx_stem * sfx_duck_gain[:, None]

    # 2. SFX-Sub Ducking on Music Sub (< 120 Hz) during major impacts (SFX06, SFX10, SFX18, SFX24)
    imp_env = compute_envelope_ar_hold(
        fft_lowpass(impact_sub_key, 140.0, SR, order=3),
        attack_ms=10.0,
        hold_ms=220.0,
        release_ms=550.0,
        sr=SR,
        block_ms=2.0,
    )
    imp_amt = np.clip((imp_env - 0.015) / 0.09, 0.0, 1.0)
    sub_duck_gain = 10.0 ** ((-4.5 * imp_amt) / 20.0)

    score_sub = fft_lowpass(score_ducked, 120.0, SR, order=4)
    score_hi = score_ducked - score_sub
    score_final = score_hi + score_sub * sub_duck_gain[:, None]

    # Smooth Act-3 / Climax narrator ride so VO stays >= +5.0 LU (true BS.1770) & >= +8.5 dB (1-5 kHz) above the full bed
    vo_ride_db = 2.4 * w_act3 + 0.4 * w_climax
    vo_ride_gain = 10.0 ** (vo_ride_db / 20.0)

    score_bus = 0.90 * score_final
    sfx_bus = 0.84 * sfx_ducked
    vo_bus = 1.43 * (vo_stem * vo_ride_gain[:, None])

    # Sum Music + SFX + VO at balanced theatrical proportions
    mix = score_bus + sfx_bus + vo_bus
    mix = mono_below(mix, float(am["monoBelowHz"]), SR)

    # Guarantee zero sub-leakage or sidechain glitch inside Silence Drop (keep hushed for dramatic >=25 dB contrast!)
    mix[idx_s0:idx_s1] = 0.90 * score_stem[idx_s0:idx_s1] + 0.34 * sfx_stem[idx_s0:idx_s1]

    # Guarantee exact natural silence at the very end (zero click/cutoff)
    end_fade = int(round(0.35 * SR))
    mix[-end_fade:] *= (0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, end_fade))))[:, None]
    mix[-32:] = 0.0

    # Transparent soft peak ceiling (keeps crest factor <= 11.8 dB so ffmpeg loudnorm stays in 100% PURE LINEAR mode!)
    # Gently tames only isolated transient spikes above -5.5 dBFS while leaving the full dynamic arc untouched.
    mix_rms = float(np.sqrt(np.mean(mix ** 2))) + 1e-12
    scale_pre = db_to_lin(-14.8) / mix_rms
    mix = mix * scale_pre
    score_bus = score_bus * scale_pre
    sfx_bus = sfx_bus * scale_pre
    vo_bus = vo_bus * scale_pre
    # Transparent lookahead peak limiter (ceiling -1.9 dBFS, 2 ms attack, 55 ms release)
    pk_env = compute_envelope_ar_hold(np.max(np.abs(mix), axis=1), attack_ms=2.0, hold_ms=10.0, release_ms=55.0, sr=SR, block_ms=1.0)
    ceil_lin = db_to_lin(-1.9)
    lim_gain = np.where(pk_env > ceil_lin, ceil_lin / np.maximum(pk_env, 1e-9), 1.0)
    mix = mix * lim_gain[:, None]
    # Final silky safety clip at -1.5 dBFS
    safe_ceil = db_to_lin(-1.5)
    mix = np.tanh(mix / safe_ceil) * safe_ceil
    # Preserve razor-clean final silence
    mix[-32:] = 0.0
    return mix, score_bus, sfx_bus, vo_bus


def run_cmd(cmd: List[str]) -> Tuple[str, str]:
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Command failed ({proc.returncode}): {' '.join(cmd)}\nSTDERR:\n{proc.stderr}")
    return proc.stdout, proc.stderr


def parse_ebur128(ffmpeg_bin: str, audio_path: Path) -> dict:
    """Measure exact Integrated LUFS, True Peak dBTP, and LRA LU via ffmpeg ebur128."""
    _, err = run_cmd([
        ffmpeg_bin, "-hide_banner", "-nostats", "-i", str(audio_path),
        "-af", "ebur128=peak=true", "-f", "null", "-",
    ])
    summary_idx = err.rfind("Summary:")
    summary = err[summary_idx:] if summary_idx != -1 else err

    def grab(pattern: str, name: str) -> float:
        m = re.search(pattern, summary)
        if not m:
            raise RuntimeError(f"Failed to parse {name} from ebur128 output:\n{summary}")
        return float(m.group(1))

    return {
        "integratedLufs": grab(r"I:\s*(-?\d+(?:\.\d+)?)\s*LUFS", "integratedLufs"),
        "lraLu": grab(r"LRA:\s*(-?\d+(?:\.\d+)?)\s*LU", "lraLu"),
        "truePeakDbtp": grab(r"Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS", "truePeakDbtp"),
    }


def probe_duration(ffprobe_bin: str, audio_path: Path) -> float:
    out, _ = run_cmd([
        ffprobe_bin, "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(audio_path),
    ])
    return float(out.strip())


def master_with_ffmpeg(
    pre_wav: Path,
    master_wav: Path,
    master_m4a: Path,
    ffmpeg_bin: str,
    ffprobe_bin: str,
    target_lufs: float = -14.0,
    target_tp_wav: float = -1.5,
    target_lra: float = 9.5,
) -> Tuple[dict, dict]:
    """Two-pass EBU R128 loudnorm mastering to PCM WAV & 256 kbps AAC-LC M4A."""
    print("[MASTER] Running ffmpeg two-pass EBU R128 loudnorm mastering...")
    # Pass 1: Measure input loudness statistics
    _, err1 = run_cmd([
        ffmpeg_bin, "-hide_banner", "-y", "-i", str(pre_wav),
        "-af", f"loudnorm=I={target_lufs}:TP={target_tp_wav}:LRA={target_lra}:print_format=json",
        "-f", "null", "-",
    ])
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", err1, re.S)
    if not m:
        raise RuntimeError(f"Could not parse loudnorm pass-1 JSON:\n{err1}")
    stats = json.loads(m.group(0))
    print(
        f"  Pass-1 measured: I={stats['input_i']} LUFS, TP={stats['input_tp']} dBTP, "
        f"LRA={stats['input_lra']} LU, thresh={stats['input_thresh']}"
    )

    # Keep loudnorm in 100% pure LINEAR mode whenever measured LRA is within broadcast window [7.5, 11.4] LU
    measured_lra = float(stats["input_lra"])
    pass2_lra = max(target_lra, min(11.4, measured_lra + 0.5))

    # Pass 2: Linear broadcast loudness normalization -> 48 kHz stereo 24-bit WAV
    ln_filter = (
        f"loudnorm=I={target_lufs}:TP={target_tp_wav}:LRA={pass2_lra:.1f}:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true:print_format=summary"
    )
    _, err2 = run_cmd([
        ffmpeg_bin, "-hide_banner", "-y", "-i", str(pre_wav),
        "-af", ln_filter,
        "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s24le",
        str(master_wav),
    ])
    m_mode = re.search(r"Normalization Type:\s*(\w+)", err2)
    if m_mode:
        print(f"  Pass-2 Normalization Type: {m_mode.group(1)}")

    # Encode 256 kbps AAC-LC 48 kHz stereo M4A
    run_cmd([
        ffmpeg_bin, "-hide_banner", "-y", "-i", str(master_wav),
        "-c:a", "aac", "-b:a", "256k", "-ar", str(SR), "-ac", "2",
        "-movflags", "+faststart",
        str(master_m4a),
    ])

    wav_metrics = parse_ebur128(ffmpeg_bin, master_wav)
    wav_metrics["durationSec"] = round(probe_duration(ffprobe_bin, master_wav), 4)

    m4a_metrics = parse_ebur128(ffmpeg_bin, master_m4a)
    m4a_metrics["durationSec"] = round(probe_duration(ffprobe_bin, master_m4a), 4)

    print(
        f"  WAV: dur={wav_metrics['durationSec']:.4f}s | I={wav_metrics['integratedLufs']:.2f} LUFS | "
        f"TP={wav_metrics['truePeakDbtp']:.2f} dBTP | LRA={wav_metrics['lraLu']:.2f} LU"
    )
    print(
        f"  M4A: dur={m4a_metrics['durationSec']:.4f}s | I={m4a_metrics['integratedLufs']:.2f} LUFS | "
        f"TP={m4a_metrics['truePeakDbtp']:.2f} dBTP | LRA={m4a_metrics['lraLu']:.2f} LU"
    )
    return wav_metrics, m4a_metrics


def render_waveform_plot(
    master_wav: Path,
    waveform_png: Path,
    ffmpeg_bin: str,
    total_dur: float,
    m4a_metrics: dict,
    silence_contrast_db: float,
) -> None:
    """Render 1920x480 waveform + section overview plot highlighting the Silence Drop."""
    print("[PLOT] Rendering 1920x480 waveform overview via ffmpeg showwavespic...")
    w, h = 1920, 480

    def x_px(sec: float) -> int:
        return int(round((sec / total_dur) * w))

    x_act2 = x_px(27.857)
    x_act3 = x_px(72.857)
    x_riser = x_px(107.143)
    x_s0 = x_px(109.821)
    x_s1 = x_px(110.893)
    x_title = x_px(117.857)

    # Dark cosmic slate background + cyan/amber stereo waveform + subtle vertical section lines + Silence Drop highlight band
    filter_complex = (
        f"color=c=#050A14:s={w}x{h}:d=1[bg];"
        f"[0:a]showwavespic=s={w}x{h}:split_channels=1:colors=#38BDF8|#FBBF24:scale=lin[wave];"
        f"[bg][wave]overlay=0:0,"
        f"drawbox=x={x_s0}:y=0:w={max(x_s1 - x_s0, 4)}:h={h}:color=#F43F5E@0.28:t=fill,"
        f"drawbox=x={x_act2}:y=0:w=2:h={h}:color=#FBBF24@0.65:t=fill,"
        f"drawbox=x={x_act3}:y=0:w=2:h={h}:color=#A855F7@0.70:t=fill,"
        f"drawbox=x={x_riser}:y=0:w=2:h={h}:color=#F97316@0.70:t=fill,"
        f"drawbox=x={x_s0}:y=0:w=2:h={h}:color=#F43F5E@0.95:t=fill,"
        f"drawbox=x={x_s1}:y=0:w=2:h={h}:color=#10B981@0.95:t=fill,"
        f"drawbox=x={x_title}:y=0:w=2:h={h}:color=#38BDF8@0.75:t=fill,"
        f"drawbox=x=0:y=0:w={w}:h=34:color=#02060E@0.78:t=fill,"
        f"drawtext=text='SOLAR SYSTEM ODYSSEY v12.2 MASTER WAVEFORM (124.286s | 112 BPM)  |  "
        f"I={m4a_metrics['integratedLufs']:.1f} LUFS  TP={m4a_metrics['truePeakDbtp']:.1f} dBTP  "
        f"LRA={m4a_metrics['lraLu']:.1f} LU  |  Silence Drop Contrast={silence_contrast_db:.1f} dB':"
        f"x=18:y=10:fontsize=16:fontcolor=#E2E8F0,"
        f"drawtext=text='ACT 1 (D Lydian)':x=18:y=42:fontsize=14:fontcolor=#94A3B8,"
        f"drawtext=text='ACT 2 LIFTOFF (27.9s)':x={x_act2 + 8}:y=42:fontsize=14:fontcolor=#FBBF24,"
        f"drawtext=text='ACT 3 +2st E LYDIAN (72.9s)':x={x_act3 + 8}:y=42:fontsize=14:fontcolor=#C084FC,"
        f"drawtext=text='SILENCE DROP (109.8s)':x={x_s0 - 155}:y=452:fontsize=13:fontcolor=#FB7185,"
        f"drawtext=text='BLOOM':x={x_s1 + 4}:y=42:fontsize=13:fontcolor=#34D399,"
        f"drawtext=text='TITLE':x={x_title + 6}:y=42:fontsize=13:fontcolor=#38BDF8"
    )
    run_cmd([
        ffmpeg_bin, "-hide_banner", "-y",
        "-i", str(master_wav),
        "-filter_complex", filter_complex,
        "-frames:v", "1",
        str(waveform_png),
    ])


# ---------------------------------------------------------------------------
# Path Resolution & Main Entrypoint
# ---------------------------------------------------------------------------
def resolve_default_paths() -> dict:
    script_dir = Path(__file__).resolve().parent
    trailer_dir = script_dir.parent
    # Infer sibling models directory from the active Python virtual environment prefix
    venv_parent = Path(sys.prefix).parent
    default_model = os.environ.get("KOKORO_MODEL_PATH") or str(venv_parent / "models" / "kokoro-v1.0.onnx")
    default_voices = os.environ.get("KOKORO_VOICES_PATH") or str(venv_parent / "models" / "voices-v1.0.bin")
    default_ffmpeg = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg") or "ffmpeg"
    default_ffprobe = os.environ.get("FFPROBE_BIN") or shutil.which("ffprobe") or "ffprobe"
    return {
        "storyboard": str(trailer_dir / "docs" / "storyboard.json"),
        "out_dir": str(trailer_dir / "audio"),
        "kokoro_model": default_model,
        "kokoro_voices": default_voices,
        "ffmpeg": default_ffmpeg,
        "ffprobe": default_ffprobe,
    }


def main() -> None:
    defaults = resolve_default_paths()
    parser = argparse.ArgumentParser(description="Produce complete AAA trailer audio for Solar System Odyssey v12.2.")
    parser.add_argument("--storyboard", default=defaults["storyboard"])
    parser.add_argument("--out-dir", default=defaults["out_dir"])
    parser.add_argument("--kokoro-model", default=defaults["kokoro_model"])
    parser.add_argument("--kokoro-voices", default=defaults["kokoro_voices"])
    parser.add_argument("--ffmpeg", default=defaults["ffmpeg"])
    parser.add_argument("--ffprobe", default=defaults["ffprobe"])
    args = parser.parse_args()

    storyboard_path = Path(args.storyboard)
    out_dir = Path(args.out_dir)
    vo_dir = out_dir / "vo"
    out_dir.mkdir(parents=True, exist_ok=True)
    vo_dir.mkdir(parents=True, exist_ok=True)

    with open(storyboard_path, "r", encoding="utf-8") as f:
        storyboard = json.load(f)

    total_dur = float(storyboard["totalDurationSec"])  # 124.286
    total_samples = int(round(total_dur * SR))

    rng = np.random.default_rng(20261211)
    print(f"=== Solar System Odyssey Audio Producer | {total_dur:.3f} s ({total_samples} samples @ {SR} Hz) ===")

    # Build shared lush concert-hall reverb IR
    hall_ir = build_concert_hall_ir(dur_sec=3.0, rt60_low=2.7, rt60_mid=1.95, rt60_high=1.15, sr=SR, seed=42)

    # 1. Neural Voiceover (Kokoro-82M)
    kokoro = Kokoro(args.kokoro_model, args.kokoro_voices)
    vo_stem, vo_report = produce_voiceover(storyboard, kokoro, vo_dir, hall_ir, total_samples, rng, args.ffmpeg)
    sf.write(str(out_dir / "vo_stem.wav"), vo_stem.astype(np.float32), SR, subtype="PCM_24")

    # 2. Original 124.286 s Cinematic Space Score
    score_stem = produce_score(storyboard, hall_ir, total_samples, rng)
    sf.write(str(out_dir / "score_stem.wav"), score_stem.astype(np.float32), SR, subtype="PCM_24")

    # 3. All 24 Beat-Synced Diegetic SFX Cues
    sfx_stem, impact_sub_key = produce_sfx(storyboard, hall_ir, total_samples, rng)
    sf.write(str(out_dir / "sfx_stem.wav"), sfx_stem.astype(np.float32), SR, subtype="PCM_24")

    # 4. Sidechain-Ducked Mix + Broadcast Loudnorm Mastering
    pre_mix, score_bus, sfx_bus, vo_bus = mix_stems_with_sidechain(score_stem, sfx_stem, vo_stem, impact_sub_key, storyboard)
    pre_wav = out_dir / "_premaster_tmp.wav"
    master_wav = out_dir / "master_mix.wav"
    master_m4a = out_dir / "master_mix.m4a"
    sf.write(str(pre_wav), pre_mix.astype(np.float32), SR, subtype="PCM_24")

    am = storyboard["audioMaster"]
    wav_metrics, m4a_metrics = master_with_ffmpeg(
        pre_wav=pre_wav,
        master_wav=master_wav,
        master_m4a=master_m4a,
        ffmpeg_bin=args.ffmpeg,
        ffprobe_bin=args.ffprobe,
        target_lufs=float(am["integratedLufs"]),
        target_tp_wav=-1.5,  # leaves 0.5 dB safety margin for AAC encoding so M4A TP <= -1.0 dBTP
        target_lra=10.5,
    )
    pre_wav.unlink(missing_ok=True)

    # 5. Strict Verification Checks on Final Master WAV & M4A
    master_audio, sr_chk = sf.read(str(master_wav), dtype="float64")
    assert sr_chk == SR

    def window_rms(audio: np.ndarray, t0: float, t1: float) -> float:
        return rms_db(audio[int(round(t0 * SR)):int(round(t1 * SR))])

    silence_rms = window_rms(master_audio, 109.85, 110.85)
    bloom_rms = window_rms(master_audio, 111.00, 116.00)
    silence_contrast = bloom_rms - silence_rms

    # Check zero-VO forbidden windows (Cold Open & Silence Drop)
    vo_cold_open_rms = window_rms(vo_stem, 0.00, 4.286)
    vo_silence_rms = window_rms(vo_stem, 109.821, 110.893)

    # Check mono coherence below 120 Hz on master mix
    low_band = fft_lowpass(master_audio, 115.0, SR, order=4)
    side_low_rms = rms_db(0.5 * (low_band[:, 0] - low_band[:, 1]))
    mid_low_rms = rms_db(0.5 * (low_band[:, 0] + low_band[:, 1]))

    all_gaps = [entry["gapFromPrevSec"] for entry in vo_report[1:]]
    min_gap_all_sec = min(all_gaps)
    narrator_clips = [e for e in vo_report if e["role"] == "narrator"]
    narrator_gaps = [
        round(narrator_clips[i]["startSec"] - narrator_clips[i - 1]["endSec"], 3)
        for i in range(1, len(narrator_clips))
    ]
    min_narrator_gap_sec = min(narrator_gaps)
    all_vo_fit = all(entry["fitsMaxDur"] for entry in vo_report)
    zero_overlaps = min_gap_all_sec > 0.0

    # Check VO-over-Music intelligibility across every VO line using EXACT ITU-R BS.1770-4 K-weighting + 1-5 kHz speech band
    score_1k5k = fft_bandpass(score_bus, 1000.0, 5000.0, SR, order=3)
    vo_1k5k = fft_bandpass(vo_bus, 1000.0, 5000.0, SR, order=3)
    bed_1k5k = fft_bandpass(score_bus + sfx_bus, 1000.0, 5000.0, SR, order=3)

    # Exact ITU-R BS.1770-4 48 kHz two-stage K-weighting filter (pre-filter shelf + RLB high-pass)
    def apply_bs1770_k_weight(sig: np.ndarray) -> np.ndarray:
        n_s = sig.shape[0]
        n_fft = 1 << (n_s - 1).bit_length()
        freqs = np.fft.rfftfreq(n_fft, d=1.0 / SR)
        z1 = np.exp(-1j * 2.0 * math.pi * freqs / SR)
        z2 = z1 * z1
        # Stage 1: Acoustic head-effect high-shelf (+4 dB above ~1.5 kHz)
        h1 = (1.53512485958697 - 2.69169618940638 * z1 + 1.19839281085285 * z2) / (
            1.0 - 1.69065929318241 * z1 + 0.73248077421585 * z2
        )
        # Stage 2: Revised Low-frequency B-weighting (RLB) high-pass (~38 Hz)
        h2 = (1.0 - 2.0 * z1 + z2) / (
            1.0 - 1.99004745483398 * z1 + 0.99007225036621 * z2
        )
        h_kw = h1 * h2
        out = np.empty_like(sig, dtype=np.float64)
        for ch in range(sig.shape[1]):
            out[:, ch] = np.fft.irfft(np.fft.rfft(sig[:, ch], n=n_fft) * h_kw, n=n_fft)[:n_s]
        return out

    vo_kw_full = apply_bs1770_k_weight(vo_bus)
    score_kw_full = apply_bs1770_k_weight(score_bus)
    bed_kw_full = apply_bs1770_k_weight(score_bus + sfx_bus)

    def bs1770_lufs(kw_sig: np.ndarray) -> float:
        ms = float(np.mean(kw_sig[:, 0] ** 2) + np.mean(kw_sig[:, 1] ** 2))
        return -0.691 + 10.0 * math.log10(max(ms, 1e-18))

    vo_clarity_rows = []
    min_narrator_bed_lu = 999.0
    min_narrator_bed_1k5k = 999.0
    min_radio_bed_lu = 999.0
    min_radio_bed_1k5k = 999.0
    for clip in vo_report:
        i0 = int(round(clip["startSec"] * SR))
        i1 = int(round(clip["endSec"] * SR))
        vo_kw = bs1770_lufs(vo_kw_full[i0:i1])
        sc_kw = bs1770_lufs(score_kw_full[i0:i1])
        bed_kw = bs1770_lufs(bed_kw_full[i0:i1])
        vo_sp = rms_db(vo_1k5k[i0:i1])
        sc_sp = rms_db(score_1k5k[i0:i1])
        bed_sp = rms_db(bed_1k5k[i0:i1])
        d_kw = round(vo_kw - sc_kw, 2)
        d_bed_kw = round(vo_kw - bed_kw, 2)
        d_sp = round(vo_sp - sc_sp, 2)
        d_bed_sp = round(vo_sp - bed_sp, 2)
        if clip.get("radioFilter"):
            min_radio_bed_lu = min(min_radio_bed_lu, d_bed_kw)
            min_radio_bed_1k5k = min(min_radio_bed_1k5k, d_bed_sp)
        else:
            min_narrator_bed_lu = min(min_narrator_bed_lu, d_bed_kw)
            min_narrator_bed_1k5k = min(min_narrator_bed_1k5k, d_bed_sp)
        vo_clarity_rows.append({
            "id": clip["id"],
            "role": clip["role"],
            "startSec": clip["startSec"],
            "voOverDuckedScoreBs1770Lu": d_kw,
            "voOverFullBedBs1770Lu": d_bed_kw,
            "voOverDuckedScore1k5kDb": d_sp,
            "voOverFullBed1k5kDb": d_bed_sp,
        })

    # Render waveform plot
    waveform_png = out_dir / "waveform.png"
    render_waveform_plot(master_wav, waveform_png, args.ffmpeg, total_dur, m4a_metrics, silence_contrast)

    gates = {
        "durationWithin0_05s": abs(m4a_metrics["durationSec"] - total_dur) <= 0.05,
        "integratedLufsWithin0_5": abs(m4a_metrics["integratedLufs"] - (-14.0)) <= 0.5,
        "truePeakLeMinus1_0": m4a_metrics["truePeakDbtp"] <= -1.0 and wav_metrics["truePeakDbtp"] <= -1.0,
        "lraIn7_5To11_5": 7.5 <= m4a_metrics["lraLu"] <= 11.5,
        "silenceDropContrastGe18dB": silence_contrast >= 18.0,
        "allVoFitMaxDur": all_vo_fit,
        "zeroVoOverlaps": zero_overlaps,
        "narratorMinBreathingGapGe2_0s": min_narrator_gap_sec >= 2.0,
        "zeroVoInForbiddenWindows": (vo_cold_open_rms < -90.0 and vo_silence_rms < -90.0),
        "allVoClearAboveMusic": (
            min_narrator_bed_lu >= 4.5 and min_narrator_bed_1k5k >= 8.0
            and min_radio_bed_lu >= 3.0 and min_radio_bed_1k5k >= 12.0
        ),
    }

    report = {
        "project": storyboard["project"],
        "version": storyboard["version"],
        "sampleRateHz": SR,
        "targetDurationSec": total_dur,
        "masterWav": {
            "path": "trailer/audio/master_mix.wav",
            **wav_metrics,
        },
        "masterM4a": {
            "path": "trailer/audio/master_mix.m4a",
            **m4a_metrics,
        },
        "stems": {
            "scoreStem": "trailer/audio/score_stem.wav",
            "sfxStem": "trailer/audio/sfx_stem.wav",
            "voStem": "trailer/audio/vo_stem.wav",
            "waveformPlot": "trailer/audio/waveform.png",
        },
        "silenceDropVerification": {
            "silenceWindowSec": [109.85, 110.85],
            "silenceWindowRmsDbfs": round(silence_rms, 2),
            "climaxBloomWindowSec": [111.0, 116.0],
            "climaxBloomRmsDbfs": round(bloom_rms, 2),
            "contrastDb": round(silence_contrast, 2),
            "passedGe18dB": silence_contrast >= 18.0,
        },
        "monoSubVerification": {
            "midBelow115HzRmsDbfs": round(mid_low_rms, 2),
            "sideBelow115HzRmsDbfs": round(side_low_rms, 2),
            "monoRejectionDb": round(mid_low_rms - side_low_rms, 2),
        },
        "voForbiddenWindowRmsDbfs": {
            "coldOpen_0_to_4_286s": round(vo_cold_open_rms, 2),
            "silenceDrop_109_821_to_110_893s": round(vo_silence_rms, 2),
        },
        "voIntelligibilityVerification": {
            "filterStandard": "ITU-R BS.1770-4 (exact 48 kHz pre-filter + RLB)",
            "minNarratorOverFullBedBs1770Lu": round(min_narrator_bed_lu, 2),
            "minNarratorOverFullBed1k5kDb": round(min_narrator_bed_1k5k, 2),
            "minRadioOverFullBedBs1770Lu": round(min_radio_bed_lu, 2),
            "minRadioOverFullBed1k5kDb": round(min_radio_bed_1k5k, 2),
            "perClip": vo_clarity_rows,
        },
        "voSummary": {
            "count": len(vo_report),
            "minGapAllClipsSec": round(min_gap_all_sec, 3),
            "minNarratorBreathingGapSec": round(min_narrator_gap_sec, 3),
            "allFitMaxDur": all_vo_fit,
            "clips": vo_report,
        },
        "verificationGates": gates,
        "allGatesPassed": all(gates.values()),
    }

    report_path = out_dir / "audio_report.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)

    print("\n=== VERIFICATION SUMMARY ===")
    for k, v in gates.items():
        print(f"  [{'PASS' if v else 'FAIL'}] {k}")
    print(f"  Silence Drop RMS: {silence_rms:.2f} dBFS | Climax Bloom RMS: {bloom_rms:.2f} dBFS | Contrast: {silence_contrast:.2f} dB")
    print(f"  Min VO Gap (all): {min_gap_all_sec:.3f} s | Min Narrator Breathing Gap: {min_narrator_gap_sec:.3f} s")
    print(f"  Report saved to: {report_path}")

    if not report["allGatesPassed"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
