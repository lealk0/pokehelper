"""Build compact geometric descriptors from PokeVision/datos and the Goodra back view directory (Pillow + NumPy)."""
import sys, json, struct, gzip
from pathlib import Path
import numpy as np
from PIL import Image

def descriptor(file, species, form):
    im=(file if isinstance(file,Image.Image) else Image.open(file)).convert('RGBA')
    im=im.crop(im.getbbox())
    if max(im.size)>120: im.thumbnail((120,120), Image.Resampling.NEAREST)
    a=np.array(im)
    y,x=np.where(a[:,:,3]>=128)
    if len(x)<30: return None
    colors=a[y,x,:3].astype(int)
    bins,ids,counts=np.unique(colors//8,axis=0,return_inverse=True,return_counts=True)
    ids=ids.ravel()
    order=counts.argsort()[::-1][:14]
    if len(order)<3: return None
    # Sample the less common markings too, even on large, solid-color sprites.
    rng=np.random.default_rng(1337)
    weight=counts[ids]**-.48
    weight[~np.isin(ids,order)]=0
    idx=rng.choice(len(x),min(160,np.count_nonzero(weight)),False,p=weight/weight.sum())
    out=bytearray(struct.pack('>HHBBBB',species,form,*im.size,len(order),len(idx)))
    inverse={}
    for j,i in enumerate(order):
        mask=ids==i
        out.extend(struct.pack('>BBBHff',*np.round(colors[mask].mean(0)).astype(int),counts[i],x[mask].mean()+.5,y[mask].mean()+.5))
        inverse[i]=j
    for k in idx:out.extend([x[k],y[k],inverse[ids[k]]])
    return out

root=Path(__file__).resolve().parents[1]
catalog=json.loads((root/'src/variants.json').read_text())
mapping=json.loads((root/'scripts/pattern-forms.json').read_text())
with gzip.GzipFile(str(root/'native/models/patterns.gz'),'wb',mtime=0) as out:
    for view in ['espalda','frente']:
        items=[]
        for species in range(1,1026):
            folder=Path(sys.argv[1])/f'{species:04d}'/view/'estatico'
            for f in sorted(folder.glob('*.png')):
                if '-' in f.stem and f.stem not in mapping: continue
                form=mapping.get(f.stem,species)
                if form>=10000:assert catalog[str(form)][0]==species
                rec=descriptor(f,species,form)
                if rec:items.append(rec)
        if view=='espalda':
            # Sample distinct shell poses. Keep the optional alternate art and
            # shiny palettes in the same species/form group for margin scoring.
            base=Path(sys.argv[1])/'0706'/view
            with Image.open(base/'animado/goodra-hisui.gif') as gif:
                for i in range(0,gif.n_frames,5):
                    gif.seek(i)
                    items.append(descriptor(gif,706,10242))
            for name in ['Back-v-h','Back-v-s-h','Back-s-h']:
                items.append(descriptor(Path(sys.argv[2])/(name+'.png'),706,10242))
        assert len(items)>1200
        out.write(struct.pack('>H',len(items)))
        for item in items:out.write(item)
        print(view,len(items))
