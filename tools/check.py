"""Offline repository consistency checks, using only the Python standard library."""
from collections import Counter
from pathlib import Path
import re
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
seen = set()
keys = set()
kind = ""
groups = Counter()
for row in (root / "content/he.txt").read_text().splitlines():
    if row.startswith("@"):
        continue
    if row.startswith("#"):
        kind, topic, intro = row[1:].split("|")
        assert kind and topic and intro
        continue
    key, text, ru, sound, ipa, note = row.split("|")
    assert re.fullmatch("[a-z]+", key) and key not in keys, key
    keys.add(key)
    assert all([text, ru, sound, ipa, note])
    letters = set(re.findall("[א-ת]", text))
    assert letters
    if kind == "Буквы":
        assert len(letters) == 1
        seen.update(letters)
    else:
        assert not letters - seen, (topic, key, letters - seen)
    for suffix in ("", "-m"):
        path = root / "assets/speech" / (key + suffix + ".mp3")
        assert path.stat().st_size > 500, path
    groups[kind] += 1
assert len(seen) == 27
for folder in ("web", "assets/art"):
    for path in (root / folder).glob("*.svg"):
        tree = ET.parse(path)
        assert not tree.findall(".//{*}image")
for path in root.rglob("*.md"):
    if set(path.parts) & {"target", "node_modules", ".git"}:
        continue
    for target in re.findall(r"\]\(([^)]+)\)", path.read_text()):
        if "://" not in target and not target.startswith("#"):
            assert (path.parent / target.split("#")[0]).exists(), (path, target)
print("Local links, SVG, audio and letter prerequisites OK", dict(groups))

from reading import reading_groups
print(len(reading_groups()), "guided readings checked")
for key in ("unitshin","unitsin"):
    for tag in ("","-m"):
        assert (root/"assets/speech"/(key+tag+".mp3")).stat().st_size>500

syllables = set()
for row in (root/"content/blends.txt").read_text().splitlines():
    base, russian, consonant = row.split("|")
    assert base in keys and russian and consonant
    for item in (root/"content/vowels.txt").read_text().splitlines():
        anchor, mark, sound, vowel, name = item.split("|")
        assert anchor in keys and mark and sound and vowel and name
        clip = "mix"+consonant.encode().hex()+anchor
        syllables.add(clip)
        for tag in ("","-m"):
            assert (root/"assets/speech"/(clip+tag+".mp3")).stat().st_size>500, clip
print(len(syllables), "distinct syllable pronunciations")
