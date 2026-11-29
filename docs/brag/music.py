"""Synthesizes the launch video's soundtrack into work/music.wav.

120 BPM in A minor, so a beat is 0.5 s and a bar is 2 s. The drums, bass, chords and every sound
effect sit on that one grid, counted from the first frame, and the effects are tuned to the key.

    uv run --with numpy python docs/brag/music.py
"""
import os
import wave

import numpy as np

SR = 48000
DUR = 25.0
BEAT = 0.5
N = int(SR * DUR)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "work", "music.wav")
rng = np.random.default_rng(3)

dry = np.zeros((N, 2))
wet = np.zeros((N, 2))  # reverb send


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def place(buf, t, sig, pan=0.0, gain=1.0):
    i = int(round(t * SR))
    if i >= N:
        return
    sig = sig[: N - i] * gain
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i : i + len(sig), 0] += sig * l * 1.414
    buf[i : i + len(sig), 1] += sig * r * 1.414


def tt(d):
    return np.arange(int(d * SR)) / SR


def lowpass(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def kick():
    t = tt(0.4)
    f = 45 + 75 * np.exp(-t * 30)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 7.5) + 0.15 * np.sin(ph * 2) * np.exp(-t * 40)


def hat(d=0.05):
    t = tt(d)
    n = rng.standard_normal(len(t))
    n = lowpass(np.diff(n, prepend=0), 8000)
    return n * np.exp(-t * 90) * 0.5


def clap():
    t = tt(0.25)
    n = rng.standard_normal(len(t))
    n = lowpass(np.diff(n, prepend=0), 3500)
    env = np.exp(-t * 18) + 0.6 * np.exp(-((t - 0.012) ** 2) / 2e-6)
    return n * env


def pluck(m, d=0.6, bright=1.0):
    t = tt(d)
    f = hz(m)
    s = sum((0.6 ** k) * np.sin(2 * np.pi * f * (k + 1) * t) * np.exp(-t * (6 + 5 * k * bright)) for k in range(5))
    return s * np.minimum(1, t * 400)


def bass(m, d):
    t = tt(d)
    f = hz(m)
    s = sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, 6))
    env = np.minimum(1, t * 200) * np.exp(-t * 3) * np.minimum(1, (d - t) * 60)
    return lowpass(s * env, 600)


def pad(notes, d):
    t = tt(d)
    s = np.zeros(len(t))
    for m in notes:
        for det in (-0.08, 0.08):
            f = hz(m + det)
            s += sum(np.sin(2 * np.pi * f * k * t + k) / k for k in range(1, 5))
    env = np.minimum(1, t / 0.35) * np.minimum(1, (d - t) / 0.3)
    return lowpass(s * env, 1400) / len(notes)


def whoosh(d=0.5):
    t = tt(d)
    n = rng.standard_normal(len(t))
    env = (t / d) ** 2.5
    return lowpass(np.diff(n, prepend=0), 2500) * env * 0.6


CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
ROOTS = [33, 29, 36, 31]
PENTA = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]  # A minor pentatonic

# Pad over the whole piece, one chord per bar.
for bar in range(13):
    t0 = bar * 2.0
    d = min(2.0, DUR - t0)
    if d <= 0.1:
        break
    c = CHORDS[bar % 4]
    g = 0.11 if t0 < 3 else 0.07
    if t0 >= 24:
        g *= 0.6
    place(dry, t0, pad(c, d), gain=g)
    place(wet, t0, pad(c, d), gain=g * 0.5)

# Hook: each receipt lands with a soft pentatonic note, rising as the pile grows (landings at i/8 + 0.5 s).
for i in range(18):
    t = i * 0.125 + 0.5
    if t >= 3.0:
        break
    s = pluck(PENTA[i % len(PENTA)], 0.5, 1.4)
    place(dry, t, s, pan=((i * 37) % 9 - 4) / 6, gain=0.12)
    place(wet, t, s, gain=0.08)
place(dry, 2.0, whoosh(1.0), gain=0.25)  # riser into the drop
place(wet, 2.0, whoosh(1.0), gain=0.2)

# Groove from the reveal (3.0 s) until the outro settles (24 s).
beats = np.arange(6, 48)  # beat 6 = 3.0 s
for b in beats:
    t = b * BEAT
    bar = int(t // 2)
    outro = t >= 21.5
    if t < 24.0 and (not outro or b % 2 == 0):
        place(dry, t, kick(), gain=0.55)
    if not outro:
        place(dry, t + BEAT / 2, hat(), pan=0.3, gain=0.1)
        if t >= 6.5:
            place(dry, t + BEAT / 4 * 3, hat(0.03), pan=-0.3, gain=0.04)
    if t >= 6.5 and b % 2 == 1 and not outro:
        place(dry, t, clap(), gain=0.1)
        place(wet, t, clap(), gain=0.06)
    # Bass in eighths on the bar's root, the second eighth an octave up.
    if t < 24.0:
        root = ROOTS[bar % 4]
        place(dry, t, bass(root, 0.22), gain=0.32)
        place(dry, t + BEAT / 2, bass(root + 12, 0.2), gain=0.18)
    # Chord stab on the off-beat.
    if not outro and b % 2 == 0:
        for m in CHORDS[bar % 4]:
            st = pluck(m + 12, 0.35, 2.0)
            place(dry, t + BEAT / 2, st, pan=-0.2, gain=0.05)
            place(wet, t + BEAT / 2, st, gain=0.05)

# Cuts: a short whoosh that peaks on each cut.
for cut in (6.5, 12.0, 15.5, 21.5):
    place(dry, cut - 0.5, whoosh(0.5), gain=0.16)
    place(wet, cut - 0.5, whoosh(0.5), gain=0.12)

# UI taps: soft blips in key.
for t, m in ((8.75, 81), (10.0, 84), (13.5, 81)):
    s = pluck(m, 0.25, 3.0)
    place(dry, t, s, gain=0.1)
    place(wet, t, s, gain=0.06)
# Drive scene: each filed receipt is a quiet rising note.
for i in range(7):
    t = 16.0 + i * 0.25
    s = pluck(PENTA[i + 3], 0.4, 1.5)
    place(dry, t, s, pan=(i - 3) / 5, gain=0.07)
    place(wet, t, s, gain=0.05)
# The link lands at 19.0: a small chime.
for m in (81, 88):
    place(dry, 19.0, pluck(m, 1.0, 0.8), gain=0.07)
    place(wet, 19.0, pluck(m, 1.0, 0.8), gain=0.08)
# Outro: logo pop and final ringing chord.
place(dry, 21.5, pluck(69, 1.2, 0.8), gain=0.12)
for m in (57, 64, 69, 72, 76):
    place(dry, 22.0, pluck(m, 3.0, 0.4), gain=0.06)
    place(wet, 22.0, pluck(m, 3.0, 0.4), gain=0.06)

# Reverb: convolve the send with a decaying stereo noise tail.
ir_t = tt(1.2)
for ch in range(2):
    ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 4.5)
    ir = lowpass(ir, 5000)
    ir /= np.sqrt(np.sum(ir**2))
    L = 1 << int(np.ceil(np.log2(N + len(ir))))
    rev = np.fft.irfft(np.fft.rfft(wet[:, ch], L) * np.fft.rfft(ir, L), L)[:N]
    dry[:, ch] += rev * 0.35

mix = dry
mix *= np.minimum(1, (DUR - np.arange(N) / SR) / 1.0)[:, None]  # fade the last second
mix = np.tanh(mix * 1.2) / np.tanh(1.2)
mix *= 0.89 / np.max(np.abs(mix))  # -1 dBFS peak

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("wrote", OUT)
