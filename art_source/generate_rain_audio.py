import math
import random
import struct
import wave
from pathlib import Path

RATE = 22050
OUT = Path(__file__).resolve().parents[1] / "assets" / "audio"
random.seed(20261208)


def save(name, samples):
    peak = max(0.85, max(abs(value) for value in samples) / 0.86)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(RATE)
        output.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, value / peak)) * 32767)) for value in samples))


def exploration():
    duration = 8.0
    result = []
    chords = [[220.0, 277.18, 329.63], [196.0, 246.94, 293.66], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]]
    smooth_noise = 0.0
    for index in range(int(RATE * duration)):
        t = index / RATE
        chord = chords[int(t // 2) % 4]
        pad = sum(math.sin(math.tau * freq * t) for freq in chord) / 3
        smooth_noise = smooth_noise * 0.96 + random.uniform(-1, 1) * 0.04
        beat = math.exp(-(t % 0.5) * 14.0) * math.sin(math.tau * 92 * t) * 0.06
        fade = min(1.0, t, duration - t)
        result.append((0.055 * pad + 0.045 * smooth_noise + beat) * fade)
    return result


def battle():
    duration = 6.0
    result = []
    smooth_noise = 0.0
    for index in range(int(RATE * duration)):
        t = index / RATE
        bass = math.sin(math.tau * (82.41 if int(t // 1.5) % 2 == 0 else 98.0) * t)
        drum = math.exp(-(t % 0.375) * 22.0) * math.sin(math.tau * 72 * t) * 0.16
        tick = math.exp(-(t % 0.75) * 35.0) * random.uniform(-0.045, 0.045)
        smooth_noise = smooth_noise * 0.94 + random.uniform(-1, 1) * 0.06
        fade = min(1.0, t, duration - t)
        result.append((0.085 * bass + drum + tick + 0.035 * smooth_noise) * fade)
    return result


save("rain_exploration", exploration())
save("rain_battle", battle())
print("Generated rain exploration and battle music")
