#!/usr/bin/env python3
"""Baut aus den geladenen Dateien apps/web/public/{audio,strokes} und das Verzeichnis der Aufnahmen.

    python3 tools/media/build.py QUELLORDNER
"""
import json, pathlib, re, shutil, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from fetch import DRILL, ROOT, numbered, words

SRC, WEB = pathlib.Path(sys.argv[1]), ROOT / 'apps/web'
PACKS = 100  # wie in apps/web/src/logic/strokes.ts


def mp3(p):
    b = p.read_bytes() if p.exists() else b''
    return len(b) > 500 and (b[:3] == b'ID3' or (b[0] == 0xFF and b[1] & 0xE0 == 0xE0))


out = WEB / 'public/audio'
for d in ('hsk', 'syl'):
    shutil.rmtree(out / d, ignore_errors=True)
    (out / d).mkdir(parents=True)
have, chars, used = [], {}, set()
for z, py, *_ , lv, _fr in words():
    if not 1 <= lv <= 3: continue
    if len(z) == 1:
        n = numbered(py)
        if n and mp3(SRC / 'syl' / f'{n}.mp3'): chars[z] = n; used.add(n)
    elif mp3(SRC / 'hsk' / f'{z}.mp3'):
        have.append(z)
        shutil.copy(SRC / 'hsk' / f'{z}.mp3', out / 'hsk')
tones = {s: t for s in DRILL if len(t := ''.join(t for t in '1234' if mp3(SRC / 'syl' / f'{s}{t}.mp3'))) > 1}
used |= {s + t for s, ts in tones.items() for t in ts}
for n in used: shutil.copy(SRC / 'syl' / f'{n}.mp3', out / 'syl')
json.dump({'w': ' '.join(have), 'c': chars, 't': tones}, open(WEB / 'src/data/audio.json', 'w'),
          ensure_ascii=False, separators=(',', ':'))

packs = [{} for _ in range(PACKS)]
for p in sorted((SRC / 'strokes').glob('*.json')):
    g = json.loads(p.read_text())
    # Nur Pfadbefehle und Zahlen, sonst nichts übernehmen
    assert len(g['strokes']) == len(g['medians']) and all(re.fullmatch(r'[MLQCZ\d\s.,-]+', s) for s in g['strokes']), p
    packs[ord(p.stem) % PACKS][p.stem] = {'s': g['strokes'], 'm': g['medians']}
out = WEB / 'public/strokes'
out.mkdir(exist_ok=True)
for i, x in enumerate(packs): (out / f'{i}.json').write_text(json.dumps(x, ensure_ascii=False, separators=(',', ':')))
print(len(have), 'Wörter,', len(chars), 'Zeichen,', len(tones), 'Tonsilben,', sum(map(len, packs)), 'Strichfolgen')
