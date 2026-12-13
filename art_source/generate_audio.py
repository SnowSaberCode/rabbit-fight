import math
import random
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "audio"
OUT.mkdir(parents=True, exist_ok=True)
RATE = 22050
random.seed(20261129)


def save(name, samples):
    peak = max(1.0, max(abs(value) for value in samples) / 0.88)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(RATE)
        output.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, value / peak)) * 32767)) for value in samples))


def tone(freq, duration, decay=5.0, volume=0.5):
    result = []
    for index in range(int(RATE * duration)):
        t = index / RATE
        env = min(1.0, t * 100.0) * math.exp(-decay * t / duration)
        result.append(volume * env * (math.sin(math.tau * freq * t) + 0.18 * math.sin(math.tau * freq * 2 * t)))
    return result


def sweep(start, end, duration, volume=0.45):
    result = []
    phase = 0.0
    for index in range(int(RATE * duration)):
        t = index / RATE
        phase += math.tau * (start + (end - start) * t / duration) / RATE
        env = math.sin(math.pi * t / duration) ** 1.5
        result.append(volume * env * math.sin(phase))
    return result


save("jump", sweep(280, 660, 0.20))
save("bite", [value + random.uniform(-0.18, 0.18) * math.exp(-i / 500) for i, value in enumerate(tone(150, 0.11, 8, 0.45))])
kick = sweep(210, 65, 0.18, 0.72)
for i, value in enumerate(tone(110, 0.14, 6.0, 0.24)):
    kick[i] += value
save("kick", kick)
eat = []
for burst in range(4):
    for index in range(int(RATE * 0.10)):
        t = index / RATE
        eat.append(random.uniform(-0.24, 0.24) * math.sin(math.pi * t / 0.10) ** 2)
    eat.extend([0.0] * int(RATE * 0.055))
save("eat", eat)
poop = [0.0] * int(RATE * 0.52)
for offset, freq in [(0.0, 480), (0.13, 390), (0.26, 320), (0.36, 410)]:
    clip = sweep(freq, freq * 0.65, 0.10, 0.34)
    start = int(offset * RATE)
    for i, value in enumerate(clip):
        poop[start + i] += value
save("poop", poop)


def melody(name, notes, spacing=0.16, volume=0.36):
    duration = spacing * len(notes) + 0.55
    result = [0.0] * int(RATE * duration)
    for index, freq in enumerate(notes):
        clip = tone(freq, 0.48, 4.5, volume)
        start = int(index * spacing * RATE)
        for i, value in enumerate(clip):
            result[start + i] += value
    save(name, result)


melody("grow", [392, 494, 587, 784], 0.13)
melody("collect", [659, 880, 1047], 0.10)
melody("checkpoint", [392, 494, 659], 0.18)
melody("goal", [392, 494, 587, 784, 988, 1175], 0.19, 0.30)
save("hurt", sweep(300, 130, 0.28, 0.38))
hit = sweep(320, 150, 0.16, 0.38)
for i, value in enumerate(tone(180, 0.16, 7.0, 0.40)):
    hit[i] += value
for i, value in enumerate(tone(360, 0.11, 8.0, 0.32)):
    hit[i] += value
for i, value in enumerate(tone(760, 0.055, 8.0, 0.22)):
    hit[i] += value
save("hit", hit)

DURATION = 16.0
music = [0.0] * int(RATE * DURATION)
chords = [
    [261.63, 329.63, 392.00],
    [220.00, 261.63, 329.63],
    [174.61, 220.00, 261.63],
    [196.00, 246.94, 293.66],
]
melody_notes = [523.25, 659.25, 783.99, 659.25, 440.00, 523.25, 659.25, 523.25, 349.23, 440.00, 523.25, 659.25, 587.33, 493.88, 392.00, 493.88]
for i in range(len(music)):
    t = i / RATE
    chord = chords[int(t // 4) % 4]
    pad = sum(math.sin(math.tau * freq * t) for freq in chord) / 3
    fade = min(1.0, t, DURATION - t)
    music[i] = 0.055 * pad * fade
for index in range(32):
    freq = melody_notes[index % len(melody_notes)]
    start_time = index * 0.5
    clip = tone(freq, 0.65, 5.5, 0.16)
    start = int(start_time * RATE)
    for i, value in enumerate(clip):
        if start + i < len(music):
            music[start + i] += value
    if index % 2 == 0:
        bass = tone(chords[int(start_time // 4) % 4][0] * 0.5, 0.5, 4.0, 0.10)
        for i, value in enumerate(bass):
            if start + i < len(music):
                music[start + i] += value
save("meadow", music)
print("Generated", len(list(OUT.glob("*.wav"))), "audio files in", OUT)
