"""Compile reading groups without splitting a pointed Hebrew letter."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]

def reading_groups():
    words = {}
    for line in (ROOT/"content/he.txt").read_text().splitlines():
        if line.startswith(("#","@")):
            continue
        key, he, _, tr, _, _ = line.split("|")
        words[key] = (he, tr)
    sounds = set(words)
    for line in (ROOT/"content/sounds.txt").read_text().splitlines():
        key, ipa = line.split("|")
        assert ipa and key not in sounds, key
        sounds.add(key)
    result = {}
    for line in (ROOT/"content/reading.txt").read_text().splitlines():
        key, *spec = line.split("|")
        assert key not in result and len(spec) >= 2, key
        he, tr = words[key]
        glyphs = re.findall("[א-ת][\u0591-\u05c7]*", he)
        parts = []
        for field in spec:
            n, label, audio = field.split(":")
            assert audio in sounds and 0 < int(n) <= len(glyphs), field
            for tag in ("","-m"):
                assert (ROOT/"assets/speech"/(audio+tag+".mp3")).stat().st_size>500, field
            parts.append(dict(he="".join(glyphs[:int(n)]), tr=label, audio=audio))
            glyphs = glyphs[int(n):]
        assert "".join(p["he"] for p in parts) == he, key
        assert "".join(p["tr"] for p in parts) == tr, key
        result[key] = parts
    return result
