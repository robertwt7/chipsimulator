#!/usr/bin/env python3
"""Turns saved Wikipedia list articles into src/catalogue/data.json.

Usage: python3 fetch.py pages && python3 build.py pages ../../src/catalogue/data.json
One record is one piece of silicon. A field that the source leaves blank stays out of
the record: the site then shows the generic model for that process and says so.
"""
import json, os, re, sys, unicodedata
from tables import load

SRC, OUT = sys.argv[1], sys.argv[2]
page = lambda n: load(f'{SRC}/{n}.html') if os.path.exists(f'{SRC}/{n}.html') else []
num = lambda s: float(s.replace(',', ''))
BAD = re.compile(r'^(\?|—.*|-|n/a|tbd|tbc|unknown|)$', re.I)

def clean(s):
    s = re.sub(r'\[[^\]]*\]', '', s)
    s = re.sub(r'\s*[*†‡]+', '', s)
    return re.sub(r'\s+', ' ', s).strip(' ,;')

MARKET = [(r'\b18A\b', 1.8), (r'\bN2P?\b', 2), (r'\bSF2', 2), (r'\bN3[BEPXC]?\b', 3), (r'\bN4[PXC]?\b|\b4N\b|\b4NP\b', 4), (r'\bN5P?\b', 5), (r'\bN6\b', 6), (r'\bN7P?\+?\b', 7), (r'\bIntel 7\b', 10), (r'\bIntel 4\b', 4), (r'\bIntel 3\b', 3), (r'\b14LPP\b', 14), (r'\b12FFN\b', 12), (r'\b8LPP\b|\b8N\b', 8), (r'\b28HP', 28)]
def nm(s):
    s = re.sub(r'(?<=\d),(?=\d{3}\b)', '', s)
    # "65, 45 nm" lists shrinks of the same design: the first is the one it launched on.
    m = re.search(r'((?:[\d.]+\s*(?:nm)?\s*(?:[,/–-]|to|and)\s*)*)([\d.]+)\s*nm', s)
    if m: return float(re.findall(r'[\d.]*\d', m[1] or m[2])[0])
    m = re.search(r'([\d.]+)\s*[μµu]m', s)
    if m: return num(m[1]) * 1000
    for pat, v in MARKET:
        if re.search(pat, s): return v
    m = re.fullmatch(r'\s*(\d{1,4})\s*', s)
    return float(m[1]) if m else None

def count(s, scale=1):
    s = re.sub(r'[~≈≥>≤]', '', s)
    m = re.search(r'([\d][\d,.]*)\s*(billion|million|B\b|M\b)?', s)
    if not m: return None
    v = num(m[1].rstrip('.,'))
    k = (m[2] or '').lower()
    if k.startswith('b'): return v * 1e9
    if k.startswith('m'): return v * 1e6
    return v * scale

def area(s):
    m = re.search(r'([\d][\d,.]*)\s*(?:mm)?', s)
    try: v = num(m[1].rstrip('.,')) if m else None
    except ValueError: return None
    return v if v and 0.5 < v < 50000 else None
def year(s):
    m = re.findall(r'\b(19[5-9]\d|20[0-2]\d)\b', s)
    return int(m[0]) if m else None

WORDS = {'single': 1, 'dual': 2, 'two': 2, 'tri': 3, 'triple': 3, 'quad': 4, 'four': 4, 'hexa': 6, 'six': 6, 'octa': 8, 'eight': 8, 'deca': 10, 'ten': 10}
def cores(s):
    m = re.search(r'\b(\d+)[- ]?(?:core|cores)\b', s, re.I)
    if m: return int(m[1])
    m = re.search(r'\b(' + '|'.join(WORDS) + r')[- ]?core', s, re.I)
    return WORDS[m[1].lower()] if m else None

def split_cores(s):
    """'1 + 3 + 4 cores (...)' or '2x A72 4x A53' -> (big, small)."""
    m = re.match(r'\s*(\d+(?:\s*\+\s*\d+)+)', s)
    if m:
        p = [int(x) for x in re.findall(r'\d+', m[1])]
        return (sum(p[:-1]), p[-1])
    p = [int(x) for x in re.findall(r'(\d+)\s*[×x]\s*(?:Cortex|Kryo|Exynos|Mongoose|C1|Oryon|[\d.]+ ?GHz)', s)]
    if len(p) > 1: return (sum(p[:-1]), p[-1])
    n = cores(s) or (p[0] if p else None)
    return (n, 0) if n else None

recs, index = [], {}
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()).strip('-')
def key(name, maker):
    k = name.lower()
    for w in [*re.split(r'\W+', maker.lower()), 'processor', 'microarchitecture', 'series', 'bionic', 'fusion']:
        if w: k = re.sub(rf'\b{re.escape(w)}\b', '', k)
    return re.sub(r'[^a-z0-9]+', '', k) or re.sub(r'[^a-z0-9]+', '', name.lower())

def put(name, maker, yr, kind, src, also=None, **f):
    name, maker = clean(name), clean(maker)
    if BAD.match(name) or not yr or len(name) > 90: return
    f = {k: v for k, v in f.items() if v is not None}
    if f.get('mm2', 0) > 870 and 'wafer' not in name.lower(): return  # several dies in one package
    k = key(name, maker)
    old = index.get(k)
    if old and abs(old['year'] - yr) <= 3:
        for a, v in f.items(): old.setdefault(a, v)
        if also and also not in old.setdefault('also', []): old['also'].append(also)
        return
    if old: k += str(yr)
    if k in index: return
    r = {'id': slug(name if maker.split(',')[0].split(' ')[0].lower() in name.lower() else f"{maker.split(',')[0]} {name}"), 'name': name, 'maker': maker, 'year': yr, 'kind': kind, **f, 'src': src}
    if also: r['also'] = [also]
    index[k] = r
    recs.append(r)

def num_only(v): return int(v) if v is not None else None

# ---- transistor count article ----
W = 'Transistor_count'
tc = page(W)
PHONE = re.compile(r'\bSoC\b|snapdragon|exynos|kirin|dimensity|helio|apple [ams]\d|tegra|tensor g', re.I)
for r in tc[3][1:]:
    c = [x[0] for x in r]
    if len(c) < 6 or re.search(r'CCX|\bIOD\b|I/O die\)?$|module|MCM|chips? total|storage controller', c[0], re.I): continue
    full = clean(c[0])
    name = clean(re.sub(r'\([^()]*(?:\([^()]*\)[^()]*)*\)', '', full))
    name = clean(re.split(r'\s+(?:\d+-bit|\d+/\d+-bit)', name)[0])
    bits = re.search(r'(\d+)-bit', full)
    n = cores(full)
    soc = PHONE.search(full)
    put(name, c[3], year(c[2]), 'soc' if soc else 'cpu', W, tr=num_only(count(c[1])), nm=nm(c[4]), mm2=area(c[5]), bits=int(bits[1]) if bits else None, big=n)
for r in tc[4][1:]:
    c = [x[0] for x in r]
    if len(c) < 7: continue
    name = clean(c[0])
    put(name, c[3], year(c[2]), 'gpu', W, tr=num_only(count(c[1])), nm=nm(c[5]), mm2=area(c[6]))
for r in tc[5][1:]:
    c = [x[0] for x in r]
    if len(c) < 7: continue
    put(c[0], c[3], year(c[2]), 'fpga', W, tr=num_only(count(c[1])), nm=nm(c[5]), mm2=area(c[6]))
for t, what in ((6, 'RAM'), (7, 'flash'), (8, 'ROM')):
    for r in tc[t][1:]:
        c = [x[0] for x in r]
        if len(c) < 8 or 'cell' in c[2].lower() or 'module' in ' '.join(c).lower(): continue
        maker = clean(c[5]); nmv = nm(c[6]); y = year(c[4])
        if BAD.match(maker): continue
        cap = clean(c[1]); typ = clean(re.sub(r'\([^)]*\)', '', c[2]))
        own = '' if BAD.match(clean(c[0])) else clean(c[0])
        first = maker.split(',')[0]
        cap = '' if BAD.match(cap) else cap
        put(f"{own or first} {cap} {typ}".strip() if not own else f"{own} ({cap} {typ})", maker, y, 'memory', W, tr=num_only(count(c[3])), nm=nmv, mm2=area(c[7]), cap=cap, mem=typ)
for r in tc[11][1:]:
    c = [x[0] for x in r]
    if len(c) < 8: continue
    put(c[1], c[4], year(c[3]), 'ai', W, tr=num_only(count(c[2])), nm=nm(c[6]), mm2=area(c[7]))

# ---- chronology ----
W = 'Microprocessor_chronology'
for i, g in enumerate(page(W)[:6]):
    head = [x[0].lower() for x in g[0]]
    find = lambda w: next((k for k, h in enumerate(head) if w in h), None)
    ip, it, ic, iw = find('process'), find('transistors'), find('cores'), find('word')
    for r in g[1:]:
        c = [x[0] for x in r]
        if len(c) < len(head) - 1: continue
        get = lambda k: c[k] if k is not None and k < len(c) else ''
        million = 'million' in head[it] if it is not None else False
        tr = count(re.split(r'[–-]', get(it))[0], 1e6 if million else 1)
        cc = re.findall(r'\d+', get(ic).split('/')[0])
        b = re.match(r'\d+', get(iw))
        name = clean(re.sub(r'\([^)]*\)', '', c[1]))
        if re.search(r'series', name, re.I): continue
        put(name, c[2], year(c[0]), 'cpu', W, tr=num_only(tr), nm=nm(get(ip)), big=int(cc[-1]) if cc else None, bits=int(b[0]) if b else None)

# ---- Apple ----
W = 'Apple_silicon'
ap = page(W)
def apple(g, cols, kind='soc'):
    for r in g[2:]:
        c = [x[0] for x in r]
        get = lambda k: c[cols[k]] if k in cols and cols[k] < len(c) else ''
        name = clean(get('name'))
        if not re.match(r'^[A-Z]\d+', name): continue
        ns = [int(re.match(r'\d+', get(k))[0]) for k in ('c1', 'c2', 'c3') if re.match(r'\d+', get(k))]
        g0 = re.match(r'\d+', get('gpu'))
        n_ = nm(get('node'))
        put('Apple ' + name, 'Apple', APPLE_YEAR.get(re.match(r'[A-Z]\d+', name)[0]), kind, W, nm=n_, tr=num_only(count(get('tr'))), mm2=area(get('area')), big=sum(ns[:-1]) if len(ns) > 1 else (ns or [None])[0], small=ns[-1] if len(ns) > 1 else 0, gpu=int(g0[0]) if g0 else None)
APPLE_YEAR = dict(A4=2010, A5=2011, A6=2012, A7=2013, A8=2014, A9=2015, A10=2016, A11=2017, A12=2018, A13=2019, A14=2020, A15=2021, A16=2022, A17=2023, A18=2024, A19=2025, A20=2026, M1=2020, M2=2022, M3=2023, M4=2024, M5=2025, M6=2026)
if ap:
    apple(ap[3], dict(name=0, node=4, tr=6, area=7, c1=11, c2=14, gpu=22))
    apple(ap[8], dict(name=0, node=3, tr=4, area=5, c1=9, c2=12, c3=15, gpu=21))

# ---- phone chips ----
W = 'List of Qualcomm Snapdragon systems on chips'
for g in page(W):
    head = [x[0].lower() for x in g[0]]
    if 'fab' not in head or not head[0].startswith('model'): continue
    prod = head.index('product name') if 'product name' in head else None
    icpu = next(k for k, h in enumerate(head) if h.startswith('cpu')); iy = len(head) - 1
    for r in g[1:]:
        c = [x[0] for x in r]
        if len(c) < len(head) or r[0][1]: continue
        model = clean(re.sub(r'\([^)]*\)', '', c[0])); name = clean(c[prod]) if prod else model
        s = split_cores(c[icpu])
        y = year(c[iy]) or year(c[iy - 1])
        label = f'{name} ({model})' if prod and name != model else (f'Snapdragon {model}' if y and y > 2007 and model[:1] in 'MA' else f'Qualcomm {model}')
        put(label, 'Qualcomm', y, 'soc', W, nm=nm(c[head.index('fab')]), big=s and s[0], small=s and s[1])
W = 'Exynos'
for g in page(W):
    if len(g) < 3 or len(g[1]) < 6 or 'model' not in g[1][0][0].lower(): continue
    h = [x[0].lower() for x in g[1]]
    icpu = 4 if 'μarch' in h[4] else 3
    for r in g[2:]:
        c = [x[0] for x in r]
        if len(c) < len(h) - 1: continue
        s = split_cores(c[icpu]); m = re.search(r'MP(\d+)', c[icpu + 1])
        name = clean(re.sub(r'\([^)]*\)', '', c[0]))
        rel = c[h.index('released')] if 'released' in h and h.index('released') < len(c) else ''
        put(name, 'Samsung', year(rel), 'soc', W, nm=nm(c[1]), mm2=area(c[2]) if not BAD.match(clean(c[2])) else None, big=s and s[0], small=s and s[1], gpu=int(m[1]) if m else None)
W = 'List of MediaTek systems on chips'
for g in page(W):
    h = [x[0].lower() for x in g[0]]
    if 'fab' not in h or not h[0].startswith('model'): continue
    icpu = next((k for k, x in enumerate(h) if 'freq' in x), 3)
    igpu = next((k for k, x in enumerate(h) if x.startswith('gpu')), None)
    for r in g[1:]:
        c = [x[0] for x in r]
        if len(c) < len(h) or r[0][1]: continue
        s = split_cores(c[icpu]); m = re.search(r'(?:MP|MC)(\d+)', c[igpu]) if igpu else None
        put('MediaTek ' + clean(re.split(r'[/(]', c[0])[0]), 'MediaTek', year(c[-1]), 'soc', W, nm=nm(c[h.index('fab')]), big=s and s[0], small=s and s[1], gpu=int(m[1]) if m else None)
W = 'HiSilicon'
for g in page(W):
    if len(g) < 3 or 'model number' not in g[0][0][0].lower(): continue
    h = [x[0].lower() for x in g[1]]
    for r in g[2:]:
        c = [x[0] for x in r]
        if len(c) < 12: continue
        p = [int(x) for x in re.findall(r'\d+', c[4])]
        m = re.search(r'MP(\d+)', c[6])
        iy = next((k for k, x in enumerate(h) if 'sampling' in x), -2)
        put(clean(re.sub(r'\([^)]*\)', '', c[0])), 'HiSilicon', year(c[iy]) if iy < len(c) else None, 'soc', W, nm=nm(c[1]), big=sum(p[:-1]) if len(p) > 1 else (p or [None])[0], small=p[-1] if len(p) > 1 else 0, gpu=int(m[1]) if m else None)

# ---- graphics: one record per die, products listed under it ----
W = 'List of Nvidia graphics processing units'
for g in page(W):
    h = [x[0].lower() for x in g[0]]
    ic = next((k for k, x in enumerate(h) if x.startswith('code')), None)
    if ic is None: continue
    ia = next((k for k, x in enumerate(h) if x.startswith('die size')), None)
    it = next((k for k, x in enumerate(h) if x.startswith('transistors')), None)
    if_ = next((k for k, x in enumerate(h) if x.startswith('fab') or x.startswith('process')), None)
    ig = next((k for k, x in enumerate(h) if x.startswith('core config')), None)
    for r in g[1:]:
        c = [x[0] for x in r]
        if r[0][1] and r[-1][1] or len(c) < len(h) - 2: continue
        code = re.match(r'\s*(?:\d+[×x]\s*)?((?:NV|C|G|GT|GF|GK|GM|GP|GV|TU|GA|AD|GB|GH|MCP)\d{1,3}[A-Z]?)', clean(c[ic]))
        if not code or ia is None and it is None: continue
        code = re.sub(r'(?<=\d)M$', '', code[1])
        cfg = [int(x) for x in re.findall(r'\d+', c[ig])] if ig and ig < len(c) else []
        units = cfg[3] if len(cfg) > 3 and cfg[0] >= 8 else (cfg[0] if cfg else None)
        put('Nvidia ' + code, 'Nvidia', year(c[1]), 'gpu', W, also=clean(re.sub(r'\([^)]*\)', '', c[0])), nm=nm(c[if_]) if if_ else None,
            tr=num_only(count(c[it], 1e9 if 'billion' in h[it] else 1e6)) if it and not BAD.match(clean(c[it])) else None, mm2=area(c[ia]) if ia else None, units=units)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'more.py')).read()) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'more.py')) else None

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sensors.py')).read())

# ---- chips read by hand from articles without a usable table ----
for r in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extra.json'))):
    f = dict(r)
    put(f.pop('name'), f.pop('maker'), f.pop('year'), f.pop('kind'), f.pop('src'), **f)

# ---- tidy ----
DROP = re.compile(r'\bcore$|Cortex-|^RISC-V [EU]\d|RV32-WUJI|^Uniphier$|^Oryon$|SC chip|^Xeon$|^AMD Zen 2 CCD$|^Apple A17$|^Arma PROM$', re.I)
recs[:] = [r for r in recs if not DROP.search(r['name']) and not BAD.match(r['maker'])]
# The chronology lists families ("Pentium II"); the count article lists dies ("Pentium II Klamath").
# The same maker with the same transistor count is the same silicon.
exact = [r for r in recs if r['src'] == 'Transistor_count' and r.get('tr')]
brand = lambda r: re.split(r'[ ,/-]', r['maker'].lower().replace('hewlett', 'hp'))[0]
def twin(r):
    return next((e for e in exact if e is not r and brand(e) == brand(r) and abs(e['year'] - r['year']) <= 2 and abs(e['tr'] / r['tr'] - 1) < 0.03), None)
for r in [r for r in recs if r['src'] == 'Microprocessor_chronology' and r.get('tr')]:
    e = twin(r)
    if not e: continue
    for a in ('nm', 'big', 'bits'):
        if a in r: e.setdefault(a, r[a])
    recs.remove(r)
# The same phone chip under its marketing name and its model number.
bare = lambda r: key(re.sub(r'\([^)]*\)', '', r['name']), r['maker'] + ' hisilicon huawei qualcomm mediatek')
for r in [r for r in recs if r['src'] == 'Transistor_count' and r['kind'] == 'soc']:
    o = next((x for x in recs if x is not r and x['src'] != 'Transistor_count' and x['kind'] == 'soc' and bare(x) == bare(r) and abs(x['year'] - r['year']) <= 1), None)
    if not o: continue
    for a in ('tr', 'mm2', 'nm'):
        if a in r: o.setdefault(a, r[a])
    recs.remove(r)
FIX = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixes.json')))
# The transistor-count article names dies "G86 Tesla"; the Nvidia list names them "G86". Join the two.
byid = {}
for r in recs:
    m = re.match(r'^(?:Nvidia )?((?:NV|GF|GK|GM|GP|GV|TU|GA|AD|GB|GT|G)\d{1,3}[a-z]?)\b', r['name'], re.I) if r['kind'] == 'gpu' and 'vidia' in r['maker'] else None
    k = 'nvidia-' + m[1].lower() if m else r['id']
    if k in byid:
        o = byid[k]
        for a, v in r.items():
            if a == 'also': o['also'] = o.get('also', []) + [x for x in v if x not in o.get('also', [])]
            elif a not in ('id', 'name', 'year'): o.setdefault(a, v)
        o['year'] = min(o['year'], r['year'])
        if m and len(r['name']) > len(o['name'].replace('Nvidia ', '')) and r['src'] == 'Transistor_count': o['name'] = 'Nvidia ' + r['name'].replace('Nvidia ', '')
        continue
    r['id'] = k
    byid[k] = r
for i, f in FIX.items():
    if i in byid: byid[i].update(f)
    else: print('fix for a missing chip:', i)
out = sorted(byid.values(), key=lambda r: (r['year'], r['maker'], r['name']))
for r in out:
    if 'nm' in r: r['nm'] = int(r['nm']) if float(r['nm']).is_integer() else r['nm']
    if 'also' in r: r['also'] = r['also'][:6]
    if r.get('tr', 1e9) < 100 and r['kind'] != 'basic': r.pop('tr')
    # A density no process has ever reached means the source mixed up a package and a die.
    r['maker'] = {'Mediatek': 'MediaTek', 'Huawei': 'HiSilicon', 'Hewlett Packard': 'Hewlett-Packard', 'HP': 'Hewlett-Packard', 'DEC WRL': 'DEC', 'MTI': 'MIPS', 'National': 'National Semiconductor', 'Western Design Center': 'WDC', 'Hisilicon': 'HiSilicon'}.get(r['maker'], r['maker'])
    if r.get('tr') and r.get('mm2') and r['tr'] / r['mm2'] > 3.5e8: r.pop('mm2')

# ---- fill gaps, and mark every filled value so the site can say it is an estimate ----
import statistics
for r in out:
    # In 1956-1984 a chip larger than this could not be made; the source gives the area in square mils or of the package.
    if r.get('mm2') and r['year'] < 1985 and r['mm2'] > 120: r.pop('mm2')
for r in out:
    if r['kind'] == 'sensor': finish_sensor(r)
known = [r for r in out if 'nm' in r]
def near(r, pool, years):
    for y in years:
        q = [x for x in pool if x['kind'] == r['kind'] and abs(x['year'] - r['year']) <= y]
        if len(q) >= 3: return q
    return pool
for r in out:
    if 'nm' not in r:
        # Early memories rarely name their process, so borrow from every kind of chip of the time.
        # So does any kind of chip with fewer than three dated neighbours: a process belongs to its year.
        q = [x for x in known if x['kind'] == r['kind'] and abs(x['year'] - r['year']) <= 1]
        if len(q) < 3 or (r['kind'] == 'memory' and r['year'] < 1985): q = [x for x in known if abs(x['year'] - r['year']) <= 1]
        # Cheap chips stay on old processes for years, so look at their own kind or maker first.
        own = [x for x in known if -6 <= x['year'] - r['year'] <= (3 if r['kind'] == 'mcu' else 1) and (r['kind'] == 'mcu' == x['kind'] or r['maker'] in ('Allwinner', 'NXP', 'Freescale') and x['maker'] == r['maker'])]
        if own: q = [min(own, key=lambda x: abs(x['year'] - r['year']))]
        q = [10000] if r['year'] < 1973 else sorted(x['nm'] for x in q or known)
        r['nm'] = q[len(q) // 2]
        r['guess'] = r.get('guess', '') + 'n'
dense = [r for r in out if r.get('tr') and r.get('mm2') and 'n' not in r.get('guess', '')]
sized = [r for r in out if r.get('mm2')]
for r in out:
    if r.get('mm2'): continue
    if r['kind'] == 'mcu':
        # Makers do not publish these. A few millimetres a side is usual.
        r['mm2'] = 20 if r['year'] < 1990 else 10
        r['guess'] = r.get('guess', '') + 'a'
        continue
    if r['kind'] == 'dsp' and not r.get('big'):
        # The only published area is that of the TMS32010, 43.8 mm2.
        r['mm2'] = 45
        r['guess'] = r.get('guess', '') + 'a'
        continue
    if r.get('tr'):
        q = [x for x in dense if x['kind'] == r['kind'] and 0.8 <= x['nm'] / r['nm'] <= 1.25] or [x for x in dense if 0.75 <= x['nm'] / r['nm'] <= 1.34] or dense
        r['mm2'] = r['tr'] / statistics.median(x['tr'] / x['mm2'] for x in q)
        r['guess'] = r.get('guess', '') + 't'
    else:
        q = near(r, sized, (1, 2, 4, 8, 20))
        r['mm2'] = statistics.median(x['mm2'] for x in q)
        # A processor grows with its cores, so compare silicon per core where both are known.
        each = next((e for y in (2, 4, 8) if len(e := [x['mm2'] / x['big'] for x in sized if x['kind'] == 'cpu' and x.get('big') and abs(x['year'] - r['year']) <= y]) > 3), [])
        if r['kind'] == 'cpu' and r.get('big') and r['year'] > 2004 and len(each) > 3: r['mm2'] = max(80, statistics.median(each) * r['big'])
        if re.search(r'^LEON|^RP2\d|Loongson 1|Godson FCR', r['name']): r['mm2'] = 15
        # Published areas are nearly all of flagship phone chips. Cheaper ones are smaller.
        if r['kind'] == 'soc':
            if re.search(r'QCC|CSR|\bW\d|Watch|Wear|MT2\d\d\d', r['name']): r['mm2'] = 15
            elif not re.search(r'Snapdragon (8|X)|Dimensity 9|Helio X|Exynos (9|2)|Kirin 9|Apple', r['name']): r['mm2'] *= 0.6
        r['guess'] = r.get('guess', '') + 'a'
    # Chips stayed small until wafers and printing machines grew.
    hi = 50 if r['year'] < 1985 else 110 if r['year'] < 1990 else 200 if r['kind'] == 'memory' else 780 if r.get('tr') or r['kind'] != 'soc' else 170
    r['mm2'] = float('%.2g' % min(hi, max(2 if r['kind'] == 'basic' else 4, r['mm2'])))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w') as fh:
    fh.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in out) + '\n]\n')
from collections import Counter
print(len(out), 'chips', dict(Counter(r['kind'] for r in out)))
print('with area', sum(not set('ta') & set(r.get('guess', '')) for r in out), 'with process', sum('n' not in r.get('guess', '') for r in out), 'with transistors', sum('tr' in r for r in out))
