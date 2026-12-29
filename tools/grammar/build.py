"""Baut src/data/grammar.json aus den Lektionstexten 1.txt bis 4.txt.
Aufruf: python3 tools/grammar/build.py apps/web
Token: Zeichen:rolle (r wer, n wann, o wo, t tun, s was, g signal, x ohne), Wortgrenze mit -, Lesart in Klammern."""
import json, re, sys, os, unicodedata
from pypinyin import pinyin, Style
web = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__))
ROLE = dict(r='wer', n='wann', o='wo', t='tun', s='was', g='sig', x='no')
LAB = dict(r='Wer', n='Wann', o='Wo', t='Tun', s='Was', g='Signal', x='·')
D = {w[0]: w[1] for w in json.load(open(f'{web}/src/data/dict.json'))['words']}
TON = {'a': 'āáǎàa', 'e': 'ēéěèe', 'i': 'īíǐìi', 'o': 'ōóǒòo', 'u': 'ūúǔùu', 'ü': 'ǖǘǚǜü'}
FIX = {l.split('\t')[0]: l.split('\t')[1].strip() for l in open(f'{here}/pinyin.tsv', encoding='utf-8') if '\t' in l}
src = set()
def join(parts):
    out = parts[0]
    for p in parts[1:]:
        out += ("'" if unicodedata.normalize('NFD', p)[0].lower() in 'aeo' else '') + p
    return out
def py(w):
    if w in FIX: return FIX[w]
    if w in D: return join(D[w].split(' '))
    r = join([x[0] for x in pinyin(w)]); src.add(f'{w}={r}'); return r
def tok(s, lab=False):
    out, labs = [], []
    for x in s.split():
        if re.fullmatch('[，。？！]', x):
            a, b, c = out[-1].split('='); out[-1] = f'{a}{x}={b}={c}'; continue
        m = re.fullmatch(r'([\u4e00-\u9fff-]+)(?:\(([^)]+)\))?:([rnotsgx])', x)
        if not m: raise SystemExit(f'Token {x} in: {s}')
        z, p, r = m.groups(); ws = z.split('-')
        if z == '过' and not p and r in 'gx': p = 'guo'
        out.append(f"{''.join(ws)}={p or '_'.join(map(py, ws))}={ROLE[r]}"); labs.append(LAB[r])
    return (out, labs) if lab else ' '.join(out)
def sent(s):
    r = tok(s); return r if re.search('[。？！]=[^ ]*$', r) else re.sub(r'=([^= ]+=\w+)$', r'。=\1', r)
def rich(s):
    r = re.sub(r'\[([rnotsgx])\|', lambda m: f'[{ROLE[m[1]]}|', s)
    if re.search(r'\{|\}', r): raise SystemExit(r)
    return r
T, L, cur = [], [], None
def close():
    if not cur: return
    miss = [k for k in ('lead', 'cn', 'rule', 'ana', 'limit', 'bad', 'good', 'why') if k not in cur]
    if miss or len(cur['exs']) < 2 or len(cur['quiz']) < 2: raise SystemExit(f"{cur['id']}: {miss} {len(cur['exs'])} {len(cur['quiz'])}")
    L.append(cur)
for f in '1234':
    for ln in open(f'{here}/{f}.txt', encoding='utf-8'):
        ln = ln.strip()
        if not ln: continue
        if ln.startswith('## '):
            close(); cur = None; i, t, s = ln[3:].split('|'); T.append(dict(id=i, title=t, sub=s, ids=[])); continue
        if ln.startswith('@@'):
            close(); cur = None; i, st = ln[2:].split('|'); T[-1]['ids'].append(i); T[-1].setdefault('old', {})[i] = int(st); continue
        if ln.startswith('@'):
            close(); i, t, st, fi = ln[1:].split('|', 3); T[-1]['ids'].append(i)
            cur = dict(id=i, title=t, st=int(st), find=fi, exs=[], quiz=[]); continue
        k, v = ln[0], ln[2:]
        if k == 'L': cur['lead'] = v
        elif k == 'C':
            a, b = v.split(' = '); t, labs = tok(a, True); de, links, w = [], [], [x for x in a.split() if not re.fullmatch('[，。？！]', x)]
            for x in b.split():
                g, n = x.rsplit(':', 1)
                if n != '-': links.append([int(n), len(de)])
                de.append([g.replace('_', ' '), 'no' if n == '-' else ROLE[w[int(n)][-1]]])
            cur.update(cn=' '.join(t), labels=labs, de=de, links=links)
        elif k == 'R': cur['rule'] = rich(v)
        elif k == 'A': cur['ana'] = [rich(v)]
        elif k == 'G': cur['limit'] = rich(v)
        elif k == 'X': cur['bad'] = sent(v)
        elif k == 'O': cur['good'] = sent(v)
        elif k == 'Y': cur['why'] = v
        elif k == 'E': a, b = v.split(' = ', 1); cur['exs'].append([sent(a), rich(b)])
        elif k == 'Q':
            a, b = v.split(' = ', 1); b, *alt = b.split(' ^ '); q = dict(q=tok(a), de=b)
            if alt: q['alts'] = alt
            cur['quiz'].append(q)
        else: raise SystemExit(ln)
close()
json.dump(dict(topics=T, lessons=L), open(f'{web}/src/data/grammar.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(T), 'Themen,', sum(len(t['ids']) for t in T), 'Lektionen'); print(' '.join(sorted(src)))
