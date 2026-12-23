# Run by build.py in its own namespace: lists with less regular tables.

# ---- AMD and ATI graphics ----
W = 'List of AMD graphics processing units'
DIE = re.compile(r'\b((?:R|RV|RS|RC)\d{3}|Rage \d(?: Pro)?|Cedar|Redwood|Juniper|Cypress|Caicos|Turks|Barts|Cayman|Cape Verde|Pitcairn|Tahiti|Oland|Bonaire|Hawaii|Tonga|Fiji|Weston|Topaz|Polaris \d+|Vega \d+|Navi \d+|Arcturus|Aldebaran|Hollywood|Xenos|Mars|Lexa|Ellesmere|Baffin|Weston)\b')
SAME = {'Rage 6': 'R100', 'R680': 'RV670', 'R700': 'RV770', 'RV711': 'RV710', 'Vega 56': 'Vega 10', 'Vega 64': 'Vega 10', 'Vega 48': 'Vega 10', 'Vega 16': 'Vega 12', 'Vega 20': 'Vega 20',
        'Polaris 20': 'Polaris 10', 'Polaris 30': 'Polaris 10', 'Polaris 21': 'Polaris 11', 'Polaris 31': 'Polaris 11', 'Polaris 23': 'Polaris 12', 'RV830': 'Redwood', 'Lexa': 'Polaris 12', 'Baffin': 'Polaris 11', 'Ellesmere': 'Polaris 10', 'Topaz': 'Weston', 'Mars': 'Oland'}
SKIP = {'Weston', 'Hollywood', 'Xenos', 'Aldebaran'}
found = {}
for g in page(W):
    if len(g) < 4: continue
    h = [x[0].lower() for x in g[0]]
    if not h[0].startswith('model'): continue
    col = lambda *w: next((k for k, x in enumerate(h) if any(v in x for v in w)), None)
    il, iff, it, ia = col('launch', 'release'), col('fab', 'architecture'), col('transistors'), col('die size')
    icode, icfg = col('code name', 'codename'), next((k for k, x in enumerate(h) if 'config' in x or x == 'core'), None)
    for r in g[1:]:
        c = [x[0] for x in r]
        if r[0][1] and r[-1][1] or len(c) < 6 or c[0] == c[1]: continue
        get = lambda k: c[k] if k is not None and k < len(c) else ''
        m = DIE.search(get(icode)) or DIE.search(c[0])
        y = year(get(il))
        if not m or not y: continue
        code = SAME.get(m[1], m[1])
        if code in SKIP: continue
        both = get(it)
        if it == ia and it is not None:
            mt = re.search(r'([\d.,]+)\s*(?:×\s*10\s*(6|9)|(billion|million))', both)
            tr = num(mt[1]) * (1e9 if mt[2] == '9' or mt[3] == 'billion' else 1e6) if mt else None
            ma = re.search(r'~?([\d.]+)\s*mm', both)
            mm2 = float(ma[1]) if ma else None
        else:
            tr = count(both, 1e6) if both and not BAD.match(clean(both)) else None
            mm2 = area(get(ia)) if get(ia) and not BAD.match(clean(get(ia))) else None
        if 'chiplet' in ' '.join(h) and 'GCD' in ' '.join(c): tr = mm2 = None
        cus = re.search(r'(\d+)\s*CU', get(icfg))
        prod = clean(re.sub(r'\([^)]*\)', '', c[0]))
        f = found.setdefault(code, {'year': y, 'also': []})
        f['year'] = min(f['year'], y)
        for k, v in (('nm', nm(get(iff))), ('tr', tr), ('mm2', mm2)):
            if v: f.setdefault(k, v)
        if cus: f['units'] = max(f.get('units', 0), int(cus[1]))
        if prod not in f['also']: f['also'].append(prod)
have = {re.sub(r'[^a-z0-9]', '', w.lower()): r for r in recs if r['kind'] == 'gpu' and re.search('AMD|ATI', r['maker']) for w in [r['name'], *DIE.findall(r['name'])]}
for code, f in found.items():
    old = have.get(re.sub(r'[^a-z0-9]', '', code.lower()))
    also = f.pop('also')
    y = f.pop('year')
    if old:
        for k, v in f.items(): old.setdefault(k, v)
        old['also'] = also
    else:
        put(f"{'ATI' if y < 2010 else 'AMD'} {code}", 'ATI' if y < 2010 else 'AMD', y, 'gpu', W, **f)
        k = key(f"{'ATI' if y < 2010 else 'AMD'} {code}", 'ATI' if y < 2010 else 'AMD')
        if k in index: index[k]['also'] = also

# ---- early ATI boards, sold under the chip's own name ----
for t in (2, 3, 4):
    g = page(W)[t] if len(page(W)) > t else []
    iff = next((k for k, x in enumerate(g[0]) if x[0].startswith('Fab')), 2) if g else 2
    for r in g[2:]:
        c = [x[0] for x in r]
        if len(c) > 5 and not r[0][1]: put('ATI ' + clean(c[0]), 'ATI', year(c[1]), 'gpu', W, nm=nm(c[iff].split(',')[0]))

# ---- Xeon by code name ----
W = 'Xeon'
for g in page(W):
    if len(g) < 5 or len(g[1]) < 4 or g[1][0][0] != 'Node': continue
    for r in g[2:]:
        c = [x[0] for x in r]
        for a in (1, 4):
            if len(c) > a + 2 and re.match(r'[A-Z]', clean(c[a])) and year(c[a + 2]):
                n = re.findall(r'\d+', c[a + 1])
                put('Xeon “' + clean(re.split(r'[/(]', c[a])[0]) + '”', 'Intel', year(c[a + 2]), 'cpu', W, nm=nm(c[0]), big=int(n[-1]) if n else None)

# ---- tables with one chip per row ----
UNITS = {'um': 1000, 'nm': 1}
brand_of = lambda m: re.split(r'[ ,/-]', m.lower().replace('hewlett', 'hp'))[0]

def add(name, maker, yr, kind, src, **f):
    """Like put, but first looks for the same silicon under another name, and fills its gaps."""
    if not yr or BAD.match(clean(name)): return
    f = {k: v for k, v in f.items() if v is not None}
    words = {w for w in re.split(r'[^a-z0-9+]+', clean(name).lower().replace(maker.lower(), '')) if re.search(r'\d', w)}
    near = [r for r in recs if brand_of(r['maker']) == brand_of(maker) and r['kind'] == kind and abs(r['year'] - yr) <= 2]
    def same(r):
        for a in ('tr', 'mm2'):
            if a in f and a in r and not 0.9 < f[a] / r[a] < 1.11: return False
        if 'nm' in f and 'nm' in r and not 0.8 < f['nm'] / r['nm'] < 1.25: return False
        have = {w for w in re.split(r'[^a-z0-9+]+', r['name'].lower()) if re.search(r'\d', w)}
        return bool(words & have) or key(name, maker) == key(r['name'], r['maker'])
    old = next((r for r in near if same(r)), None)
    if old:
        for k, v in f.items(): old.setdefault(k, v)
        return
    put(name, maker, yr, kind, src, **f)

def rows(src, test, columns, make, kind='cpu', process='nm', million=True):
    """columns maps year/nm/tr/mm2/big/gpu to a word in the header. make(cells) gives (name, maker)."""
    for g in page(src):
        if len(g) < 3: continue
        two = g[1][0][0] == g[0][0][0]
        h = [(x[0] + ' ' + (g[1][i][0] if two and i < len(g[1]) else '')).lower() for i, x in enumerate(g[0])]
        if not test(h): continue
        at = {k: next((i for i, x in enumerate(h) if re.search(w, x)), None) for k, w in columns.items()}
        for r in g[1:]:
            c = [x[0] for x in r]
            if len(c) < len(h) - 1 or c[0] == g[0][0][0] or c[0] == c[1] == c[2]: continue
            get = lambda k: c[at[k]] if at.get(k) is not None and at[k] < len(c) else ''
            digits = lambda k: re.match(r'[~>＞≈ ]*\d', get(k))
            who = make(c)
            if not who or re.search(r'slated|cancel', ' '.join(c), re.I): continue  # announced but never sold
            size = None
            if digits('nm'):
                size = nm(get('nm')) if re.search(r'nm|[μµ]m', get('nm')) else num(re.search(r'[\d.]+', get('nm'))[0]) * UNITS[process]
            t_ = get('tr').replace('＞', '')
            if at.get('tr') is not None and digits('tr'):
                t_ = num_only(count(t_ if re.search(r'[MB]\b', t_) else re.split(r'[–-]', t_)[0], 1e6 if million else 1))
            else: t_ = None
            cores_ = [int(x) for x in re.findall(r'\d+', re.split(r'[(]', get('big'))[0])] if at.get('big') is not None else []
            # SPARC writes threads per core x cores = total.
            if re.search(r'\d[×x]\(?\d+.*=', get('big')): cores_ = [int(re.search(r'[×x]\(?(\d+)', get('big'))[1])]
            mp = re.search(r'M[PC](\d+)', get('gpu')) if at.get('gpu') is not None else None
            cores_ = [x for x in cores_ if 0 < x < 400]
            pair_ = '+' in get('big') and len(cores_) == 2
            add(*who, year(get('year')), kind, src, nm=size, tr=t_, mm2=area(get('mm2')) if digits('mm2') else None,
                big=(cores_[0] if pair_ else cores_[-1]) if cores_ else None, small=cores_[1] if pair_ else None, gpu=int(mp[1]) if mp else None)

bare_name = lambda s: clean(re.sub(r'\([^)]*\)', '', s))
rows('Loongson', lambda h: h[0].startswith('series'), dict(year='year', nm='process', tr='transistors', mm2='die size', big='cores'),
     lambda c: (('Godson ' if 'odson' in c[0] else 'Loongson ') + bare_name(c[1]), 'Loongson'))
def sparc(c):
    m = re.search(r'Fujitsu|Sun|Oracle|TI\b|Ross|Solbourne|MCST|NUDT|Atmel|Cobham Gaisler', c[1])
    if c[1] == 'Various': return None
    return clean(c[0]), {'TI': 'Texas Instruments'}.get(m[0], m[0]) if m else 'Fujitsu'
rows('SPARC', lambda h: h[0].startswith('name (code'), dict(year='year', nm='process', tr='transistors', mm2='die size', big='total threads'), sparc)
rows('DEC Alpha', lambda h: h[0].startswith('model') and 'model number' in h[1], dict(year='^year', nm='process', tr='transistors', mm2='die size'),
     lambda c: (f'Alpha {c[1]} ({c[0]})', 'DEC') if re.match(r'\d', c[1]) else None, process='um')
rows('PA-RISC', lambda h: len(h) > 8 and 'marketing' in h[2], dict(year='^year', nm='process', tr='transistors', mm2='die size'),
     lambda c: (f'{c[2].replace("(+)", "")} ({c[1]})' if c[2].startswith('PA') else f'PA-RISC {c[1]}', 'Hewlett-Packard'), process='um')
rows('IBM Power microprocessors', lambda h: h[0].startswith('name') and any('fab' in x for x in h), dict(year='introduced', nm='fab', tr='transistors', mm2='die size', big='cores'),
     # Early ones are sets of eight or more chips, so their totals describe no single die.
     lambda c: None if re.search(r'\d chips|dies', c[12]) else (clean(c[0]), 'IBM'))
soc_list = lambda h: h[0].startswith('model number') and any('fab' in x for x in h)
SOC = dict(year='avail', nm='fab', big='cores', gpu='gpu.*μarch')
rows('Rockchip', soc_list, SOC, lambda c: (re.split(r' ', clean(c[0]))[0], 'Rockchip'), kind='soc')
rows('Amlogic', soc_list, SOC, lambda c: (re.split(r'[ ,]', clean(c[0]))[0], 'Amlogic'), kind='soc')
rows('OMAP', lambda h: h[0].startswith(('model', 'soc')) and any('avail' in x for x in h), dict(year='avail', nm='fab', big='# cores'), lambda c: (clean(c[0]), 'Texas Instruments'), kind='soc')
rows('Atom (system on a chip)', lambda h: 'fabrication' in h[1], dict(year='avail', nm='fabrication', big=r'^$'),
     lambda c: (bare_name(c[0]), 'Intel') if c[0].startswith('Atom') else None, kind='soc')
rows('Zhaoxin', lambda h: h[0].startswith('family') and 'year' in h[3], dict(year='year', nm='process', big='cores'), lambda c: (re.split(r' KH-| / ', bare_name(f'{c[0]} {c[2]}'))[0].strip() if 'server' not in c[2] or 'consumer' in c[2] else bare_name(f'{c[0]} {c[2]}'), 'Zhaoxin'))

# ---- tables with one chip per column ----
def columns(src, test, kind, maker, name, **find):
    for g in page(src):
        if not test(g): continue
        line = {k: next((r for r in g if re.search(w, ' '.join(x[0] for x in r[:2]), re.I)), None) for k, w in find.items()}
        for i in range(1, len(g[0])):
            get = lambda k: line[k][i][0] if line.get(k) and i < len(line[k]) else ''
            who = name(get, g[0][i][0])
            if not who: continue
            p = [int(x) for x in re.findall(r'(\d+)\s*[×x]', get('big'))]
            m = re.fullmatch(r'\d+', get('mm2'))
            add(who, maker, year(get('year')), kind, src, nm=nm(get('nm')) if 'nm' in get('nm') else None, mm2=int(m[0]) if m else None, big=sum(p) if p else None)
columns('Google_Tensor', lambda g: any('G1' in x[0] for x in g[0]) and len(g) > 5, 'soc', 'Google', lambda get, top: f'Tensor {top.split(" ")[0]}' if re.match(r'G\d', top) else None, year='launch date', nm='fabrication')
columns('Tensor_Processing_Unit', lambda g: any(x[0] == 'v1' for x in g[0]), 'ai', 'Google', lambda get, top: f'TPU {top}' if '/' not in top else None, year='date introduced', nm='process node', mm2='die size')
PI_YEAR = {'RP2040': 2021, 'RP2350A': 2024}  # the board and its chip came out together
for g in page('Raspberry Pi'):
    fab, chip = (next((r for r in g if r and re.match(w, r[0][0])), None) for w in ('Fabrication', 'SoC$'))
    if not fab or not chip: continue
    for a, b in zip(fab[1:], chip[1:]):
        if b[0] in PI_YEAR: add(b[0].rstrip('A'), 'Raspberry Pi', PI_YEAR[b[0]], 'soc', 'Raspberry Pi', nm=nm(a[0]), big=2)

TEGRA_YEAR = {'T25': 2011, 'T30/T33': 2011, 'T114': 2013, 'T124': 2014, 'T132': 2014, 'T210': 2015, 'T214': 2019, 'T186': 2016, 'T194': 2018, 'T234': 2022, 'T264': 2025}
for g in page('Tegra'):
    if g[0][0][0] != 'Generation' or len(g[0]) < 10: continue
    by = {r[1][0]: r for r in g}
    for i in range(2, len(g[0])):
        code = by['Models'][i][0]
        if code not in TEGRA_YEAR: continue
        p = [int(x) for x in re.findall(r'(\d+)(?:\+1)?\s*×', by['Cores'][i][0])]
        add(f"{bare_name(g[0][i][0])} ({code.split('/')[0]})", 'Nvidia', TEGRA_YEAR[code], 'soc', 'Tegra', nm=nm(by['Process'][i][0]), big=p[0] if p else None, small=p[1] if len(p) > 1 else None)

# ---- sound chips ----
W = 'List_of_sound_chips'
# Not chips of their own, never sold, or here already as something else.
NOT = re.compile(r'AMY|High Definition Audio|Flipper|MCPX|Reality Signal|LR35902|SM8521|2A03|TIA|VIC \(|TED \(|LPC Speech|VDP PSG|SPC700|VIDC20|SDMA|^RC$|SID \(|POKEY|MM54104|MIKEY|HuC6280')
RENAME = {'MOS Technology 8364 "Paula"': '8364 “Paula”', 'Digitalker MM54104': 'MM54104 “Digitalker”', 'Jerry': 'Jerry'}
heard = {}
for g in page(W):
    if len(g) < 5 or 'Chip' not in g[0][1][0]: continue
    h = [x[0] for x in g[0]]
    iu = h.index('Applications') if 'Applications' in h else None
    # One table counts operators first. Several of them make one voice.
    iv = next(k for k, x in enumerate(h) if 'hannels' in x)
    for r in g[1:]:
        c = [x[0] for x in r]
        if len(c) < len(h) - 1 or NOT.search(c[1]) or not re.fullmatch(r'(19|20)\d\d', c[2]): continue
        maker = re.sub(r', Inc\.|, Ltd\.| Ltd\.| Corporation| Electric Industry', '', c[0]).split(' / ')[0]
        if maker == 'Hudson Soft': continue
        name = RENAME.get(c[1], c[1])
        aka = re.search(r'\(a\.k\.a\. ([^)]+)\)', name)
        name = re.sub(r'\s*\([^)]*\)', '', name).split(' / ')[0]
        name = re.sub(rf'^{re.escape(maker)} ', '', name) + (f' ({aka[1]})' if aka else '')
        use = re.split(r'[,;(]', re.sub(r'\([^)]*\)', '', c[iu]))[0].strip() if iu else ''
        k = (maker, name)
        old = heard.setdefault(k, {'year': int(c[2]), 'use': use})
        if c[iv].isdigit(): old.setdefault('voices', int(c[iv]))
        if (p := re.search(r'([\d.]+) ?μm', ' '.join(c[iv:]))): old['nm'] = float(p[1]) * 1000
        old['year'] = min(old['year'], int(c[2]))
print('sound chips listed', len(heard))
for (maker, name), f in heard.items():
    y = f.pop('year')
    f['use'] = re.sub(r'^(Some|Several|Certain|Various|Most) ', '', f['use'])
    f['use'] = f['use'][:1].upper() + f['use'][1:]
    if len(f['use']) < 5 or len(f['use']) > 60: f.pop('use')
    # Nobody published sizes. Chips of this kind were small and cheap.
    put(name, maker, y, 'sound', W, mm2=20 if y < 1990 else 12, guess='a', **f)
