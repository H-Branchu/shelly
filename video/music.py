"""Make the film's backing track: an original synth loop, written here note by note.

  python music.py 172        writes vo/music.wav, 172 seconds long

Nothing is sampled: kick, hat, bass and pad are all computed below.
"""
import sys, wave
import numpy as np

SR = 44100
BPM = 118
BEAT = 60 / BPM


def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(1, t / attack) * np.exp(-t / decay)


def kick():
    n = int(0.32 * SR)
    t = np.arange(n) / SR
    freq = 46 + 110 * np.exp(-t / 0.035)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.11)


def hat(rng, long=False):
    n = int((0.11 if long else 0.045) * SR)
    noise = rng.standard_normal(n)
    noise = np.diff(noise, prepend=0)  # crude high-pass
    return noise * env(n, 0.001, 0.03 if long else 0.012) * 0.5


def clap(rng):
    n = int(0.16 * SR)
    noise = rng.standard_normal(n)
    noise = np.convolve(noise, np.ones(4) / 4, mode="same") - np.convolve(noise, np.ones(40) / 40, mode="same")
    return noise * env(n, 0.002, 0.045)


def note(freq, dur, shape="saw", decay=0.25):
    n = int(dur * SR)
    t = np.arange(n) / SR
    if shape == "saw":
        w = sum(np.sin(2 * np.pi * freq * k * t) / k for k in range(1, 7))
    else:
        w = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t)
    return w * env(n, 0.004, decay)


def pad(freqs, dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    w = sum(np.sin(2 * np.pi * f * t + i) + 0.4 * np.sin(2 * np.pi * f * 1.005 * t) for i, f in enumerate(freqs))
    fade = np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / 0.5)
    return w * fade / len(freqs)


def put(track, sound, at):
    i = int(at * SR)
    if i >= len(track):
        return
    sound = sound[: len(track) - i]
    track[i : i + len(sound)] += sound


def main():
    total = float(sys.argv[1]) if len(sys.argv) > 1 else 172.0
    rng = np.random.default_rng(7)
    n = int(total * SR)
    drums, bass, pads, lead = (np.zeros(n) for _ in range(4))

    # A minor: Am, F, C, G, two bars each.
    hz = lambda semis: 55.0 * 2 ** (semis / 12)
    roots = [0, -4, 3, -2]  # A, F, C, G below/above A1
    chords = [[12, 15, 19], [8, 12, 15], [15, 19, 22], [10, 14, 17]]
    arp = [0, 7, 12, 7, 15, 12, 7, 12]

    bars = int(total / (4 * BEAT)) + 1
    for bar in range(bars):
        t0 = bar * 4 * BEAT
        c = (bar // 2) % 4
        # The first four bars are held back, and every sixteenth bar drops the kick for a breath.
        intro = bar < 4
        breath = bar % 16 == 15
        for beat in range(4):
            tb = t0 + beat * BEAT
            if not intro and not breath:
                put(drums, kick() * 0.9, tb)
            if beat in (1, 3) and not intro:
                put(drums, clap(rng) * 0.32, tb)
            put(drums, hat(rng, long=True) * (0.22 if not intro else 0.12), tb + BEAT / 2)
            for q in (0.25, 0.75):
                put(drums, hat(rng) * 0.1, tb + q * BEAT)
        for step in range(8):
            ts = t0 + step * BEAT / 2
            if not intro:
                put(bass, note(hz(roots[c]) * (2 if step % 4 == 3 else 1), BEAT / 2, "saw", 0.16) * 0.32, ts)
            put(lead, note(hz(chords[c][0] + arp[(step + bar) % 8]) * 2, BEAT / 2, "sine", 0.12) * 0.07, ts)
        put(pads, pad([hz(s) * 2 for s in chords[c]], 4 * BEAT + 0.4) * 0.11, t0)

    mix = drums + bass + pads + lead
    # Fade in and out, then keep it comfortably below full scale: the voice sits on top.
    t = np.arange(n) / SR
    mix *= np.minimum(1, t / 1.5) * np.minimum(1, (total - t) / 3.0)
    mix = np.tanh(mix * 1.1)
    mix = mix / np.max(np.abs(mix)) * 0.8
    with wave.open("vo/music.wav", "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes((mix * 32767).astype("<i2").tobytes())
    print("wrote vo/music.wav", round(total, 1), "s")


if __name__ == "__main__":
    main()
