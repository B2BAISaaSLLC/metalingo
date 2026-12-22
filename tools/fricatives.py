"""Isolate the initial consonant from the recorded names Shin and Sin."""
from pathlib import Path
import subprocess
import numpy as np
from speech import Sound, encode, ROOT

def extract(source, dest):
    pcm = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", str(source),
                                   "-ac", "1", "-ar", "22050", "-f", "f32le", "-"])
    # These boundaries apply only to the current clips. A regenerated name
    # requires checking the transition to the vowel before shipping the result.
    samples = np.frombuffer(pcm, dtype="<f4")[441:4410].copy()
    assert len(samples) == 3969
    for frame in np.array_split(samples, 9):
        spectrum = np.abs(np.fft.rfft(frame))**2
        if np.max(np.abs(frame)) < .01 or spectrum[:28].sum() > .15*spectrum.sum():
            raise ValueError(f"Check the vowel boundary for {source}")
    fade = np.linspace(0, 1, 200)
    samples[:200] *= fade
    samples[-200:] *= fade[::-1]
    output = np.pad(samples, (440, 2205))
    dest.write_bytes(encode(Sound(output.astype(float), 22050)))

if __name__ == "__main__":
    folder = ROOT/"assets/speech"
    for name in ("shin","sin"):
        for suffix in (".mp3","-m.mp3"):
            extract(folder/(name+suffix), folder/("unit"+name+suffix))
