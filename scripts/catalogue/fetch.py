import json,sys,urllib.request,urllib.parse,time,os
out='wiki'
pages=sys.argv[1:]
for p in pages:
    f=f"{out}/{p.replace('/','_')}.html"
    if os.path.exists(f): print('have',p); continue
    u="https://en.wikipedia.org/w/api.php?"+urllib.parse.urlencode(dict(action='parse',page=p,prop='text',format='json',formatversion=2,redirects=1))
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'chip-descent-research/1.0'}),timeout=60)
        d=json.load(r)
        if 'error' in d: print('ERR',p,d['error'].get('code')); continue
        open(f,'w').write(d['parse']['text']); print('ok',p,len(d['parse']['text']))
    except Exception as e: print('FAIL',p,e)
    time.sleep(25)
