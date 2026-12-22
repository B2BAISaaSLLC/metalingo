"""Generate missing embedded clips with the Piper Hebrew Noa ONNX model.

Supply paths to he_IL-noa-medium.onnx and its configuration. The weights are
distributed separately under CC BY 4.0. See docs/voices.md and NOTICE.md.
"""
import argparse
import json
from pathlib import Path
import re
import subprocess
import numpy as np
import onnxruntime as ort
from parselmouth import Sound
from parselmouth.praat import call

ROOT = Path(__file__).resolve().parents[1]

def synthesize(session, mapping, ipa):
    ids = [1, 0]
    for symbol in ipa + ".":
        ids.extend(mapping[symbol])
        ids.append(0)
    ids.append(2)
    result = session.run(None, {
        'input': np.array([ids], np.int64),
        'input_lengths': np.array([len(ids)],np.int64),
        'scales': np.array([.667,1,.8],np.float32),
        'sid': np.array([0],np.int64),
    })[0].reshape(-1)
    if not np.isfinite(result).all() or abs(result).max()<.01:
        raise ValueError(f"Bad waveform for {ipa}")
    return Sound(result.astype(float),22050)

def encode(sound):
    samples=sound.values[0]
    pcm=(samples/np.max(abs(samples))*27500).astype('<i2').tobytes()
    return subprocess.run(['ffmpeg','-loglevel','error','-f','s16le','-ar','22050',
        '-ac','1','-i','-','-b:a','56k','-f','mp3','-'],input=pcm,
        check=True,stdout=subprocess.PIPE).stdout

def lines():
    for row in (ROOT/"content/he.txt").read_text().splitlines():
        if not row.startswith(("@","#")):
            key,he,_,_,ipa,_=row.split("|")
            yield key,he,ipa
    for row in (ROOT/"content/sounds.txt").read_text().splitlines():
        key,ipa=row.split("|")
        yield key,ipa,ipa

    done = set()
    for c in (ROOT/"content/blends.txt").read_text().splitlines():
        _, _, consonant = c.split("|")
        if consonant in done:
            continue
        done.add(consonant)
        for v in (ROOT/"content/vowels.txt").read_text().splitlines():
            key, _, _, vowel, _ = v.split("|")
            ipa = consonant+"ˈ"+vowel
            yield "mix"+consonant.encode().hex()+key,ipa,ipa

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model',type=Path)
    parser.add_argument('config',type=Path)
    parser.add_argument('--output',type=Path, default=ROOT/'assets/speech')
    parser.add_argument('--only',nargs='+',help='Regenerate these IDs even if already present')
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    opt=ort.SessionOptions()
    opt.intra_op_num_threads=2
    session=ort.InferenceSession(str(args.model),opt,providers=['CPUExecutionProvider'])
    config=json.loads(args.config.read_text())
    assert config['audio']['sample_rate']==22050
    mapping=config['phoneme_id_map']
    wanted=set(args.only or [])
    for key,he,ipa in lines():
        if not re.fullmatch('[a-z][a-z0-9]*',key):
            raise ValueError(key)
        paths=[args.output/(key+tag+'.mp3') for tag in ('','-m')]
        if args.only and key not in wanted or not args.only and all(p.exists() for p in paths):
            continue
        wanted.discard(key)
        original=synthesize(session,mapping,ipa)
        deep=call(original,'Change gender',90,500,.86,127,1.0,1.02)
        pair=[encode(original),encode(deep)]
        for path,mp3 in zip(paths,pair):
            path.write_bytes(mp3)
        print(key,he,flush=True)
    if wanted:
        raise ValueError(f"Missing course entries: {sorted(wanted)}")

if __name__=="__main__":
    main()
