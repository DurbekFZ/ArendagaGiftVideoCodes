"""Synthesize original (licence-free) music beds and sound effects.

Usage: python3 -m pipeline.audio
Writes public/audio/{bed_*.wav,whoosh.wav,impact.wav,pop.wav,riser.wav}.
"""
import pathlib
import wave

import numpy as np

SR = 44100
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "audio"
rng = np.random.default_rng(7)


def save(name, signal):
    signal = signal / max(1e-9, np.max(np.abs(signal))) * 0.89
    data = (signal * 32767).astype("<i2")
    if data.ndim == 1:
        data = np.stack([data, data], axis=1)
    with wave.open(str(OUT / name), "wb") as handle:
        handle.setnchannels(2)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        handle.writeframes(data.tobytes())


def t(seconds):
    return np.arange(int(SR * seconds)) / SR


def lowpass(signal, cutoff):
    # One-pole filter; cutoff may be an array for sweeps.
    alpha = 1 - np.exp(-2 * np.pi * np.broadcast_to(cutoff, signal.shape) / SR)
    out = np.empty_like(signal)
    acc = 0.0
    for i in range(len(signal)):
        acc += alpha[i] * (signal[i] - acc)
        out[i] = acc
    return out


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def place(track, clip, at, gain=1.0):
    start = int(at * SR)
    end = min(len(track), start + len(clip))
    if end > start:
        track[start:end] += clip[: end - start] * gain


def kick():
    x = t(0.32)
    freq = 46 + 110 * np.exp(-x * 34)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 11)


def hat(length=0.05):
    x = t(length)
    noise = rng.standard_normal(len(x))
    return (noise - lowpass(noise, 7000)) * np.exp(-x * 70)


def clap():
    x = t(0.2)
    noise = rng.standard_normal(len(x))
    body = (lowpass(noise, 3200) - lowpass(noise, 900)) * np.exp(-x * 24)
    return body


def pad(notes, seconds, bright=1400):
    x = t(seconds)
    out = np.zeros(len(x))
    for note in notes:
        for detune in (-0.07, 0.0, 0.07):
            phase = 2 * np.pi * hz(note + detune) * x
            out += np.sin(phase) + 0.35 * np.sin(2 * phase) + 0.18 * np.sin(3 * phase)
    env = np.minimum(1, x / 0.25) * np.minimum(1, (seconds - x) / 0.35)
    return lowpass(out, bright) * env


def pluck(note, seconds=0.35):
    x = t(seconds)
    phase = 2 * np.pi * hz(note) * x
    tone = np.sin(phase) + 0.5 * np.sin(2 * phase) * np.exp(-x * 9) + 0.25 * np.sin(3 * phase) * np.exp(-x * 16)
    return tone * np.exp(-x * 7)


def bass(note, seconds):
    x = t(seconds)
    phase = 2 * np.pi * hz(note) * x
    return (np.sin(phase) + 0.3 * np.sin(2 * phase)) * np.minimum(1, x / 0.01) * np.exp(-x * 2.2)


def bed(name, bpm, chords, seconds, energy, drums=True):
    beat = 60 / bpm
    track = np.zeros(int(SR * seconds))
    bar = beat * 4
    bars = int(np.ceil(seconds / bar))
    for index in range(bars):
        chord = chords[index % len(chords)]
        at = index * bar
        place(track, pad(chord, bar + 0.3), at, 0.085)
        root = chord[0] - 12
        for step in range(8):
            when = at + step * beat / 2
            if step % 2 == 0:
                if drums:
                    place(track, kick(), when, 0.9 if step % 4 == 0 else 0.75 * energy)
                place(track, bass(root, beat * 0.9), when, 0.34 if drums else 0.2)
            if drums:
                place(track, hat(), when, 0.12 if step % 2 else 0.06)
                if energy > 0.7:
                    place(track, hat(0.03), when + beat / 4, 0.05)
                if step in (2, 6):
                    place(track, clap(), when, 0.3 * energy)
            arp = chord[(step * 2 + index) % len(chord)] + 12
            place(track, pluck(arp), when, 0.16)
    fade = int(SR * 1.2)
    track[-fade:] *= np.linspace(1, 0, fade)
    track[: int(SR * 0.03)] *= np.linspace(0, 1, int(SR * 0.03))
    save(name, np.tanh(track * 1.6))


def whoosh():
    x = t(0.55)
    noise = rng.standard_normal(len(x))
    sweep = 500 + 6500 * np.sin(np.pi * x / 0.55) ** 2
    save("whoosh.wav", lowpass(noise, sweep) * np.sin(np.pi * x / 0.55) ** 2)


def impact():
    x = t(1.1)
    freq = 38 + 90 * np.exp(-x * 20)
    sub = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 4.5)
    noise = lowpass(rng.standard_normal(len(x)), 2600) * np.exp(-x * 9) * 0.5
    shimmer = sum(np.sin(2 * np.pi * hz(n) * x) for n in (84, 88, 91, 96)) * np.exp(-x * 3.5) * 0.06
    save("impact.wav", sub + noise + shimmer)


def pop():
    x = t(0.16)
    freq = 520 + 700 * np.exp(-x * 40)
    save("pop.wav", np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 30))


def riser():
    x = t(1.4)
    noise = rng.standard_normal(len(x))
    sweep = 300 + 9000 * (x / 1.4) ** 2.2
    tone = np.sin(2 * np.pi * np.cumsum(180 + 700 * (x / 1.4) ** 2) / SR) * 0.25
    save("riser.wav", (lowpass(noise, sweep) + tone) * (x / 1.4) ** 1.6)


def bubble():
    """A short run of rising water bubbles (for potion and liquid scenes)."""
    track = np.zeros(int(SR * 0.9))
    for i, at in enumerate((0.0, 0.11, 0.19, 0.33, 0.42, 0.58, 0.7)):
        x = t(0.09)
        start = 380 + 140 * i + rng.uniform(-40, 40)
        freq = start * (1 + 1.8 * x / 0.09)
        blip = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.sin(np.pi * x / 0.09) ** 2
        place(track, blip, at, 0.6 + 0.4 * rng.uniform())
    save("bubble.wav", track)


def flaps():
    """Split-flap board clatter: a dense run of plastic flap clicks that slows and stops (about 1.1 s)."""
    track = np.zeros(int(SR * 1.25))
    at, gap = 0.0, 0.018
    while at < 1.05:
        x = t(0.025)
        noise = rng.standard_normal(len(x))
        click = (noise - lowpass(noise, 1800)) * np.exp(-x * 260)
        knock = np.sin(2 * np.pi * (900 + rng.uniform(-150, 150)) * x) * np.exp(-x * 320) * 0.6
        place(track, click + knock, at, 0.55 + 0.45 * rng.uniform())
        at += gap * (1 + rng.uniform(-0.3, 0.3))
        gap *= 1.035
    x = t(0.06)  # the last flap lands a little harder
    place(track, (rng.standard_normal(len(x)) * 0.6 + np.sin(2 * np.pi * 420 * x)) * np.exp(-x * 120), at, 1.2)
    save("flaps.wav", track)


def chime():
    """Two small bells struck together, inharmonic partials (for bells and reveals)."""
    x = t(2.2)
    out = np.zeros(len(x))
    for base, delay, gain in ((hz(88), 0.0, 1.0), (hz(93), 0.045, 0.8)):
        shifted = np.clip(x - delay, 0, None)
        for ratio, amp, decay in ((1.0, 1.0, 2.2), (2.76, 0.45, 4.0), (5.4, 0.22, 7.0), (8.9, 0.1, 11.0)):
            out += gain * amp * np.sin(2 * np.pi * base * ratio * shifted) * np.exp(-shifted * decay) * (x >= delay)
    save("chime.wav", out * np.minimum(1, x / 0.002))


def glass():
    """A light tap on a glass card: a high, short, slightly detuned ping (softer than pop)."""
    x = t(0.5)
    out = sum(a * np.sin(2 * np.pi * f * x) * np.exp(-x * d)
              for f, a, d in ((hz(96), 1.0, 9.0), (hz(96) * 2.31, 0.35, 16.0), (hz(103), 0.25, 12.0)))
    save("glass.wav", out * np.minimum(1, x / 0.001))


def sparkle():
    """A rising glissando of tiny bell blips ending on a held shimmer (for a rare-find reveal)."""
    track = np.zeros(int(SR * 1.6))
    notes = [84, 88, 91, 96, 100, 103]
    for i, note in enumerate(notes):
        x = t(0.9 if i == len(notes) - 1 else 0.35)
        blip = (np.sin(2 * np.pi * hz(note) * x) + 0.3 * np.sin(2 * np.pi * hz(note) * 2.76 * x) * np.exp(-x * 20))
        place(track, blip * np.exp(-x * (4 if i == len(notes) - 1 else 12)), i * 0.055, 0.5 + 0.1 * i)
    save("sparkle.wav", track)


def printer():
    """A thermal receipt printer feeding one line: a buzzing stepper burst with a soft paper rustle (about 0.45 s)."""
    x = t(0.45)
    env = np.sin(np.pi * np.clip(x / 0.42, 0, 1)) ** 0.6 * (x < 0.42)
    steps = np.sign(np.sin(2 * np.pi * 410 * x)) * 0.25 + np.sin(2 * np.pi * 820 * x) * 0.2
    flutter = 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 31 * x))
    noise = rng.standard_normal(len(x))
    rustle = (noise - lowpass(noise, 2500)) * 0.35
    save("printer.wav", lowpass((steps * flutter + rustle) * env, 5200))


def tear():
    """Paper torn off a receipt edge: a quick rip of crackling noise that rises and stops (about 0.4 s)."""
    track = np.zeros(int(SR * 0.45))
    at = 0.0
    while at < 0.32:
        x = t(0.012)
        noise = rng.standard_normal(len(x))
        place(track, (noise - lowpass(noise, 1400)) * np.exp(-x * 300), at, 0.4 + 0.6 * (at / 0.32))
        at += 0.004 + rng.uniform(0, 0.006)
    save("tear.wav", track)


def till():
    """A small counter bell struck once: bright, round, with a warm low partial (for a total being rung up)."""
    x = t(1.8)
    base = hz(83)
    out = sum(a * np.sin(2 * np.pi * base * r * x) * np.exp(-x * d)
              for r, a, d in ((0.5, 0.35, 2.0), (1.0, 1.0, 2.6), (2.42, 0.4, 5.5), (3.9, 0.18, 9.0)))
    save("till.wav", out * np.minimum(1, x / 0.0015))


def ticks():
    """A counter running down: soft wooden ticks that start fast and slow to a stop (about 2.6 s)."""
    track = np.zeros(int(SR * 2.7))
    at, gap = 0.0, 0.028
    while at < 2.45:
        x = t(0.03)
        body = np.sin(2 * np.pi * 1750 * x) * 0.6 + np.sin(2 * np.pi * 2900 * x) * 0.25
        place(track, (body + rng.standard_normal(len(x)) * 0.25) * np.exp(-x * 260), at, 0.45 + 0.4 * (at / 2.45))
        at += gap
        gap *= 1.075
    save("ticks.wav", track)


def bowl():
    """A struck singing bowl: a warm low tone with slowly beating partials (for a rare reveal, about 3 s)."""
    x = t(3.2)
    base = hz(55)
    out = sum(a * np.sin(2 * np.pi * base * r * x + 0.4 * np.sin(2 * np.pi * beat * x)) * np.exp(-x * d)
              for r, a, d, beat in ((1.0, 1.0, 1.1, 1.3), (2.71, 0.55, 1.8, 2.1), (5.15, 0.25, 3.2, 3.4), (8.2, 0.1, 5.0, 0.7)))
    strike = rng.standard_normal(len(x)) * np.exp(-x * 90) * 0.15
    save("bowl.wav", (out + strike) * np.minimum(1, x / 0.002))


def rain():
    """Steady cold rain on a window: soft broadband hiss with scattered droplet ticks (about 3.6 s)."""
    x = t(3.6)
    hiss = lowpass(rng.standard_normal(len(x)), 3800) * 0.35
    track = hiss * np.minimum(1, x / 0.08)
    for at in rng.uniform(0, 3.5, 160):
        d = t(0.02)
        place(track, np.sin(2 * np.pi * rng.uniform(2500, 5200) * d) * np.exp(-d * 300), at, rng.uniform(0.08, 0.3))
    save("rain.wav", track)


def cork():
    """A cork popping out of a bottle: a hollow low thump with a quick upward squeak and a fizz tail (about 1.2 s)."""
    x = t(1.2)
    freq = 240 + 520 * np.exp(-x * 60)
    thump = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 28)
    snap = rng.standard_normal(len(x)) * np.exp(-x * 220) * 0.6
    fizz = lowpass(rng.standard_normal(len(x)), 9000) * np.exp(-((x - 0.25) ** 2) / 0.08) * 0.22
    fizz -= lowpass(fizz, 2500)
    save("cork.wav", thump + snap + fizz)


def splash():
    """Something dropped into a pool: a filtered noise splash with a few bubbling after-drops (about 1.3 s)."""
    x = t(1.3)
    noise = rng.standard_normal(len(x))
    body = lowpass(noise, 1200 + 5000 * np.exp(-x * 6)) * (np.minimum(1, x / 0.012) * np.exp(-x * 4.2))
    track = body
    for i, at in enumerate((0.32, 0.45, 0.61, 0.8)):
        d = t(0.08)
        f = 600 + 900 * d / 0.08 + i * 140
        place(track, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * d / 0.08), at, 0.18)
    save("splash.wav", track)


def scribble():
    """A felt pen writing one short word: papery strokes of filtered noise, each a quick swell (about 0.7 s)."""
    x = t(0.7)
    noise = rng.standard_normal(len(x))
    paper = lowpass(noise, 5200) - lowpass(noise, 900)
    strokes = np.zeros(len(x))
    at = 0.0
    while at < 0.62:
        length = rng.uniform(0.05, 0.11)
        seg = (x >= at) & (x < at + length)
        strokes[seg] = np.sin(np.pi * (x[seg] - at) / length) * rng.uniform(0.6, 1.0)
        at += length + rng.uniform(0.0, 0.025)
    save("scribble.wav", paper * strokes)


def checkmark():
    """A pen ticking a box: a short down-stroke and a longer up-stroke on paper (about 0.3 s)."""
    x = t(0.32)
    noise = rng.standard_normal(len(x))
    paper = lowpass(noise, 6500) - lowpass(noise, 1400)
    env = np.exp(-((x - 0.05) ** 2) / 0.0006) * 0.7 + np.exp(-((x - 0.17) ** 2) / 0.0035)
    save("checkmark.wav", paper * env)


def jingle():
    """Sleigh bells shaken twice: clusters of tiny inharmonic bell pings with a short shimmer (about 1.4 s)."""
    track = np.zeros(int(SR * 1.4))
    for shake, gain in ((0.0, 1.0), (0.42, 0.8)):
        for _ in range(26):
            d = t(0.5)
            f = rng.uniform(3800, 8200)
            ping = (np.sin(2 * np.pi * f * d) + 0.4 * np.sin(2 * np.pi * f * 1.52 * d)) * np.exp(-d * rng.uniform(12, 30))
            place(track, ping, shake + rng.uniform(0, 0.12), gain * rng.uniform(0.2, 0.6))
    save("jingle.wav", track)


def keys():
    """Typing into a search field: thirteen soft plastic key taps at a human, uneven pace (about 1.1 s)."""
    track = np.zeros(int(SR * 1.15))
    at = 0.0
    for _ in range(13):
        d = t(0.05)
        noise = rng.standard_normal(len(d))
        click = (lowpass(noise, 4200) - lowpass(noise, 700)) * np.exp(-d * 120)
        thock = np.sin(2 * np.pi * rng.uniform(260, 340) * d) * np.exp(-d * 90) * 0.5
        place(track, click + thock, at, rng.uniform(0.5, 0.9))
        at += rng.uniform(0.06, 0.1)
    save("keys.wav", track)


def coin():
    """A gold coin set down on glass: a bright ring with two beating partials and a soft low tap (about 1.2 s)."""
    x = t(1.2)
    ring = sum(gain * np.sin(2 * np.pi * f * x) * np.exp(-x * decay)
               for f, gain, decay in ((2093, 0.5, 4.5), (2113, 0.4, 4.8), (3520, 0.25, 7), (5270, 0.12, 11)))
    tap = np.sin(2 * np.pi * 180 * x) * np.exp(-x * 40) * 0.5
    save("coin.wav", (ring + tap) * np.minimum(1, x / 0.001))


def pageturn():
    """A glossy magazine page turned by hand: a soft airy swish that swells and settles, with a muted paper flap (about 0.6 s)."""
    x = t(0.62)
    noise = rng.standard_normal(len(x))
    swell = np.sin(np.pi * np.clip(x / 0.5, 0, 1)) ** 1.5
    sweep = 900 + 2600 * np.sin(np.pi * np.clip(x / 0.5, 0, 1))
    air = lowpass(noise, sweep) - lowpass(noise, 300)
    flap = np.zeros(len(x))
    d = t(0.09)
    place(flap, lowpass(rng.standard_normal(len(d)), 1800) * np.exp(-d * 45), 0.42, 1.0)
    save("pageturn.wav", air * swell * 0.8 + flap * 0.5)


def hatch():
    """A heavy bunker hatch unlatching: a deep muffled clunk, then a soft sigh of air that fades (about 1.4 s)."""
    x = t(1.4)
    freq = 52 + 40 * np.exp(-x * 18)
    clunk = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 7)
    knock = lowpass(rng.standard_normal(len(x)), 700) * np.exp(-x * 30) * 0.6
    metal = sum(g * np.sin(2 * np.pi * f * x) for f, g in ((231, 0.12), (377, 0.07), (512, 0.04))) * np.exp(-x * 9)
    noise = rng.standard_normal(len(x))
    sigh = (lowpass(noise, 2200) - lowpass(noise, 500)) * np.clip((x - 0.12) / 0.15, 0, 1) * np.exp(-np.clip(x - 0.27, 0, None) * 2.6)
    save("hatch.wav", (clunk + knock + metal + sigh * 0.35) * np.minimum(1, x / 0.002))


def stamp():
    """A rubber stamp pressed onto a metal tag: a short padded thud with a little body (about 0.25 s)."""
    x = t(0.25)
    freq = 90 + 60 * np.exp(-x * 40)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 22)
    pad_ = lowpass(rng.standard_normal(len(x)), 900) * np.exp(-x * 45) * 0.5
    save("stamp.wav", (body + pad_) * np.minimum(1, x / 0.002))

def bite():
    """A bite into a frozen ice-cream bar: a short, muffled crisp crunch with a soft low body (about 0.22 s)."""
    x = t(0.22)
    noise = rng.standard_normal(len(x))
    grit = (lowpass(noise, 3800) - lowpass(noise, 900)) * (0.6 + 0.4 * (rng.random(len(x)) > 0.55))
    env = np.minimum(1, x / 0.004) * np.exp(-x * 24)
    body = np.sin(2 * np.pi * np.cumsum(140 + 60 * np.exp(-x * 50)) / SR) * np.exp(-x * 30) * 0.35
    save("bite.wav", grit * env * 0.7 + body)


def frost():
    """Frost spreading over glass: an airy, high, filtered-noise swell that settles (no bells, about 1.2 s)."""
    x = t(1.2)
    noise = rng.standard_normal(len(x))
    sweep = 2500 + 4500 * np.clip(x / 0.6, 0, 1)
    air = lowpass(noise, sweep) - lowpass(noise, 1800)
    env = np.sin(np.pi * np.clip(x / 1.2, 0, 1)) ** 2
    save("frost.wav", air * env * 0.6)


def foil():
    """A foil snack packet torn open: a soft crinkle that builds and bursts into a muffled puff of air (about 0.6 s)."""
    track = np.zeros(int(SR * 0.65))
    at = 0.0
    while at < 0.34:
        x = t(0.02)
        noise = rng.standard_normal(len(x))
        crinkle = lowpass(noise, 5200) - lowpass(noise, 2200)
        place(track, crinkle * np.exp(-x * 220), at, 0.25 + 0.75 * (at / 0.34) ** 2)
        at += 0.008 + rng.uniform(0, 0.018)
    x = t(0.32)
    noise = rng.standard_normal(len(x))
    puff = lowpass(noise, 700 + 900 * np.exp(-x * 9)) * np.minimum(1, x / 0.01) * np.exp(-x * 9)
    place(track, puff, 0.32, 0.9)
    save("foil.wav", lowpass(track, 6500))


def thunk():
    """Something soft dropping into a vending-machine tray: a padded low thud with a short plastic knock (about 0.3 s)."""
    x = t(0.3)
    body = np.sin(2 * np.pi * np.cumsum(70 + 90 * np.exp(-x * 40)) / SR) * np.exp(-x * 16)
    noise = rng.standard_normal(len(x))
    knock = (lowpass(noise, 1600) - lowpass(noise, 500)) * np.exp(-x * 60) * 0.4
    save("thunk.wav", (body + knock) * np.minimum(1, x / 0.003))


def ignite():
    """A burner catching fire: a soft rounded whoomp of air with a brief warm crackle that fades (about 1.3 s)."""
    x = t(1.3)
    noise = rng.standard_normal(len(x))
    swell = np.minimum(1, x / 0.06) * np.exp(-x * 3.2)
    whoomp = lowpass(noise, 260 + 900 * np.exp(-x * 6)) * swell
    body = np.sin(2 * np.pi * np.cumsum(55 + 45 * np.exp(-x * 9)) / SR) * np.minimum(1, x / 0.03) * np.exp(-x * 5) * 0.5
    crackle = np.zeros(len(x))
    for _ in range(18):
        at = int(SR * rng.uniform(0.08, 0.9))
        n = int(SR * 0.006)
        if at + n < len(x):
            crackle[at:at + n] += rng.standard_normal(n) * np.exp(-np.arange(n) / (SR * 0.0015)) * rng.uniform(0.1, 0.3)
    crackle = lowpass(crackle, 3200) * np.exp(-x * 2.5)
    save("ignite.wav", whoomp * 0.9 + body + crackle)


def snowthud():
    """Something light landing in deep snow: a muffled low thump with a soft, short crunch of packed snow (about 0.4 s)."""
    x = t(0.4)
    body = np.sin(2 * np.pi * np.cumsum(62 + 70 * np.exp(-x * 30)) / SR) * np.exp(-x * 14)
    noise = rng.standard_normal(len(x))
    crunch = (lowpass(noise, 2400) - lowpass(noise, 600)) * (0.5 + 0.5 * (rng.random(len(x)) > 0.6))
    crunch *= np.minimum(1, x / 0.006) * np.exp(-x * 26) * 0.45
    save("snowthud.wav", lowpass((body + crunch) * np.minimum(1, x / 0.004), 3000))


def snap():
    """A hard sugar stick snapping in two: a dry, muffled crack with a small brittle scatter after it (about 0.35 s)."""
    track = np.zeros(int(SR * 0.35))
    x = t(0.05)
    noise = rng.standard_normal(len(x))
    crack = (lowpass(noise, 3200) - lowpass(noise, 700)) * np.exp(-x * 90)
    place(track, crack, 0.0, 1.0)
    for at in (0.07, 0.12, 0.19):
        y = t(0.02)
        bit = lowpass(rng.standard_normal(len(y)), 2600) * np.exp(-y * 200)
        place(track, bit, at + rng.uniform(0, 0.02), 0.25)
    save("snap.wav", lowpass(track, 3600))


def swipe():
    """A flat colour panel sliding across the frame: a short, soft swish of air falling in pitch, no click (about 0.4 s)."""
    x = t(0.42)
    noise = rng.standard_normal(len(x))
    shape = np.sin(np.pi * np.clip(x / 0.4, 0, 1)) ** 2
    sweep = 3200 * np.exp(-x * 4) + 500
    air = lowpass(noise, sweep) - lowpass(noise, 260)
    save("swipe.wav", lowpass(air * shape, 3800))


def fingersnap():
    """A hypnotist's finger snap, kept soft: a short dry click with a little body and a small room tail (about 0.5 s)."""
    track = np.zeros(int(SR * 0.5))
    x = t(0.03)
    noise = rng.standard_normal(len(x))
    click = (lowpass(noise, 4200) - lowpass(noise, 1100)) * np.exp(-x * 160)
    body = np.sin(2 * np.pi * 1350 * x) * np.exp(-x * 120) * 0.35
    place(track, click + body, 0.0, 1.0)
    y = t(0.45)
    tail = lowpass(rng.standard_normal(len(y)), 2200) * np.exp(-y * 14) * 0.05
    place(track, tail, 0.01, 1.0)
    save("fingersnap.wav", lowpass(track, 5200))


def blow():
    """Someone blowing out candles: one soft, breathy gust of air that swells and falls away, no hiss peak (about 1.1 s)."""
    x = t(1.1)
    noise = rng.standard_normal(len(x))
    shape = np.minimum(1, x / 0.12) ** 2 * np.exp(-np.maximum(0, x - 0.25) * 4.5)
    breath = lowpass(noise, 1400 + 600 * np.exp(-x * 3)) - lowpass(noise, 180)
    flutter = 1 + 0.25 * np.sin(2 * np.pi * 11 * x)
    save("blow.wav", lowpass(breath * shape * flutter, 2600))


def kindle():
    """Three candle wicks catching one after another: soft rounded puffs of warm air with a faint crackle (about 1.2 s)."""
    track = np.zeros(int(SR * 1.2))
    for i, at in enumerate((0.0, 0.16, 0.3)):
        x = t(0.5)
        noise = rng.standard_normal(len(x))
        puff = lowpass(noise, 500 + 700 * np.exp(-x * 9)) * np.minimum(1, x / 0.025) * np.exp(-x * 9)
        place(track, puff, at, 0.8 - i * 0.15)
    x = t(1.2)
    crackle = np.zeros(len(x))
    for _ in range(10):
        at = int(SR * rng.uniform(0.05, 0.8))
        n = int(SR * 0.005)
        crackle[at:at + n] += rng.standard_normal(n) * np.exp(-np.arange(n) / (SR * 0.0012)) * rng.uniform(0.05, 0.15)
    track += lowpass(crackle, 2600) * np.exp(-x * 2.5)
    save("kindle.wav", lowpass(track, 3000))


def splat():
    """A blob of wet paint thrown onto a wall: a soft, muffled low slap with a short wet spatter, no click (about 0.45 s)."""
    track = np.zeros(int(SR * 0.45))
    x = t(0.3)
    body = np.sin(2 * np.pi * np.cumsum(95 + 80 * np.exp(-x * 35)) / SR) * np.exp(-x * 18) * 0.7
    noise = rng.standard_normal(len(x))
    slap = (lowpass(noise, 1500) - lowpass(noise, 300)) * np.minimum(1, x / 0.006) * np.exp(-x * 30)
    place(track, body + slap, 0.0, 1.0)
    for _ in range(6):
        y = t(0.03)
        drop = lowpass(rng.standard_normal(len(y)), 1800) * np.exp(-y * 140)
        place(track, drop, rng.uniform(0.05, 0.3), rng.uniform(0.08, 0.2))
    save("splat.wav", lowpass(track, 2400))


def cardflip():
    """A stiff paper price tag flicked over on its string: a short airy swish and a soft papery tick (about 0.35 s)."""
    track = np.zeros(int(SR * 0.35))
    x = t(0.22)
    noise = rng.standard_normal(len(x))
    swell = np.sin(np.pi * np.clip(x / 0.2, 0, 1)) ** 2
    air = (lowpass(noise, 600 + 2200 * swell) - lowpass(noise, 350)) * swell
    place(track, air, 0.0, 0.7)
    y = t(0.05)
    tick = (lowpass(rng.standard_normal(len(y)), 2600) - lowpass(rng.standard_normal(len(y)), 500)) * np.exp(-y * 90)
    place(track, tick, 0.19, 0.5)
    save("cardflip.wav", lowpass(track, 3200))


def springbox():
    """A jack-in-the-box lid springing open: a soft padded lid knock, then a low, muted spring wobble (about 0.7 s)."""
    track = np.zeros(int(SR * 0.7))
    y = t(0.12)
    noise = rng.standard_normal(len(y))
    knock = (lowpass(noise, 1400) - lowpass(noise, 300)) * np.exp(-y * 55)
    body = np.sin(2 * np.pi * np.cumsum(110 + 60 * np.exp(-y * 50)) / SR) * np.exp(-y * 30)
    place(track, knock * 0.5 + body, 0.0, 0.8)
    x = t(0.6)
    wobble = 210 + 70 * np.exp(-x * 5) * np.sin(2 * np.pi * 9 * x)
    spring = np.sin(2 * np.pi * np.cumsum(wobble) / SR) * np.exp(-x * 6.5) * np.minimum(1, x / 0.01)
    place(track, lowpass(spring, 1500), 0.05, 0.45)
    save("springbox.wav", lowpass(track, 2400))


def inkstamp():
    """A rubber stamp pressed onto thick paper: a soft, padded low thump with a dry papery crush, no ring (about 0.3 s)."""
    x = t(0.3)
    freq = 70 + 50 * np.exp(-x * 35)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 26)
    noise = rng.standard_normal(len(x))
    crush = (lowpass(noise, 3200) - lowpass(noise, 600)) * np.exp(-x * 38) * 0.35
    save("inkstamp.wav", lowpass((body + crush) * np.minimum(1, x / 0.004), 4000))


def feltdrop():
    """Something soft set down on a felt-covered shelf: a round, muffled low thud with a hush of cloth, no ring (about 0.35 s)."""
    x = t(0.35)
    freq = 62 + 38 * np.exp(-x * 30)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 18)
    noise = rng.standard_normal(len(x))
    cloth = (lowpass(noise, 1600) - lowpass(noise, 300)) * np.exp(-x * 30) * 0.28
    save("feltdrop.wav", lowpass((body + cloth) * np.minimum(1, x / 0.006), 2400))


def syrup():
    """A thick curtain of syrup sliding down: a soft low swell of air with two round, slow, muffled glugs, no ring (about 0.7 s)."""
    x = t(0.7)
    noise = rng.standard_normal(len(x))
    swell = np.sin(np.pi * np.minimum(1, x / 0.7)) ** 2
    air = lowpass(noise, 300 + 500 * swell) * swell * 0.45
    track = air
    for at, f0 in ((0.12, 150), (0.34, 120)):
        y = np.maximum(0, x - at)
        freq = f0 + 90 * (1 - np.exp(-y * 18))
        glug = np.sin(2 * np.pi * np.cumsum(freq) / SR) * (x >= at) * np.minimum(1, y / 0.015) * np.exp(-y * 16) * 0.5
        track = track + glug
    save("syrup.wav", lowpass(track * np.minimum(1, x / 0.01), 1800))


def draft():
    """A pencil drawn along a ruler on drafting paper: a short, soft, papery hiss that swells and fades, no ring (about 0.45 s)."""
    x = t(0.45)
    noise = rng.standard_normal(len(x))
    swell = np.sin(np.pi * np.minimum(1, x / 0.45)) ** 1.5
    grain = (lowpass(noise, 3200) - lowpass(noise, 900)) * swell * 0.38
    body = lowpass(noise, 420) * swell * 0.22
    save("draft.wav", lowpass((grain + body) * np.minimum(1, x / 0.02), 3600))


def silk():
    """A length of embroidered cloth unrolled on a table: a soft, airy fabric swish with a gentle flutter, no click (about 0.6 s)."""
    x = t(0.6)
    noise = rng.standard_normal(len(x))
    swell = np.sin(np.pi * np.minimum(1, x / 0.6)) ** 2
    weave = 1 + 0.3 * np.sin(2 * np.pi * (18 + 10 * x) * x)
    air = (lowpass(noise, 2400) - lowpass(noise, 350)) * swell * weave * 0.5
    save("silk.wav", lowpass(air * np.minimum(1, x / 0.02), 2800))


def hover():
    """A hoverboard field charging: a soft low hum that swells and glides up a little, with a breath of air, no ring (about 0.9 s)."""
    x = t(0.9)
    swell = np.sin(np.pi * np.minimum(1, x / 0.9)) ** 2
    freq = 92 + 26 * (x / 0.9) ** 1.5
    phase = 2 * np.pi * np.cumsum(freq) / SR
    hum = (np.sin(phase) + 0.35 * np.sin(2 * phase) + 0.12 * np.sin(3 * phase)) * swell * 0.5
    noise = rng.standard_normal(len(x))
    air = (lowpass(noise, 1500) - lowpass(noise, 400)) * swell * 0.12
    save("hover.wav", lowpass((hum + air) * np.minimum(1, x / 0.03), 1800))


def poof():
    """A magician's puff of smoke: a short, rounded breath of low air that blooms and thins out, no click or ring (about 0.8 s)."""
    x = t(0.8)
    noise = rng.standard_normal(len(x))
    shape = np.minimum(1, x / 0.045) ** 1.5 * np.exp(-x * 5.5)
    body = lowpass(noise, 700 + 900 * np.exp(-x * 6)) - lowpass(noise, 90)
    thump = np.sin(2 * np.pi * np.cumsum(70 + 40 * np.exp(-x * 20)) / SR) * np.exp(-x * 14) * 0.35
    save("poof.wav", lowpass(body * shape + thump, 1500))


def lift():
    """A glass cake dome lifted off its stand: a soft muffled suction release, then a gentle rising breath of air, no ring (about 0.7 s)."""
    x = t(0.7)
    noise = rng.standard_normal(len(x))
    release = np.sin(2 * np.pi * np.cumsum(110 + 60 * np.exp(-x * 25)) / SR) * np.exp(-x * 22) * 0.3
    swell = np.minimum(1, x / 0.12) ** 1.4 * np.exp(-np.maximum(0, x - 0.15) * 6)
    air = (lowpass(noise, 900 + 1400 * np.minimum(1, x / 0.5)) - lowpass(noise, 160)) * swell * 0.55
    save("lift.wav", lowpass((air + release) * np.minimum(1, x / 0.004), 2600))


def icecrack():
    """An ice block giving way: a muffled low creak, a dull crack and a soft hush of crumbling ice, no ring (about 0.9 s)."""
    track = np.zeros(int(SR * 0.9))
    x = t(0.22)
    noise = rng.standard_normal(len(x))
    creak = (lowpass(noise, 900) - lowpass(noise, 250)) * np.sin(np.pi * np.clip(x / 0.22, 0, 1)) * 0.35
    place(track, creak, 0.0, 1.0)
    y = t(0.12)
    crack = (lowpass(rng.standard_normal(len(y)), 2200) - lowpass(rng.standard_normal(len(y)), 400)) * np.exp(-y * 45)
    thud = np.sin(2 * np.pi * np.cumsum(85 + 50 * np.exp(-y * 40)) / SR) * np.exp(-y * 28) * 0.5
    place(track, (crack + thud) * np.minimum(1, y / 0.002), 0.2, 0.9)
    z = t(0.6)
    hush = (lowpass(rng.standard_normal(len(z)), 1800) - lowpass(rng.standard_normal(len(z)), 500)) * np.exp(-z * 6) * 0.25
    place(track, hush, 0.26, 1.0)
    save("icecrack.wav", lowpass(track, 2600))


def nibble():
    """A soft bite into a scoop of soft ice cream: a muffled, wet little "nom" with no crunch (about 0.25 s)."""
    x = t(0.25)
    noise = lowpass(rng.standard_normal(len(x)), 1400) - lowpass(rng.standard_normal(len(x)), 250) * 0.3
    env = np.minimum(1, x / 0.012) * np.exp(-x * 18)
    body = np.sin(2 * np.pi * np.cumsum(210 - 90 * np.minimum(1, x / 0.08)) / SR) * np.exp(-x * 22) * 0.45
    save("nibble.wav", lowpass(noise * env * 0.5 + body * np.minimum(1, x / 0.006), 2200) * 0.8)


def surf():
    """A small sea wave rolling in and washing out: a soft swell of low filtered surf that rises, breaks gently and
    hisses away over sand, no tone, ring or click (about 1.4 s)."""
    x = t(1.4)
    rise = np.minimum(1, x / 0.45) ** 2
    env = rise * np.exp(-np.maximum(0, x - 0.45) * 3.2)
    low = lowpass(rng.standard_normal(len(x)), 520) * env * 0.9
    hiss = (lowpass(rng.standard_normal(len(x)), 2600) - lowpass(rng.standard_normal(len(x)), 700)) * env * 0.35
    track = lowpass(low + hiss, 2400) * np.minimum(1, (1.4 - x) / 0.2)
    save("surf.wav", track * 0.8)


def twirl():
    """A pendant spun like a tossed coin: a soft flutter of air that slows down and settles, no tone, ring or
    metal clink (about 1.1 s)."""
    x = t(1.1)
    rate = 16 * np.exp(-x * 1.4) + 3
    flutter = 0.55 + 0.45 * np.sin(2 * np.pi * np.cumsum(rate) / SR) ** 2
    env = np.minimum(1, x / 0.08) * np.exp(-x * 2.6)
    air = lowpass(rng.standard_normal(len(x)), 1900) - lowpass(rng.standard_normal(len(x)), 300)
    track = lowpass(air * flutter * env, 2600) * np.minimum(1, (1.1 - x) / 0.15)
    save("twirl.wav", track * 0.8)


def sway():
    """A ribbon of festive bells swung once on its bow: a soft velvet swish of air that swells, dips and swells
    again more gently (the swing out and back), no tone, ring or jingle (about 1.0 s)."""
    x = t(1.0)
    env = (np.sin(np.pi * np.clip(x / 0.42, 0, 1)) ** 2 + 0.55 * np.sin(np.pi * np.clip((x - 0.42) / 0.5, 0, 1)) ** 2)
    air = lowpass(rng.standard_normal(len(x)), 1500) - lowpass(rng.standard_normal(len(x)), 260)
    body = lowpass(rng.standard_normal(len(x)), 240) * 0.5
    track = lowpass((air + body) * env, 2100) * np.minimum(1, x / 0.03) * np.minimum(1, (1.0 - x) / 0.12)
    save("sway.wav", track * 0.8)


def magnet():
    """A fridge magnet card pressed onto a door: a soft, padded low tock with a tiny papery settle, no click or ring (about 0.3 s)."""
    x = t(0.3)
    noise = rng.standard_normal(len(x))
    freq = 118 + 60 * np.exp(-x * 40)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-x * 30) * 0.7
    tap = lowpass(noise, 1100) * np.exp(-x * 70) * 0.35
    settle = lowpass(noise, 2200) * np.exp(-np.maximum(0, x - 0.06) * 45) * (x > 0.06) * 0.08
    save("magnet.wav", lowpass((body + tap + settle) * np.minimum(1, x / 0.004), 1600))


def steam():
    """Warm steam curling up from a mug: a slow, soft, breathy rise of air that thins out, no hiss peak and no tone (about 1.3 s)."""
    x = t(1.3)
    noise = rng.standard_normal(len(x))
    shape = np.minimum(1, x / 0.35) ** 2 * np.exp(-np.maximum(0, x - 0.45) * 3.2)
    air = lowpass(noise, 700 + 900 * np.minimum(1, x / 0.8)) - lowpass(noise, 220)
    drift = 1 + 0.18 * np.sin(2 * np.pi * 3.5 * x)
    save("steam.wav", lowpass(air * shape * drift * 0.8, 2200))


def globe():
    """A snow globe being shaken: two soft, muffled sloshes of water back and forth, then a faint settling hush; no tone,
    no click and no ring (about 1.4 s)."""
    x = t(1.4)
    noise = rng.standard_normal(len(x))
    body = lowpass(noise, 520) - lowpass(noise, 90)
    env = np.zeros(len(x))
    for at, gain, width in ((0.05, 1.0, 0.22), (0.38, 0.75, 0.24), (0.72, 0.35, 0.5)):
        k = np.clip((x - at) / width, 0, None)
        env += gain * (k ** 1.5) * np.exp(-k * 2.6)
    wobble = 1 + 0.12 * np.sin(2 * np.pi * 7 * x)
    save("globe.wav", lowpass(body * env * wobble, 1400))


def send():
    """A chat message sent: a short, soft breath of air gliding upward, no tone, click or ring (about 0.35 s)."""
    x = t(0.35)
    noise = rng.standard_normal(len(x))
    env = np.minimum(1, x / 0.06) ** 1.6 * np.exp(-np.maximum(0, x - 0.06) * 11)
    cutoff = 600 + 1600 * np.minimum(1, x / 0.25)
    air = lowpass(noise, float(np.mean(cutoff))) - lowpass(noise, 250)
    sweep = lowpass(noise, 2400) - lowpass(noise, 1200)
    track = (air * 0.7 + sweep * 0.3 * np.minimum(1, x / 0.2)) * env
    save("send.wav", lowpass(track, 2600) * 0.8)


def neonhum():
    """A neon sign switching on: a soft, low electric hum that swells in and settles, no click, buzz or ring (about 0.6 s)."""
    x = t(0.6)
    swell = np.minimum(1, x / 0.08) ** 1.5 * np.exp(-np.maximum(0, x - 0.12) * 5.5)
    phase = 2 * np.pi * 100 * x
    hum = (np.sin(phase) + 0.3 * np.sin(2 * phase) + 0.08 * np.sin(3 * phase)) * swell * 0.45
    noise = rng.standard_normal(len(x))
    air = (lowpass(noise, 1200) - lowpass(noise, 300)) * swell * 0.06
    save("neonhum.wav", lowpass(hum + air, 1100) * 0.8)


def slipstream():
    """A board gliding past: a soft, short rush of air that sweeps from dark to a little brighter and dies away,
    no tone, ring or click (about 0.55 s)."""
    x = t(0.55)
    noise = rng.standard_normal(len(x))
    swell = np.sin(np.pi * np.minimum(1, x / 0.55)) ** 2.2
    low = lowpass(noise, 500)
    mid = lowpass(noise, 1900) - lowpass(noise, 600)
    sweep = np.minimum(1, x / 0.3)
    air = (low * (1 - sweep) * 0.3 + mid * sweep * 0.32) * swell
    save("slipstream.wav", lowpass(air * np.minimum(1, x / 0.02), 2400))


def chalkline():
    """Soft chalk drawing one round stroke on a slate board: dry, grainy, low and short, no squeak or ring (about 0.6 s)."""
    x = t(0.6)
    noise = rng.standard_normal(len(x))
    grain = (lowpass(noise, 3200) - lowpass(noise, 700)) * (1 + 0.5 * np.sin(2 * np.pi * 23 * x))
    env = np.sin(np.pi * np.minimum(1, x / 0.6)) ** 1.5 * np.minimum(1, x / 0.015)
    save("chalkline.wav", lowpass(grain * env, 2600))


def eraser():
    """A felt eraser wiped once across a board: a soft, muffled swish that rises and fades, no tone (about 0.5 s)."""
    x = t(0.5)
    noise = rng.standard_normal(len(x))
    felt = lowpass(noise, 900) * 0.7 + (lowpass(noise, 1800) - lowpass(noise, 900)) * 0.3
    env = np.sin(np.pi * np.minimum(1, x / 0.5)) ** 2 * (1 + 0.25 * np.sin(2 * np.pi * 9 * x))
    save("eraser.wav", felt * env)


def depthswell():
    """A soft swell of deep water passing under a hull: a low, wordless rise and fall of filtered noise over a quiet
    sub tone that glides down a little, no ping, ring or click (about 0.9 s)."""
    x = t(0.9)
    noise = rng.standard_normal(len(x))
    water = lowpass(noise, 420) * 0.9 + (lowpass(noise, 1100) - lowpass(noise, 420)) * 0.25
    sub = np.sin(2 * np.pi * np.cumsum(78 - 14 * x) / SR) * 0.35
    env = np.sin(np.pi * np.minimum(1, x / 0.9)) ** 2.4
    save("depthswell.wav", lowpass((water + sub) * env * np.minimum(1, x / 0.03), 1400))


def canopy():
    """A small parachute catching the air: a soft, low billow of cloth that swells once with a slow flutter and
    settles, no snap, click or ring (about 0.8 s)."""
    x = t(0.8)
    noise = rng.standard_normal(len(x))
    swell = np.minimum(1, x / 0.18) ** 1.6 * np.exp(-np.maximum(0, x - 0.2) * 4.5)
    flutter = 1 + 0.25 * np.sin(2 * np.pi * (11 - 5 * x) * x)
    cloth = (lowpass(noise, 1300) - lowpass(noise, 180)) * swell * flutter * 0.5
    save("canopy.wav", lowpass(cloth * np.minimum(1, x / 0.03), 1600))


def beam():
    """A projector beam settling on a new slide: a very soft, low breath of warm air with a faint fan hum that fades,
    no click, tick or ring (about 0.5 s)."""
    x = t(0.5)
    noise = rng.standard_normal(len(x))
    swell = np.minimum(1, x / 0.08) ** 1.4 * np.exp(-np.maximum(0, x - 0.08) * 6)
    air = (lowpass(noise, 900) - lowpass(noise, 140)) * swell * 0.45
    hum = np.sin(2 * np.pi * 110 * x) * swell * 0.05
    save("beam.wav", lowpass((air + hum) * np.minimum(1, x / 0.02), 1100))


def hinge():
    """A little wooden calendar door swinging shut: a short, soft push of air through felt that ends in a muffled,
    padded close, no creak, click, knock or ring (about 0.45 s)."""
    x = t(0.45)
    noise = rng.standard_normal(len(x))
    swing = np.minimum(1, x / 0.12) ** 1.5 * np.exp(-np.maximum(0, x - 0.14) * 9)
    air = (lowpass(noise, 1000) - lowpass(noise, 160)) * swing * 0.4
    land = np.clip((x - 0.2) / 0.02, 0, 1) * np.exp(-np.maximum(0, x - 0.2) * 28)
    close = np.sin(2 * np.pi * 92 * x) * land * 0.22
    padded = lowpass(noise, 260) * land * 0.5
    save("hinge.wav", lowpass((air + close + padded) * np.minimum(1, x / 0.02), 1000))


def paperwave():
    """A paper wave rolling past: a soft, breathy rustle of thick paper that swells and recedes once, low and
    rounded, no crackle, snap, click or ring (about 0.9 s)."""
    x = t(0.9)
    noise = rng.standard_normal(len(x))
    swell = np.sin(np.pi * np.minimum(1, x / 0.9)) ** 2.2
    grain = 1 + 0.18 * np.sin(2 * np.pi * (7 + 3 * x) * x)
    paper = (lowpass(noise, 1500) - lowpass(noise, 220)) * swell * grain * 0.5
    body = lowpass(noise, 300) * swell * 0.35
    save("paperwave.wav", lowpass((paper + body) * np.minimum(1, x / 0.04), 1700))


def yarn():
    """A knitted wool scarf drawn down through the hands: a soft, woolly, muffled rub that swells and settles,
    with a gentle fibrous texture, no click, snap, tone or ring (about 0.8 s)."""
    x = t(0.8)
    noise = rng.standard_normal(len(x))
    swell = np.sin(np.pi * np.minimum(1, x / 0.8)) ** 1.8
    nap = 1 + 0.22 * np.sin(2 * np.pi * (11 + 4 * x) * x)
    wool = (lowpass(noise, 1100) - lowpass(noise, 180)) * swell * nap * 0.5
    body = lowpass(noise, 240) * swell * 0.3
    save("yarn.wav", lowpass((wool + body) * np.minimum(1, x / 0.05), 1300))


def iceslab():
    """A slab of packed snow-ice breaking: a short, muffled crunch with a soft, low body that settles quickly,
    rounded and dull, no high crackle, snap, click, tone or ring (about 0.5 s)."""
    x = t(0.5)
    noise = rng.standard_normal(len(x))
    hit = np.minimum(1, x / 0.012) * np.exp(-x * 13)
    grain = 0.7 + 0.3 * (lowpass(rng.random(len(x)), 120) > 0.5)
    crunch = (lowpass(noise, 1400) - lowpass(noise, 240)) * hit * grain * 0.5
    body = lowpass(noise, 200) * hit * 0.55
    thump = np.sin(2 * np.pi * np.cumsum(80 + 40 * np.exp(-x * 30)) / SR) * np.exp(-x * 16) * 0.2
    save("iceslab.wav", lowpass((crunch + body + thump) * np.minimum(1, x / 0.01), 1500))


def rookslide():
    """A felt-based chess piece pushed across a wooden board and set down: a short, soft felt hush that swells,
    then a muffled, rounded wooden thock with no click, snap, tone or ring (about 0.7 s)."""
    x = t(0.7)
    noise = rng.standard_normal(len(x))
    push = np.sin(np.pi * np.clip(x / 0.42, 0, 1)) ** 1.6 * (x < 0.42)
    hush = (lowpass(noise, 900) - lowpass(noise, 160)) * push * 0.45
    k = np.clip(x - 0.4, 0, None)
    hit = (x >= 0.4) * np.minimum(1, k / 0.008) * np.exp(-k * 22)
    thock = np.sin(2 * np.pi * np.cumsum(120 + 70 * np.exp(-k * 40)) / SR) * hit * 0.8
    wood = lowpass(noise, 700) * hit * 0.35
    save("rookslide.wav", lowpass((hush + thock + wood) * np.minimum(1, x / 0.03), 1400))


def cherryplop():
    """A cherry dropped onto a soft scoop of ice cream: a small, muffled, rounded plop with a hint of soft squish,
    no click, tone or ring (about 0.3 s)."""
    x = t(0.3)
    body = np.sin(2 * np.pi * np.cumsum(95 + 120 * np.exp(-x * 45)) / SR) * np.exp(-x * 24)
    noise = rng.standard_normal(len(x))
    squish = (lowpass(noise, 1300) - lowpass(noise, 300)) * np.minimum(1, x / 0.01) * np.exp(-x * 38) * 0.3
    save("cherryplop.wav", lowpass((body + squish) * np.minimum(1, x / 0.004), 1800))


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    # A minor / F / C / G flavours, voiced as MIDI notes.
    bed("bed_cinematic.wav", 92, [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], 16, 0.55)
    bed("bed_bright.wav", 108, [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 65], [55, 59, 62, 66]], 22, 0.75)
    bed("bed_drive.wav", 124, [[57, 60, 64, 69], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]], 18, 1.0)
    whoosh()
    impact()
    pop()
    riser()
    bubble()
    flaps()
    chime()
    glass()
    sparkle()
    printer()
    tear()
    till()
    ticks()
    bowl()
    rain()
    cork()
    splash()
    scribble()
    checkmark()
    jingle()
    keys()
    coin()
    pageturn()
    hatch()
    stamp()
    bite()
    frost()
    foil()
    thunk()
    ignite()
    snowthud()
    snap()
    swipe()
    fingersnap()
    blow()
    kindle()
    splat()
    inkstamp()
    feltdrop()
    syrup()
    draft()
    silk()
    hover()
    lift()


def ensure():
    """Synthesize the sound set once; later runs reuse it."""
    if not (OUT / "riser.wav").exists():
        build()
    if not (OUT / "bubble.wav").exists():
        bubble()
    if not (OUT / "flaps.wav").exists():
        flaps()
    if not (OUT / "chime.wav").exists():
        chime()
    if not (OUT / "glass.wav").exists():
        glass()
    if not (OUT / "sparkle.wav").exists():
        sparkle()
    if not (OUT / "till.wav").exists():
        printer()
        tear()
        till()
    if not (OUT / "bowl.wav").exists():
        ticks()
        bowl()
    if not (OUT / "splash.wav").exists():
        rain()
        cork()
        splash()
    if not (OUT / "jingle.wav").exists():
        scribble()
        checkmark()
        jingle()
    if not (OUT / "coin.wav").exists():
        keys()
        coin()
    if not (OUT / "pageturn.wav").exists():
        pageturn()
    if not (OUT / "hatch.wav").exists():
        hatch()
        stamp()
    if not (OUT / "frost.wav").exists():
        bite()
        frost()
    if not (OUT / "thunk.wav").exists():
        foil()
        thunk()
    if not (OUT / "ignite.wav").exists():
        ignite()
    if not (OUT / "snap.wav").exists():
        snowthud()
        snap()
    if not (OUT / "swipe.wav").exists():
        swipe()
    if not (OUT / "fingersnap.wav").exists():
        fingersnap()
    if not (OUT / "kindle.wav").exists():
        blow()
        kindle()
    if not (OUT / "splat.wav").exists():
        splat()
    if not (OUT / "cardflip.wav").exists():
        cardflip()
    if not (OUT / "springbox.wav").exists():
        springbox()
    if not (OUT / "inkstamp.wav").exists():
        inkstamp()
    if not (OUT / "feltdrop.wav").exists():
        feltdrop()
    if not (OUT / "syrup.wav").exists():
        syrup()
    if not (OUT / "silk.wav").exists():
        silk()
    if not (OUT / "hover.wav").exists():
        hover()
    if not (OUT / "poof.wav").exists():
        poof()
    if not (OUT / "lift.wav").exists():
        lift()
    if not (OUT / "icecrack.wav").exists():
        icecrack()
    if not (OUT / "nibble.wav").exists():
        nibble()
    if not (OUT / "surf.wav").exists():
        surf()
    if not (OUT / "twirl.wav").exists():
        twirl()
    if not (OUT / "sway.wav").exists():
        sway()
    if not (OUT / "magnet.wav").exists():
        magnet()
    if not (OUT / "steam.wav").exists():
        steam()
    if not (OUT / "globe.wav").exists():
        globe()
    if not (OUT / "send.wav").exists():
        send()
    if not (OUT / "neonhum.wav").exists():
        neonhum()
    if not (OUT / "slipstream.wav").exists():
        slipstream()
    if not (OUT / "eraser.wav").exists():
        chalkline()
        eraser()
    if not (OUT / "depthswell.wav").exists():
        depthswell()
    if not (OUT / "canopy.wav").exists():
        canopy()
    if not (OUT / "beam.wav").exists():
        beam()
    if not (OUT / "hinge.wav").exists():
        hinge()
    if not (OUT / "paperwave.wav").exists():
        paperwave()
    if not (OUT / "yarn.wav").exists():
        yarn()
    if not (OUT / "iceslab.wav").exists():
        iceslab()
    if not (OUT / "rookslide.wav").exists():
        rookslide()
    if not (OUT / "cherryplop.wav").exists():
        cherryplop()


if __name__ == "__main__":
    build()
    print("audio ready:", sorted(p.name for p in OUT.glob("*.wav")))
