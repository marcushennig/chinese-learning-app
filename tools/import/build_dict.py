"""Baut src/data/dict.json aus HSK-Liste (drkameleon) und HanDeDict.
Aufruf: python3 build_dict.py <complete-hsk-vocabulary> <HanDeDict> <ziel.json>"""
import json, re, sys
hsk, hdd, out = sys.argv[1:4]

def clean_de(g):
    g = re.sub(r'\bBsp\.:.*', '', g)
    g = re.sub(r'\((?:u\.E\.|[^)]*\b(?:S|V|Adj|Adv|Pron|Präp|Konj|Int|Zähl|Zähl\.|Part|Num|Eig|Fam|Sprichw|Wirtsch|Psych|Phys|Geo|Chem|Math|Med|Tech|Ess|Biol|Sport|EDV)\b[^)]*)\)', '', g)
    g = re.sub(r'Radikal Nr.*|,?\s*ZEW:.*|RGB.*|\(\s*\)', '', g)
    return re.sub(r'\s+([,;])', r'\1', re.sub(r'\s+', ' ', g)).strip(' ;,')

de, ex = {}, {}
for line in open(f'{hdd}/handedict.u8', encoding='utf-8-sig'):
    if line.startswith('#'):
        for m in re.finditer(r'Bsp\.: \S+ (\S+) -- ([^;/]+)', line):
            z, g = m.group(1), m.group(2).strip()
            if re.fullmatch(r'[\u4e00-\u9fff，。？！]{2,14}', z): ex.setdefault(z, g)
        continue
    m = re.match(r'(\S+) (\S+) \[([^\]]*)\] /(.*)/', line)
    if not m: continue
    gl = [clean_de(g) for g in m.group(4).split('/')]
    gl = [g for g in gl if g and len(g) < 70]
    if gl: de.setdefault(m.group(2), []).append((m.group(3).lower().replace('u:', 'v'), gl))

norm = lambda p: re.sub(r'[^a-zv1-5]', '', p.lower().replace('ü', 'v').replace('u:', 'v'))
words, seen = [], set()
for lv in range(1, 8):
    for w in json.load(open(f'{hsk}/wordlists/exclusive/newest/{lv}.json')):
        z = w['simplified']
        if z in seen or not re.fullmatch(r'[\u4e00-\u9fff]+', z): continue
        seen.add(z)
        forms = [f for f in w['forms'] if not f['transcriptions']['pinyin'][:1].isupper()] or w['forms']
        forms.sort(key=lambda f: -len(f['meanings']))
        f = forms[0]
        cand = de.get(z, [])
        same = [g for p, g in cand if norm(p) == norm(f['transcriptions']['numeric'])] or [g for p, g in cand if re.sub(r'\d', '', norm(p)) == re.sub(r'\d', '', norm(f['transcriptions']['numeric']))]
        g = same[0] if same else (cand[0][1] if cand else [])
        words.append([z, f['transcriptions']['pinyin'], '; '.join(g[:2]), '; '.join(f['meanings'][:2]), lv, w['frequency']])
import os
from pypinyin import lazy_pinyin, Style
here = os.path.dirname(os.path.abspath(__file__))
ov = dict((l.split('\t')[0], l.rstrip('\n').split('\t')[1:]) for l in open(f'{here}/overrides.tsv', encoding='utf-8') if l.strip())
for w in words:
    if w[0] in ov: w[1], w[2] = ov.pop(w[0])
print('Korrekturen ohne Treffer:', list(ov))
NAMEN = {'上海': 'Shàng hǎi', '北京': 'Běi jīng', '德国': 'Dé guó'}
def py(z):
    if z in NAMEN: return NAMEN[z]
    e = next((w for w in words if w[0] == z), None)
    return e[1] if e else ' '.join(lazy_pinyin(z, style=Style.TONE))
sents = []
for l in open(f'{here}/sentences.txt', encoding='utf-8'):
    zh, g = l.rstrip('\n').split('\t')
    sents.append([[[t, '' if t in '，。？！' else py(t)] for t in zh.split('|')], g])
known = set(c for w in words for c in w[0])
phr = [[z, g] for z, g in ex.items() if all(c in known or c in '，。？！' for c in z) and len(g) < 80]
json.dump({'words': words, 'phrases': phr, 'sentences': sents}, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(words), 'Wörter,', sum(1 for w in words if not w[2]), 'ohne Deutsch,', len(phr), 'Beispiele')
