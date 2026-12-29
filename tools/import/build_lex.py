"""Baut public/lex.csv (großes Nachschlagewerk für den Leser) und src/data/parts.json (Zeichenbausteine).
Aufruf: python3 build_lex.py <HanDeDict> <makemeahanzi> <apps/web>"""
import json, re, sys
hdd, mmah, web = sys.argv[1:4]
import importlib.util, os
hsk = {w[0] for w in json.load(open(f'{web}/src/data/dict.json'))['words']}

def clean(g):
    g = re.sub(r'\bBsp\.:.*', '', g); g = re.sub(r'\([^)]*\)', '', g)
    g = re.sub(r'Radikal Nr.*|,?\s*ZEW:.*|RGB.*', '', g)
    return re.sub(r'\s+([,;])', r'\1', re.sub(r'\s+', ' ', g)).strip(' ;,-')
lex = {}
for l in open(f'{hdd}/handedict.u8', encoding='utf-8-sig'):
    if l.startswith('#'): continue
    m = re.match(r'(\S+) (\S+) \[([^\]]*)\] /(.*)/', l)
    if not m or m[2] in hsk or not re.fullmatch(r'[\u4e00-\u9fff]{1,4}', m[2]): continue
    if len(m[3].split()) != len(m[2]) or '\t' in l: continue
    g = [c for c in map(clean, m[4].split('/')) if c]
    if not g: continue
    t = g[0] if len(g[0]) <= 48 else g[0][:46].rsplit(' ', 1)[0] + ' …'
    old = lex.get(m[2])
    # Kleingeschriebene Lesung vor Eigennamen
    if old is None or (old[0][:1].isupper() and not m[3][:1].isupper()): lex[m[2]] = (m[3].replace('u:', 'v'), t)
# Ganze Wendungen wie „ich weiß nicht“ oder „zehn Minuten“ stören die Worttrennung: weglassen,
# wenn sie aus HSK-Wörtern bestehen und mindestens ein Funktionswort oder eine Zahl enthalten.
FUNC = set('我你他她它很不没太最在离的地得了吗是两一二三四五六七八九十几能会去有也都就还这那哪')
lv = {w[0]: w[4] for w in json.load(open(f'{web}/src/data/dict.json'))['words']}
def split(z, func=False):
    if not z: return func
    return any((z[:k] in lv and lv[z[:k]] <= 5 or z[:k] == '没') and split(z[k:], func or (k == 1 and z[0] in FUNC)) for k in range(1, len(z) + 1))
KEEP = {'每天', '有时候', '没事', '不久', '没事儿'}
for z in [z for z in lex if len(z) > 1 and z not in KEEP and split(z)]: del lex[z]
for z in ('说德语',): lex.pop(z, None)
lex |= {'没': ('mei2', 'nicht (Vergangenes); nicht haben'), '回家': ('hui2 jia1', 'nach Hause gehen'), '听懂': ('ting1 dong3', 'verstehen (beim Hören)'), '小明': ('Xiao3 ming2', 'Xiaoming (Name)'),
        '德语': ('De2 yu3', 'Deutsch (Sprache)'), '上海': ('Shang4 hai3', 'Shanghai'), '孩子们': ('hai2 zi5 men5', 'die Kinder'), '开门': ('kai1 men2', 'die Tür öffnen; geöffnet haben'), '脸上': ('lian3 shang5', 'im Gesicht')}
with open(f'{web}/public/lex.csv', 'w', encoding='utf-8') as f:
    for z, (p, g) in sorted(lex.items()): f.write(f'{z}\t{p}\t{g}\n')
chars = {c for w in hsk for c in w}; parts = {}
for l in open(f'{mmah}/dictionary.txt', encoding='utf-8'):
    e = json.loads(l); c = e['character']
    if c not in chars: continue
    et = e.get('etymology') or {}; dec = [x for x in e.get('decomposition', '') if '\u2e80' <= x <= '\u9fff' and not '\u2ff0' <= x <= '\u2fff' and x != c]
    if et.get('type') == 'pictophonetic' and et.get('phonetic') and et.get('semantic') and et['phonetic'] != et['semantic']: parts[c] = [et['phonetic'], et['semantic']]
    elif len(dec) > 1: parts[c] = ['', ''.join(dec[:4])]
json.dump(parts, open(f'{web}/src/data/parts.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(lex), 'Zusatzwörter,', len(parts), 'Zeichen mit Bausteinen')
