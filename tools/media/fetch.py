#!/usr/bin/env python3
"""Lädt Aufnahmen (Audio-CMN) und Strichfolgen (hanzi-writer-data) in einen Ordner. Lässt sich jederzeit fortsetzen.

    python3 -I tools/media/fetch.py ZIELORDNER
"""
import collections, concurrent.futures as cf, json, os, pathlib, re, subprocess, sys, unicodedata, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(sys.argv[1])
Q = urllib.parse.quote
AUDIO = 'https://raw.githubusercontent.com/hugolpz/audio-cmn/master/24k-abr'
STROKES = 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1'
# Silben für die Tonübung, je in vier Tönen
DRILL = ('ma mai ba bao tang shu shui yan wen qing fei hua hui jiao jie jing kan lao li liu lu mao mei mi na nian niu '
         'pao qi qian qu shan shao shi shou si tian tu tou wan wang wei wu xi xia xian xiang xiao xie xin xing yang yao '
         'yi yin ying you yu yuan yue zhi zhong zhu zuo ji jia jian da dao deng di dian dong du').split()
MARK = {'\u0304': '1', '\u0301': '2', '\u030c': '3', '\u0300': '4'}


def numbered(py):
    """nǚ -> nv3, ohne Tonzeichen -> None"""
    tone, out = None, ''
    for c in unicodedata.normalize('NFD', py.strip().lower()):
        if c in MARK: tone = MARK[c]
        elif c == '\u0308': out = out[:-1] + 'v'
        else: out += c
    return out + tone if tone and re.fullmatch('[a-z]+', out) else None


def words():
    return json.load(open(ROOT / 'apps/web/src/data/dict.json'))['words']


def get(job):
    url, path = job
    gone = pathlib.Path(f'{path}.404')
    if path.exists() or gone.exists(): return 'da'
    for _ in range(4):
        part = f'{path}.part'
        code = subprocess.run(['curl', '-sL', '--max-time', '25', '-o', part, '-w', '%{http_code}', url],
                              capture_output=True, text=True).stdout
        if code == '200':
            os.rename(part, path)
            return 'geladen'
        if code == '404':
            gone.touch()
            return 'fehlt'
    return 'Fehler'


if __name__ == '__main__':
    for d in ('strokes', 'hsk', 'syl'): (OUT / d).mkdir(parents=True, exist_ok=True)
    ws = words()
    low = [w for w in ws if 1 <= w[4] <= 3 and re.fullmatch('[\u4e00-\u9fff]+', w[0])]
    syl = {f'{s}{t}' for s in DRILL for t in '1234'} | {n for w in low if len(w[0]) == 1 and (n := numbered(w[1]))}
    chars = sorted({c for w in ws for c in w[0] if '\u4e00' <= c <= '\u9fff'})
    jobs = [(f'{AUDIO}/syllabs/cmn-{s}.mp3', OUT / 'syl' / f'{s}.mp3') for s in sorted(syl)]
    jobs += [(f'{AUDIO}/hsk/cmn-{Q(w[0])}.mp3', OUT / 'hsk' / f'{w[0]}.mp3') for w in low if len(w[0]) > 1]
    jobs += [(f'{STROKES}/{Q(c)}.json', OUT / 'strokes' / f'{c}.json') for c in chars]
    with cf.ThreadPoolExecutor(8) as x: print(dict(collections.Counter(x.map(get, jobs))))
