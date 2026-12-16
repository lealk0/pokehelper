"""Build the bundled national index from PokeAPI data/v2/csv (default forms)."""
import csv, json, sys
from pathlib import Path
from collections import defaultdict

root=Path(sys.argv[1])
def rows(name):
    with (root/(name+'.csv')).open(encoding='utf-8') as f:
        reader=csv.reader(f)
        next(reader)
        yield from reader
def nums(name):
    return [[int(x or 0) for x in r] for r in rows(name)]
def save(name,data):
    Path('src/'+name+'.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')

names={(int(i),lang):n for i,lang,n,_ in rows('pokemon_species_names')}
abilities={(int(i),lang):n for i,lang,n in rows('ability_names')}
sizes={int(r[0]):list(map(int,r[3:5])) for r in rows('pokemon') if r[7]=='1'}
stats=defaultdict(lambda:[0]*6)
types=defaultdict(list)
slots=defaultdict(lambda:[0]*3)
for i,k,v,_ in nums('pokemon_stats'):
    stats[i][k-1]=v
for i,k,s in sorted(nums('pokemon_types'),key=lambda r:r[-1]):
    types[i].append(k)
for i,k,h,s in nums('pokemon_abilities'):
    slots[i][s-1]=k
records=[]
for r in rows('pokemon_species'):
    i=int(r[0])
    assert i==len(records)+1 and min(stats[i])>0 and types[i] and slots[i][0]
    records.append([names[i,'9'],int(r[2]),int(r[3] or 0),*sizes[i],stats[i],types[i],slots[i]])
assert len(records)==1025
save('national',records)
past=defaultdict(list)
for i,g,k,v,_ in nums('pokemon_stats_past'):
    if g in range(3,9) and i<=1025: past[i].append([g,0,k-1,v])
for i,g,v,h,s in nums('pokemon_abilities_past'):
    if g in range(3,9) and i<=1025: past[i].append([g,1,s-1,v])
oldtypes=defaultdict(list)
for i,g,v,s in sorted(nums('pokemon_types_past'),key=lambda r:r[-1]):
    if g in range(3,9) and i<=1025: oldtypes[i,g].append(v)
for (i,g),v in oldtypes.items(): past[i].append([g,2,*v])
for changes in past.values(): changes.sort(reverse=True)
chart=[[100]*19 for _ in range(19)]
for a,d,m in nums('type_efficacy'): chart[a][d]=m
save('rules',dict(past=past,chart=chart,oldChart=[r for r in nums('type_efficacy_past') if r[-1]>=3],
    abilities={i:[abilities.get((i,'7'),n),n] for (i,l),n in abilities.items() if l=='9'},
    es={i:n for (i,l),n in names.items() if l=='7' and n!=names[i,'9']}))
