"""Macht aus den Tatoeba-Exporten Satzpaare Chinesisch (vereinfacht) und Deutsch, dazu Pinyin zur Kontrolle.
Aufruf: python3 tools/examples/pairs.py <Ordner mit den Exporten> <pairs.tsv>
Braucht: pip install opencc-python-reimplemented pypinyin
Exporte von https://downloads.tatoeba.org/exports/per_language/ :
cmn_sentences, deu_sentences, cmn-deu_links, cmn-eng_links, eng-deu_links (je .tsv.bz2)
Spalten: Nummer Chinesisch, Satz, Nummer Deutsch, Übersetzung, 1 = Umweg über Englisch, Pinyin je Zeichen"""
import bz2, collections, re, sys
from opencc import OpenCC
from pypinyin import lazy_pinyin, Style

src, dst = sys.argv[1:3]
cc = OpenCC('t2s')
rd = lambda f: (l.rstrip('\n').split('\t') for l in bz2.open(f'{src}/{f}.tsv.bz2', 'rt', encoding='utf-8'))
zh = {r[0]: r[2] for r in rd('cmn_sentences')}
direct = collections.defaultdict(list)
for a, b in rd('cmn-deu_links'): direct[a].append(b)
eng = collections.defaultdict(set)
for a, b in rd('cmn-eng_links'):
    if a in zh and a not in direct: eng[b].add(a)
via = collections.defaultdict(list)
for a, b in rd('eng-deu_links'):
    for z in eng.get(a, ()): via[z].append(b)
need = {b for m in (direct, via) for v in m.values() for b in v}
de = {r[0]: r[2] for r in rd('deu_sentences') if r[0] in need}
seen, n = set(), collections.Counter()
with open(dst, 'w', encoding='utf-8') as out:
    for z, t in zh.items():
        s = re.sub(r'\s', '', cc.convert(t)).replace('?', '？').replace('!', '！').replace(',', '，')
        s = re.sub(r'(?<=[\u4e00-\u9fff”])\.$', '。', s)
        if s in seen or not re.fullmatch(r'[\u4e00-\u9fff，。？！、：；“”]+', s) or len(s) > 26: continue
        c = [(b, de[b].replace('\t', ' ')) for b in direct.get(z) or via.get(z) or [] if b in de]
        if not c: continue
        k = 0 if z in direct else 1
        b = min(c, key=lambda x: (len(x[1]), x[0])) if k else c[0]
        seen.add(s); n[k] += 1
        py = ' '.join(x for x in lazy_pinyin(s, style=Style.TONE, errors=lambda e: list('-' * len(e))))
        out.write('\t'.join([z, s, b[0], b[1], str(k), py]) + '\n')
print(n[0], 'direkt,', n[1], 'über Englisch')
