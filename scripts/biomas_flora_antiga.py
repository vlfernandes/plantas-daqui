"""Biomas pela versão de 2021 da Flora, para espécies que mudaram de nome. Uso: PYTHONPATH=. python scripts/biomas_flora_antiga.py <pasta do arquivo descompactado>
Mede o acerto nas espécies que já têm bioma e grava em curadoria/biomas-extra.json só o que passa nos filtros."""
import csv,json,sqlite3,collections,sys
csv.field_size_limit(10**9)
D=sys.argv[1].rstrip('/')+'/'
R=str(__import__('pathlib').Path(__file__).resolve().parent.parent)+'/'
def ler(f):
    with open(D+f,encoding='utf-8',newline='') as h:
        r=csv.reader(h,delimiter='\t',quoting=csv.QUOTE_NONE);cab=next(r)
        for l in r: yield dict(zip(cab,l))
print({f:next(ler(f)) for f in('taxon.txt','distribution.txt','speciesprofile.txt')})
sys.path.insert(0,R)
from pathlib import Path
from nativas.flora import load_native_species
import nativas.flora as nf
import re
B={"Amazônia","Caatinga","Cerrado","Mata Atlântica","Pampa","Pantanal"}
raw=[p for p in Path(R,'data/raw').rglob('taxon.txt')];print(raw)
at=load_native_species(raw[0].parent);atual={e.id:e for e in at}
norm=lambda s:re.sub(r'[\s.]+',' ',s or '').strip().lower()
# sinônimos atuais, com autor
sin=collections.defaultdict(set)
rel=collections.defaultdict(set)
tax={int(r['id']):r for r in nf._linhas(raw[0])}
relarq=raw[0].parent/'resourcerelationship.txt'
print(next(iter(nf._linhas(relarq))))
for r in nf._linhas(relarq):
    rr=r.get('relationshipOfResource','')
    if 'inônimo' in rr or 'inonimo' in rr.lower():
        a,b=int(r['id']),int(r['relatedResourceID'])
        for x,y in((a,b),(b,a)):
            if x in atual and y in tax and tax[y]['taxonomicStatus']!='NOME_ACEITO' and tax[y]['taxonRank']=='ESPECIE': sin[x].add(norm(tax[y]['scientificName']))
vt={int(r['id']):r for r in ler('taxon.txt') if r['kingdom']=='Plantae' and r['taxonomicStatus']=='NOME_ACEITO'}
vb=collections.defaultdict(set);vuf=collections.defaultdict(set)
for r in ler('distribution.txt'):
    i=int(r['id'])
    if i not in vt or r['establishmentMeans'].upper()!='NATIVA':continue
    vuf[i].add(r['locationID'][3:])
    try:o=json.loads(r['occurrenceRemarks'] or '{}')
    except: continue
    vb[i]|=set(o.get('phytogeographicDomain',[]))&B
filhos=collections.defaultdict(set)
for i,r in vt.items():
    if r['taxonRank'] in('VARIEDADE','SUB_ESPECIE','FORMA') and r['parentNameUsageID'].isdigit(): filhos[int(r['parentNameUsageID'])]|=vb[i]
pn={norm(r['scientificName']):i for i,r in vt.items() if r['taxonRank']=='ESPECIE'}
def antigo(e):
    ids=set()
    if norm(e.nome_cientifico) in pn: ids.add(pn[norm(e.nome_cientifico)])
    modo='nome' if ids else 'sinonimo'
    if not ids: ids={pn[s] for s in sin[e.id] if s in pn}
    b=set().union(*(vb[i] or filhos[i] for i in ids)) if ids else set()
    return modo,ids,b
falt=[e for e in at if not e.biomas];res={}
for e in falt:
    m,ids,b=antigo(e)
    if b: res[e.id]=(m,ids,b)
print('sem bioma',len(falt),'resolvidas',len(res),collections.Counter(m for m,_,_ in res.values()))
for modo in('nome','sinonimo'):
    ok=ex=n=ig=fal=0
    for e in at:
        if e.biomas:
            m,ids,b=antigo(e)
            if m==modo and b: n+=1;ok+=len(b&set(e.biomas));ex+=len(b-set(e.biomas));fal+=len(set(e.biomas)-b);ig+=b==set(e.biomas)
    print('validacao',modo,'n',n,'iguais',ig,'certos',ok,'a mais',ex,'a menos',fal)
g=json.load(open(R+'curadoria/pesquisa/biomas-externos.json'))['especies']
c=[(set(x['biomas']),res[int(i)][2]) for i,x in g.items() if int(i) in res]
print('GBIF x antiga',len(c),'iguais',sum(a==b for a,b in c),'GBIF afirma e antiga nega',sum(bool(a-b) for a,b in c))
for i in list(res)[:6]: print(atual[i].nome,res[i])
print('------ filtros')
con=sqlite3.connect(R+'data/catalogo.sqlite')
ufb=collections.defaultdict(set)
for uf,b in con.execute('select m.uf,b.bioma from municipio m join municipio_bioma b using(geocodigo)'): ufb[uf].add(b)
def medir(nome,cond,cons=None):
    n=ok=ex=0
    for e in at:
        if not e.biomas: continue
        m,ids,b=antigo(e)
        if m!='sinonimo' or not b: continue
        if e.estados: b=b&set().union(*(ufb[u] for u in e.estados))
        if not b or not cond(e,ids): continue
        n+=1;ok+=len(b&set(e.biomas));ex+=len(b-set(e.biomas))
    alvo=sum(1 for i,(m,ids,b) in res.items() if m=='sinonimo' and cond(atual[i],ids))
    print(nome,'n',n,'precisao',round(ok/max(1,ok+ex),3),'alvo',alvo)
uf=lambda ids:set().union(*(vuf[i] for i in ids))
medir('so estados',lambda e,i:True)
medir('um sinonimo',lambda e,i:len(i)==1)
medir('estados antigos contidos nos atuais',lambda e,i:e.estados and uf(i)<=set(e.estados))
medir('um + contidos',lambda e,i:len(i)==1 and e.estados and uf(i)<=set(e.estados))
medir('estados iguais',lambda e,i:e.estados and uf(i)==set(e.estados))
print('sem estados atuais no alvo',sum(1 for i in res if not atual[i].estados))
print('------ aplicar')
p=R+'curadoria/biomas-extra.json';d=json.load(open(p));gb=g
F={'titulo':'Flora do Brasil 2020, versão de abril de 2021 (Jardim Botânico do Rio de Janeiro)','url':'https://ipt.jbrj.gov.br/jbrj/resource?r=lista_especies_flora_brasil&v=393.285'}
novos=troc=0;conf=[]
for i,(m,ids,b) in sorted(res.items()):
    e=atual[i]
    if e.estados: b=b&set().union(*(ufb[u] for u in e.estados))
    if not b: continue
    k=str(i);x=gb.get(k);herb=set(x['biomas']) if x and x['caminho']=='gbif' else None
    bom=m=='nome' or (e.estados and uf(ids)<=set(e.estados))
    if x and x['caminho']=='texto': continue
    if bom: fim=b
    elif herb and herb<=b: fim=herb   # sem estados na Flora: só o que a lista antiga e os herbários dizem
    else:
        if k in d and herb and herb-b: conf.append((e.nome,sorted(herb),sorted(b)));del d[k]
        continue
    if herb and herb-fim: conf.append((e.nome,sorted(herb),sorted(fim)))
    novos+=k not in d;troc+=k in d
    d[k]={'nome':e.nome,'biomas':sorted(fim),'fonte':F,'evidencia':('Com o mesmo nome' if m=='nome' else 'Sob o nome '+', '.join(vt[t]['scientificName'] for t in sorted(ids))+' (hoje sinônimo)')+('' if bom else '; confirmado por coletas de herbário (GBIF)')+'.'}
print('novos',novos,'trocados',troc,'total',len(d));print('discordâncias',conf)
json.dump(d,open(p,'w'),ensure_ascii=False,indent=1)
