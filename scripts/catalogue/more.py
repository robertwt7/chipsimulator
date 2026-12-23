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

# ---- Loongson ----
W = 'Loongson'
for g in page(W):
    h = [x[0].lower() for x in g[0]]
    if not h or h[0] != 'series' or 'model' not in h: continue
    k = {n: next(i for i, x in enumerate(h) if x.startswith(n)) for n in ('model', 'year', 'cores', 'process', 'transistors', 'die size')}
    for r in g[1:]:
        c = [x[0] for x in r]
        if len(c) < len(h) or r[0][1]: continue
        n = re.match(r'\d+', c[k['cores']])
        tr = c[k['transistors']]
        name = clean(re.sub(r'\([^)]*\)', '', c[k['model']]))
        put(('Godson ' if 'odson' in c[0] else 'Loongson ') + name, 'Loongson', year(c[k['year']]), 'cpu', W, nm=nm(c[k['process']]), big=int(n[0]) if n else None,
            tr=num_only(count(tr, 1e6)) if re.match(r'[>~]?\d', tr) else None, mm2=area(c[k['die size']]) if re.match(r'\d', c[k['die size']]) else None)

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

# ---- SPARC ----
W = 'SPARC'
for g in page(W):
    h = [x[0].lower() for x in g[0]]
    if len(g) < 10 or not h[0].startswith('name') or not any('process' in x for x in h): continue
    ip = next(i for i, x in enumerate(h) if 'process' in x); iy = next((i for i, x in enumerate(h) if 'year' in x), None)
    it = next((i for i, x in enumerate(h) if 'transistors' in x), None); ia = next((i for i, x in enumerate(h) if 'die size' in x), None)
    ic = next((i for i, x in enumerate(h) if 'cores' in x), None)
    for r in g[1:]:
        c = [x[0] for x in r]
        if len(c) < len(h) or r[0][1]: continue
        n = re.findall(r'\d+', re.sub(r'×.*', '', c[ic])) if ic else None
        maker = re.match(r'(Fujitsu|Sun|Oracle|TI|Cypress|Ross|LSI|Weitek|Afara|HAL)', c[2] if len(c) > 2 else '')
        t_ = c[it] if it else ''
        put(re.sub(r'\([^)]*\)', '', c[0]), maker[1] if maker else 'Fujitsu' if 'SPARC64' in c[0] else 'Sun', year(c[iy]) if iy else None, 'cpu', W, nm=nm(c[ip]), big=int(n[0]) if n else None,
            tr=num_only(count(t_.split('–')[0].split('-')[0], 1e6)) if re.match(r'[~]?\d', t_) else None, mm2=area(c[ia]) if ia and re.match(r'\d', c[ia]) else None)
