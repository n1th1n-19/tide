"""Cut the recordings in src/recordings from the files fetch-samples.sh downloads.

Usage: python3 tools/samples.py <download folder>
Needs numpy, and ffmpeg with libmp3lame.

A sound with a note is retuned to an exact note and named after it (MIDI number: 60 is middle C),
so the site only has to pick the nearest file and shift it.
"""

import os
import subprocess
import sys

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "recordings")

# name: (recording, start in seconds, length, main tone in Hz)
TUNED = {
    "glass": [(573157, 0.0, 2.2, 888), (844259, 0.0, 0.9, 2104)],
    "wood": [(375701, 0.0, 0.3, 295), (386888, 0.0, 0.5, 477)],
    "conch": [(528598, 0.35, 2.6, 234), (78974, 2.0, 2.4, 312)],
    "bell": [(353233, 0.0, 3.4, 1824)],
    "bottle": [(489429, 6.05, 1.6, 203)],
    "cymbal": [(439616, 0.85, 4.0, 3887)],
}
# name: (recording, start, length)
PLAIN = {
    "shell0": (671122, 0.55, 0.6), "shell1": (671122, 8.89, 0.6), "shell2": (671122, 16.39, 0.7),
    "stone0": (408522, 3.71, 0.5), "stone1": (408522, 7.11, 0.5), "stone2": (408522, 8.33, 0.5),
    "claw0": (548501, 0.0, 0.16), "claw1": (496600, 0.2, 0.5), "chime": (175932, 0.0, 1.4), "triangle": (468752, 16.0, 3.6),
    "drop0": (348022, 0.0, 0.18), "drop1": (349873, 0.0, 0.12),
    "call0": (348211, 6.85, 0.55), "call1": (348211, 10.65, 0.55), "call2": (348211, 21.25, 0.55),
}
# Single waves and thunder, faded in and out: (recording, start, length)
WAVES = {"wave0": (848039, 24.0, 6.0), "wave1": (848039, 55.2, 6.0), "wave2": (848039, 64.0, 6.0),
         "thunder0": (361401, 92.0, 11.0), "thunder1": (347562, 0.3, 11.0), "thunder2": (717890, 131.0, 11.0)}
# name: (recording, start, length of the loop, overlap that hides the join)
LOOPS = {"sea": (848039, 44.5, 9.5, 1.5), "water": (842637, 4.0, 9.0, 1.0), "sand": (389611, 4.0, 9.0, 1.0),
         "rain": (466241, 66.0, 9.5, 1.5), "wind": (350472, 20.0, 9.5, 1.5)}


def read(folder, number):
    cmd = ["ffmpeg", "-v", "error", "-i", os.path.join(folder, f"{number}.mp3"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"]
    return np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.float32).astype(float)


def write(name, x, kbps=96):
    os.makedirs(OUT, exist_ok=True)
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-map_metadata", "-1"]
    subprocess.run([*cmd, "-c:a", "libmp3lame", "-b:a", f"{kbps}k", os.path.join(OUT, f"{name}.mp3")], input=x.astype(np.float32).tobytes(), check=True)
    print(f"{name:16} {len(x) / SR:5.2f}s  peak {abs(x).max():.2f}")


def attack(x, start):
    """The moment of the hit, near `start`."""
    a = int(max(0, start - 0.05) * SR)
    near = abs(x[a : a + int(0.2 * SR)])
    return max(0, a + int(np.argmax(near > near.max() * 0.15)) - 90)


def pitch(x, near):
    """The exact frequency of the tone close to `near`."""
    part = x[1300 : 1300 + 16384]
    size = 1 << 19
    f = abs(np.fft.rfft(part * np.hanning(len(part)), size))
    lo, hi = (int(near * k * size / SR) for k in (0.97, 1.03))
    return (lo + int(np.argmax(f[lo:hi]))) * SR / size


def fade(x, seconds):
    n = min(len(x), int(seconds * SR))
    x = x.copy()
    x[-n:] *= np.linspace(1, 0, n) ** 2
    return x


def main(folder):
    for kind, hits in TUNED.items():
        for number, start, length, near in hits:
            x = read(folder, number)
            a = attack(x, start)
            x = x[a : a + int(length * SR)]
            hz = pitch(x, near)
            note = round(69 + 12 * np.log2(hz / 440))
            rate = 440 * 2 ** ((note - 69) / 12) / hz
            x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
            print(f"  {number} rings at {hz:.1f} Hz")
            write(f"{kind}-{note}", fade(x / abs(x).max() * 0.9, length * 0.4))
    for name, (number, start, length) in PLAIN.items():
        x = read(folder, number)
        x = x[attack(x, start) :][: int(length * SR)]
        write(name, fade(x / abs(x).max() * 0.8, length * 0.4))
    for name, (number, start, length) in WAVES.items():
        x = read(folder, number)[int(start * SR) :][: int(length * SR)]
        up = np.minimum(1, np.arange(len(x)) / (0.8 * SR)) ** 2
        write(name, fade(x * up / abs(x).max() * 0.8, length * 0.5), 80)
    for name, (number, start, length, over) in LOOPS.items():
        x = read(folder, number)
        a, n, k = int(start * SR), int(length * SR), int(over * SR)
        x = x[a : a + n + k]
        n = len(x) - k
        loop = x[:n].copy()
        up = np.sin(np.linspace(0, np.pi / 2, k))
        loop[:k] = loop[:k] * up + x[n : n + k] * up[::-1]
        # An MP3 adds silence at its ends, so write a little more than one turn and loop inside it.
        extra = int(0.25 * SR)
        turn = np.concatenate([loop[-extra:], loop, loop[:extra]])
        turn = turn / np.sqrt((turn**2).mean()) * 0.1
        write(name, np.tanh(turn / 0.5) * 0.5, 80)
        print(f"  one turn is {n / SR:.3f}s")


if __name__ == "__main__":
    main(sys.argv[1])
