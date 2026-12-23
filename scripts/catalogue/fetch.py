#!/usr/bin/env python3
"""Saves the Wikipedia articles that build.py reads.

Usage: python3 fetch.py <folder> [article ...]
Skips what is already there, and waits between requests because Wikipedia limits them.
"""
import json, os, sys, time, urllib.parse, urllib.request

# build.py looks files up by these names.
PAGES = [
    'Transistor_count', 'Microprocessor_chronology', 'Apple_silicon', 'Exynos', 'HiSilicon', 'Xeon',
    'List of Qualcomm Snapdragon systems on chips', 'List of MediaTek systems on chips',
    'List of Nvidia graphics processing units', 'List of AMD graphics processing units',
    'SPARC', 'Loongson', 'DEC Alpha', 'PA-RISC', 'IBM Power microprocessors', 'Zhaoxin',
    'Rockchip', 'Amlogic', 'OMAP', 'Tegra', 'Atom (system on a chip)', 'Google_Tensor', 'Tensor_Processing_Unit', 'Raspberry Pi',
    'List_of_sound_chips', 'ISOCELL', 'Kodak_DCS',
    # List_of_Sony_Exmor_image_sensors.html comes from https://en.everybodywiki.com, where the article moved. Save it by hand.
]
API = 'https://en.wikipedia.org/w/api.php?'

folder, pages = sys.argv[1], sys.argv[2:] or PAGES
os.makedirs(folder, exist_ok=True)
for page in pages:
    path = f"{folder}/{page.replace('/', '_')}.html"
    if os.path.exists(path):
        print('have', page)
        continue
    query = urllib.parse.urlencode(dict(action='parse', page=page, prop='text', format='json', formatversion=2, redirects=1))
    try:
        with urllib.request.urlopen(urllib.request.Request(API + query, headers={'User-Agent': 'chip-descent-research/1.0'}), timeout=60) as r:
            d = json.load(r)
        if 'error' in d:
            print('no such page', page, d['error'].get('code'))
        else:
            with open(path, 'w') as f:
                f.write(d['parse']['text'])
            print('saved', page)
    except OSError as e:
        print('failed', page, e)
    time.sleep(25)
