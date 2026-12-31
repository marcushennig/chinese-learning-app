"""Baut src/data/chars.json: Erklärung jedes Zeichens aus seinen Bausteinen.
Aufruf: python3 tools/chars/build.py <makemeahanzi> <apps/web>
Handgeschrieben sind hsk1.txt bis hsk4.txt und bausteine.txt. Alles Weitere kommt aus Make Me a Hanzi."""
import glob, json, os, re, sys, unicodedata

mmah, web = sys.argv[1:3]
here = os.path.dirname(os.path.abspath(__file__))
words = json.load(open(f'{web}/src/data/dict.json', encoding='utf-8'))['words']
D = {w[0]: w for w in words}
chars = sorted({c for w in words for c in w[0]})
M = {e['character']: e for e in map(json.loads, open(f'{mmah}/dictionary.txt', encoding='utf-8'))}
rows = lambda f: [l.rstrip('\n') for l in open(f, encoding='utf-8') if l.strip() and l[0] != '#']
name = dict(l.split(' ', 1) for l in rows(f'{here}/bausteine.txt'))

own = {}
for f in sorted(glob.glob(f'{here}/hsk*.txt')):
    for l in rows(f):
        z, art, teile, *text = l.split(' ', 3)
        assert z not in own, f'{z} doppelt'
        assert art in 'bskm' and (text or art == 'k'), l
        own[z] = (art, [] if teile == '-' else teile.split('+'), text[0] if text else '')

def py(c):
    if c in D: return D[c][1].split(' ')[0]
    return ((M.get(c) or {}).get('pinyin') or [''])[0]

def split(p):
    p = ''.join(x for x in unicodedata.normalize('NFD', p.lower()) if x not in '\u0300\u0301\u0304\u030c')
    p = unicodedata.normalize('NFC', p)
    p = re.sub(r'^yu', 'ü', p); p = re.sub(r'^yi?', 'i', p); p = re.sub(r'^wu?', 'u', p)
    m = re.match(r'(zh|ch|sh|[bpmfdtnlgkhjqxrzcs]?)(.*)', p)
    # Der Reim zählt ohne Zwischenlaut: guan, wan, yuan
    return m[1], re.sub(r'^[iuü](?=[aeo])', '', m[2]), m[2]

# 2: gleiche Silbe (Ton egal), 1: Anlaut oder Auslaut gleich, 0: heute weit entfernt
def sound(z, ph):
    alle = [split(x) for x in {py(z), *(M.get(z) or {}).get('pinyin', [])} if x]
    a, b, voll = split(py(ph))
    if not b: return 1
    return max((2 if (x, v) == (a, voll) else 1 if x == a and x or y == b else 0 for x, y, v in alle), default=1)

def inside(c, deep=4):
    out = []
    for x in (M.get(c) or {}).get('decomposition', ''):
        if '\u2ff0' <= x <= '\u2fff' or x in '？?' or x == c: continue
        out.append(x)
        if deep: out += inside(x, deep - 1)
    return out

out = {}
for c in chars:
    if c in own: art, teile, text = own[c]
    else:
        e = M.get(c) or {}; et = e.get('etymology') or {}
        ph, se = et.get('phonetic'), et.get('semantic')
        top = [x for x in e.get('decomposition', '') if not '\u2ff0' <= x <= '\u2fff' and x not in '？?' and x != c]
        text = ''
        # Nur glauben, was in der heutigen Form auch zu sehen ist
        if et.get('type') == 'pictophonetic' and ph and se and ph != se and ph in inside(c): art, teile = 'k', [se, ph]
        elif top: art, teile = 't', top[:4]
        else: continue
    if '阝' in teile:
        teile = [('⻖' if M[c]['decomposition'].find('阝') == 1 else '⻏') if x == '阝' else x for x in teile]
    row = [art, ''.join(teile), text]
    if art == 'k' and len(teile) > 1: row.append(sound(c, teile[-1]))
    out[c] = row

comp = {}
for c, r in out.items():
    for x in r[1]:
        # Bedeutung: eigener Name, sonst Wörterbuch; reine Klangteile brauchen keine
        g = name.get(x) or (re.split(r'[;,(\[]', D[x][2])[0].strip() if x in D else '')
        if re.search('ZEW|Zählwort|Partikel|zeigt|Variante', g): g = ''
        # Beide Formen von 阝 sehen gleich aus; angezeigt wird das übliche Zeichen
        comp[x] = [g, '', '阝'] if x in '⻖⻏' else [g, py(x)]
json.dump({'c': out, 'p': comp}, open(f'{web}/src/data/chars.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'von', len(chars), 'Zeichen,', len(own), 'handgeschrieben,', len(comp), 'Bausteine')
print('ohne Erklärung:', ''.join(c for c in chars if c not in out))
print('Bausteine ohne Namen in hsk*.txt:', ' '.join(sorted({x for c in own for x in out[c][1] if not comp[x][0]})))
print('Bedeutungsteile ohne Namen:', ' '.join(sorted({r[1][0] for r in out.values() if r[0] == 'k' and not comp[r[1][0]][0]})))
print('Teile ohne Namen:', ' '.join(sorted({x for r in out.values() if r[0] == 't' for x in r[1] if not comp[x][0]})))
print('klingt heute anders:', ' '.join(f'{c}{r[1][-1]}' for c, r in out.items() if c in own and r[0] == 'k' and r[3:] == [0]))
