# Prints every table in a saved page: header rows and the first rows, spans expanded.
import sys,re,json
from html.parser import HTMLParser
class P(HTMLParser):
    def __init__(s): super().__init__(); s.t=[];s.stack=[];s.cell=None;s.skip=0
    def handle_starttag(s,n,a):
        a=dict(a)
        if n=='table': s.stack.append({'rows':[], 'cap':''})
        elif n=='tr' and s.stack: s.stack[-1]['rows'].append([])
        elif n in('td','th') and s.stack and s.stack[-1]['rows']:
            def num(k):
                m=re.match(r'\d+',a.get(k,'1') or '1'); return max(1,int(m[0])) if m else 1
            s.cell={'x':'','h':n=='th','c':num('colspan'),'r':num('rowspan'),'v':a.get('data-sort-value')}; s.stack[-1]['rows'][-1].append(s.cell)
        elif n in('style','script') or (n=='sup' and 'reference' in a.get('class','')): s.skip+=1; s.sk=n
        elif n=='br' and s.cell is not None: s.cell['x']+=' '
        elif n=='span' and s.skip==0 and 'display:none' in (a.get('style') or '').replace(' ',''): pass
    def handle_endtag(s,n):
        if s.skip and n==getattr(s,'sk',''): s.skip-=1; return
        if n in('td','th'): s.cell=None
        elif n=='table' and s.stack: s.t.append(s.stack.pop()); s.cell=None
    def handle_data(s,d):
        if s.cell is not None and not s.skip: s.cell['x']+=d
def grid(t):
    g=[];carry={}
    for r in t['rows']:
        row=[];c=0;it=iter(r);cell=next(it,None)
        while cell is not None or c in carry:
            if c in carry:
                x,n=carry[c]; row.append(x); 
                if n>1: carry[c]=(x,n-1)
                else: del carry[c]
                c+=1; continue
            v=(re.sub(r'\s+',' ',cell['x']).strip(),cell['h'])
            for _ in range(min(cell['c'],40)):
                row.append(v)
                if cell['r']>1: carry[c]=(v,cell['r']-1)
                c+=1
            cell=next(it,None)
        g.append(row)
    return g
def load(f):
    p=P(); p.feed(open(f).read()); return [grid(t) for t in p.t]
if __name__=='__main__':
    for i,g in enumerate(load(sys.argv[1])):
        if len(g)<3: continue
        print(f'--- table {i} rows {len(g)}')
        for r in g[:int(sys.argv[2]) if len(sys.argv)>2 else 3]: print('  | '.join(x[0][:28] for x in r)[:330])
