# Run by build.py in its own namespace: image sensors. Their pixels are published, their dies are not.
MODEL = re.compile(r'^((?:IMX|ISX)\d{3})')

def pixels(s):
    m = re.search(r'(\d{3,5})\s*[x×х]\s*(\d{3,5})', s)
    return [int(m[1]), int(m[2])] if m else None
def products(s):
    s = clean(re.sub(r'^List\s+', '', s))
    m = re.match(r'(?:Rear: )?((?:Sony|Samsung|iPhone|Google|Huawei|Xiaomi|LG|Nikon|Fujifilm|GFX|Pentax|DJI|OnePlus|Panasonic|Honor|OPPO|Vivo|Nubia|Asus|ASUS|Moto|BMPCC|Sharp|Lenovo) [A-Za-z0-9α+ -]{2,26}?)(?= (?:and|Sony|Samsung|Xiaomi|iPhone|LG|Huawei|ASUS|Asus|Nikon|Honor|Vivo|OPPO|OnePlus|HTC|Meizu|ZTE|Realme|realme)|[,(]|$)', s)
    return clean(m[1]).replace('GFX 100 GFX 100s', 'Fujifilm GFX 100') if m else None

# ---- Sony ----
W = 'List of Sony Exmor image sensors'
for t, g in enumerate(page(W.replace(' ', '_'))[:3]):
    h = [x[0].lower() for x in g[0]]
    col = lambda *w: next(k for k, x in enumerate(h) if all(v in x for v in w))
    ip = next(k for k, x in enumerate(h) if x in ('pixel size', 'unit cell size'))
    ires, ilay, iy = next(k for k, x in enumerate(h) if 'pixels' in x and k), col('subpixel'), col('release')
    for r in g[1:]:
        c = [x[0] for x in r]
        m = MODEL.match(clean(c[0]))
        if len(c) <= iy or not m or 'Mono' == c[ilay][:4]: continue
        y, px, um = year(c[iy]), pixels(c[ires]), re.match(r'([\d.]+)\s*(?:μm|µm)', c[ip])
        if not (y and px and um): continue
        put('Sony ' + m[1], 'Sony', y, 'sensor', W, px=px, um=float(um[1]), bin=2 if re.search('quad', c[ilay], re.I) or m[1] in ('IMX700',) else 1, lit=('front', 'back', 'stacked')[t], use=products(c[-1]))

# ---- Samsung ----
W = 'ISOCELL'
for g in page(W):
    if len(g) < 40: continue
    h = [x[0].lower() for x in g[0]]
    ip, ik, ic = h.index('pixel size (μm)'), h.index('pixel type'), h.index('color filter')
    for r in g[1:]:
        c = [x[0] for x in r]
        if len(c) < len(h): continue
        y, px, um = year(c[0]), pixels(c[1]), re.match(r'[\d.]+', c[ip])
        if not (y and px and um): continue
        name = clean(re.sub(r'\(.*|/.*|\d{4}\..*', '', c[0]))
        b = 4 if re.search(r'tetra.?2|hexadeca', c[ic], re.I) else 3 if re.search('nona', c[ic], re.I) else 2 if re.search('tetra', c[ic], re.I) else 1
        put('Samsung ' + name, 'Samsung', y, 'sensor', W, px=px, um=float(um[0]), bin=b, lit='front' if 'FSI' in c[ik] else 'stacked' if px[0] * px[1] > 1e7 else 'back', use=products(c[-1]))

# ---- Kodak's CCDs, by the camera each one was first used in ----
W = 'Kodak DCS'
for g in page('Kodak_DCS'):
    if len(g) < 20: continue
    for r in g[2:]:
        c = [x[0] for x in r]
        m = re.match(r'KAF-\w+', c[5])
        if m: put(m[0], 'Kodak', year(c[2]), 'sensor', W, px=pixels(c[6]), um=float(c[8]), path='pixels', phases=2, use=clean('Kodak ' + re.sub(r'\(.*|/.*', '', c[3])))

def finish_sensor(r):
    """The process is not published. Smaller pixels need finer transistors, so guess it from their size, or from the year for CCDs."""
    if r.get('path'): r.setdefault('lit', 'front')
    r['nm'] = (5000 if r['year'] < 1985 else 2000 if r['year'] < 2000 else 1000) if r.get('path') else next(n for u, n in ((0.75, 45), (1.05, 65), (1.7, 90), (2.6, 130), (4, 180), (99, 350)) if r['um'] <= u)
    r['guess'] = 'n'
    r['mm2'] = float('%.3g' % (r['px'][0] * r['px'][1] * r['um'] * r.get('uy', r['um']) / 1e6))
    r['bin'] = r.get('bin', 1)
