#!/usr/bin/env python3
"""
Odyssey (v13.1) - Official Cinema Trailer Audio Producer (V3).

Synthesizes and masters the complete 150.000 s (112 BPM, 70 bars, 4-Act) broadcast audio
suite strictly synced to trailer/docs/storyboard.json:
  1. Dynamic storyboard neural documentary narrator voiceover clips (17 lines,
     V01..V16 including V12a/V12b) using weighted voice embedding blends,
     clause-level breath phrasing, and an intimate cinema voice chain (80 Hz HPF,
     warm chest low-shelf, natural presence lift, silky de-esser, soft-knee
     optical compression, and subtle studio room reverb).
  2. Original 150.000 s (70-bar) 4-Act orchestral-electronic space score (score_stem.wav):
       - Act 1 (Bars 1-12, 0.000-25.717 s): The Quiet Blue Horizon (intimate D Lydian
         felt piano, warm solo cello swell, shimmering pad rising into Saturn V ignition
         and orbital freedom)
       - Act 2 (Bars 13-31, 25.717-66.433 s): Drifting Through the Giants (sweeping
         cello, lush strings, acoustic harp, soaring solo French horn melody over the
         8-second wordless Saturn rings awe beat, warm swells over Neptune and Triton)
       - Act 3 (Bars 32-47, 66.433-100.717 s): Real Science & The Scale of Everything
         (bright inquisitive G Lydian crystalline celesta, harp arps, warm strings
         building awe across the wordless Gravity Drop and 93 Gly Universe)
       - Act 4 (Bars 48-70, 100.717-150.000 s): Beyond the Sun & Totality Climax
         (heroic E Lydian anthem -> 3-layer orchestral eclipse riser hard-gated at
         135.000 s -> 1.067 s pure vacuum Silence Drop -> full choir + brass + strings
         Climax Bloom at 136.067 s -> serene felt-piano & celesta resolve 143.57-150.00 s)
  3. All 24 bespoke beat-synced diegetic SFX cues (SFX01..SFX24) dispatched by cue kind
     into sfx_stem.wav, strictly mono below 120 Hz, high-passed at 90 Hz for non-sub
     lanes, and hard-muted during the Silence Drop.
  4. Smooth Act-aware VO-keyed broadband + 900-4600 Hz spectral mid-carve ducking,
     two-pass ffmpeg EBU R128 loudnorm mastering (I=-14.0 +/- 0.3 LUFS, TP<=-1.0 dBTP,
     LRA 7.5-11.5 LU), waveform visualization, and full verification report
     (audio_report.json).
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


def fft_low_shelf(x: np.ndarray, fc_hz: float, gain_db: float, sr: int = SR) -> np.ndarray:
    """Smooth zero-phase low-shelf EQ boosting/cutting gently below fc_hz with zero DC gain."""
    def mag(f):
        t = 1.0 / (1.0 + (f / max(fc_hz, 1.0)) ** 3)
        t[0] = 0.0
        return 10.0 ** ((gain_db * t) / 20.0)
    return fft_filter(x, mag, sr)


def mono_below(stereo: np.ndarray, cutoff_hz: float = 120.0, sr: int = SR) -> np.ndarray:
    """Phase-coherent Linkwitz-Riley-style mono summing strictly below cutoff_hz."""
    n = stereo.shape[0]
    n_fft = _next_pow2(n + 8192)
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / sr)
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

    # 18 prime-spaced stereo early reflections (12 ms .. 87 ms)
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

    end_fade = int(round(0.15 * sr))
    ir[-end_fade:, :] *= np.linspace(1.0, 0.0, end_fade)[:, None]
    ir = fft_highpass(ir, 145.0, sr, order=3)

    energy = float(np.sqrt(np.mean(np.sum(ir ** 2, axis=0)))) + 1e-12
    ir /= energy
    return ir


def build_studio_room_ir(
    dur_sec: float = 0.95,
    rt60_low: float = 0.68,
    rt60_mid: float = 0.48,
    rt60_high: float = 0.24,
    sr: int = SR,
    seed: int = 202,
) -> np.ndarray:
    """Intimate, close, warm cinema narration studio room impulse response."""
    rng = np.random.default_rng(seed)
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    ir = np.zeros((n, 2), dtype=np.float64)

    er_ms = [6.1, 8.9, 11.7, 14.3, 17.6, 20.8, 24.1, 27.9, 31.4, 35.2]
    for i, ms in enumerate(er_ms):
        idx = int(round((ms / 1000.0) * sr))
        if idx < n:
            amp = (0.34 * (0.82 ** i)) * (1.0 if i % 2 == 0 else -1.0)
            pan = -0.58 + 1.16 * ((i * 5) % 10) / 9.0
            angle = (pan + 1.0) * 0.25 * math.pi
            ir[idx, 0] += amp * math.cos(angle)
            ir[idx, 1] += amp * math.sin(angle)
    ir = fft_lowpass(ir, 4800.0, sr, order=2)

    fade_in = np.clip((t - 0.008) / 0.025, 0.0, 1.0) ** 2
    env_low = fade_in * np.exp(-6.908 * t / rt60_low)
    env_mid = fade_in * np.exp(-6.908 * t / rt60_mid)
    env_hi = fade_in * np.exp(-6.908 * t / rt60_high)

    for ch in range(2):
        noise = rng.standard_normal(n)
        low = fft_bandpass(noise, 170.0, 900.0, sr, order=3) * env_low
        mid = fft_bandpass(noise, 900.0, 2800.0, sr, order=3) * env_mid
        hi = fft_bandpass(noise, 2800.0, 5400.0, sr, order=3) * env_hi
        ir[:, ch] += 0.24 * low + 0.16 * mid + 0.06 * hi

    end_fade = int(round(0.08 * sr))
    ir[-end_fade:, :] *= np.linspace(1.0, 0.0, end_fade)[:, None]
    ir = fft_highpass(ir, 165.0, sr, order=3)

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
    """Add stereo clip into buffer at start_sec with sample-safe bounds."""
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
    in_knee = (diff > -half_k) & (diff < half_k)
    gr_db[in_knee] = ((1.0 / ratio - 1.0) * ((diff[in_knee] + half_k) ** 2)) / (2.0 * knee_db)
    above = diff >= half_k
    gr_db[above] = (1.0 / ratio - 1.0) * diff[above]

    gain = 10.0 ** (gr_db / 20.0)
    return stereo * gain[:, None]


# ---------------------------------------------------------------------------
# 1. Neural Voiceover Synthesis, Voice Blending & Intimate Cinema Chain
# ---------------------------------------------------------------------------
def get_storyboard_milestones(storyboard: dict) -> dict:
    """Read all act, shot, silence-drop, and title milestones dynamically from storyboard.json."""
    acts = storyboard["acts"]
    shots = storyboard["shots"]
    vos = storyboard["voiceover"]
    titles = storyboard.get("titles", [])
    am = storyboard["audioMaster"]

    total_dur = float(storyboard["totalDurationSec"])
    t_s0, t_s1 = [float(x) for x in am["silenceDropWindowSec"]]

    act1_end = float(acts[0]["endSec"]) if len(acts) > 0 else 25.717
    act2_end = float(acts[1]["endSec"]) if len(acts) > 1 else 66.433
    act3_end = float(acts[2]["endSec"]) if len(acts) > 2 else 100.717

    saturn_shot = next((s for s in shots if s.get("worldId") == "saturn"), None)
    saturn_win = (
        (float(saturn_shot["startSec"]), float(saturn_shot["endSec"]))
        if saturn_shot is not None
        else (32.567, 40.283)
    )

    gravity_shot = next((s for s in shots if s.get("worldId") == "scale_lab_gravity"), None)
    gravity_win = (
        (float(gravity_shot["startSec"]), float(gravity_shot["endSec"]))
        if gravity_shot is not None
        else (78.100, 86.000)
    )

    end_slate_title = next((t for t in titles if t.get("kind") == "end_slate"), None)
    end_slate_shot = shots[-1] if shots else None
    if end_slate_shot is not None:
        t_end_slate = float(end_slate_shot["startSec"])
    elif end_slate_title is not None:
        t_end_slate = float(end_slate_title["startSec"])
    else:
        t_end_slate = total_dur - 6.433

    cold_open_end = float(vos[0]["startSec"]) if vos else 2.00

    return {
        "total_dur": total_dur,
        "act1_end": act1_end,
        "act2_end": act2_end,
        "act3_end": act3_end,
        "cold_open_end": cold_open_end,
        "saturn_win": saturn_win,
        "gravity_win": gravity_win,
        "silence_win": (t_s0, t_s1),
        "t_end_slate": t_end_slate,
    }


def resolve_kokoro_voice(voice_spec: str, voices_npz) -> object:
    """Resolve either a plain voice name or weighted blend ('blend:bm_george:0.60,bm_lewis:0.40')."""
    spec = (voice_spec or "bm_george").strip()
    if not spec.startswith("blend:"):
        return spec

    raw_terms = [part.strip() for part in spec[len("blend:"):].split(",") if part.strip()]
    if not raw_terms:
        raise ValueError(f"Empty voice blend specification: {voice_spec}")

    acc = None
    weight_sum = 0.0
    for term in raw_terms:
        pieces = term.split(":")
        if len(pieces) != 2:
            raise ValueError(f"Malformed voice blend term '{term}' in '{voice_spec}'")
        vname = pieces[0].strip()
        weight = float(pieces[1].strip())
        if vname not in voices_npz:
            raise KeyError(f"Voice '{vname}' not found in voices archive.")
        arr = voices_npz[vname].astype(np.float64)
        acc = (weight * arr) if acc is None else (acc + weight * arr)
        weight_sum += weight

    if weight_sum <= 0.0:
        raise ValueError(f"Voice blend weights must sum to > 0: {voice_spec}")
    if abs(weight_sum - 1.0) > 1e-6:
        acc = acc / weight_sum
    return acc.astype(np.float32)


def trim_silence_audio(
    x: np.ndarray,
    thresh_db: float = -48.0,
    pad_sec: float = 0.040,
    fade_sec: float = 0.032,
    sr: int = SR,
) -> np.ndarray:
    """Gently trim dead leading/trailing silence while keeping natural breath fade-in/out."""
    peak = float(np.max(np.abs(x))) + 1e-12
    thresh = peak * db_to_lin(thresh_db)
    above = np.where(np.abs(x) >= thresh)[0]
    if len(above) == 0:
        return x
    pad = int(round(pad_sec * sr))
    i0 = max(0, int(above[0]) - pad)
    i1 = min(len(x), int(above[-1]) + pad)
    trimmed = x[i0:i1]
    edge_fade = min(fade_sec, pad_sec)
    return apply_fade(trimmed, fade_in_sec=edge_fade, fade_out_sec=edge_fade, sr=sr)


def synthesize_vo_clauses(
    kokoro: Kokoro,
    text: str,
    voice_embed,
    speed: float,
    lang: str,
    pause_sec: float,
    sr: int = SR,
) -> np.ndarray:
    """Split text on '...' into prosodic clauses, synthesize each cleanly, and join with natural breath pauses."""
    clauses = [c.strip() for c in text.split("...") if c.strip()]
    if not clauses:
        clauses = [text.strip()]

    parts: List[np.ndarray] = []
    pause_n = max(0, int(round(pause_sec * sr)))
    for ci, clause in enumerate(clauses):
        samples_24k, sr_in = kokoro.create(
            clause,
            voice=voice_embed,
            speed=speed,
            lang=lang,
            trim=True,
        )
        assert sr_in == 24000, f"Unexpected synthesizer sample rate: {sr_in}"
        up48 = resample_2x_sinc(samples_24k.astype(np.float64))
        trimmed = trim_silence_audio(up48, thresh_db=-48.0, pad_sec=0.040, fade_sec=0.032, sr=sr)
        parts.append(trimmed)
        if ci + 1 < len(clauses) and pause_n > 0:
            parts.append(np.zeros(pause_n, dtype=np.float64))

    return np.concatenate(parts) if len(parts) > 1 else parts[0]


def gate_forbidden_window(buf: np.ndarray, w_start: float, w_end: float, fade_ms: float = 20.0, sr: int = SR) -> None:
    """Zero a forbidden window with click-free cosine micro-fades on its edges."""
    n = buf.shape[0]
    i0 = max(0, min(n, int(round(w_start * sr))))
    i1 = max(0, min(n, int(round(w_end * sr))))
    if i1 <= i0:
        return
    nf = int(round((fade_ms / 1000.0) * sr))
    if i0 > nf and nf > 0:
        ramp_out = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, nf)))
        buf[i0 - nf:i0] *= ramp_out[:, None]
    buf[i0:i1] = 0.0
    if i1 + nf < n and nf > 0:
        ramp_in = 0.5 * (1.0 - np.cos(np.linspace(0.0, math.pi, nf)))
        buf[i1:i1 + nf] *= ramp_in[:, None]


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
    voices_path: str,
    vo_dir: Path,
    studio_ir: np.ndarray,
    total_samples: int,
    rng: np.random.Generator,
    ffmpeg_bin: str,
) -> Tuple[np.ndarray, List[dict]]:
    """Synthesize all storyboard documentary narrator VO clips (V01..V16 including V12a/V12b) with voice blending, clause breath phrasing, and intimate cinema chain."""
    vo_dir.mkdir(parents=True, exist_ok=True)
    for stale_wav in vo_dir.glob("V*.wav"):
        stale_wav.unlink(missing_ok=True)
    vo_items = storyboard["voiceover"]
    am = storyboard["audioMaster"]
    ms = get_storyboard_milestones(storyboard)
    t_s0, t_s1 = ms["silence_win"]
    sat_s0, sat_s1 = ms["saturn_win"]
    grav_s0, grav_s1 = ms["gravity_win"]
    cold_end = ms["cold_open_end"]
    act1_end = ms["act1_end"]
    act2_end = ms["act2_end"]
    act3_end = ms["act3_end"]
    t_end_slate = ms["t_end_slate"]
    total_dur = ms["total_dur"]

    voices_npz = np.load(voices_path)
    voice_cache: Dict[str, object] = {}

    vo_hp = float(am.get("voHighPassHz", 80.0))
    vo_warm_hz = float(am.get("voWarmShelfHz", 140.0))
    vo_warm_db = float(am.get("voWarmShelfDb", 1.8))
    vo_pres_hz = float(am.get("voPresenceBoostHz", 2800.0))
    vo_pres_db = float(am.get("voPresenceBoostDb", 1.6))
    vo_deess_hz = float(am.get("voDeEssHz", 6800.0))
    vo_deess_db = float(am.get("voDeEssDb", -2.8))

    narrator_bus = np.zeros((total_samples, 2), dtype=np.float64)
    ai_bus = np.zeros((total_samples, 2), dtype=np.float64)
    vo_report: List[dict] = []

    protected_guards = [(sat_s0, 0.08), (grav_s0, 0.08), (t_s0, 0.14)]

    print(f"[VO] Synthesizing {len(vo_items)} documentary narrator clips with weighted voice blend & clause breath phrasing...")
    for idx, item in enumerate(vo_items):
        vid = item["id"]
        role = item["role"]
        text = item["text"]
        lang = item.get("lang", "en-gb")
        start_sec = float(item["startSec"])
        max_dur = float(item["maxDurSec"])
        base_pause = float(item.get("pauseSec", 0.42))
        radio_filter = bool(item.get("radioFilter", False))
        voice_spec = item.get("voice") or ("bf_emma" if role == "ship_ai" else "bm_george")

        if voice_spec not in voice_cache:
            voice_cache[voice_spec] = resolve_kokoro_voice(voice_spec, voices_npz)
        voice_embed = voice_cache[voice_spec]

        base_spd = float(item.get("speed", 0.89))

        # Compute strict non-overlap & protected wordless-window ceiling (never bleed into Saturn, Gravity Drop, Silence Drop, or next VO)
        next_start = float(vo_items[idx + 1]["startSec"]) if (idx + 1 < len(vo_items)) else total_dur
        min_gap_guard = 0.85 if (idx + 1 < len(vo_items)) else 0.45
        hard_max = next_start - start_sec - min_gap_guard
        for pw_start, pw_guard in protected_guards:
            if pw_start > start_sec:
                hard_max = min(hard_max, pw_start - start_sec - pw_guard)

        # Principled non-rushing cadence search:
        # 1. Try base speed + full theatrical breath pause
        # 2. If over maxDurSec, gently tighten inter-clause pause by 25% first (never rush the voice!)
        # 3. If still over maxDurSec, nudge speed gently by +0.02 staying inside [0.87, 0.91]
        # 4. If only slightly over maxDurSec (<= 0.15 s) or exceeding hard_max (e.g. Saturn awe boundary),
        #    nudge gently in +0.02 steps without ever resorting to atempo distortion.
        tight_pause = round(base_pause * 0.75, 3)
        spd_plus = round(min(0.91, base_spd + 0.02), 2)

        chosen_audio = synthesize_vo_clauses(kokoro, text, voice_embed, base_spd, lang, base_pause, SR)
        chosen_speed = base_spd
        chosen_pause = base_pause
        pauses_tightened = False
        atempo_used = 1.0

        if len(chosen_audio) / SR > max_dur or len(chosen_audio) / SR > hard_max:
            cand_tight = synthesize_vo_clauses(kokoro, text, voice_embed, base_spd, lang, tight_pause, SR)
            chosen_audio = cand_tight
            chosen_pause = tight_pause
            pauses_tightened = True

            if (len(chosen_audio) / SR > max_dur or len(chosen_audio) / SR > hard_max) and spd_plus > base_spd:
                cand_plus = synthesize_vo_clauses(kokoro, text, voice_embed, spd_plus, lang, tight_pause, SR)
                chosen_audio = cand_plus
                chosen_speed = spd_plus

            # Small nudge (+0.02) if within 0.18s of maxDurSec so near-fit lines honor maxDurSec cleanly
            cur_d = len(chosen_audio) / SR
            if cur_d > max_dur and (cur_d - max_dur) <= 0.18:
                spd_nudge = round(chosen_speed + 0.02, 2)
                cand_nudge = synthesize_vo_clauses(kokoro, text, voice_embed, spd_nudge, lang, tight_pause, SR)
                if len(cand_nudge) / SR <= max_dur:
                    chosen_audio = cand_nudge
                    chosen_speed = spd_nudge

            # Strictly respect hard_max (protected wordless beats like Saturn rings & non-overlap)
            cur_d = len(chosen_audio) / SR
            if cur_d > hard_max:
                spd_try = chosen_speed
                while cur_d > hard_max and spd_try < 1.04:
                    spd_try = round(spd_try + 0.02, 2)
                    cand_try = synthesize_vo_clauses(kokoro, text, voice_embed, spd_try, lang, tight_pause, SR)
                    chosen_audio = cand_try
                    chosen_speed = spd_try
                    cur_d = len(chosen_audio) / SR

            if cur_d > hard_max:
                atempo_used = cur_d / max(hard_max - 0.015, 0.25)
                chosen_audio = ffmpeg_atempo_mono(chosen_audio, atempo_used, ffmpeg_bin, vo_dir, sr=SR)
                chosen_audio = trim_silence_audio(chosen_audio, thresh_db=-48.0, pad_sec=0.032, fade_sec=0.024, sr=SR)

        clip = chosen_audio.copy()
        if radio_filter:
            clip = apply_cockpit_radio_fx(clip, rng, sr=SR)
        else:
            # Intimate cinema voice tone shaping per clip so individual vo/V*.wav files sound broadcast-ready
            clip = fft_highpass(clip, vo_hp, SR, order=4)
            clip = fft_low_shelf(clip, vo_warm_hz, vo_warm_db, sr=SR)
            clip = fft_peaking_eq(clip, vo_pres_hz, vo_pres_db, q=1.1, sr=SR)
            clip = fft_peaking_eq(clip, vo_deess_hz, vo_deess_db, q=2.2, sr=SR)
            clip_st = compress_soft_knee(
                np.column_stack([clip, clip]),
                threshold_db=-20.5,
                ratio=2.3,
                knee_db=7.0,
                attack_ms=14.0,
                release_ms=135.0,
                sr=SR,
            )
            clip = clip_st[:, 0]

        # Dynamic 4-Act theatrical narrator leveling across the 150.000 s arc (sculpts natural 8.5-10.2 LU cinema LRA!)
        if radio_filter:
            target_rms_db = -19.5
        elif start_sec >= t_end_slate:      # End Slate resolve: serene, intimate closing whisper over felt piano
            target_rms_db = -20.8
        elif start_sec < act1_end:          # Act 1: hushed, intimate quiet wonder
            target_rms_db = -21.8
        elif start_sec < act2_end:          # Act 2: warm, sweeping Solo Voyage narration
            target_rms_db = -19.4
        elif start_sec < act3_end:          # Act 3: clear, inquisitive Real Science wonder
            target_rms_db = -17.6
        else:                               # Act 4: commanding, resonant interstellar narrative
            target_rms_db = -15.4

        cur_rms = rms_db(clip)
        clip *= db_to_lin(target_rms_db - cur_rms)
        pk_ceil = db_to_lin(-5.0)
        clip = np.tanh(clip / (pk_ceil * 1.18)) * (pk_ceil * 1.18)
        pk = float(np.max(np.abs(clip))) + 1e-12
        if pk > db_to_lin(-4.0):
            clip *= db_to_lin(-4.0) / pk

        clip_dur = len(clip) / SR
        if clip_dur > hard_max + 0.02:
            raise RuntimeError(
                f"VO {vid} duration {clip_dur:.3f}s exceeds hard window {hard_max:.3f}s!"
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
            "voice": voice_spec,
            "lang": lang,
            "text": text,
            "clauses": len([c for c in text.split("...") if c.strip()]),
            "startSec": round(start_sec, 3),
            "endSec": round(start_sec + clip_dur, 3),
            "actualDurSec": round(clip_dur, 3),
            "maxDurSec": max_dur,
            "hardWindowMaxSec": round(hard_max, 3),
            "speedUsed": chosen_speed,
            "pauseSecUsed": chosen_pause,
            "pausesTightened": pauses_tightened,
            "atempoUsed": round(atempo_used, 3),
            "fitsMaxDur": clip_dur <= max_dur,
            "fitsHardWindow": clip_dur <= hard_max + 0.02,
            "radioFilter": radio_filter,
            "file": f"trailer/audio/vo/{vid}.wav",
        })
        print(
            f"  {vid} [{voice_spec} @{chosen_speed:.2f}x pause={chosen_pause:.2f}s atempo={atempo_used:.2f}x] "
            f"{start_sec:6.3f}s -> {start_sec + clip_dur:6.3f}s "
            f"(dur={clip_dur:.3f}s / max={max_dur:.2f}s / hard={hard_max:.2f}s) | {text}"
        )

    for i, entry in enumerate(vo_report):
        if i == 0:
            entry["gapFromPrevSec"] = round(entry["startSec"], 3)
        else:
            gap = entry["startSec"] - vo_report[i - 1]["endSec"]
            entry["gapFromPrevSec"] = round(gap, 3)
            if gap <= 0.0:
                raise RuntimeError(
                    f"VO overlap between {vo_report[i - 1]['id']} and {entry['id']} (gap={gap:.3f}s)!"
                )

    # Subtle warm studio room reverb (-21 dB wet) for intimate, close, theatrical gravity
    narr_wet = fft_convolve_stereo(narrator_bus, studio_ir)
    narr_wet = fft_bandpass(narr_wet, 180.0, 5200.0, SR, order=2)
    narrator_final = narrator_bus + db_to_lin(-21.0) * narr_wet

    ai_proc = fft_highpass(ai_bus, vo_hp, SR, order=4)
    ai_proc = compress_soft_knee(ai_proc, threshold_db=-21.0, ratio=2.8, knee_db=5.0, attack_ms=8.0, release_ms=90.0, sr=SR)

    vo_bus = narrator_final + ai_proc

    # Gentle peak taming keeping natural vocal dynamics intact so loudnorm remains strictly linear
    vo_bus = compress_soft_knee(vo_bus, threshold_db=-18.5, ratio=3.0, knee_db=5.5, attack_ms=5.0, release_ms=80.0, sr=SR)
    vo_bus = np.tanh(vo_bus * 1.12) / 1.12
    vo_bus *= db_to_lin(0.4)

    # Guarantee absolute zero VO bleed in protected wordless windows:
    # Cold Open (0..2.0s), Saturn Wordless Awe (32.57..40.28s), Gravity Drop (78.10..86.00s), and Silence Drop (135.0..136.07s)
    forbidden = [(0.0, cold_end), (sat_s0, sat_s1), (grav_s0, grav_s1), (t_s0, t_s1)]
    for w_start, w_end in forbidden:
        gate_forbidden_window(vo_bus, w_start, w_end, fade_ms=22.0, sr=SR)

    return vo_bus, vo_report


# ---------------------------------------------------------------------------
# 2. Cinema-Grade Band-Limited Instrument Synthesizers (Zero Chiptune Buzz!)
# ---------------------------------------------------------------------------
def _fast_harmonic_sum(
    phase: np.ndarray,
    f0: float,
    max_k: int,
    rng: np.random.Generator,
    weight_fn,
    fc_t: Optional[np.ndarray] = None,
    max_hz: float = 0.44 * SR,
) -> np.ndarray:
    """Exact band-limited additive harmonic sum using fast angle-addition recurrence."""
    c1 = np.cos(phase)
    s1 = np.sin(phase)
    ck = c1
    sk = s1
    v = np.zeros_like(phase, dtype=np.float64)
    inv_fc_t = (1.0 / fc_t) if fc_t is not None else None
    for k in range(1, max_k + 1):
        fk = k * f0
        if fk >= max_hz:
            break
        w = weight_fn(k, fk)
        phi = rng.uniform(0.0, 2.0 * math.pi)
        cp = math.cos(phi)
        sp = math.sin(phi)
        h_sig = sk * cp + ck * sp
        if inv_fc_t is not None:
            r = fk * inv_fc_t
            r2 = r * r
            lp_k = 1.0 / np.sqrt(1.0 + r2 * r2)
            v += (w * lp_k) * h_sig
        else:
            v += w * h_sig
        if k < max_k:
            ck, sk = ck * c1 - sk * s1, sk * c1 + ck * s1
    return v


def synth_felt_piano_note(
    freq: float,
    dur_sec: float,
    vel: float,
    rng: np.random.Generator,
    sr: int = SR,
) -> np.ndarray:
    """Warm, intimate Nils Frahm / Outer Wilds felt piano note (stereo)."""
    total_dur = dur_sec + 1.5
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr

    sig_l = np.zeros(n, dtype=np.float64)
    sig_r = np.zeros(n, dtype=np.float64)

    atk = np.minimum(1.0, t / 0.007) ** 1.3
    rel_env = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / 0.42))
    fc_t = 700.0 + (1700.0 * vel) * np.exp(-t / 0.15)

    max_k = min(14, int(0.42 * sr / max(freq, 20.0)))
    tau_base = 2.8 * (261.63 / max(freq, 55.0)) ** 0.32
    B_inharm = 0.00014

    for det_cents, w_l, w_r in [(-1.4, 0.56, 0.44), (1.4, 0.44, 0.56)]:
        f0 = freq * (2.0 ** (det_cents / 1200.0))
        voice = np.zeros(n, dtype=np.float64)
        for k in range(1, max_k + 1):
            fk = k * f0 * math.sqrt(1.0 + B_inharm * k * k)
            if fk >= 0.44 * sr:
                break
            phi = rng.uniform(0.0, 2.0 * math.pi)
            tau_k = tau_base / (k ** 0.85)
            lp_k = 1.0 / np.sqrt(1.0 + (fk / fc_t) ** 4)
            base_w = (1.0 / (k ** 1.50)) * (1.16 if k <= 2 else 0.84)
            voice += base_w * lp_k * np.exp(-t / tau_k) * np.sin(2.0 * math.pi * fk * t + phi)
        sig_l += voice * w_l
        sig_r += voice * w_r

    thump_n = min(n, int(round(0.060 * sr)))
    thump = rng.standard_normal(thump_n) * np.exp(-np.arange(thump_n) / (0.011 * sr))
    thump = fft_bandpass(thump, 140.0, 620.0, sr, order=2)
    thump *= 0.075 * vel / (np.max(np.abs(thump)) + 1e-9)
    sig_l[:thump_n] += thump
    sig_r[:thump_n] += thump

    env = atk * rel_env * vel * 0.24
    key_pan = float(np.clip((math.log2(max(freq, 40.0) / 330.0)) * 0.28, -0.45, 0.45))
    ang = (key_pan + 1.0) * 0.25 * math.pi
    out = np.column_stack([sig_l * env * math.cos(ang) * 1.35, sig_r * env * math.sin(ang) * 1.35])
    return apply_fade(out, 0.002, 0.06, sr)


def synth_concert_harp_note(
    freq: float,
    dur_sec: float,
    vel: float,
    pan: float,
    rng: np.random.Generator,
    sr: int = SR,
) -> np.ndarray:
    """Warm, liquid orchestral concert harp pluck with organic gut-string bloom."""
    total_dur = max(dur_sec + 0.9, 1.3)
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr

    atk = np.minimum(1.0, t / 0.005) ** 1.2
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / 0.38))
    fc_t = 620.0 + (2600.0 * vel) * np.exp(-t / 0.16)

    max_k = min(12, int(0.42 * sr / max(freq, 30.0)))
    tau_base = 1.95 * (330.0 / max(freq, 65.0)) ** 0.28
    phase = 2.0 * math.pi * freq * t
    c1 = np.cos(phase)
    s1 = np.sin(phase)
    ck, sk = c1, s1
    inv_fc_t = 1.0 / fc_t
    mono = np.zeros(n, dtype=np.float64)
    for k in range(1, max_k + 1):
        fk = k * freq
        if fk >= 0.44 * sr:
            break
        phi = rng.uniform(0.0, 2.0 * math.pi)
        tau_k = tau_base / (k ** 0.92)
        r = fk * inv_fc_t
        r2 = r * r
        lp_k = 1.0 / np.sqrt(1.0 + r2 * r2)
        pluck_shape = abs(math.sin(k * math.pi * 0.22)) + 0.18
        w = (1.0 / (k ** 1.42)) * pluck_shape
        mono += (w * lp_k * np.exp(-t / tau_k)) * (sk * math.cos(phi) + ck * math.sin(phi))
        if k < max_k:
            ck, sk = ck * c1 - sk * s1, sk * c1 + ck * s1

    # Gentle finger-on-string warmth transient
    p_n = min(n, int(round(0.030 * sr)))
    pluck_air = fft_bandpass(rng.standard_normal(p_n), 450.0, 2200.0, sr, order=2) * np.exp(-np.arange(p_n) / (0.006 * sr))
    pluck_air *= 0.045 * vel / (np.max(np.abs(pluck_air)) + 1e-9)
    mono[:p_n] += pluck_air

    sig = mono * atk * rel * vel * 0.22
    return apply_fade(pan_mono_to_stereo(sig, pan), 0.002, 0.05, sr)


def synth_celesta_note(
    freq: float,
    dur_sec: float,
    vel: float,
    pan: float,
    rng: np.random.Generator,
    sr: int = SR,
) -> np.ndarray:
    """Crystalline, delicate orchestral celesta / glass bell for inquisitive Act 3 wonder."""
    total_dur = max(dur_sec + 1.1, 1.5)
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr

    atk = np.minimum(1.0, t / 0.004) ** 1.1
    # Authentic celesta: very pure fundamental + soft 2nd + glassy 4th & subtle 6.2x shimmer
    sig_l = (
        1.00 * np.sin(2.0 * math.pi * freq * t + 0.1) * np.exp(-t / 1.05)
        + 0.26 * np.sin(2.0 * math.pi * (freq * 2.0005) * t + 0.7) * np.exp(-t / 0.55)
        + 0.10 * np.sin(2.0 * math.pi * (freq * 3.998) * t + 1.4) * np.exp(-t / 0.24)
        + 0.04 * np.sin(2.0 * math.pi * (freq * 6.22) * t + 2.1) * np.exp(-t / 0.09)
    )
    sig_r = (
        1.00 * np.sin(2.0 * math.pi * (freq * 1.0006) * t + 0.4) * np.exp(-t / 1.05)
        + 0.26 * np.sin(2.0 * math.pi * (freq * 1.9995) * t + 1.2) * np.exp(-t / 0.55)
        + 0.10 * np.sin(2.0 * math.pi * (freq * 4.002) * t + 1.9) * np.exp(-t / 0.24)
        + 0.04 * np.sin(2.0 * math.pi * (freq * 6.18) * t + 2.6) * np.exp(-t / 0.09)
    )
    # Soft felt-tipped mallet tap
    m_n = min(n, int(round(0.025 * sr)))
    tap = fft_bandpass(rng.standard_normal(m_n), 1400.0, 4800.0, sr, order=2) * np.exp(-np.arange(m_n) / (0.004 * sr))
    tap *= 0.055 * vel / (np.max(np.abs(tap)) + 1e-9)
    sig_l[:m_n] += tap
    sig_r[:m_n] += tap

    ang = (float(np.clip(pan, -0.85, 0.85)) + 1.0) * 0.25 * math.pi
    env = atk * vel * 0.17
    out = np.column_stack([sig_l * env * math.cos(ang) * 1.35, sig_r * env * math.sin(ang) * 1.35])
    return apply_fade(out, 0.002, 0.06, sr)


def synth_strings_chord(
    freqs: List[float],
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    fc_start: float = 1600.0,
    fc_end: float = 3400.0,
    atk_sec: float = 0.50,
    rel_sec: float = 0.95,
    tremolo_hz: float = 0.0,
    sr: int = SR,
) -> np.ndarray:
    """Lush 6-voice unison bowed orchestral string ensemble with body formants & subtle rosin air."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)

    atk = np.minimum(1.0, t / max(atk_sec, 0.01))
    atk = 0.5 * (1.0 - np.cos(atk * math.pi))
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.44, 0.06)))
    env = atk * rel

    if tremolo_hz > 0.0:
        env *= 0.82 + 0.18 * np.sin(2.0 * math.pi * tremolo_hz * t)

    prog = np.clip(t / max(dur_sec, 0.01), 0.0, 1.0)
    fc_t = fc_start + (fc_end - fc_start) * (0.5 - 0.5 * np.cos(math.pi * prog))

    detunes = [-11.0, -6.0, -2.0, 2.0, 6.0, 11.0]
    pans = [-0.82, -0.52, -0.18, 0.18, 0.52, 0.82]

    per_note_scale = amp / max(math.sqrt(len(freqs)), 1.0) / len(detunes)

    def str_weight(k: int, fk: float) -> float:
        formant = (
            1.0
            + 0.45 * math.exp(-0.5 * ((fk - 260.0) / 110.0) ** 2)
            + 0.35 * math.exp(-0.5 * ((fk - 540.0) / 180.0) ** 2)
            + 0.28 * math.exp(-0.5 * ((fk - 2200.0) / 650.0) ** 2)
        )
        return (1.0 / (k ** 1.20)) * formant

    for f_base in freqs:
        max_k = min(16, int(0.42 * sr / max(f_base, 30.0)))
        for det, pan in zip(detunes, pans):
            f0 = f_base * (2.0 ** (det / 1200.0))
            vib_rate = rng.uniform(4.6, 5.4)
            vib_phase = rng.uniform(0.0, 2.0 * math.pi)
            vib_onset = np.clip((t - 0.22) / 0.42, 0.0, 1.0)
            vib_depth = 0.0040 * vib_onset
            inst_phase = 2.0 * math.pi * f0 * (
                t + (vib_depth / (2.0 * math.pi * vib_rate)) * (1.0 - np.cos(2.0 * math.pi * vib_rate * t + vib_phase))
            )

            v = _fast_harmonic_sum(inst_phase, f0, max_k, rng, str_weight, fc_t=fc_t, max_hz=0.44 * sr)

            angle = (pan + 1.0) * 0.25 * math.pi
            out[:, 0] += v * env * per_note_scale * math.cos(angle)
            out[:, 1] += v * env * per_note_scale * math.sin(angle)

    air_l = fft_bandpass(make_pink_noise(n, rng, sr), 1500.0, 4400.0, sr, order=2)
    air_r = fft_bandpass(make_pink_noise(n, rng, sr), 1500.0, 4400.0, sr, order=2)
    out[:, 0] += air_l * env * amp * 0.018
    out[:, 1] += air_r * env * amp * 0.018
    return apply_fade(out, 0.010, 0.05, sr)


def synth_brass_chord(
    freqs: List[float],
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    flare_peak_hz: float = 2600.0,
    atk_sec: float = 0.28,
    rel_sec: float = 0.65,
    sr: int = SR,
) -> np.ndarray:
    """Heroic warm French horn & orchestral brass ensemble with authentic spectral flare."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)

    atk = np.minimum(1.0, t / max(atk_sec, 0.01))
    atk = 0.5 * (1.0 - np.cos(atk * math.pi))
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.42, 0.06)))
    env = atk * rel

    flare = np.clip(t / max(min(dur_sec * 0.68, 1.5), 0.18), 0.0, 1.0)
    flare = 0.5 * (1.0 - np.cos(math.pi * flare))
    fc_t = 400.0 + (flare_peak_hz - 400.0) * flare * np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / 0.28))

    detunes = [-6.5, -2.2, 2.2, 6.5]
    pans = [-0.55, -0.18, 0.18, 0.55]
    scale = amp / max(math.sqrt(len(freqs)), 1.0) / len(detunes)

    def brass_weight(k: int, fk: float) -> float:
        bell = 1.0 + 0.65 * math.exp(-0.5 * ((fk - 720.0) / 340.0) ** 2)
        return (1.0 / (k ** 1.10)) * bell * (1.15 if k in (2, 3, 4) else 0.90)

    for f_base in freqs:
        max_k = min(14, int(0.42 * sr / max(f_base, 30.0)))
        for det, pan in zip(detunes, pans):
            f0 = f_base * (2.0 ** (det / 1200.0))
            v = _fast_harmonic_sum(2.0 * math.pi * f0 * t, f0, max_k, rng, brass_weight, fc_t=fc_t, max_hz=0.44 * sr)
            v = soft_clip(v * 0.65, drive=1.22)
            angle = (pan + 1.0) * 0.25 * math.pi
            out[:, 0] += v * env * scale * math.cos(angle)
            out[:, 1] += v * env * scale * math.sin(angle)

    return apply_fade(out, 0.010, 0.05, sr)


def synth_solo_french_horn_note(
    freq: float,
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    flare_peak_hz: float = 2150.0,
    atk_sec: float = 0.16,
    rel_sec: float = 0.52,
    pan: float = -0.10,
    sr: int = SR,
) -> np.ndarray:
    """Expressive soaring solo French horn note with velvety bell formants and singing legato vibrato."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr

    atk = np.minimum(1.0, t / max(atk_sec, 0.01))
    atk = 0.5 * (1.0 - np.cos(atk * math.pi))
    swell = 0.78 + 0.22 * np.sin(math.pi * np.clip(t / max(dur_sec, 0.01), 0.0, 1.0))
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.42, 0.06)))
    env = atk * swell * rel

    prog = np.clip(t / max(dur_sec, 0.01), 0.0, 1.0)
    flare = np.sin(math.pi * np.minimum(1.0, prog * 1.15)) ** 0.75
    fc_t = 480.0 + (flare_peak_hz - 480.0) * flare * np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / 0.25))

    def solo_horn_weight(k: int, fk: float) -> float:
        bell = 1.0 + 0.85 * math.exp(-0.5 * ((fk - 640.0) / 260.0) ** 2)
        warmth = 1.24 if k in (1, 2, 3) else 0.78
        return (1.0 / (k ** 1.18)) * bell * warmth

    max_k = min(13, int(0.42 * sr / max(freq, 40.0)))
    out = np.zeros((n, 2), dtype=np.float64)

    # Subtle 2-mic close + room stereo pair on a single singing solo horn
    for det, p_off, w_sc in [(-1.2, pan - 0.12, 0.54), (1.2, pan + 0.12, 0.46)]:
        f0 = freq * (2.0 ** (det / 1200.0))
        vib_rate = rng.uniform(4.6, 5.1)
        vib_phi = rng.uniform(0.0, 2.0 * math.pi)
        vib_on = np.clip((t - 0.30) / 0.40, 0.0, 1.0)
        vib_d = 0.0034 * vib_on
        # Subtle warm lip-glide into pitch on note onset
        pitch_glide = 1.0 - 0.0045 * np.exp(-t / 0.045)
        inst_f = f0 * pitch_glide * (1.0 + vib_d * np.sin(2.0 * math.pi * vib_rate * t + vib_phi))
        phase = 2.0 * math.pi * np.cumsum(inst_f) / sr
        v = _fast_harmonic_sum(phase, f0, max_k, rng, solo_horn_weight, fc_t=fc_t, max_hz=0.44 * sr)
        v = soft_clip(v * 0.72, drive=1.18)
        ang = (float(np.clip(p_off, -0.8, 0.8)) + 1.0) * 0.25 * math.pi
        out[:, 0] += v * env * amp * w_sc * math.cos(ang)
        out[:, 1] += v * env * amp * w_sc * math.sin(ang)

    # Soft breath-air shimmer in brass bell
    breath = fft_bandpass(make_pink_noise(n, rng, sr), 850.0, 2600.0, sr, order=2)
    out[:, 0] += breath * env * amp * 0.015
    out[:, 1] += breath * env * amp * 0.015
    return apply_fade(out, 0.012, 0.045, sr)


def synth_velvet_pad(
    freqs: List[float],
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    fc_start: float = 950.0,
    fc_end: float = 2300.0,
    atk_sec: float = 0.65,
    rel_sec: float = 1.15,
    sr: int = SR,
) -> np.ndarray:
    """Lush wide stereo velvet analog polysynth pad with drifting chorused partials."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)

    atk = np.minimum(1.0, t / max(atk_sec, 0.01))
    atk = 0.5 * (1.0 - np.cos(math.pi * atk))
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.46, 0.08)))
    env = atk * rel

    prog = np.clip(t / max(dur_sec, 0.01), 0.0, 1.0)
    fc_t = fc_start + (fc_end - fc_start) * np.sin(math.pi * prog * 0.85)

    detunes = [-14.0, -7.5, -2.5, 2.5, 7.5, 14.0]
    pans = [-0.95, -0.60, -0.22, 0.22, 0.60, 0.95]
    scale = amp / max(math.sqrt(len(freqs)), 1.0) / len(detunes)

    def pad_weight(k: int, fk: float) -> float:
        return 1.0 / (k ** 1.34)

    for f_base in freqs:
        max_k = min(10, int(0.42 * sr / max(f_base, 30.0)))
        for det, pan in zip(detunes, pans):
            f0 = f_base * (2.0 ** (det / 1200.0))
            lfo_rate = rng.uniform(0.18, 0.36)
            lfo_phi = rng.uniform(0.0, 2.0 * math.pi)
            drift = 1.0 + 0.0018 * np.sin(2.0 * math.pi * lfo_rate * t + lfo_phi)
            ph = 2.0 * math.pi * f0 * np.cumsum(drift) / sr
            v = _fast_harmonic_sum(ph, f0, max_k, rng, pad_weight, fc_t=fc_t, max_hz=0.44 * sr)
            angle = (pan + 1.0) * 0.25 * math.pi
            out[:, 0] += v * env * scale * math.cos(angle)
            out[:, 1] += v * env * scale * math.sin(angle)

    return apply_fade(out, 0.012, 0.06, sr)


def synth_choir_chord(
    freqs: List[float],
    dur_sec: float,
    amp: float,
    rng: np.random.Generator,
    vowel: str = "ah",
    atk_sec: float = 0.60,
    rel_sec: float = 1.25,
    sr: int = SR,
) -> np.ndarray:
    """Celestial formant-filtered airy wordless choir ('ah' / 'ooh') for Act 4 & Climax Bloom."""
    total_dur = dur_sec + rel_sec
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)

    if vowel == "ooh":
        formants = [(340.0, 75.0, 1.0), (800.0, 110.0, 0.55), (2450.0, 220.0, 0.22)]
    else:
        formants = [(700.0, 110.0, 1.0), (1160.0, 145.0, 0.72), (2650.0, 260.0, 0.30)]

    atk = np.minimum(1.0, t / max(atk_sec, 0.01))
    atk = 0.5 * (1.0 - np.cos(math.pi * atk))
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / max(rel_sec * 0.45, 0.06)))
    env = atk * rel

    detunes = [-13.0, -7.0, -2.5, 2.5, 7.0, 13.0]
    pans = [-0.92, -0.58, -0.20, 0.20, 0.58, 0.92]
    scale = amp / max(math.sqrt(len(freqs)), 1.0) / len(detunes)

    def choir_weight(k: int, fk: float) -> float:
        f_gain = 0.08
        for fc, bw, fw in formants:
            f_gain += fw * math.exp(-0.5 * ((fk - fc) / bw) ** 2)
        return (1.0 / (k ** 0.92)) * f_gain

    for f_base in freqs:
        max_k = min(18, int(0.42 * sr / max(f_base, 60.0)))
        for det, pan in zip(detunes, pans):
            f0 = f_base * (2.0 ** (det / 1200.0))
            vib_rate = rng.uniform(5.0, 5.7)
            vib_phi = rng.uniform(0.0, 2.0 * math.pi)
            vib_on = np.clip((t - 0.20) / 0.45, 0.0, 1.0)
            vib_d = 0.0062 * vib_on
            inst_phase = 2.0 * math.pi * f0 * (
                t + (vib_d / (2.0 * math.pi * vib_rate)) * (1.0 - np.cos(2.0 * math.pi * vib_rate * t + vib_phi))
            )

            v = _fast_harmonic_sum(inst_phase, f0, max_k, rng, choir_weight, fc_t=None, max_hz=4800.0)

            angle = (pan + 1.0) * 0.25 * math.pi
            out[:, 0] += v * env * scale * math.cos(angle)
            out[:, 1] += v * env * scale * math.sin(angle)

    for ch in range(2):
        breath = make_pink_noise(n, rng, sr)
        breath = fft_bandpass(breath, 1100.0, 4000.0, sr, order=2)
        out[:, ch] += breath * env * amp * 0.050

    return apply_fade(out, 0.015, 0.08, sr)


def synth_warm_bass_note(
    freq: float,
    dur_sec: float,
    vel: float,
    rng: np.random.Generator,
    fc_peak: float = 980.0,
    sr: int = SR,
) -> np.ndarray:
    """Warm muted analog synth bass (strictly mono sub foundation + velvety upper body)."""
    total_dur = dur_sec + 0.18
    n = int(round(total_dur * sr))
    t = np.arange(n, dtype=np.float64) / sr

    atk = np.minimum(1.0, t / 0.008)
    rel = np.where(t <= dur_sec, 1.0, np.exp(-(t - dur_sec) / 0.065))
    env = atk * rel * vel

    fc_t = 175.0 + (fc_peak - 175.0) * np.exp(-t / 0.12)
    sub = 0.76 * np.sin(2.0 * math.pi * freq * t)

    upper_l = np.zeros(n, dtype=np.float64)
    upper_r = np.zeros(n, dtype=np.float64)
    for det, wl, wr in [(-3.2, 0.60, 0.40), (3.2, 0.40, 0.60)]:
        f0 = freq * (2.0 ** (det / 1200.0))
        v = np.zeros(n, dtype=np.float64)
        for k in range(2, 9):
            fk = k * f0
            if fk >= 0.42 * sr:
                break
            phi = rng.uniform(0.0, 2.0 * math.pi)
            lp_k = 1.0 / np.sqrt(1.0 + (fk / fc_t) ** 4)
            v += (1.0 / (k ** 1.22)) * lp_k * np.sin(2.0 * math.pi * fk * t + phi)
        upper_l += v * wl * 0.44
        upper_r += v * wr * 0.44

    sig_l = soft_clip((sub + upper_l) * env, drive=1.12) * 0.34
    sig_r = soft_clip((sub + upper_r) * env, drive=1.12) * 0.34
    return apply_fade(np.column_stack([sig_l, sig_r]), 0.003, 0.020, sr)


def apply_pingpong_delay(stereo: np.ndarray, delay_sec: float, feedback: float = 0.36, wet: float = 0.40, sr: int = SR) -> np.ndarray:
    """Clean dotted-8th stereo ping-pong delay (lowpassed at 3.4 kHz for organic warmth)."""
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
        gain *= feedback * 0.84
    return stereo + wet * out


# ---------------------------------------------------------------------------
# Cinematic Orchestral Percussion (Used Stately & Sparingly in Act 4 / Climax)
# ---------------------------------------------------------------------------
def synth_taiko_boom(vel: float, rng: np.random.Generator, pitch_hz: float = 50.0, sr: int = SR) -> np.ndarray:
    """Deep cinematic orchestral taiko / gran cassa boom with warm skin transient."""
    n = int(round(0.85 * sr))
    t = np.arange(n, dtype=np.float64) / sr
    f_inst = pitch_hz + (pitch_hz * 1.35) * np.exp(-t / 0.036)
    phase = 2.0 * math.pi * np.cumsum(f_inst) / sr
    membrane = np.sin(phase) * np.exp(-t / 0.28) + 0.32 * np.sin(1.56 * phase) * np.exp(-t / 0.13)
    slap = fft_bandpass(rng.standard_normal(n), 280.0, 1450.0, sr, order=2)
    slap = (slap / (np.max(np.abs(slap)) + 1e-9)) * np.exp(-t / 0.025) * 0.42
    body_l = fft_bandpass(rng.standard_normal(n), 130.0, 440.0, sr, order=2) * np.exp(-t / 0.11)
    body_r = fft_bandpass(rng.standard_normal(n), 130.0, 440.0, sr, order=2) * np.exp(-t / 0.11)
    body_l /= (np.max(np.abs(body_l)) + 1e-9)
    body_r /= (np.max(np.abs(body_r)) + 1e-9)

    mono_core = soft_clip((membrane * 0.90 + slap) * vel, drive=1.35) * 0.54
    st = np.column_stack([mono_core + 0.14 * vel * body_l, mono_core + 0.14 * vel * body_r])
    return apply_fade(st, 0.002, 0.05, sr)


def synth_tom_hit(vel: float, pan: float, rng: np.random.Generator, pitch_hz: float = 110.0, sr: int = SR) -> np.ndarray:
    n = int(round(0.48 * sr))
    t = np.arange(n, dtype=np.float64) / sr
    f_inst = pitch_hz + (pitch_hz * 0.65) * np.exp(-t / 0.028)
    phase = 2.0 * math.pi * np.cumsum(f_inst) / sr
    body = np.sin(phase) * np.exp(-t / 0.16)
    snap = fft_bandpass(rng.standard_normal(n), 420.0, 2100.0, sr, order=2)
    snap = (snap / (np.max(np.abs(snap)) + 1e-9)) * np.exp(-t / 0.018) * 0.34
    mono = soft_clip((body * 0.85 + snap) * vel, drive=1.25) * 0.36
    return apply_fade(pan_mono_to_stereo(mono, pan), 0.002, 0.03, sr)


def synth_cymbal_crash(vel: float, dur_sec: float, rng: np.random.Generator, reverse: bool = False, sr: int = SR) -> np.ndarray:
    """Lush wide bronze cinematic cymbal wash (forward crash or reverse shimmer swell)."""
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    out = np.zeros((n, 2), dtype=np.float64)
    modal_freqs = [3120.0, 4280.0, 5690.0, 6840.0, 8110.0, 9650.0]
    for ch in range(2):
        shimmer = fft_bandpass(rng.standard_normal(n), 2600.0, 12200.0, sr, order=3)
        shimmer /= (np.max(np.abs(shimmer)) + 1e-9)
        rings = np.zeros(n, dtype=np.float64)
        for mf in modal_freqs:
            f_ch = mf * (1.0 + rng.uniform(-0.012, 0.012))
            rings += 0.13 * np.sin(2.0 * math.pi * f_ch * t + rng.uniform(0, 2 * math.pi))
        out[:, ch] = 0.80 * shimmer + 0.20 * rings

    if reverse:
        prog = t / max(dur_sec, 1e-4)
        env = (prog ** 2.6) * np.minimum(1.0, (dur_sec - t) / 0.014)
        mid = 0.5 * (out[:, 0] + out[:, 1])
        side = 0.5 * (out[:, 0] - out[:, 1]) * (0.30 + 0.90 * prog)
        out = np.column_stack([mid + side, mid - side])
    else:
        env = np.minimum(1.0, t / 0.018) * np.exp(-t / (dur_sec * 0.38))

    return apply_fade(out * env[:, None] * vel * 0.20, 0.006, 0.035, sr)


def synth_crystalline_bell(freq: float, dur_sec: float, gain_db: float, sr: int = SR) -> np.ndarray:
    """Haunting ethereal crystalline harmonic bell (for Silence Drop E6 & Title Sting)."""
    n = int(round(dur_sec * sr))
    t = np.arange(n, dtype=np.float64) / sr
    l_sig = (
        np.sin(2.0 * math.pi * freq * t) * np.exp(-t / (dur_sec * 0.62))
        + 0.20 * np.sin(2.0 * math.pi * (freq * 2.001) * t + 0.4) * np.exp(-t / (dur_sec * 0.38))
        + 0.07 * np.sin(2.0 * math.pi * (freq * 3.002) * t + 1.1) * np.exp(-t / (dur_sec * 0.25))
    )
    r_sig = (
        np.sin(2.0 * math.pi * (freq * 1.0008) * t + 0.25) * np.exp(-t / (dur_sec * 0.62))
        + 0.20 * np.sin(2.0 * math.pi * (freq * 1.999) * t + 1.3) * np.exp(-t / (dur_sec * 0.38))
        + 0.07 * np.sin(2.0 * math.pi * (freq * 2.998) * t + 2.0) * np.exp(-t / (dur_sec * 0.25))
    )
    st = np.column_stack([l_sig, r_sig])
    st /= (float(np.max(np.abs(st))) + 1e-12)
    st *= db_to_lin(gain_db)
    return apply_fade(st, 0.015, 0.055, sr)


# ---------------------------------------------------------------------------
# 3. Original 150.000 s (70-Bar) 4-Act Continuous Cinema Score Composition
# ---------------------------------------------------------------------------
def produce_score(
    storyboard: dict,
    hall_ir: np.ndarray,
    total_samples: int,
    rng: np.random.Generator,
) -> np.ndarray:
    """Compose and render the complete 70-bar 112 BPM 4-Act continuous cinema score synced to storyboard.json."""
    ms = get_storyboard_milestones(storyboard)
    total_dur = ms["total_dur"]
    total_bars = int(storyboard.get("totalBars", 70))
    t_silence_start, t_silence_end = ms["silence_win"]
    sat_s0, sat_s1 = ms["saturn_win"]
    act1_end = ms["act1_end"]
    act2_end = ms["act2_end"]
    act3_end = ms["act3_end"]
    t_end_slate = ms["t_end_slate"]
    gate_fade_ms = float(storyboard["audioMaster"].get("silenceDropGateFadeMs", 25.0))

    print(
        f"[SCORE] Composing {total_dur:.3f} s ({total_bars}-bar) 4-Act continuous space score "
        f"(D Lydian -> G Lydian -> E Lydian, Silence Drop {t_silence_start:.3f}-{t_silence_end:.3f} s)..."
    )

    # Separate pre-silence (0..t_silence_start) and post-silence (t_silence_end..total_dur) buses so reverb NEVER bleeds into Silence Drop!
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
    # ACT 1: THE QUIET BLUE HORIZON (Bars 1-12, Beats 0..48, 0.000 - 25.717 s, D Lydian)
    # Intimate felt piano, warm solo cello swell, ethereal shimmer pad rising smoothly
    # into Saturn V ignition (7.5 s) and orbital freedom (19.7 s).
    # =========================================================================
    # Cold Open (Bars 1-2, 0.000 - 4.286 s): Instant Frame-1 awe before V01 enters at 2.0 s!
    n_open = int(round(4.6 * SR))
    t_open = np.arange(n_open, dtype=np.float64) / SR
    sub_open = (
        0.58 * np.sin(2.0 * math.pi * note_to_hz("D2") * t_open)
        + 0.32 * np.sin(2.0 * math.pi * note_to_hz("D1") * t_open)
    )
    sub_open *= np.minimum(1.0, t_open / 0.045) * np.exp(-np.maximum(0.0, t_open - 3.8) / 0.55) * 0.22
    add_stereo_clip(pre_dry, np.column_stack([sub_open, sub_open]), 0.0)

    pad_open_a = synth_velvet_pad(
        [note_to_hz(x) for x in ["D3", "F#3", "A3", "C#4", "G#4"]],
        dur_sec=b_sec(4.4), amp=0.20, rng=rng, fc_start=1050.0, fc_end=1950.0, atk_sec=0.08, rel_sec=1.2
    )
    pad_open_b = synth_velvet_pad(
        [note_to_hz(x) for x in ["D3", "G#3", "B3", "E4", "F#4"]],
        dur_sec=b_sec(4.4), amp=0.22, rng=rng, fc_start=1150.0, fc_end=2200.0, atk_sec=0.35, rel_sec=1.2
    )
    add_stereo_clip(pre_dry, pad_open_a * 0.70, 0.0)
    add_stereo_clip(pre_verb_send, pad_open_a * 0.62, 0.0)
    add_stereo_clip(pre_dry, pad_open_b * 0.70, b_sec(4.0))
    add_stereo_clip(pre_verb_send, pad_open_b * 0.62, b_sec(4.0))

    # Warm solo cello swell blooming under V01 (2.14 s .. 5.2 s)
    open_cello = synth_strings_chord(
        [note_to_hz("D2"), note_to_hz("A2"), note_to_hz("D3")],
        dur_sec=b_sec(5.6), amp=0.21, rng=rng, fc_start=620.0, fc_end=1280.0, atk_sec=0.75, rel_sec=1.25
    )
    add_stereo_clip(pre_dry, open_cello * 0.72, b_sec(3.8))
    add_stereo_clip(pre_verb_send, open_cello * 0.50, b_sec(3.8))

    open_piano = [
        (0.00, "D4", 1.8, 0.68), (0.75, "F#4", 1.6, 0.64), (1.50, "A4", 1.8, 0.70),
        (2.25, "C#5", 1.8, 0.72), (3.00, "G#5", 2.2, 0.66),
        (4.00, "E4", 1.8, 0.66), (4.75, "G#4", 1.6, 0.62), (5.50, "B4", 1.8, 0.68),
        (6.50, "F#5", 2.3, 0.70),
    ]
    for bt, nt, dur_b, vel in open_piano:
        pn = synth_felt_piano_note(note_to_hz(nt), b_sec(dur_b), vel, rng)
        add_stereo_clip(pre_dry, pn * 0.74, b_sec(bt))
        add_stereo_clip(pre_verb_send, pn * 0.54, b_sec(bt))

    # Bars 3-12 (Beats 8..48, 4.286 - 25.714 s): 5 flowing 2-bar phrases rising through Saturn V ignition -> Orbit
    act1_phrases = [
        # (start_bar, bass_nt, chord_nts, piano_bar1, piano_bar2, energy)
        (3,  "D2", "D3 F#3 A3 C#4".split(), ["D4", "A4", "F#4", "C#5", "A4", "G#4"], ["E4", "B4", "G#4", "F#5", "E5", "B4"], 0.34),
        (5,  "G1", "G2 D3 F#3 B3".split(),  ["G3", "D4", "B4", "F#5", "D5", "B4"],   ["A3", "E4", "C#5", "E5", "F#5", "A5"], 0.48),
        (7,  "D2", "D3 F#3 A3 E4".split(),  ["D4", "A4", "F#5", "C#5", "A4", "F#4"], ["F#4", "C#5", "A4", "E5", "C#5", "A4"], 0.54),
        (9,  "B1", "B2 F#3 A3 C#4".split(), ["B3", "F#4", "D4", "C#5", "A4", "F#4"], ["G3", "D4", "B4", "C#5", "B4", "F#4"], 0.60),
        (11, "A1", "A2 D3 E3 G#3 C#4".split(), ["A3", "E4", "B4", "F#5", "E5", "C#5"], ["D4", "A4", "F#5", "G#5", "A5", "F#5"], 0.68),
    ]
    for st_bar, bass_nt, chord_nts, p1, p2, energy in act1_phrases:
        st_beat = (st_bar - 1) * 4.0
        t0 = b_sec(st_beat)
        dur_2bar = 2.0 * BAR_SEC

        # Overlapping 2-bar ethereal velvet shimmer pad
        pad_c = synth_velvet_pad(
            [note_to_hz(x) for x in chord_nts],
            dur_sec=dur_2bar, amp=0.17 + 0.10 * energy, rng=rng,
            fc_start=920.0 + 620.0 * energy, fc_end=1700.0 + 1050.0 * energy,
            atk_sec=0.55, rel_sec=1.25
        )
        add_stereo_clip(pre_dry, pad_c * 0.68, t0)
        add_stereo_clip(pre_verb_send, pad_c * 0.56, t0)

        # Deep warm legato cello octave foundation
        b_hz = note_to_hz(bass_nt)
        cello = synth_strings_chord(
            [b_hz, b_hz * 2.0],
            dur_sec=dur_2bar, amp=0.19 + 0.12 * energy, rng=rng,
            fc_start=680.0 + 420.0 * energy, fc_end=1180.0 + 700.0 * energy,
            atk_sec=0.50, rel_sec=1.10
        )
        add_stereo_clip(pre_dry, cello * 0.74, t0)
        add_stereo_clip(pre_verb_send, cello * 0.44, t0)

        # Saturn V ignition warm low-brass swell (Bar 5, ~8.57 s)
        if st_bar == 5:
            ign_horn = synth_brass_chord(
                [note_to_hz("G2"), note_to_hz("D3"), note_to_hz("A3")],
                dur_sec=dur_2bar * 0.90, amp=0.20, rng=rng,
                flare_peak_hz=1550.0, atk_sec=0.65, rel_sec=1.10
            )
            add_stereo_clip(pre_dry, ign_horn * 0.68, t0)
            add_stereo_clip(pre_verb_send, ign_horn * 0.52, t0)

        # Blooming upper strings from Bar 7 (Stage-2 orbital arc S03 & Constellations S04)
        if st_bar >= 7:
            str_hi = synth_strings_chord(
                [note_to_hz(x) * 2.0 for x in chord_nts[-2:]],
                dur_sec=dur_2bar, amp=0.14 + 0.16 * energy, rng=rng,
                fc_start=1450.0, fc_end=2600.0, atk_sec=0.65, rel_sec=1.20
            )
            add_stereo_clip(pre_dry, str_hi * 0.66, t0)
            add_stereo_clip(pre_verb_send, str_hi * 0.58, t0)

        # Warm welcoming French horn swell on Bars 11-12 (T01 ODYSSEY orbital freedom into Act 2)
        if st_bar == 11:
            horn = synth_brass_chord(
                [note_to_hz("F#3"), note_to_hz("A3"), note_to_hz("D4")],
                dur_sec=dur_2bar * 0.95, amp=0.23, rng=rng,
                flare_peak_hz=1850.0, atk_sec=0.70, rel_sec=1.15
            )
            add_stereo_clip(pre_dry, horn * 0.68, t0)
            add_stereo_clip(pre_verb_send, horn * 0.56, t0)

        # Intimate felt piano across both bars (+ delicate harp shimmer from orbital release Bar 9)
        for b_off, p_notes in [(0.0, p1), (4.0, p2)]:
            for idx, pb in enumerate([0.0, 0.75, 1.5, 2.0, 2.75, 3.5]):
                vel = (0.56 + 0.18 * energy) * (1.0 if idx in (0, 3) else 0.78)
                pn = synth_felt_piano_note(note_to_hz(p_notes[idx % len(p_notes)]), b_sec(1.4), vel, rng)
                add_stereo_clip(pre_dry, pn * 0.74, b_sec(st_beat + b_off + pb))
                add_stereo_clip(pre_verb_send, pn * 0.48, b_sec(st_beat + b_off + pb))
                if st_bar >= 9 and idx % 2 == 0:
                    hp = synth_concert_harp_note(
                        note_to_hz(p_notes[idx % len(p_notes)]), b_sec(1.1), vel * 0.62,
                        -0.48 if idx == 0 else 0.48, rng
                    )
                    add_stereo_clip(pre_arp, hp, b_sec(st_beat + b_off + pb))

    # =========================================================================
    # ACT 2: DRIFTING THROUGH THE GIANTS (Bars 13-31, Beats 48..124,
    # 25.717 - 66.433 s, D Lydian / A Mixolydian)
    # Sweeping, unhurried Interstellar-meets-Outer Wilds cello, lush strings,
    # acoustic harp, soaring solo French horn melody over the 8-second wordless
    # Saturn rings awe beat (32.57-40.28 s), warm swells over Neptune and Triton.
    # =========================================================================
    act2_phrases = [
        # (start_bar, bass_nt, pad_nts, str_nts, horn_nts, piano_pool, energy)
        (13, "D2",  ["D3", "F#3", "A3", "C#4"],       ["D4", "A4", "F#5"],       ["D3", "A3", "F#4"], ["D4", "F#4", "A4", "C#5", "E5", "A4"],  0.64),
        (15, "C#2", ["A2", "E3", "A3", "C#4"],        ["E4", "A4", "E5"],        ["C#3", "A3", "E4"], ["C#4", "E4", "A4", "B4", "E5", "A4"],   0.70),
        (17, "G1",  ["G2", "B2", "D3", "F#3", "A3"],  ["D4", "F#4", "B4", "D5"], ["G3", "D4", "F#4"], ["G3", "D4", "F#4", "A4", "B4", "D5"],   0.88),
        (19, "D2",  ["D3", "F#3", "A3", "G#4"],       ["D4", "A4", "F#5"],       ["D3", "A3", "F#4"], ["D4", "F#4", "A4", "G#4", "A4", "F#5"], 0.86),
        (21, "B1",  ["B2", "D3", "F#3", "A3", "C#4"], ["D4", "F#4", "D5"],       ["B2", "F#3", "D4"], ["B3", "F#4", "A4", "C#5", "D5", "A4"],  0.76),
        (23, "F#1", ["F#2", "D3", "F#3", "A3", "C#4"],["F#4", "A4", "D5"],       ["F#3", "A3", "D4"], ["D4", "F#4", "A4", "C#5", "F#5", "A4"], 0.78),
        (25, "G1",  ["G2", "D3", "F#3", "G#3", "B3"], ["G#4", "B4", "E5"],       ["G#3", "B3", "E4"], ["G3", "D4", "G#4", "B4", "E5", "B4"],   0.88),
        (27, "A1",  ["A2", "E3", "A3", "B3", "C#4"],  ["E4", "A4", "C#5", "E5"], ["A2", "E3", "A3", "C#4"], ["A3", "E4", "A4", "B4", "C#5", "E5"], 0.92),
        (29, "B1",  ["B2", "D3", "F#3", "A3", "E4"],  ["D4", "F#4", "A4", "E5"], ["B2", "F#3", "A3"], ["B3", "D4", "F#4", "A4", "E5", "D5"],   0.80),
    ]

    # Silky, gentle bronze cymbal blooms ONLY on major visual reveals (Act 2 Jupiter, Saturn Rings, Neptune)
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.42, 3.2, rng, reverse=False), act1_end)
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.46, 3.6, rng, reverse=False), sat_s0)
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.50, 3.2, rng, reverse=False), 53.15)

    for st_bar, bass_nt, pad_nts, str_nts, horn_nts, p_pool, energy in act2_phrases:
        st_beat = (st_bar - 1) * 4.0
        t0 = b_sec(st_beat)
        dur_2bar = 2.0 * BAR_SEC

        # Deep warm bowed cello & contrabass pedal (unhurried, breathing, smooth!)
        b_hz = note_to_hz(bass_nt)
        if b_hz < 42.0:
            b_hz *= 2.0
        cello = synth_strings_chord(
            [b_hz, b_hz * 1.5, b_hz * 2.0],
            dur_sec=dur_2bar, amp=0.24 + 0.10 * energy, rng=rng,
            fc_start=720.0, fc_end=1500.0, atk_sec=0.55, rel_sec=1.20
        )
        add_stereo_clip(pre_dry, cello * 0.74, t0)
        add_stereo_clip(pre_verb_send, cello * 0.46, t0)

        # Pure gentle sub breath on each 2-bar chord root
        n_s = int(round((dur_2bar + 0.8) * SR))
        t_s = np.arange(n_s, dtype=np.float64) / SR
        sub_f = b_hz if b_hz < 68.0 else b_hz * 0.5
        sub_e = np.minimum(1.0, t_s / 0.35) * np.where(t_s <= dur_2bar, 1.0, np.exp(-(t_s - dur_2bar) / 0.40))
        sub_w = np.sin(2.0 * math.pi * sub_f * t_s) * sub_e * 0.22 * energy
        add_stereo_clip(pre_dry, np.column_stack([sub_w, sub_w]), t0)

        # Lush wide velvet analog pad
        pad_c = synth_velvet_pad(
            [note_to_hz(x) for x in pad_nts],
            dur_sec=dur_2bar, amp=0.18 + 0.08 * energy, rng=rng,
            fc_start=1100.0, fc_end=2300.0, atk_sec=0.55, rel_sec=1.25
        )
        add_stereo_clip(pre_dry, pad_c * 0.66, t0)
        add_stereo_clip(pre_verb_send, pad_c * 0.54, t0)

        # Sweeping bowed orchestral string ensemble
        str_c = synth_strings_chord(
            [note_to_hz(x) for x in str_nts],
            dur_sec=dur_2bar, amp=0.22 + 0.12 * energy, rng=rng,
            fc_start=1550.0, fc_end=3150.0, atk_sec=0.60, rel_sec=1.25
        )
        add_stereo_clip(pre_dry, str_c * 0.66, t0)
        add_stereo_clip(pre_verb_send, str_c * 0.60, t0)

        # Warm lyrical French horn sustained chords (gentle bed under Saturn solo horn, serene majesty on Neptune Bars 25-28)
        h_scale = 0.72 if st_bar in (17, 19) else (0.92 if st_bar in (25, 27) else 0.90)
        horn_c = synth_brass_chord(
            [note_to_hz(x) for x in horn_nts],
            dur_sec=dur_2bar * 0.92, amp=0.20 * energy * h_scale, rng=rng,
            flare_peak_hz=2100.0 if st_bar in (25, 27) else 2050.0,
            atk_sec=0.50, rel_sec=1.05
        )
        add_stereo_clip(pre_dry, horn_c * 0.70, t0)
        add_stereo_clip(pre_verb_send, horn_c * 0.52, t0)

        # Organic rolling Outer Wilds / Interstellar felt piano + liquid concert harp weave
        for e8 in range(16):
            nt = p_pool[e8 % len(p_pool)]
            vel = (0.64 if e8 % 4 == 0 else (0.50 if e8 % 2 == 0 else 0.38)) * (0.78 + 0.25 * energy)
            bt = st_beat + e8 * 0.5
            if e8 % 2 == 0:
                pn = synth_felt_piano_note(note_to_hz(nt), b_sec(1.15), vel, rng)
                add_stereo_clip(pre_dry, pn * 0.68, b_sec(bt))
                add_stereo_clip(pre_verb_send, pn * 0.46, b_sec(bt))
            pan_h = math.sin(e8 * 0.55 + st_bar) * 0.62
            hp = synth_concert_harp_note(note_to_hz(nt) * (2.0 if e8 % 4 == 3 else 1.0), b_sec(0.95), vel * 0.74, pan_h, rng)
            add_stereo_clip(pre_arp, hp, b_sec(bt))

        # Single warm deep stately orchestral pulse on Neptune S09 (53.15 s)
        if st_bar == 25:
            add_stereo_clip(pre_perc, synth_taiko_boom(0.68, rng, pitch_hz=46.0), 53.18)

    # Bar 31 (Beats 120..124, 64.286 - 66.429 s): Warm 1-bar Triton cadence pivoting smoothly into Act 3 G Lydian!
    t_b31 = b_sec(120.0)
    b31_cello = synth_strings_chord(
        [note_to_hz("D2"), note_to_hz("A2"), note_to_hz("D3")],
        dur_sec=BAR_SEC, amp=0.28, rng=rng, fc_start=760.0, fc_end=1500.0, atk_sec=0.35, rel_sec=1.05
    )
    b31_str = synth_strings_chord(
        [note_to_hz(x) for x in ["D4", "G4", "A4", "C5", "F#5"]],
        dur_sec=BAR_SEC, amp=0.28, rng=rng, fc_start=1500.0, fc_end=2800.0, atk_sec=0.40, rel_sec=1.15
    )
    b31_pad = synth_velvet_pad(
        [note_to_hz(x) for x in ["D3", "G3", "A3", "C4", "F#4"]],
        dur_sec=BAR_SEC, amp=0.22, rng=rng, fc_start=1100.0, fc_end=2100.0, atk_sec=0.35, rel_sec=1.10
    )
    for layer in (b31_cello, b31_str, b31_pad):
        add_stereo_clip(pre_dry, layer * 0.68, t_b31)
        add_stereo_clip(pre_verb_send, layer * 0.56, t_b31)
    for e8 in range(8):
        nt = ["D4", "G4", "A4", "C5", "F#5", "D5", "A4", "F#4"][e8]
        hp = synth_concert_harp_note(note_to_hz(nt), b_sec(0.95), 0.56, math.sin(e8 * 0.7) * 0.55, rng)
        add_stereo_clip(pre_arp, hp, b_sec(120.0 + e8 * 0.5))

    # === SHOWSTOPPING SOARING SOLO FRENCH HORN MELODY OVER SATURN RINGS (32.57 - 40.28 s) ===
    # Anchored directly to Saturn wordless awe window (sat_s0..sat_s1) so the melody breathes freely with zero VO!
    saturn_horn_melody = [
        # (offset_sec, note, dur_sec, amp, flare_hz)
        (0.15, "D4",  1.05, 0.42, 1850.0),
        (1.15, "F#4", 0.85, 0.45, 2050.0),
        (1.95, "G#4", 0.90, 0.48, 2250.0),  # Breathtaking D Lydian #4 golden lift!
        (2.80, "A4",  1.60, 0.54, 2500.0),  # Radiant apex over Saturn's golden ice rings!
        (4.32, "B4",  0.88, 0.52, 2450.0),
        (5.12, "A4",  0.82, 0.47, 2200.0),
        (5.88, "F#4", 0.78, 0.43, 1950.0),
        (6.58, "D4",  1.25, 0.40, 1750.0),  # Serene glowing resolve into Comet 67P
    ]
    for off_s, h_nt, h_dur, h_amp, h_fl in saturn_horn_melody:
        sh = synth_solo_french_horn_note(
            note_to_hz(h_nt), dur_sec=h_dur, amp=h_amp, rng=rng,
            flare_peak_hz=h_fl, atk_sec=0.14, rel_sec=0.58, pan=-0.08
        )
        add_stereo_clip(pre_dry, sh * 0.74, sat_s0 + off_s)
        add_stereo_clip(pre_verb_send, sh * 0.64, sat_s0 + off_s)

    # Sweeping Bowed-Violin Counter-Theme across Act 2 (doubling Saturn apex, Neptune glow, & Triton swell)
    act2_theme = [
        (48.0,  ["A4", "A5"],   3.8, 0.24), (52.0,  ["F#4", "F#5"], 3.8, 0.24),
        (66.0,  ["A5", "A4"],   3.0, 0.34), (69.0,  ["B5", "B4"],   1.8, 0.36), (70.8, ["A5", "F#5"], 3.6, 0.32),
        (99.5,  ["A4", "A5"],   3.6, 0.32), (103.5, ["B4", "B5"],   3.6, 0.34), (107.5, ["C#5", "E5"], 3.6, 0.34),
        (112.0, ["F#5", "D5"],  4.0, 0.28), (116.0, ["G5", "D5"],   4.0, 0.30), (120.0, ["F#5", "C5"], 3.8, 0.30),
    ]
    for st_bt, nts, dur_b, amp in act2_theme:
        tm = synth_strings_chord(
            [note_to_hz(x) for x in nts],
            dur_sec=b_sec(dur_b), amp=amp, rng=rng,
            fc_start=1850.0, fc_end=3500.0, atk_sec=0.32, rel_sec=0.85
        )
        add_stereo_clip(pre_dry, tm * 0.64, b_sec(st_bt))
        add_stereo_clip(pre_verb_send, tm * 0.60, b_sec(st_bt))

    # =========================================================================
    # ACT 3: REAL SCIENCE & THE SCALE OF EVERYTHING (Bars 32-47, Beats 124..188,
    # 66.433 - 100.717 s, G Lydian)
    # Bright inquisitive G Lydian crystalline celesta, liquid concert harp arps,
    # warm overlapping strings building awe across wordless Gravity Drop (78.1-86.0 s)
    # and 93 Gly Universe (86.0-95.4 s).
    # =========================================================================
    act3_phrases = [
        # (start_bar, bass_nt, chord_nts, harp_pool, celesta_pool, energy)
        (32, "G1",  ["G2", "B2", "D3", "F#3", "C#4"], ["G3", "B3", "D4", "F#4", "C#5", "D5"], ["G5", "C#6", "B5", "F#5"], 0.68),
        (34, "G1",  ["G2", "A2", "C#3", "E3", "A3"],  ["G3", "A3", "C#4", "E4", "A4", "C#5"], ["A5", "E6", "C#6", "A5"],  0.74),
        (36, "E1",  ["E2", "B2", "D3", "F#3", "A3"],  ["E3", "B3", "D4", "F#4", "A4", "B4"],  ["F#5", "B5", "A5", "D6"],  0.82),
        (38, "C2",  ["C3", "G3", "B3", "D4", "F#4"],  ["C4", "G4", "B4", "D5", "F#5", "G5"],  ["G5", "D6", "F#6", "B5"],  0.88),
        (40, "G1",  ["G2", "D3", "F#3", "B3", "C#4"], ["G3", "D4", "F#4", "B4", "C#5", "F#5"], ["B5", "C#6", "F#6", "G6"], 0.94),
        (42, "B1",  ["B2", "F#3", "A3", "C#4", "D4"], ["B3", "F#4", "A4", "C#5", "D5", "A4"], ["F#5", "A5", "D6", "C#6"], 0.86),
        (44, "C2",  ["C3", "G3", "B3", "D4", "E4"],   ["C4", "E4", "G4", "B4", "D5", "G5"],   ["E5", "B5", "D6", "G5"],   0.88),
        (46, "B1",  ["B2", "E3", "F#3", "A3", "D#4"], ["B3", "E4", "F#4", "B4", "D#5", "F#5"],["F#5", "B5", "D#6", "F#6"], 0.96),
    ]

    # Gentle crystalline shimmer entering Act 3 & reverse bronze swell into Act 4 E Lydian
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.42, 2.8, rng, reverse=False), act2_end)
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.76, 2.6, rng, reverse=True), act3_end - 2.6)

    for st_bar, bass_nt, chord_nts, harp_pool, cel_pool, energy in act3_phrases:
        st_beat = (st_bar - 1) * 4.0
        t0 = b_sec(st_beat)
        dur_2bar = 2.0 * BAR_SEC

        # Warm glowing G Lydian pad
        pad_c = synth_velvet_pad(
            [note_to_hz(x) for x in chord_nts],
            dur_sec=dur_2bar, amp=0.19 * energy, rng=rng,
            fc_start=1300.0, fc_end=2650.0, atk_sec=0.45, rel_sec=1.15
        )
        add_stereo_clip(pre_dry, pad_c * 0.66, t0)
        add_stereo_clip(pre_verb_send, pad_c * 0.54, t0)

        # Lush warm overlapping strings
        str_c = synth_strings_chord(
            [note_to_hz(x) for x in chord_nts[1:]],
            dur_sec=dur_2bar, amp=0.25 * energy, rng=rng,
            fc_start=1750.0, fc_end=3400.0, atk_sec=0.48, rel_sec=1.15
        )
        add_stereo_clip(pre_dry, str_c * 0.68, t0)
        add_stereo_clip(pre_verb_send, str_c * 0.58, t0)

        # Gentle inquisitive warm bass pulse (quarter-note warmth, never aggressive)
        b_hz = note_to_hz(bass_nt)
        if b_hz < 38.0:
            b_hz *= 2.0
        for q in range(8):
            acc = 0.85 if q % 2 == 0 else 0.52
            bn = synth_warm_bass_note(b_hz, b_sec(0.82), acc * 0.76 * energy, rng, fc_peak=780.0)
            add_stereo_clip(pre_dry, bn, b_sec(st_beat + q * 1.0))

        # Liquid concert harp arpeggios (flowing stereo 8th notes -> ping-pong shimmer)
        for e8 in range(16):
            nt = harp_pool[(e8 + (st_bar % 2)) % len(harp_pool)]
            vel = (0.76 if e8 % 4 == 0 else (0.58 if e8 % 2 == 0 else 0.44)) * energy
            pan_h = math.sin(e8 * 0.62) * 0.68
            hp = synth_concert_harp_note(note_to_hz(nt), b_sec(0.95), vel, pan_h, rng)
            add_stereo_clip(pre_arp, hp, b_sec(st_beat + e8 * 0.5))

        # Sparkling crystalline celesta inquisitive motif
        cel_beats = [0.0, 1.5, 2.5, 4.0, 5.0, 6.5, 7.5]
        for ci, cb in enumerate(cel_beats):
            cnt = cel_pool[ci % len(cel_pool)]
            c_pan = -0.55 + 1.10 * ((ci * 3) % 7) / 6.0
            c_vel = (0.78 if ci in (0, 3) else 0.56) * energy
            cn = synth_celesta_note(note_to_hz(cnt), b_sec(1.4), c_vel, c_pan, rng)
            add_stereo_clip(pre_dry, cn * 0.65, b_sec(st_beat + cb))
            add_stereo_clip(pre_verb_send, cn * 0.62, b_sec(st_beat + cb))

        # Warm French horn wonder blooms on Wordless Gravity Drop (Bars 38-41), 93 Gly Universe (Bars 42-43), & E-Lydian pivot (Bars 46-47)
        if st_bar in (38, 40, 42, 46):
            if st_bar in (38, 40):
                h_nts = ["G3", "D4", "B4"]
            elif st_bar == 42:
                h_nts = ["F#3", "B3", "D4"]
            else:
                h_nts = ["B2", "F#3", "D#4"]
            hc = synth_brass_chord(
                [note_to_hz(x) for x in h_nts],
                dur_sec=dur_2bar * 0.92, amp=0.25 * energy, rng=rng,
                flare_peak_hz=2450.0, atk_sec=0.40, rel_sec=0.90
            )
            add_stereo_clip(pre_dry, hc * 0.70, t0)
            add_stereo_clip(pre_verb_send, hc * 0.54, t0)

    # Soaring G Lydian Science Wonder Melody (NASA JWST S12, Wordless Gravity Drop S13, 93 Gly Universe S14)
    act3_melody = [
        (136.0, ["B4", "B5"],   2.0, 0.28), (138.0, ["C#5", "C#6"], 2.0, 0.30), (140.0, ["D5", "D6"],   3.8, 0.32),
        (148.0, ["G5", "G4"],   2.0, 0.35), (150.0, ["B5", "B4"],   2.0, 0.37), (152.0, ["C#6", "C#5"], 2.0, 0.40),
        (154.0, ["D6", "D5"],   2.0, 0.42), (156.0, ["F#6", "F#5"], 4.0, 0.40),
        (164.0, ["D5", "D6"],   2.5, 0.34), (166.5, ["F#5", "F#6"], 2.5, 0.36), (169.0, ["G5", "G6"],   4.0, 0.38),
        (180.0, ["B4", "B5"],   3.8, 0.34), (184.0, ["D#5", "D#6"], 3.8, 0.40),  # Leading tone into Act 4 E Lydian!
    ]
    for st_bt, nts, dur_b, amp in act3_melody:
        sm = synth_strings_chord(
            [note_to_hz(x) for x in nts],
            dur_sec=b_sec(dur_b), amp=amp, rng=rng,
            fc_start=2000.0, fc_end=3900.0, atk_sec=0.22, rel_sec=0.70
        )
        add_stereo_clip(pre_dry, sm * 0.66, b_sec(st_bt))
        add_stereo_clip(pre_verb_send, sm * 0.60, b_sec(st_bt))

    # =========================================================================
    # ACT 4: BEYOND THE SUN & TOTALITY CLIMAX (Bars 48-70, Beats 188..280,
    # 100.717 - 150.000 s, E Lydian)
    # Heroic E Lydian anthem -> 3-layer orchestral eclipse riser hard-gated at
    # t_silence_start (135.000 s) -> 1.067 s pure vacuum Silence Drop (<= -48 dBFS)
    # -> FULL CHOIR + BRASS + STRINGS CLIMAX BLOOM at t_silence_end (136.067 s)
    # -> Serene End Slate felt-piano & celesta resolve (143.567 - 150.000 s)!
    # =========================================================================
    # Heroic cymbal blooms at Act 4 lift (100.72 s), Milky Way (114.65 s), Starbow (120.00 s)
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.88, 3.2, rng, reverse=False), act3_end)
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.84, 3.0, rng, reverse=False), b_sec(214.0))
    add_stereo_clip(pre_perc, synth_cymbal_crash(0.86, 2.6, rng, reverse=False), b_sec(224.0))

    act4_phrases = [
        # (start_bar, bass_nt, chord_nts, brass_nts, harp_pool, choir_vowel, energy)
        (48, "E1",  ["E3", "G#3", "B3", "D#4", "F#4"], ["E3", "B3", "G#4"],        ["E4", "G#4", "B4", "D#5", "F#5", "B4"], None,  0.84),
        (50, "E1",  ["F#3", "A#3", "C#4", "F#4"],      ["F#3", "A#3", "C#4"],      ["F#4", "A#4", "C#5", "F#5", "E5", "C#5"], None, 0.88),
        (52, "C#2", ["C#3", "G#3", "B3", "E4", "F#4"], ["C#3", "G#3", "E4"],       ["C#4", "E4", "G#4", "B4", "E5", "B4"],  "ooh", 0.92),
        (54, "A1",  ["A2", "E3", "G#3", "B3", "C#4"],  ["A2", "E3", "B3", "C#4"],  ["A3", "E4", "G#4", "B4", "C#5", "E5"],  "ah",  0.98),
        (56, "E1",  ["E3", "A#3", "C#4", "F#4", "B4"], ["E3", "A#3", "C#4", "F#4"],["E4", "A#4", "C#5", "F#5", "B5", "F#5"], "ah",  1.02),
        (58, "C#2", ["C#3", "E3", "G#3", "B3", "E4"],  ["C#3", "G#3", "E4"],       ["C#4", "G#4", "B4", "E5", "G#5", "E5"], "ooh", 1.00),
        (60, "B1",  ["B2", "F#3", "A#3", "C#4", "F#4"],["B2", "F#3", "A#3", "F#4"], ["B3", "F#4", "A#4", "C#5", "F#5", "C#5"],"ah", 1.06),
    ]

    for st_bar, bass_nt, chord_nts, brass_nts, h_pool, ch_vow, energy in act4_phrases:
        st_beat = (st_bar - 1) * 4.0
        t0 = b_sec(st_beat)
        dur_2bar = 2.0 * BAR_SEC

        # Wide heroic analog pad
        pad_c = synth_velvet_pad(
            [note_to_hz(x) for x in chord_nts],
            dur_sec=dur_2bar, amp=0.24 * energy, rng=rng,
            fc_start=1700.0, fc_end=3300.0, atk_sec=0.35, rel_sec=1.05
        )
        add_stereo_clip(pre_dry, pad_c * 0.68, t0)
        add_stereo_clip(pre_verb_send, pad_c * 0.52, t0)

        # Soaring wide bowed string orchestra
        str_c = synth_strings_chord(
            [note_to_hz(x) for x in chord_nts],
            dur_sec=dur_2bar, amp=0.30 * energy, rng=rng,
            fc_start=2000.0, fc_end=3900.0, atk_sec=0.32, rel_sec=1.05
        )
        add_stereo_clip(pre_dry, str_c * 0.68, t0)
        add_stereo_clip(pre_verb_send, str_c * 0.60, t0)

        # Heroic orchestral French horns & brass swells
        br_c = synth_brass_chord(
            [note_to_hz(x) for x in brass_nts],
            dur_sec=dur_2bar * 0.94, amp=0.30 * energy, rng=rng,
            flare_peak_hz=3100.0, atk_sec=0.25, rel_sec=0.85
        )
        add_stereo_clip(pre_dry, br_c * 0.72, t0)
        add_stereo_clip(pre_verb_send, br_c * 0.54, t0)

        # Ethereal wordless choir blooming across Oort Cloud -> Milky Way -> Starbow -> TRAPPIST-1e -> Sgr A*
        if ch_vow is not None:
            ch_c = synth_choir_chord(
                [note_to_hz(x) for x in chord_nts[-4:]],
                dur_sec=dur_2bar, amp=0.25 * energy, rng=rng,
                vowel=ch_vow, atk_sec=0.52, rel_sec=1.10
            )
            add_stereo_clip(pre_dry, ch_c * 0.60, t0)
            add_stereo_clip(pre_verb_send, ch_c * 0.72, t0)

        # Flowing driving warm 8th-note analog bass (smooth propulsion without clutter)
        b_hz = note_to_hz(bass_nt)
        if b_hz < 38.0:
            b_hz *= 2.0
        for e8 in range(16):
            acc = [1.0, 0.58, 0.84, 0.58, 0.92, 0.60, 0.82, 0.64][e8 % 8]
            bn = synth_warm_bass_note(b_hz, b_sec(0.46), acc * 0.86 * energy, rng, fc_peak=1280.0)
            add_stereo_clip(pre_dry, bn, b_sec(st_beat + e8 * 0.5))

        # Sweeping harp harmonic motion
        for e8 in range(16):
            nt = h_pool[e8 % len(h_pool)]
            vel = (0.76 if e8 % 4 == 0 else 0.52) * energy
            pan_h = math.cos(e8 * 0.65) * 0.72
            hp = synth_concert_harp_note(note_to_hz(nt), b_sec(0.85), vel, pan_h, rng)
            add_stereo_clip(pre_arp, hp, b_sec(st_beat + e8 * 0.5))

        # Stately broad cinematic orchestral percussion (majestic half-time taiko + warm toms)
        for b_off in [0.0, 4.0]:
            add_stereo_clip(pre_perc, synth_taiko_boom(0.88 * energy, rng, 48.0), b_sec(st_beat + b_off + 0.0))
            add_stereo_clip(pre_perc, synth_tom_hit(0.54 * energy, -0.40, rng, 118.0), b_sec(st_beat + b_off + 1.5))
            add_stereo_clip(pre_perc, synth_taiko_boom(0.72 * energy, rng, 52.0), b_sec(st_beat + b_off + 2.0))
            add_stereo_clip(pre_perc, synth_tom_hit(0.56 * energy, 0.42, rng, 102.0), b_sec(st_beat + b_off + 3.5))

    # Soaring E Lydian Heroic High-String Melody across Act 4 (Beats 188..244)
    act4_melody = [
        (188.0, ["E5", "E6"],   2.0, 0.34), (190.0, ["G#5", "G#6"], 2.0, 0.34), (192.0, ["B5", "B4"],   3.8, 0.36),
        (196.0, ["A#5", "A#4"], 2.0, 0.36), (198.0, ["B5", "B4"],   2.0, 0.38), (200.0, ["F#5", "F#6"], 3.8, 0.38),
        (212.0, ["E5", "E6"],   2.0, 0.38), (214.0, ["G#5", "G#6"], 2.0, 0.40), (216.0, ["B5", "B4"],   2.0, 0.40),
        (218.0, ["A#5", "A#4"], 2.0, 0.42), (220.0, ["B5", "E6"],   3.8, 0.44), (224.0, ["D#6", "F#5"], 3.8, 0.44),
        (228.0, ["E6", "G#5"],  3.8, 0.44), (234.0, ["C#6", "E5"],  3.6, 0.40),
        (238.0, ["D#6", "F#5"], 2.8, 0.42), (240.8, ["E6", "B5"],   3.2, 0.46),
    ]
    for st_bt, nts, dur_b, amp in act4_melody:
        sm = synth_strings_chord(
            [note_to_hz(x) for x in nts],
            dur_sec=b_sec(dur_b), amp=amp, rng=rng,
            fc_start=2300.0, fc_end=4500.0, atk_sec=0.18, rel_sec=0.55
        )
        add_stereo_clip(pre_dry, sm * 0.68, b_sec(st_bt))
        add_stereo_clip(pre_verb_send, sm * 0.60, b_sec(st_bt))

    # =========================================================================
    # ACT 4D: ECLIPSE TOTALITY TENSION & 3-LAYER CLIMAX RISER (Beats 244..252,
    # 130.714 - 135.000 s) -> RAZOR-CLEAN HARD GATE AT EXACT t_silence_start!
    # =========================================================================
    dur_tens = 8.0 * BEAT_SEC  # 4.286 s
    t_tens = t_silence_start - dur_tens
    tens_str = synth_strings_chord(
        [note_to_hz(x) for x in ["B3", "E4", "F#4", "A#4", "D#5", "F#5"]],
        dur_sec=dur_tens, amp=0.38, rng=rng, fc_start=2200.0, fc_end=4800.0, atk_sec=0.35, rel_sec=0.30
    )
    tens_choir = synth_choir_chord(
        [note_to_hz(x) for x in ["B4", "D#5", "F#5"]],
        dur_sec=dur_tens, amp=0.36, rng=rng, vowel="ah", atk_sec=0.45, rel_sec=0.30
    )
    tens_brass = synth_brass_chord(
        [note_to_hz(x) for x in ["B2", "F#3", "B3", "D#4"]],
        dur_sec=dur_tens, amp=0.36, rng=rng, flare_peak_hz=3600.0, atk_sec=0.35, rel_sec=0.30
    )
    for t_layer in (tens_str, tens_choir, tens_brass):
        add_stereo_clip(pre_dry, t_layer * 0.70, t_tens)
        add_stereo_clip(pre_verb_send, t_layer * 0.60, t_tens)

    # 3-Layer Stacked Orchestral Climax Riser (5 beats = 2.679 s directly into t_silence_start)
    riser_dur = 5.0 * BEAT_SEC
    riser_start = t_silence_start - riser_dur
    n_r = int(round(riser_dur * SR))
    t_r = np.arange(n_r, dtype=np.float64) / SR
    prog_r = t_r / max(riser_dur, 1e-6)

    # Layer 1: Mono sub pitch climb (40 -> 96 Hz)
    f_sub_r = 40.0 * ((96.0 / 40.0) ** (prog_r ** 1.35))
    ph_sub_r = 2.0 * math.pi * np.cumsum(f_sub_r) / SR
    sub_climb = (0.78 * np.sin(ph_sub_r) + 0.28 * np.sin(2.0 * ph_sub_r)) * (0.28 + 0.72 * (prog_r ** 1.5)) * 0.44
    add_stereo_clip(pre_dry, np.column_stack([sub_climb, sub_climb]), riser_start)

    # Layer 2: Bowed string octave tremolo climb + ethereal harmonic climb
    trem_l = np.zeros(n_r, dtype=np.float64)
    trem_r = np.zeros(n_r, dtype=np.float64)
    trem_mod = 0.78 + 0.22 * np.sin(2.0 * math.pi * (8.5 + 6.5 * prog_r) * t_r)
    for base_hz, det, pan in [
        (note_to_hz("B4"), -8, -0.75), (note_to_hz("B4"), 8, 0.75),
        (note_to_hz("E5"), -5, -0.45), (note_to_hz("E5"), 5, 0.45),
        (note_to_hz("A#4"), 0, 0.0),
    ]:
        f_inst = base_hz * (2.0 ** (det / 1200.0)) * (2.0 ** (prog_r ** 1.6))
        ph = 2.0 * math.pi * np.cumsum(f_inst) / SR
        v = (np.sin(ph) + 0.42 * np.sin(2.0 * ph) + 0.20 * np.sin(3.0 * ph)) * trem_mod * (0.20 + 0.80 * (prog_r ** 1.4))
        ang = (pan + 1.0) * 0.25 * math.pi
        trem_l += v * math.cos(ang) * 0.088
        trem_r += v * math.sin(ang) * 0.088
    f_ion = 320.0 * ((1680.0 / 320.0) ** (prog_r ** 1.7))
    ph_ion = 2.0 * math.pi * np.cumsum(f_ion) / SR
    ion_sig = (0.72 * np.sin(ph_ion) + 0.28 * np.sin(1.5 * ph_ion)) * (prog_r ** 1.9) * 0.14
    riser_mid = np.column_stack([trem_l + ion_sig, trem_r + ion_sig])
    add_stereo_clip(pre_dry, riser_mid * 0.74, riser_start)
    add_stereo_clip(pre_verb_send, riser_mid * 0.56, riser_start)

    # Layer 3: Expanding wide bronze reverse-cymbal wash + broad accelerating taiko
    add_stereo_clip(pre_perc, synth_cymbal_crash(1.25, riser_dur, rng, reverse=True), riser_start)
    for rb, rv in [(0.0, 0.78), (1.0, 0.84), (2.0, 0.90), (2.5, 0.88), (3.0, 0.94),
                   (3.5, 0.96), (4.0, 1.00), (4.25, 0.98), (4.5, 1.02), (4.75, 1.06)]:
        add_stereo_clip(pre_perc, synth_taiko_boom(rv, rng, pitch_hz=54.0 + 3.0 * rb), riser_start + b_sec(rb))

    # Sum pre-silence stems with liquid ping-pong harp delay & concert hall reverb
    pre_arp_wet = apply_pingpong_delay(pre_arp, delay_sec=BEAT_SEC * 0.75, feedback=0.38, wet=0.44, sr=SR)
    pre_verb_in = pre_verb_send + 0.34 * pre_arp_wet + 0.24 * pre_perc
    pre_reverb = fft_convolve_stereo(pre_verb_in, hall_ir)

    score_pre = pre_dry + pre_arp_wet + pre_perc + 0.34 * pre_reverb
    score_pre = stereo_widen(score_pre, width=1.14)
    score_pre = mono_below(score_pre, 120.0, SR)

    # === RAZOR-CLEAN HARD GATE AT EXACT t_silence_start (135.000 s) WITH 25 ms COSINE MICRO-FADE ===
    idx_s0 = int(round(t_silence_start * SR))
    idx_s1 = int(round(t_silence_end * SR))
    n_fade = int(round((gate_fade_ms / 1000.0) * SR))
    gate_curve = 0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, n_fade)))
    score_pre[idx_s0 - n_fade:idx_s0] *= gate_curve[:, None]
    score_pre[idx_s0:] = 0.0

    # =========================================================================
    # ACT 4E: PURE VACUUM SILENCE DROP (135.000 - 136.067 s, exact 1.067 s)
    # Pure vacuum silence (<= -48 dBFS RMS!) with only a whisper-delicate -48 dB
    # crystalline high E6 diamond-ring glint for >= 30 dB Climax Bloom contrast!
    # =========================================================================
    score_silence = np.zeros((total_samples, 2), dtype=np.float64)
    bell_e6 = synth_crystalline_bell(note_to_hz("E6"), dur_sec=t_silence_end - t_silence_start, gain_db=-48.0, sr=SR)
    add_stereo_clip(score_silence, bell_e6, t_silence_start, SR)

    # =========================================================================
    # ACT 4F: FULL CHOIR + BRASS + STRINGS CLIMAX BLOOM & END SLATE RESOLVE
    # Anchored directly to t_silence_end (136.067 s) -> t_end_slate (143.567 s)
    # -> Serene Felt-Piano & Celesta Resolve fading cleanly to -inf dBFS at 150.000 s!
    # =========================================================================
    t_bloom = t_silence_end
    climax_chords = [
        # (offset_beats, dur_beats, bass_nt, strings_nts, brass_nts, pad_nts, choir_nts, vowel, intensity)
        (0.0,  4.0, "E1",  ["E3", "B3", "G#4", "D#5", "F#5", "A#5"], ["E2", "B2", "G#3", "D#4", "F#4"],
         ["E3", "G#3", "B3", "D#4", "F#4", "A#4"], ["E4", "G#4", "B4", "F#5"], "ah", 1.00),
        (4.0,  3.0, "E1",  ["F#3", "A#3", "C#4", "F#4", "A#4", "C#5"], ["E2", "A#2", "C#3", "F#3", "A#3"],
         ["E3", "A#3", "C#4", "F#4"], ["F#4", "A#4", "C#5", "E5"], "ah", 0.96),
        (7.0,  3.0, "C#1", ["C#3", "G#3", "B3", "E4", "F#4", "G#4"], ["C#2", "G#2", "B2", "E3", "G#3"],
         ["C#3", "E3", "F#3", "G#3", "B3"], ["E4", "G#4", "B4", "E5"], "ooh", 0.90),
        (10.0, 4.0, "A1",  ["A2", "E3", "G#3", "B3", "C#4", "E4"], ["A2", "E3", "B3", "C#4"],
         ["A2", "C#3", "E3", "G#3", "B3"], ["E4", "G#4", "B4", "C#5"], "ooh", 0.86),
        # End Slate (t_end_slate = 143.567 s, offset 14.0 beats): Brass & drums gracefully part -> serene glowing Emaj9 wash
        (14.0, 8.0, "E1",  ["E3", "B3", "F#4", "G#4", "B4"], ["E2", "B2", "G#3"],
         ["E3", "G#3", "B3", "D#4", "F#4"], ["E4", "G#4", "B4"], "ooh", 0.44),
    ]

    for off_bt, dur_b, b_nt, str_nts, br_nts, pd_nts, ch_nts, vow, inten in climax_chords:
        t0 = t_end_slate if off_bt == 14.0 else (t_bloom + b_sec(off_bt))
        dur = b_sec(dur_b)
        is_bloom = (off_bt == 0.0)
        is_title = (off_bt == 14.0)

        n_sub = int(round((dur + 0.8) * SR))
        t_sub = np.arange(n_sub, dtype=np.float64) / SR
        b_hz = note_to_hz(b_nt)
        if b_hz < 36.0:
            b_hz *= 2.0
        sub_env = np.minimum(1.0, t_sub / (0.015 if is_bloom else 0.14)) * np.where(t_sub <= dur, 1.0, np.exp(-(t_sub - dur) / 0.40))
        sub_sig = (0.72 * np.sin(2.0 * math.pi * b_hz * t_sub) + 0.28 * np.sin(4.0 * math.pi * b_hz * t_sub)) * sub_env * 0.36 * inten
        add_stereo_clip(post_dry, np.column_stack([sub_sig, sub_sig]), t0)

        st_ch = synth_strings_chord(
            [note_to_hz(x) for x in str_nts],
            dur_sec=dur, amp=0.40 * inten, rng=rng,
            fc_start=2600.0 if is_bloom else 1850.0, fc_end=4800.0 if not is_title else 1350.0,
            atk_sec=0.05 if is_bloom else 0.25, rel_sec=1.6 if is_title else 0.75
        )
        add_stereo_clip(post_dry, st_ch * 0.68, t0)
        add_stereo_clip(post_verb_send, st_ch * 0.62, t0)

        br_ch = synth_brass_chord(
            [note_to_hz(x) for x in br_nts],
            dur_sec=dur * (0.50 if is_title else 0.96), amp=0.42 * inten * (0.45 if is_title else 1.0), rng=rng,
            flare_peak_hz=3500.0 if not is_title else 1250.0,
            atk_sec=0.06 if is_bloom else 0.20, rel_sec=1.05
        )
        add_stereo_clip(post_dry, br_ch * 0.72, t0)
        add_stereo_clip(post_verb_send, br_ch * 0.56, t0)

        pd_ch = synth_velvet_pad(
            [note_to_hz(x) for x in pd_nts],
            dur_sec=dur, amp=0.30 * inten, rng=rng,
            fc_start=2400.0 if is_bloom else 1600.0, fc_end=3400.0 if not is_title else 1050.0,
            atk_sec=0.05 if is_bloom else 0.25, rel_sec=1.6 if is_title else 0.85
        )
        add_stereo_clip(post_dry, pd_ch * 0.70, t0)
        add_stereo_clip(post_verb_send, pd_ch * 0.54, t0)

        ch_sig = synth_choir_chord(
            [note_to_hz(x) for x in ch_nts],
            dur_sec=dur, amp=0.38 * inten * (0.62 if is_title else 1.0), rng=rng,
            vowel=vow, atk_sec=0.14 if is_bloom else 0.30, rel_sec=1.6 if is_title else 0.85
        )
        add_stereo_clip(post_dry, ch_sig * 0.62, t0)
        add_stereo_clip(post_verb_send, ch_sig * 0.74, t0)

    # Grand Final Statement of the E Lydian Odyssey Theme on High Strings
    hero_melody = [
        (0.0,  ["E5", "E6"],   1.5, 0.38), (1.5,  ["G#5", "G#6"], 1.0, 0.38), (2.5,  ["B5", "B4"],   1.5, 0.40),
        (4.0,  ["A#5", "A#4"], 1.5, 0.38), (5.5,  ["B5", "B4"],   1.5, 0.38),
        (7.0,  ["D#6", "D#5"], 1.5, 0.36), (8.5,  ["E6", "E5"],   1.5, 0.36),
        (10.0, ["C#6", "E5"],  4.0, 0.34), (14.0, ["B5", "E5"],   4.0, 0.22),
    ]
    for off_bt, nts, dur_b, amp in hero_melody:
        hm = synth_strings_chord(
            [note_to_hz(x) for x in nts],
            dur_sec=b_sec(dur_b), amp=amp, rng=rng,
            fc_start=2600.0, fc_end=4600.0, atk_sec=0.06, rel_sec=0.65
        )
        t_m = t_end_slate if off_bt == 14.0 else (t_bloom + b_sec(off_bt))
        add_stereo_clip(post_dry, hm * 0.66, t_m)
        add_stereo_clip(post_verb_send, hm * 0.64, t_m)

    # Grand Half-Time Climax Percussion & Bronze Cymbal Blooms
    add_stereo_clip(post_perc, synth_taiko_boom(1.18, rng, pitch_hz=44.0), t_bloom)
    add_stereo_clip(post_perc, synth_cymbal_crash(1.12, 3.8, rng, reverse=False), t_bloom)
    add_stereo_clip(post_perc, synth_taiko_boom(0.88, rng, pitch_hz=48.0), t_bloom + b_sec(4.0))
    add_stereo_clip(post_perc, synth_taiko_boom(0.82, rng, pitch_hz=46.0), t_bloom + b_sec(7.0))
    add_stereo_clip(post_perc, synth_taiko_boom(0.76, rng, pitch_hz=46.0), t_bloom + b_sec(10.0))
    # Radiant gentle cymbal shimmer at End Slate (143.567 s)
    add_stereo_clip(post_perc, synth_cymbal_crash(0.52, 3.5, rng, reverse=False), t_end_slate)

    # Serene Solo Felt-Piano & Celesta Tonic Resolve (145.3 - 150.0 s, echoing Cold Open in E Lydian!)
    resolve_piano = [
        (1.60, "E4",  2.0, 0.56),
        (2.15, "B4",  2.0, 0.54),
        (2.70, "F#5", 2.2, 0.56),
        (3.25, "G#5", 2.4, 0.52),
        (3.85, "E5",  2.8, 0.48),
    ]
    for off_s, nt, dur_b, vel in resolve_piano:
        pn = synth_felt_piano_note(note_to_hz(nt), b_sec(dur_b), vel, rng)
        add_stereo_clip(post_dry, pn * 0.76, t_end_slate + off_s)
        add_stereo_clip(post_verb_send, pn * 0.66, t_end_slate + off_s)
    # Single ethereal high celesta star-note glowing over "Odyssey."
    cn_end = synth_celesta_note(note_to_hz("E6"), 2.4, 0.56, 0.0, rng)
    add_stereo_clip(post_dry, cn_end * 0.60, t_end_slate + 3.05)
    add_stereo_clip(post_verb_send, cn_end * 0.70, t_end_slate + 3.05)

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

    # Smooth 6 ms click-free onset at exact t_silence_end (136.067 s)
    n_atk = int(round(0.006 * SR))
    score_post[idx_s1:idx_s1 + n_atk] *= np.linspace(0.0, 1.0, n_atk)[:, None]

    # Organic reverb tail decay to absolute -inf dB by exact total_dur (150.000 s)
    tail_fade = int(round(1.6 * SR))
    tail_curve = (0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, tail_fade)))) ** 1.4
    score_post[-tail_fade:] *= tail_curve[:, None]
    score_post[-64:] = 0.0

    # Sculpt true 4-Act theatrical macro-dynamic arc dynamically anchored to storyboard milestones (natural LRA ~8.8-10.2 LU)
    t_all = np.arange(total_samples, dtype=np.float64) / SR
    arc_t = np.array([
        0.0, 2.3, 7.5, 14.0, act1_end,
        sat_s0, 0.5 * (sat_s0 + sat_s1), sat_s1, 53.15, 59.58, act2_end,
        78.10, 86.00, 95.43, act3_end,
        114.65, 123.22, 130.72, t_silence_start - 0.025
    ])
    arc_db = np.array([
        -7.2, -6.4, -4.4, -3.2, -1.6,
        +0.6, +1.8, -0.2, +0.8, +0.2, +1.0,
        +2.6, +2.0, +2.8, +4.4,
        +6.0, +6.6, +7.6, +8.8
    ])
    pre_arc_gain = 10.0 ** (np.interp(t_all, arc_t, arc_db) / 20.0)
    score_pre = score_pre * pre_arc_gain[:, None]
    score_pre[idx_s0 - n_fade:idx_s0] *= gate_curve[:, None]
    score_pre[idx_s0:] = 0.0

    # Climax Bloom -> End Slate macro arc (towering uncompressed +10.2 dB bloom -> hushed peaceful resolve)
    post_t = np.array([
        t_silence_end,
        t_silence_end + 4.2,
        t_end_slate - 0.35,
        t_end_slate + 0.30,
        t_end_slate + 2.40,
        total_dur - 1.80,
        total_dur,
    ])
    post_db = np.array([+10.2, +9.2, +7.6, -2.2, -4.6, -7.2, -9.0])
    post_arc_gain = 10.0 ** (np.interp(t_all, post_t, post_db) / 20.0)
    score_post = score_post * post_arc_gain[:, None]
    score_post[:idx_s1] = 0.0
    score_post[idx_s1:idx_s1 + n_atk] *= np.linspace(0.0, 1.0, n_atk)[:, None]
    score_post[-tail_fade:] *= tail_curve[:, None]
    score_post[-64:] = 0.0

    # Transparent headroom scaling preserving full 4-Act dynamic range with lookahead transient protection
    score_raw = score_pre + score_post
    raw_pk = float(np.max(np.abs(score_raw))) + 1e-12
    score_base = score_raw * (0.94 / max(raw_pk, 1.0))
    score_base = np.tanh(score_base * 1.08) * (0.90 / math.tanh(1.08))
    score_boost = db_to_lin(3.3)
    sc_pk_env = compute_envelope_ar_hold(
        np.max(np.abs(score_base), axis=1), attack_ms=3.0, hold_ms=15.0, release_ms=90.0, sr=SR, block_ms=1.0
    )
    sc_lim = np.where(sc_pk_env * score_boost > 0.90, 0.90 / np.maximum(sc_pk_env * score_boost, 1e-9), 1.0)
    score_stem = (score_base * score_boost) * sc_lim[:, None]
    # Smooth zero-clip ceiling so standalone score_stem.wav never exceeds -0.7 dBFS in 24-bit PCM
    score_stem = np.tanh(score_stem / 0.92) * 0.92

    # Re-assert pure vacuum Silence Drop window (<= -48 dBFS RMS with gossamer diamond-ring glint!)
    score_stem[idx_s0:idx_s1] = score_silence[idx_s0:idx_s1] * 0.38

    print(f"  [SCORE] Done. Overall RMS={rms_db(score_stem):.2f} dBFS, Peak={lin_to_db(float(np.max(np.abs(score_stem)))):.2f} dBFS")
    return score_stem


# ---------------------------------------------------------------------------
# 4. All 24 Bespoke Diegetic SFX Cues Dispatched by Cue Kind (SFX01..SFX24)
# ---------------------------------------------------------------------------
def synth_sfx_cue(cue: dict, rng: np.random.Generator, sr: int = SR) -> np.ndarray:
    """Synthesize a bespoke, smooth, non-harsh cinematic SFX cue matching cue['kind']."""
    kind = cue["kind"]
    dur = float(cue["durSec"])
    lane = cue["lane"]
    gain_db = float(cue["gainDb"])
    pan = float(cue.get("pan", 0.0))
    n = int(round(dur * sr))
    t = np.arange(n, dtype=np.float64) / sr
    prog = t / max(dur, 1e-6)
    st = np.zeros((n, 2), dtype=np.float64)

    if kind == "cosmic_air_shimmer":
        # Quiet observatory night-sky aurora shimmer: velvety wind + wide D Lydian high crystal curtains
        wind_l = fft_bandpass(make_pink_noise(n, rng, sr), 280.0, 980.0, sr, order=3) * (0.65 + 0.35 * np.sin(2.0 * math.pi * 0.25 * t))
        wind_r = fft_bandpass(make_pink_noise(n, rng, sr), 280.0, 980.0, sr, order=3) * (0.65 + 0.35 * np.cos(2.0 * math.pi * 0.22 * t))
        shim_l = np.zeros(n, dtype=np.float64)
        shim_r = np.zeros(n, dtype=np.float64)
        for nt_s, t_off, p_sh in [("D6", 0.8, -0.68), ("A6", 1.8, 0.62), ("C#7", 2.9, -0.45), ("F#7", 3.9, 0.72), ("A6", 4.7, 0.0)]:
            hz = note_to_hz(nt_s)
            e = np.exp(-0.5 * ((t - t_off) / 0.65) ** 2) * 0.16
            ang = (p_sh + 1.0) * 0.25 * math.pi
            s = np.sin(2.0 * math.pi * hz * t) * e
            shim_l += s * math.cos(ang)
            shim_r += s * math.sin(ang)
        env = np.sin(math.pi * prog) ** 0.55
        st = np.column_stack([(0.48 * wind_l + shim_l) * env, (0.48 * wind_r + shim_r) * env])

    elif kind == "orbital_hum_swell":
        # Gentle orbital horizon breeze & starship arrival hum
        air_l = fft_bandpass(make_pink_noise(n, rng, sr), 320.0, 2200.0, sr, order=3)
        air_r = fft_bandpass(make_pink_noise(n, rng, sr), 320.0, 2200.0, sr, order=3)
        f_hum = 110.0 + 14.0 * np.sin(math.pi * prog)
        ph = 2.0 * math.pi * np.cumsum(f_hum) / sr
        hum = (0.62 * np.sin(ph) + 0.30 * np.sin(1.5 * ph) + 0.16 * np.sin(2.0 * ph)) * 0.44
        env = np.sin(math.pi * prog) ** 0.70
        st = np.column_stack([(0.46 * air_l + hum) * env, (0.46 * air_r + hum) * env])

    elif kind == "bridge_console_ping":
        # Warm 3D bridge instrumentation power-up chime + smooth cabin airbed
        cabin = (0.65 * np.sin(2.0 * math.pi * 146.83 * t) + 0.28 * np.sin(2.0 * math.pi * 293.66 * t)) * 0.24 * np.sin(math.pi * prog) ** 0.6
        air = fft_bandpass(make_pink_noise(n, rng, sr), 420.0, 1800.0, sr, order=3) * 0.20 * np.sin(math.pi * prog) ** 0.5
        st = pan_mono_to_stereo(cabin + air, pan)
        for t_ch, nt_ch, p_ch, amp_c in [(0.45, "D5", -0.30, 0.38), (0.85, "F#5", 0.22, 0.40), (1.30, "A5", -0.15, 0.42), (1.85, "C#6", 0.32, 0.36)]:
            i0 = int(round(t_ch * sr))
            m = min(int(round(1.6 * sr)), n - i0)
            if m > 0:
                tc = np.arange(m) / sr
                hz = note_to_hz(nt_ch)
                chime = (np.sin(2.0 * math.pi * hz * tc) + 0.22 * np.sin(4.0 * math.pi * hz * tc)) * np.minimum(1.0, tc / 0.015) * np.exp(-tc / 0.52) * amp_c
                st[i0:i0 + m] += pan_mono_to_stereo(chime, p_ch)

    elif kind == "soft_thruster_glide":
        # Velvety low-mid starship cruise past colossal Jupiter
        f_eng = 96.0 + 18.0 * np.sin(math.pi * prog) - 8.0 * prog
        ph = 2.0 * math.pi * np.cumsum(f_eng) / sr
        eng = (0.68 * np.sin(ph) + 0.34 * np.sin(1.5 * ph) + 0.16 * np.sin(2.0 * ph)) * 0.52
        wash_l = fft_bandpass(make_pink_noise(n, rng, sr), 140.0, 820.0, sr, order=3) * (0.65 + 0.35 * np.sin(2.0 * math.pi * 0.18 * t))
        wash_r = fft_bandpass(make_pink_noise(n, rng, sr), 140.0, 820.0, sr, order=3) * (0.65 + 0.35 * np.cos(2.0 * math.pi * 0.16 * t))
        env = np.sin(math.pi * prog) ** 0.65
        st = np.column_stack([(eng + 0.48 * wash_l) * env, (eng + 0.48 * wash_r) * env])

    elif kind == "ring_ice_sparkle":
        # Crystalline ice-ring shimmer drifting across Saturn's golden rings
        breeze_l = fft_bandpass(make_pink_noise(n, rng, sr), 900.0, 3800.0, sr, order=3) * 0.28
        breeze_r = fft_bandpass(make_pink_noise(n, rng, sr), 900.0, 3800.0, sr, order=3) * 0.28
        sp_l = np.zeros(n, dtype=np.float64)
        sp_r = np.zeros(n, dtype=np.float64)
        ring_notes = [("D6", 0.7, -0.78), ("F#6", 1.5, 0.70), ("A6", 2.4, -0.52), ("C#7", 3.3, 0.65),
                      ("E7", 4.3, -0.68), ("A6", 5.2, 0.48), ("F#6", 6.2, -0.38), ("D6", 7.1, 0.58)]
        for nt_r, t_off, p_r in ring_notes:
            hz = note_to_hz(nt_r)
            e = np.exp(-0.5 * ((t - t_off) / 0.58) ** 2) * 0.18
            ang = (p_r + 1.0) * 0.25 * math.pi
            sig = (np.sin(2.0 * math.pi * hz * t) + 0.25 * np.sin(2.0 * math.pi * hz * 1.5 * t)) * e
            sp_l += sig * math.cos(ang)
            sp_r += sig * math.sin(ang)
        env = np.sin(math.pi * prog) ** 0.55
        st = np.column_stack([(breeze_l + sp_l) * env, (breeze_r + sp_r) * env])

    elif kind == "outer_flyby_whoosh":
        # Silky outer-giant orbital sweep past sideways-ringed Uranus (smooth L -> R pan)
        w_n = fft_bandpass(make_pink_noise(n, rng, sr), 260.0, 2200.0, sr, order=3)
        f_dop = 240.0 + 95.0 * np.exp(-0.5 * ((prog - 0.45) / 0.22) ** 2) - 65.0 * prog
        dop = np.sin(2.0 * math.pi * np.cumsum(f_dop) / sr) * 0.22
        env = np.sin(math.pi * prog) ** 1.15
        p_t = -0.82 + 1.64 * prog
        ang = (p_t + 1.0) * 0.25 * math.pi
        sig = (0.82 * w_n + dop) * env
        st = np.column_stack([sig * np.cos(ang), sig * np.sin(ang)])

    elif kind == "comet_cryo_hiss":
        # Comet 67P sublimating cryo-jet sparkle: silky high vapor + crystalline dust glints
        hiss_l = fft_bandpass(make_pink_noise(n, rng, sr), 2200.0, 8600.0, sr, order=3)
        hiss_r = fft_bandpass(make_pink_noise(n, rng, sr), 2200.0, 8600.0, sr, order=3)
        undul = (0.68 + 0.32 * np.sin(2.0 * math.pi * 0.95 * t)) * (np.sin(math.pi * prog) ** 0.65)
        gl_l = np.zeros(n, dtype=np.float64)
        gl_r = np.zeros(n, dtype=np.float64)
        for f_c, tc, pc in [(3520.0, 0.8, -0.55), (4698.0, 1.7, 0.60), (5920.0, 2.6, -0.40), (7040.0, 3.3, 0.50)]:
            e = np.exp(-0.5 * ((t - tc) / 0.35) ** 2) * 0.16
            ang = (pc + 1.0) * 0.25 * math.pi
            g = np.sin(2.0 * math.pi * f_c * t) * e
            gl_l += g * math.cos(ang)
            gl_r += g * math.sin(ang)
        st = np.column_stack([0.52 * hiss_l * undul + gl_l, 0.52 * hiss_r * undul + gl_r])

    elif kind == "solar_flare_rumble":
        # Deep solar coronal plasma magnetic surge & warm prominence roar
        f_mag = 105.0 + 32.0 * np.sin(math.pi * prog) + 8.0 * np.sin(2.0 * math.pi * 1.4 * t)
        ph = 2.0 * math.pi * np.cumsum(f_mag) / sr
        plasma = (0.65 * np.sin(ph) + 0.35 * np.sin(1.5 * ph) + 0.20 * np.sin(2.0 * ph)) * 0.55
        roar_l = fft_bandpass(make_pink_noise(n, rng, sr), 110.0, 620.0, sr, order=3) * (0.70 + 0.30 * np.sin(2.0 * math.pi * 2.1 * t))
        roar_r = fft_bandpass(make_pink_noise(n, rng, sr), 110.0, 620.0, sr, order=3) * (0.70 + 0.30 * np.cos(2.0 * math.pi * 1.8 * t))
        sizzle = fft_bandpass(make_pink_noise(n, rng, sr), 1800.0, 5400.0, sr, order=3) * (np.sin(math.pi * prog) ** 1.4) * 0.22
        env = np.sin(math.pi * prog) ** 0.72
        st = np.column_stack([
            soft_clip((plasma + 0.52 * roar_l + sizzle) * env, drive=1.22),
            soft_clip((plasma + 0.52 * roar_r - sizzle * 0.8) * env, drive=1.22),
        ])

    elif kind == "aurora_veil_chime":
        # Shimmering geomagnetic polar aurora harmonics dancing across Earth's poles (crystalline upper register)
        veil_l = fft_bandpass(make_pink_noise(n, rng, sr), 360.0, 1400.0, sr, order=3) * 0.28
        veil_r = fft_bandpass(make_pink_noise(n, rng, sr), 360.0, 1400.0, sr, order=3) * 0.28
        ch_l = np.zeros(n, dtype=np.float64)
        ch_r = np.zeros(n, dtype=np.float64)
        for nt_a, t_off, p_a in [("D6", 0.9, -0.70), ("F#6", 2.0, 0.55), ("A6", 3.2, -0.45), ("D7", 4.4, 0.72), ("F#7", 5.5, -0.20)]:
            hz = note_to_hz(nt_a)
            e = np.exp(-0.5 * ((t - t_off) / 0.72) ** 2) * 0.20
            ang = (p_a + 1.0) * 0.25 * math.pi
            s = (np.sin(2.0 * math.pi * hz * t) + 0.16 * np.sin(4.0 * math.pi * hz * t)) * e
            ch_l += s * math.cos(ang)
            ch_r += s * math.sin(ang)
        env = np.sin(math.pi * prog) ** 0.55
        st = np.column_stack([(veil_l + ch_l) * env, (veil_r + ch_r) * env])

    elif kind == "orrery_clock_chime":
        # Crisp J2000 celestial mechanics glass chimes in G Lydian
        notes = [("G5", 0.0, -0.55), ("B5", 0.536, 0.45), ("C#6", 1.071, -0.30), ("D6", 1.607, 0.55),
                 ("F#6", 2.143, -0.45), ("A6", 2.946, 0.35), ("G6", 3.750, 0.0)]
        for nt_o, t_o, p_o in notes:
            i0 = int(round(t_o * sr))
            m = min(int(round(1.6 * sr)), n - i0)
            if m > 0:
                to = np.arange(m) / sr
                hz = note_to_hz(nt_o)
                glass = (np.sin(2.0 * math.pi * hz * to) + 0.18 * np.sin(4.0 * math.pi * hz * to)) * np.minimum(1.0, to / 0.008) * np.exp(-to / 0.42) * 0.45
                st[i0:i0 + m] += pan_mono_to_stereo(glass, p_o)
        shimmer = fft_bandpass(make_pink_noise(n, rng, sr), 1200.0, 4800.0, sr, order=3) * 0.14 * np.sin(math.pi * prog) ** 0.8
        st += np.column_stack([shimmer, shimmer])

    elif kind == "telescope_shutter":
        # Observatory dome hush + delicate constellation harmonic bloom
        dome = fft_bandpass(make_pink_noise(n, rng, sr), 220.0, 1200.0, sr, order=3) * np.minimum(1.0, t / 0.18) * np.exp(-t / 1.1) * 0.44
        st = pan_mono_to_stereo(dome, -0.15)
        for t_s, nt_s, p_s in [(0.45, "G4", -0.40), (0.90, "D5", 0.35), (1.35, "F#5", -0.25), (1.90, "B5", 0.40)]:
            i0 = int(round(t_s * sr))
            m = min(int(round(2.2 * sr)), n - i0)
            if m > 0:
                ts = np.arange(m) / sr
                hz = note_to_hz(nt_s)
                tone = (np.sin(2.0 * math.pi * hz * ts) + 0.24 * np.sin(4.0 * math.pi * hz * ts)) * np.minimum(1.0, ts / 0.04) * np.exp(-ts / 0.78) * 0.36
                st[i0:i0 + m] += pan_mono_to_stereo(tone, p_s)

    elif kind == "scale_zoom_whoosh":
        # Logarithmic 3D scale harmonic sweep (DNA -> 93 billion light-years) + gentle glass scale ticks
        sw_l = np.zeros(n, dtype=np.float64)
        sw_r = np.zeros(n, dtype=np.float64)
        for base_nt, p_s in [("G4", -0.65), ("D5", -0.20), ("F#5", 0.25), ("B5", 0.65)]:
            f_z = note_to_hz(base_nt) * (0.72 + 0.75 * (prog ** 1.15))
            ph = 2.0 * math.pi * np.cumsum(f_z) / sr
            v = np.sin(ph) * (np.sin(math.pi * prog) ** 0.75) * 0.22
            ang = (p_s + 1.0) * 0.25 * math.pi
            sw_l += v * math.cos(ang)
            sw_r += v * math.sin(ang)
        air_l = fft_bandpass(make_pink_noise(n, rng, sr), 380.0, 3600.0, sr, order=3) * (np.sin(math.pi * prog) ** 0.85) * 0.36
        air_r = fft_bandpass(make_pink_noise(n, rng, sr), 380.0, 3600.0, sr, order=3) * (np.sin(math.pi * prog) ** 0.85) * 0.36
        st = np.column_stack([sw_l + air_l, sw_r + air_r])
        # Subtle glass logarithmic order-of-magnitude ticks on clean 8th grid
        step = BEAT_SEC * 0.5
        k = 0
        while k * step < dur - 0.12:
            tk = k * step
            i0 = int(round(tk * sr))
            m = min(int(round(0.065 * sr)), n - i0)
            if m > 0:
                tt = np.arange(m) / sr
                f_tick = 1650.0 + 1450.0 * (tk / dur)
                amp_t = 0.24 if k % 2 == 0 else 0.14
                ping = np.sin(2.0 * math.pi * f_tick * tt) * np.minimum(1.0, tt / 0.004) * np.exp(-tt / 0.018) * amp_t
                st[i0:i0 + m] += pan_mono_to_stereo(ping, math.sin(k * 0.65) * 0.45)
            k += 1

    elif kind == "gravity_drop_pulse":
        # 3D gravity drop magnetic release chirp + 3 distinct planetary landing thuds + tuned glass pings
        m0 = min(int(round(0.18 * sr)), n)
        tc = np.arange(m0) / sr
        chirp = 0.38 * np.sin(2.0 * math.pi * np.cumsum(1150.0 + 420.0 * tc / 0.18) / sr) * np.minimum(1.0, tc / 0.006) * np.exp(-tc / 0.052)
        st[:m0] += pan_mono_to_stereo(chirp, 0.0)
        # 3 tactile planetary landings (Jupiter heavy, Earth crisp, Moon delicate)
        landings = [
            (1.15, 130.0, 74.0, "G5",  0.86, 0.10, -0.38),
            (2.45, 175.0, 98.0, "B5",  0.66, 0.075, 0.00),
            (4.10, 230.0, 140.0, "D6", 0.48, 0.055, 0.38),
        ]
        for loc_t, f_hi, f_lo, bell_nt, amp_th, decay, p_th in landings:
            i0 = int(round(loc_t * sr))
            m = min(int(round(0.70 * sr)), n - i0)
            if m > 0:
                tt = np.arange(m) / sr
                f_inst = f_lo + (f_hi - f_lo) * np.exp(-tt / 0.025)
                body = np.sin(2.0 * math.pi * np.cumsum(f_inst) / sr) * np.exp(-tt / decay) * 0.72
                bell = np.sin(2.0 * math.pi * note_to_hz(bell_nt) * tt) * np.minimum(1.0, tt / 0.006) * np.exp(-tt / 0.22) * 0.34
                st[i0:i0 + m] += pan_mono_to_stereo(soft_clip((body + bell) * amp_th, drive=1.18), p_th)

    elif kind == "titan_methane_wind":
        # Titan hazy methane breeze + smooth panning coaxial NASA Dragonfly 8-rotor hum
        wind_l = fft_bandpass(make_pink_noise(n, rng, sr), 180.0, 960.0, sr, order=3) * (0.58 + 0.42 * np.sin(2.0 * math.pi * 0.38 * t))
        wind_r = fft_bandpass(make_pink_noise(n, rng, sr), 180.0, 960.0, sr, order=3) * (0.58 + 0.42 * np.cos(2.0 * math.pi * 0.34 * t))
        f_rot = 192.0 - 18.0 * prog
        ph_r = 2.0 * math.pi * np.cumsum(f_rot) / sr
        blade_am = 0.72 + 0.28 * np.sin(2.0 * math.pi * 18.0 * t)
        rotor = (0.65 * np.sin(ph_r) + 0.28 * np.sin(2.0 * ph_r) + 0.12 * np.sin(3.0 * ph_r)) * blade_am * (np.sin(math.pi * prog) ** 0.75) * 0.46
        p_pan = -0.62 + 1.24 * prog
        ang = (p_pan + 1.0) * 0.25 * math.pi
        env = np.sin(math.pi * prog) ** 0.50
        st = np.column_stack([0.42 * wind_l * env + rotor * np.cos(ang), 0.42 * wind_r * env + rotor * np.sin(ang)])

    elif kind == "enceladus_geyser":
        # Enceladus supersonic icy cryovolcanic plume + crystalline suspended ice halo
        jet_l = fft_bandpass(make_pink_noise(n, rng, sr), 1300.0, 5800.0, sr, order=3)
        jet_r = fft_bandpass(make_pink_noise(n, rng, sr), 1300.0, 5800.0, sr, order=3)
        j_env = np.minimum(1.0, t / 0.18) * (np.sin(math.pi * prog) ** 0.65) * (0.78 + 0.22 * np.sin(2.0 * math.pi * 2.2 * t))
        gl_l = np.zeros(n, dtype=np.float64)
        gl_r = np.zeros(n, dtype=np.float64)
        for f_gl, t_gl, p_gl in [(4186.0, 0.5, -0.58), (5274.0, 1.3, 0.65), (6272.0, 2.2, -0.42), (7458.0, 3.0, 0.50)]:
            eg = np.exp(-0.5 * ((t - t_gl) / 0.34) ** 2) * 0.18
            ang = (p_gl + 1.0) * 0.25 * math.pi
            g = np.sin(2.0 * math.pi * f_gl * t) * eg
            gl_l += g * math.cos(ang)
            gl_r += g * math.sin(ang)
        st = np.column_stack([0.56 * jet_l * j_env + gl_l, 0.56 * jet_r * j_env + gl_r])

    elif kind == "rover_drift_surge":
        # Martian Hover-Rover repulsor hum + rising harmonic drift-charge + golden boost surge
        hum = (0.65 * np.sin(2.0 * math.pi * 155.0 * t) + 0.30 * np.sin(2.0 * math.pi * 310.0 * t)) * 0.30 * (np.sin(math.pi * prog) ** 0.45)
        ch_mask = (t >= 0.25) & (t <= 2.15)
        ch_p = np.clip((t - 0.25) / 1.90, 0.0, 1.0)
        f_ch = 330.0 * ((880.0 / 330.0) ** (ch_p ** 1.25))
        ph_ch = 2.0 * math.pi * np.cumsum(f_ch) / sr
        charge = np.where(ch_mask, (0.65 * np.sin(ph_ch) + 0.25 * np.sin(2.0 * ph_ch)) * (0.18 + 0.82 * ch_p) * 0.36, 0.0)
        boost_env = np.where(t >= 2.10, np.minimum(1.0, (t - 2.10) / 0.055) * np.exp(-(t - 2.10) / 0.58), 0.0)
        boost_n = fft_bandpass(make_pink_noise(n, rng, sr), 180.0, 2600.0, sr, order=3) * boost_env * 0.78
        boost_ton = np.sin(2.0 * math.pi * np.cumsum(340.0 - 130.0 * np.clip((t - 2.10) / 0.85, 0.0, 1.0)) / sr) * boost_env * 0.40
        st = pan_mono_to_stereo(hum + charge + boost_n + boost_ton, pan)

    elif kind == "glider_wind_rush":
        # Low-G Jet-Glider aerodynamic twilight banking slipstream
        wh_l = fft_bandpass(make_pink_noise(n, rng, sr), 650.0, 2600.0, sr, order=4)
        wh_r = fft_bandpass(make_pink_noise(n, rng, sr), 700.0, 2800.0, sr, order=4)
        p_t = -0.68 + 1.36 * prog
        ang = (p_t + 1.0) * 0.25 * math.pi
        f_glide = 520.0 + 140.0 * np.sin(math.pi * prog)
        glide_ton = np.sin(2.0 * math.pi * np.cumsum(f_glide) / sr) * 0.16 * (np.sin(math.pi * prog) ** 1.1)
        env = np.sin(math.pi * prog) ** 0.70
        st = np.column_stack([
            (0.62 * wh_l * env + glide_ton * np.cos(ang)),
            (0.62 * wh_r * env + glide_ton * np.sin(ang)),
        ])

    elif kind == "io_volcano_rumble":
        # Io molten Loki Patera deep mono sub magma rumble + volcanic thermal convection
        sub = (0.74 * np.sin(2.0 * math.pi * 46.0 * t + 1.1 * np.sin(2.0 * math.pi * 1.2 * t))
               + 0.30 * np.sin(2.0 * math.pi * 92.0 * t)) * (0.74 + 0.26 * np.sin(2.0 * math.pi * 0.85 * t)) * 0.68
        magma = fft_bandpass(make_pink_noise(n, rng, sr), 110.0, 520.0, sr, order=3) * (0.60 + 0.40 * np.sin(2.0 * math.pi * 3.4 * t)) * 0.48
        vent = fft_bandpass(make_pink_noise(n, rng, sr), 1400.0, 4800.0, sr, order=3) * 0.22
        env = np.sin(math.pi * prog) ** 0.50
        st = np.column_stack([sub * env, sub * env]) + pan_mono_to_stereo((magma + vent) * env, pan)

    elif kind == "oort_pullback_sub":
        # Deep cinematic cosmic zoom-out sub-swell + interstellar dust veil
        f_sub = 64.0 - 26.0 * (prog ** 0.85)
        ph = 2.0 * math.pi * np.cumsum(f_sub) / sr
        sub = (0.76 * np.sin(ph) + 0.28 * np.sin(2.0 * ph)) * (np.sin(math.pi * prog) ** 0.65) * 0.72
        veil_l = fft_bandpass(make_pink_noise(n, rng, sr), 220.0, 2400.0, sr, order=3) * (0.25 + 0.75 * (prog ** 1.2)) * 0.38
        veil_r = fft_bandpass(make_pink_noise(n, rng, sr), 220.0, 2400.0, sr, order=3) * (0.25 + 0.75 * (prog ** 1.2)) * 0.38
        st = np.column_stack([sub + veil_l, sub + veil_r])

    elif kind == "galaxy_bloom_swell":
        # Golden harmonic bloom from Milky Way to Andromeda M31 (E Lydian radiant shimmer)
        bl_l = np.zeros(n, dtype=np.float64)
        bl_r = np.zeros(n, dtype=np.float64)
        for nt_g, p_g in [("E4", -0.80), ("B4", -0.35), ("F#5", 0.35), ("G#5", 0.80), ("D#6", 0.0)]:
            hz = note_to_hz(nt_g)
            e = (np.sin(math.pi * prog) ** 0.85) * 0.22
            ang = (p_g + 1.0) * 0.25 * math.pi
            v = (np.sin(2.0 * math.pi * hz * t) + 0.22 * np.sin(4.0 * math.pi * hz * t)) * e
            bl_l += v * math.cos(ang)
            bl_r += v * math.sin(ang)
        air_l = fft_bandpass(make_pink_noise(n, rng, sr), 600.0, 4400.0, sr, order=3) * (np.sin(math.pi * prog) ** 0.9) * 0.32
        air_r = fft_bandpass(make_pink_noise(n, rng, sr), 600.0, 4400.0, sr, order=3) * (np.sin(math.pi * prog) ** 0.9) * 0.32
        st = np.column_stack([bl_l + air_l, bl_r + air_r])

    elif kind == "starbow_hyper_warp":
        # Relativistic Doppler Starbow rainbow hyper-warp rush + resonant mono arrival sub-boom
        sw_l = np.zeros(n, dtype=np.float64)
        sw_r = np.zeros(n, dtype=np.float64)
        for base_nt, p_s in [("E4", -0.85), ("B4", -0.35), ("F#5", 0.35), ("G#5", 0.85)]:
            f_d = note_to_hz(base_nt) * (0.76 + 0.92 * (prog ** 1.35))
            ph = 2.0 * math.pi * np.cumsum(f_d) / sr
            v = (0.72 * np.sin(ph) + 0.28 * np.sin(2.0 * ph)) * (0.24 + 0.76 * prog) * 0.26
            ang = (p_s + 1.0) * 0.25 * math.pi
            sw_l += v * math.cos(ang)
            sw_r += v * math.sin(ang)
        whoosh_l = fft_bandpass(make_pink_noise(n, rng, sr), 380.0, 7200.0, sr, order=2) * (0.25 + 0.75 * (prog ** 1.4)) * 0.42
        whoosh_r = fft_bandpass(make_pink_noise(n, rng, sr), 380.0, 7200.0, sr, order=2) * (0.25 + 0.75 * (prog ** 1.4)) * 0.42
        b_env = np.exp(-0.5 * ((t - (dur - 0.22)) / 0.24) ** 2) + 0.40 * np.exp(-t / 0.35)
        sub_boom = np.sin(2.0 * math.pi * np.cumsum(48.0 - 12.0 * prog) / sr) * b_env * 0.84
        st = np.column_stack([sub_boom + sw_l + whoosh_l, sub_boom + sw_r + whoosh_r])

    elif kind == "black_hole_lens_hum":
        # Sagittarius A* relativistic gravity-well mono sub drone (35 Hz) + detuned photon-ring glass shimmer
        sub = (0.76 * np.sin(2.0 * math.pi * 35.0 * t + 0.55 * np.sin(2.0 * math.pi * 0.85 * t))
               + 0.32 * np.sin(2.0 * math.pi * 70.0 * t)) * 0.74
        gl_l = (np.sin(2.0 * math.pi * 1318.5 * t) + 0.55 * np.sin(2.0 * math.pi * 1975.5 * t)) * (0.62 + 0.38 * np.sin(2.0 * math.pi * 1.4 * t)) * 0.20
        gl_r = (np.sin(2.0 * math.pi * 1325.0 * t) + 0.55 * np.sin(2.0 * math.pi * 1966.0 * t)) * (0.62 + 0.38 * np.cos(2.0 * math.pi * 1.2 * t)) * 0.20
        env = np.sin(math.pi * prog) ** 0.50
        st = np.column_stack([(sub + gl_l) * env, (sub + gl_r) * env])

    elif kind == "eclipse_riser_void":
        # Totality tension riser building directly into the Silence Drop gate
        f_rise = 220.0 * ((1480.0 / 220.0) ** (prog ** 1.65))
        ph = 2.0 * math.pi * np.cumsum(f_rise) / sr
        tone = (0.62 * np.sin(ph) + 0.30 * np.sin(1.5 * ph) + 0.16 * np.sin(2.0 * ph)) * (0.12 + 0.88 * (prog ** 1.8)) * 0.38
        air_l = fft_bandpass(make_pink_noise(n, rng, sr), 420.0, 7600.0, sr, order=3) * (0.10 + 0.90 * (prog ** 2.1)) * 0.55
        air_r = fft_bandpass(make_pink_noise(n, rng, sr), 420.0, 7600.0, sr, order=3) * (0.10 + 0.90 * (prog ** 2.1)) * 0.55
        # Smooth stereo expansion as totality closes in
        mid_a = 0.5 * (air_l + air_r)
        side_a = 0.5 * (air_l - air_r) * (0.25 + 0.95 * prog)
        st = np.column_stack([tone + mid_a + side_a, tone + mid_a - side_a])

    elif kind == "eclipse_climax_boom":
        # Hero Total Solar Eclipse orchestral mono sub-drop boom (48 -> 28 Hz at Climax Bloom)
        # + radiant End Slate Title Sting crystal bell (E5-B5-G#6 at local 7.500 s)
        f_drop = 28.0 + 20.0 * np.exp(-t / 0.40)
        ph = 2.0 * math.pi * np.cumsum(f_drop) / sr
        sub_env = np.minimum(1.0, t / 0.008) * np.exp(-t / 1.45)
        sub_drop = soft_clip((0.84 * np.sin(ph) + 0.28 * np.sin(2.0 * ph)) * sub_env, drive=1.24)
        impact_air = fft_bandpass(make_pink_noise(n, rng, sr), 120.0, 1250.0, sr, order=2) * np.exp(-t / 0.30) * 0.34
        st = np.column_stack([sub_drop + impact_air, sub_drop + impact_air])
        # Radiant Title Sting crystal bell at End Slate transition (local 7.500 s)
        i_sting = int(round(7.500 * sr))
        m_sting = n - i_sting
        if m_sting > 0:
            ts = np.arange(m_sting) / sr
            bell_l = np.zeros(m_sting, dtype=np.float64)
            bell_r = np.zeros(m_sting, dtype=np.float64)
            for nt_b, amp_b, p_b in [("E5", 0.36, -0.30), ("B5", 0.34, 0.30), ("G#6", 0.24, 0.0)]:
                hz = note_to_hz(nt_b)
                b = (np.sin(2.0 * math.pi * hz * ts) + 0.20 * np.sin(4.0 * math.pi * hz * ts)) * np.minimum(1.0, ts / 0.015) * np.exp(-ts / 0.72) * amp_b
                ang = (p_b + 1.0) * 0.25 * math.pi
                bell_l += b * math.cos(ang)
                bell_r += b * math.sin(ang)
            st[i_sting:, 0] += bell_l
            st[i_sting:, 1] += bell_r

    else:
        raise ValueError(f"Unhandled SFX cue kind: {kind}")

    # Enforce lane filtering: HPF non-sub SFX at 90 Hz
    if lane != "sub":
        st = fft_highpass(st, 90.0, sr, order=4)

    # Normalize clip peak cleanly to 0 dBFS before applying exact storyboard gainDb
    pk = float(np.max(np.abs(st))) + 1e-12
    st = (st / pk) * db_to_lin(gain_db)
    return apply_fade(st, fade_in_sec=0.010, fade_out_sec=0.030, sr=sr)


def produce_sfx(
    storyboard: dict,
    hall_ir: np.ndarray,
    total_samples: int,
    rng: np.random.Generator,
) -> Tuple[np.ndarray, np.ndarray]:
    """Synthesize all 24 SFX cues into sfx_stem and return impact sub-duck key bus."""
    cues = storyboard["sfxCues"]
    print(f"[SFX] Synthesizing all {len(cues)} bespoke beat-synced diegetic SFX cues...")
    t_s0 = float(storyboard["audioMaster"]["silenceDropWindowSec"][0])
    t_s1 = float(storyboard["audioMaster"]["silenceDropWindowSec"][1])
    gate_fade_ms = float(storyboard["audioMaster"].get("silenceDropGateFadeMs", 25.0))
    idx_s0 = int(round(t_s0 * SR))
    idx_s1 = int(round(t_s1 * SR))

    sfx_pre = np.zeros((total_samples, 2), dtype=np.float64)
    sfx_silence = np.zeros((total_samples, 2), dtype=np.float64)
    sfx_post = np.zeros((total_samples, 2), dtype=np.float64)
    impact_sub_key = np.zeros((total_samples, 2), dtype=np.float64)

    for cue in cues:
        cid = cue["id"]
        kind = cue["kind"]
        start_sec = float(cue["startSec"])
        clip = synth_sfx_cue(cue, rng, sr=SR)

        if start_sec >= t_s1 - 0.01:
            add_stereo_clip(sfx_post, clip, start_sec, SR)
        elif start_sec >= t_s0 - 0.01:
            add_stereo_clip(sfx_silence, clip, start_sec, SR)
        else:
            add_stereo_clip(sfx_pre, clip, start_sec, SR)

        if cue.get("lane") == "sub":
            add_stereo_clip(impact_sub_key, clip, start_sec, SR)

        print(f"  {cid} [{cue['lane']:8s}] {kind:22s} @{start_sec:7.3f}s dur={cue['durSec']:4.2f}s gain={cue['gainDb']:+3} dB")

    # Subtle 12% spatial hall send on pre/post SFX (>240 Hz)
    pre_verb = fft_convolve_stereo(fft_highpass(sfx_pre, 240.0, SR, order=3), hall_ir)
    sfx_pre_mix = sfx_pre + 0.12 * pre_verb
    n_fade = int(round((gate_fade_ms / 1000.0) * SR))
    sfx_pre_mix[idx_s0 - n_fade:idx_s0] *= (0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, n_fade))))[:, None]
    sfx_pre_mix[idx_s0:] = 0.0

    post_verb = fft_convolve_stereo(fft_highpass(sfx_post, 240.0, SR, order=3), hall_ir)
    post_verb[:idx_s1] = 0.0
    sfx_post_mix = sfx_post + 0.14 * post_verb
    sfx_post_mix[:idx_s1] = 0.0
    t_fade = int(round(0.6 * SR))
    sfx_post_mix[-t_fade:] *= np.linspace(1.0, 0.0, t_fade)[:, None]

    sfx_silence[:idx_s0] = 0.0
    sfx_silence[idx_s1:] = 0.0

    sfx_stem = sfx_pre_mix + sfx_post_mix
    sfx_stem = mono_below(sfx_stem, 120.0, SR)
    # Hard-mute all SFX across the pure vacuum Silence Drop window
    sfx_stem[idx_s0:idx_s1] = 0.0

    print(f"  [SFX] Done. Overall RMS={rms_db(sfx_stem):.2f} dBFS, Peak={lin_to_db(float(np.max(np.abs(sfx_stem)))):.2f} dBFS")
    return sfx_stem, impact_sub_key


# ---------------------------------------------------------------------------
# 5. Act-Aware Sidechain Ducking, Spectral Mid-Carve & Broadcast Mastering
# ---------------------------------------------------------------------------
def mix_stems_with_sidechain(
    score_stem: np.ndarray,
    sfx_stem: np.ndarray,
    vo_stem: np.ndarray,
    impact_sub_key: np.ndarray,
    storyboard: dict,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Apply smooth 4-Act VO-keyed broadband + 900-4600 Hz spectral ducking and SFX sub-impact ducking."""
    print("[MIX] Applying smooth 4-Act VO-keyed broadband & spectral mid-carve ducking + SFX sub-ducking...")
    am = storyboard["audioMaster"]
    ms = get_storyboard_milestones(storyboard)
    n = score_stem.shape[0]
    t_sec = np.arange(n, dtype=np.float64) / SR
    t_s0, t_s1 = ms["silence_win"]
    act2_end = ms["act2_end"]
    act3_end = ms["act3_end"]
    idx_s0 = int(round(t_s0 * SR))
    idx_s1 = int(round(t_s1 * SR))

    def smooth_ramp(t_arr: np.ndarray, t0: float, t1: float) -> np.ndarray:
        u = np.clip((t_arr - t0) / max(t1 - t0, 1e-6), 0.0, 1.0)
        return u * u * (3.0 - 2.0 * u)

    # Dynamic 4-Act progression ramps derived directly from storyboard.json
    act1_end = ms["act1_end"]
    t_end_slate = ms["t_end_slate"]
    w_act2 = smooth_ramp(t_sec, act1_end - 1.0, act1_end + 1.0)
    w_act3 = smooth_ramp(t_sec, act2_end - 1.5, act2_end + 1.0)
    w_act4 = smooth_ramp(t_sec, act3_end - 1.5, act3_end + 1.0)
    w_climax = smooth_ramp(t_sec, t_s1 + 0.5, t_s1 + 2.0)
    w_endslate = smooth_ramp(t_sec, t_end_slate - 0.3, t_end_slate + 0.6)

    # 1. Smooth, transparent VO Sidechain Envelope (28 ms attack, 145 ms hold, 540 ms release)
    vo_env = compute_envelope_ar_hold(
        vo_stem,
        attack_ms=float(am.get("musicSidechainAttackMs", 28.0)),
        hold_ms=float(am.get("musicSidechainHoldMs", 145.0)),
        release_ms=float(am.get("musicSidechainReleaseMs", 540.0)),
        sr=SR,
        block_ms=2.0,
    )
    vo_u = np.clip((vo_env - 0.0025) / 0.022, 0.0, 1.0)
    vo_amt = 0.5 * (1.0 - np.cos(math.pi * vo_u))

    duck_a12 = float(am.get("musicSidechainDuckDb", -6.2))
    duck_a3 = float(am.get("musicSidechainDuckAct3Db", -7.6))
    duck_a4 = float(am.get("musicSidechainDuckClimaxDb", -9.0))
    duck_clx = duck_a4
    broad_duck_db = (
        duck_a12
        + (duck_a3 - duck_a12) * w_act3
        + (duck_a4 - duck_a3) * w_act4
        + (duck_clx - duck_a4) * w_climax
    )

    carve_a12 = float(am.get("musicSpectralCarveDb", -5.2))
    carve_a3 = float(am.get("musicSpectralCarveAct3Db", -6.4))
    carve_a4 = float(am.get("musicSpectralCarveClimaxDb", -7.2))
    carve_clx = carve_a4
    carve_duck_db = (
        carve_a12
        + (carve_a3 - carve_a12) * w_act3
        + (carve_a4 - carve_a3) * w_act4
        + (carve_clx - carve_a4) * w_climax
    )

    broad_duck_gain = 10.0 ** ((broad_duck_db * vo_amt) / 20.0)
    carve_duck_gain = 10.0 ** ((carve_duck_db * vo_amt) / 20.0)

    carve_lo, carve_hi = am.get("musicSpectralCarveHz", [900.0, 4600.0])
    score_mid = fft_bandpass(score_stem, float(carve_lo), float(carve_hi), SR, order=3)
    score_rest = score_stem - score_mid
    score_ducked = (
        score_rest * broad_duck_gain[:, None]
        + score_mid * (broad_duck_gain * carve_duck_gain)[:, None]
    )

    # Gently duck SFX broadband + carve speech pocket under narration so chimes/rumbles never mask consonants
    sfx_duck_gain = 10.0 ** ((-7.5 * vo_amt) / 20.0)
    sfx_carve_gain = 10.0 ** ((-9.5 * vo_amt) / 20.0)
    sfx_mid = fft_bandpass(sfx_stem, float(carve_lo), float(carve_hi), SR, order=3)
    sfx_rest = sfx_stem - sfx_mid
    sfx_ducked = (
        sfx_rest * sfx_duck_gain[:, None]
        + sfx_mid * (sfx_duck_gain * sfx_carve_gain)[:, None]
    )

    # 2. SFX-Sub Ducking on Music Sub (< 120 Hz) during major sub impacts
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

    # Smooth 4-Act narrator ride so EVERY storyboard line (V01..V16 including V12a/V12b) sits naturally inside the 4-Act cinema arc
    # while clearing >= +5.5 LU (BS.1770) & >= +8.5 dB (1-5 kHz) above full bed
    vo_ride_db = 2.0 * w_act2 + 0.0 * w_act3 + 2.5 * w_act4 - 3.6 * w_endslate
    vo_ride_gain = 10.0 ** (vo_ride_db / 20.0)

    score_bus = 1.00 * score_final
    sfx_bus = 0.70 * sfx_ducked
    vo_bus = 1.04 * (vo_stem * vo_ride_gain[:, None])

    mix = score_bus + sfx_bus + vo_bus
    mix = mono_below(mix, float(am["monoBelowHz"]), SR)

    # Preserve pure vacuum Silence Drop (<= -48 dBFS RMS, dramatic >= 30 dB contrast into Climax Bloom!)
    mix[idx_s0:idx_s1] = 1.00 * score_stem[idx_s0:idx_s1]

    # Smooth final silence fade at exact totalDurationSec
    end_fade = int(round(0.45 * SR))
    mix[-end_fade:] *= (0.5 * (1.0 + np.cos(np.linspace(0.0, math.pi, end_fade))))[:, None]
    mix[-32:] = 0.0

    # Transparent pre-master scaling & gentle lookahead peak control so two-pass loudnorm stays 100% pure LINEAR
    mix_rms = float(np.sqrt(np.mean(mix ** 2))) + 1e-12
    scale_pre = db_to_lin(-14.6) / mix_rms
    mix = mix * scale_pre
    score_bus = score_bus * scale_pre
    sfx_bus = sfx_bus * scale_pre
    vo_bus = vo_bus * scale_pre

    pk_env = compute_envelope_ar_hold(np.max(np.abs(mix), axis=1), attack_ms=2.0, hold_ms=10.0, release_ms=55.0, sr=SR, block_ms=1.0)
    ceil_lin = db_to_lin(-2.9)
    lim_gain = np.where(pk_env > ceil_lin, ceil_lin / np.maximum(pk_env, 1e-9), 1.0)
    mix = mix * lim_gain[:, None]
    safe_ceil = db_to_lin(-2.4)
    mix = np.tanh(mix / safe_ceil) * safe_ceil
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
    target_tp_wav: float = -2.0,
    target_lra: float = 10.0,
) -> Tuple[dict, dict]:
    """Two-pass EBU R128 loudnorm mastering to PCM WAV & 256 kbps AAC-LC M4A."""
    print("[MASTER] Running ffmpeg two-pass EBU R128 loudnorm mastering...")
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

    measured_lra = float(stats["input_lra"])
    pass2_lra = max(target_lra, min(11.4, measured_lra + 0.5))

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
    storyboard: dict,
    m4a_metrics: dict,
    silence_contrast_db: float,
) -> None:
    """Render 1920x480 4-Act waveform overview dynamically synced to storyboard.json milestones."""
    print("[PLOT] Rendering 1920x480 4-Act waveform overview via ffmpeg showwavespic...")
    w, h = 1920, 480
    ms = get_storyboard_milestones(storyboard)
    total_dur = ms["total_dur"]
    total_bars = int(storyboard.get("totalBars", 70))
    bpm = int(round(float(storyboard.get("bpm", 112))))
    version = str(storyboard.get("version", "13.1"))
    t_s0, t_s1 = ms["silence_win"]
    sat_s0, sat_s1 = ms["saturn_win"]

    def x_px(sec: float) -> int:
        return int(round((sec / total_dur) * w))

    x_act2 = x_px(ms["act1_end"])
    x_sat0 = x_px(sat_s0)
    x_sat1 = x_px(sat_s1)
    x_act3 = x_px(ms["act2_end"])
    x_act4 = x_px(ms["act3_end"])
    x_s0 = x_px(t_s0)
    x_s1 = x_px(t_s1)
    x_title = x_px(ms["t_end_slate"])

    filter_complex = (
        f"color=c=#050A14:s={w}x{h}:d=1[bg];"
        f"[0:a]showwavespic=s={w}x{h}:split_channels=1:colors=#38BDF8|#FBBF24:scale=lin[wave];"
        f"[bg][wave]overlay=0:0,"
        f"drawbox=x={x_sat0}:y=34:w={max(x_sat1 - x_sat0, 4)}:h={h - 34}:color=#FBBF24@0.12:t=fill,"
        f"drawbox=x={x_s0}:y=0:w={max(x_s1 - x_s0, 4)}:h={h}:color=#F43F5E@0.32:t=fill,"
        f"drawbox=x={x_act2}:y=0:w=2:h={h}:color=#FBBF24@0.65:t=fill,"
        f"drawbox=x={x_act3}:y=0:w=2:h={h}:color=#38BDF8@0.70:t=fill,"
        f"drawbox=x={x_act4}:y=0:w=2:h={h}:color=#A855F7@0.72:t=fill,"
        f"drawbox=x={x_s0}:y=0:w=2:h={h}:color=#F43F5E@0.95:t=fill,"
        f"drawbox=x={x_s1}:y=0:w=2:h={h}:color=#10B981@0.95:t=fill,"
        f"drawbox=x={x_title}:y=0:w=2:h={h}:color=#38BDF8@0.80:t=fill,"
        f"drawbox=x=0:y=0:w={w}:h=34:color=#02060E@0.80:t=fill,"
        f"drawtext=text='ODYSSEY (v{version}) MASTER WAVEFORM ({total_dur:.3f}s | {total_bars} Bars @ {bpm} BPM)  |  "
        f"I={m4a_metrics['integratedLufs']:.1f} LUFS  TP={m4a_metrics['truePeakDbtp']:.1f} dBTP  "
        f"LRA={m4a_metrics['lraLu']:.1f} LU  |  Silence Drop Contrast={silence_contrast_db:.1f} dB':"
        f"x=18:y=10:fontsize=16:fontcolor=#E2E8F0,"
        f"drawtext=text='ACT 1 QUIET HORIZON (D Lydian)':x=14:y=42:fontsize=13:fontcolor=#94A3B8,"
        f"drawtext=text='ACT 2 GIANTS ({ms['act1_end']:.1f}s)':x={x_act2 + 8}:y=42:fontsize=14:fontcolor=#FBBF24,"
        f"drawtext=text='SATURN HORN':x={x_sat0 + 6}:y=452:fontsize=12:fontcolor=#FCD34D:box=1:boxcolor=#050A14@0.78:boxborderw=3,"
        f"drawtext=text='ACT 3 REAL SCIENCE ({ms['act2_end']:.1f}s)':x={x_act3 + 8}:y=42:fontsize=14:fontcolor=#38BDF8,"
        f"drawtext=text='ACT 4 BEYOND THE SUN ({ms['act3_end']:.1f}s)':x={x_act4 + 8}:y=42:fontsize=14:fontcolor=#C084FC,"
        f"drawtext=text='SILENCE DROP ({t_s0:.1f}s)':x={x_s0 - 168}:y=452:fontsize=12:fontcolor=#FB7185:box=1:boxcolor=#050A14@0.82:boxborderw=3,"
        f"drawtext=text='BLOOM ({t_s1:.1f}s)':x={x_s1 + 4}:y=42:fontsize=12:fontcolor=#34D399:box=1:boxcolor=#050A14@0.82:boxborderw=3,"
        f"drawtext=text='END ({ms['t_end_slate']:.1f}s)':x={w - 102}:y=452:fontsize=12:fontcolor=#38BDF8:box=1:boxcolor=#050A14@0.82:boxborderw=3"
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
    parser = argparse.ArgumentParser(description="Produce complete 4-Act cinema trailer audio for Odyssey (v13.1).")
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

    ms = get_storyboard_milestones(storyboard)
    total_dur = ms["total_dur"]
    total_samples = int(round(total_dur * SR))

    rng = np.random.default_rng(20261211)
    print(f"=== Odyssey (v{storyboard.get('version', '13.1')}) Audio Producer | {total_dur:.3f} s ({total_samples} samples @ {SR} Hz) ===")

    hall_ir = build_concert_hall_ir(dur_sec=3.0, rt60_low=2.7, rt60_mid=1.95, rt60_high=1.15, sr=SR, seed=42)
    studio_ir = build_studio_room_ir(dur_sec=0.95, rt60_low=0.68, rt60_mid=0.48, rt60_high=0.24, sr=SR, seed=202)

    # 1. Blended Documentary Narrator Voiceover with Clause Breath Phrasing
    kokoro = Kokoro(args.kokoro_model, args.kokoro_voices)
    vo_stem, vo_report = produce_voiceover(
        storyboard, kokoro, args.kokoro_voices, vo_dir, studio_ir, total_samples, rng, args.ffmpeg
    )
    sf.write(str(out_dir / "vo_stem.wav"), vo_stem.astype(np.float32), SR, subtype="PCM_24")

    # 2. Original 70-Bar (150.000 s) 4-Act Cinematic Space Score
    score_stem = produce_score(storyboard, hall_ir, total_samples, rng)
    sf.write(str(out_dir / "score_stem.wav"), score_stem.astype(np.float32), SR, subtype="PCM_24")

    # 3. All 24 Bespoke Beat-Synced Diegetic SFX Cues
    sfx_stem, impact_sub_key = produce_sfx(storyboard, hall_ir, total_samples, rng)
    sf.write(str(out_dir / "sfx_stem.wav"), sfx_stem.astype(np.float32), SR, subtype="PCM_24")

    # 4. Smooth Act-Aware Sidechain-Ducked Mix + Broadcast Loudnorm Mastering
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
        target_tp_wav=-2.0,  # leaves 1.0 dB safety margin for AAC encoding so M4A TP <= -1.0 dBTP
        target_lra=10.0,
    )
    pre_wav.unlink(missing_ok=True)

    # 5. Strict Verification Checks on Final Master WAV & M4A
    master_audio, sr_chk = sf.read(str(master_wav), dtype="float64")
    assert sr_chk == SR

    def window_rms(audio: np.ndarray, t0: float, t1: float) -> float:
        return rms_db(audio[int(round(t0 * SR)):int(round(t1 * SR))])

    t_s0, t_s1 = ms["silence_win"]
    sat_s0, sat_s1 = ms["saturn_win"]
    grav_s0, grav_s1 = ms["gravity_win"]
    cold_end = ms["cold_open_end"]
    t_end_slate = ms["t_end_slate"]

    sil_win = [round(t_s0 + 0.03, 3), round(t_s1 - 0.03, 3)]
    bloom_win = [round(t_s1 + 0.08, 3), round(t_end_slate - 0.50, 3)]
    silence_rms = window_rms(master_audio, sil_win[0], sil_win[1])
    bloom_rms = window_rms(master_audio, bloom_win[0], bloom_win[1])
    silence_contrast = bloom_rms - silence_rms

    # Check zero-VO forbidden windows: Cold Open, Saturn Wordless Awe, Gravity Drop Wordless, Silence Drop
    vo_cold_open_rms = window_rms(vo_stem, 0.00, cold_end)
    vo_saturn_rms = window_rms(vo_stem, sat_s0, sat_s1)
    vo_gravity_rms = window_rms(vo_stem, grav_s0, grav_s1)
    vo_silence_rms = window_rms(vo_stem, t_s0, t_s1)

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
    all_vo_fit_max = all(entry["fitsMaxDur"] for entry in vo_report)
    all_vo_fit_hard = all(entry["fitsHardWindow"] for entry in vo_report)
    zero_overlaps = min_gap_all_sec > 0.0
    zero_clipping = (
        float(np.max(np.abs(master_audio))) < 0.999
        and wav_metrics["truePeakDbtp"] < 0.0
        and m4a_metrics["truePeakDbtp"] < 0.0
    )

    # Check VO-over-Music+SFX intelligibility across every VO line (EXACT ITU-R BS.1770-4 + 1-5 kHz)
    score_1k5k = fft_bandpass(score_bus, 1000.0, 5000.0, SR, order=3)
    vo_1k5k = fft_bandpass(vo_bus, 1000.0, 5000.0, SR, order=3)
    bed_1k5k = fft_bandpass(score_bus + sfx_bus, 1000.0, 5000.0, SR, order=3)

    def apply_bs1770_k_weight(sig: np.ndarray) -> np.ndarray:
        n_s = sig.shape[0]
        n_fft = 1 << (n_s - 1).bit_length()
        freqs = np.fft.rfftfreq(n_fft, d=1.0 / SR)
        z1 = np.exp(-1j * 2.0 * math.pi * freqs / SR)
        z2 = z1 * z1
        h1 = (1.53512485958697 - 2.69169618940638 * z1 + 1.19839281085285 * z2) / (
            1.0 - 1.69065929318241 * z1 + 0.73248077421585 * z2
        )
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
        ms_val = float(np.mean(kw_sig[:, 0] ** 2) + np.mean(kw_sig[:, 1] ** 2))
        return -0.691 + 10.0 * math.log10(max(ms_val, 1e-18))

    vo_clarity_rows = []
    min_narrator_bed_lu = 999.0
    min_narrator_bed_1k5k = 999.0
    radio_bed_lu_vals: List[float] = []
    radio_bed_1k5k_vals: List[float] = []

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
            radio_bed_lu_vals.append(d_bed_kw)
            radio_bed_1k5k_vals.append(d_bed_sp)
        else:
            min_narrator_bed_lu = min(min_narrator_bed_lu, d_bed_kw)
            min_narrator_bed_1k5k = min(min_narrator_bed_1k5k, d_bed_sp)
        vo_clarity_rows.append({
            "id": clip["id"],
            "role": clip["role"],
            "startSec": clip["startSec"],
            "endSec": clip["endSec"],
            "voOverDuckedScoreBs1770Lu": d_kw,
            "voOverFullBedBs1770Lu": d_bed_kw,
            "voOverDuckedScore1k5kDb": d_sp,
            "voOverFullBed1k5kDb": d_bed_sp,
        })

    min_radio_bed_lu = min(radio_bed_lu_vals) if radio_bed_lu_vals else None
    min_radio_bed_1k5k = min(radio_bed_1k5k_vals) if radio_bed_1k5k_vals else None

    waveform_png = out_dir / "waveform.png"
    render_waveform_plot(master_wav, waveform_png, args.ffmpeg, storyboard, m4a_metrics, silence_contrast)

    radio_ok = True
    if min_radio_bed_lu is not None and min_radio_bed_1k5k is not None:
        radio_ok = (min_radio_bed_lu >= 3.0 and min_radio_bed_1k5k >= 12.0)

    gates = {
        "durationWithin0_05s": (
            abs(m4a_metrics["durationSec"] - total_dur) <= 0.05
            and abs(wav_metrics["durationSec"] - total_dur) <= 0.05
        ),
        "integratedLufsWithin0_3": (
            abs(m4a_metrics["integratedLufs"] - (-14.0)) <= 0.3
            and abs(wav_metrics["integratedLufs"] - (-14.0)) <= 0.3
        ),
        "truePeakLeMinus1_0": (
            m4a_metrics["truePeakDbtp"] <= -1.0
            and wav_metrics["truePeakDbtp"] <= -1.0
        ),
        "lraIn7_5To11_5": (
            7.5 <= m4a_metrics["lraLu"] <= 11.5
            and 7.5 <= wav_metrics["lraLu"] <= 11.5
        ),
        "zeroClipping": zero_clipping,
        "silenceDropRmsLeMinus48dB": silence_rms <= -48.0,
        "silenceDropContrastGe28dB": silence_contrast >= 28.0,
        "allVoFitStoryboardMaxDur": all_vo_fit_max,
        "allVoFitHardWindows": all_vo_fit_hard,
        "zeroVoOverlaps": zero_overlaps,
        "zeroVoInForbiddenWindows": (
            vo_cold_open_rms < -90.0
            and vo_saturn_rms < -90.0
            and vo_gravity_rms < -90.0
            and vo_silence_rms < -90.0
        ),
        "allVoClearAboveMusic": (
            min_narrator_bed_lu >= 5.5
            and min_narrator_bed_1k5k >= 8.5
            and radio_ok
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
            "silenceWindowSec": sil_win,
            "silenceWindowRmsDbfs": round(silence_rms, 2),
            "climaxBloomWindowSec": bloom_win,
            "climaxBloomRmsDbfs": round(bloom_rms, 2),
            "contrastDb": round(silence_contrast, 2),
            "passedRmsLeMinus48dB": silence_rms <= -48.0,
            "passedContrastGe28dB": silence_contrast >= 28.0,
        },
        "monoSubVerification": {
            "midBelow115HzRmsDbfs": round(mid_low_rms, 2),
            "sideBelow115HzRmsDbfs": round(side_low_rms, 2),
            "monoRejectionDb": round(mid_low_rms - side_low_rms, 2),
        },
        "voForbiddenWindowRmsDbfs": {
            "coldOpen": {
                "windowSec": [0.0, round(cold_end, 3)],
                "rmsDbfs": round(vo_cold_open_rms, 2),
            },
            "saturnWordlessAwe": {
                "windowSec": [round(sat_s0, 3), round(sat_s1, 3)],
                "rmsDbfs": round(vo_saturn_rms, 2),
            },
            "gravityDropWordless": {
                "windowSec": [round(grav_s0, 3), round(grav_s1, 3)],
                "rmsDbfs": round(vo_gravity_rms, 2),
            },
            "silenceDrop": {
                "windowSec": [round(t_s0, 3), round(t_s1, 3)],
                "rmsDbfs": round(vo_silence_rms, 2),
            },
        },
        "voIntelligibilityVerification": {
            "filterStandard": "ITU-R BS.1770-4 (exact 48 kHz pre-filter + RLB)",
            "minNarratorOverFullBedBs1770Lu": round(min_narrator_bed_lu, 2),
            "minNarratorOverFullBed1k5kDb": round(min_narrator_bed_1k5k, 2),
            "minRadioOverFullBedBs1770Lu": round(min_radio_bed_lu, 2) if min_radio_bed_lu is not None else None,
            "minRadioOverFullBed1k5kDb": round(min_radio_bed_1k5k, 2) if min_radio_bed_1k5k is not None else None,
            "perClip": vo_clarity_rows,
        },
        "voSummary": {
            "count": len(vo_report),
            "minGapAllClipsSec": round(min_gap_all_sec, 3),
            "minNarratorBreathingGapSec": round(min_narrator_gap_sec, 3),
            "allFitStoryboardMaxDur": all_vo_fit_max,
            "allFitHardWindows": all_vo_fit_hard,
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
    print(
        f"  Forbidden VO Windows: ColdOpen={vo_cold_open_rms:.1f} dBFS | Saturn={vo_saturn_rms:.1f} dBFS | "
        f"Gravity={vo_gravity_rms:.1f} dBFS | SilenceDrop={vo_silence_rms:.1f} dBFS"
    )
    print(f"  Min VO Clarity (Narrator): BS.1770={min_narrator_bed_lu:+.2f} LU | 1-5 kHz={min_narrator_bed_1k5k:+.2f} dB")
    print(f"  Min VO Gap (all): {min_gap_all_sec:.3f} s | Min Narrator Breathing Gap: {min_narrator_gap_sec:.3f} s")
    print(f"  Report saved to: {report_path}")

    if not report["allGatesPassed"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
