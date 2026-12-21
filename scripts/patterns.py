"""Build compact geometric descriptors from PokeVision/datos and Generation 9 Pack references (Pillow + NumPy)."""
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

def partial(items,im,species,form):
    # Retain the center and lower markings when a HUD clips the upper edge.
    for top,bottom in ((.19,1),(.18,.79),(0,.8)):
        tile=im.crop((0,round(im.height*top),im.width,round(im.height*bottom)))
        items.append(descriptor(tile,species,form))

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
                if 10195 <= form <= 10227:
                    with Image.open(f) as image:
                        im=image.convert("RGBA")
                        im=im.crop(im.getbbox())
                        partial(items,im,species,form)
                        # The long coils extend behind the menu on the left.
                        if form==10220 and view=="espalda":
                            for left,top,right,bottom in ((.23,.2,1,1),(.15,.15,.82,.84),(.25,.18,.82,1)):
                                tile=im.crop(tuple(round(a*b) for a,b in zip((left,top,right,bottom),im.size*2)))
                                items.append(descriptor(tile,species,form))
                    gifpath=folder.parent/'animado'/(f.stem+'.gif')
                    if gifpath.exists():
                        with Image.open(gifpath) as gif:
                            for j in range(0,gif.n_frames,max(1,(gif.n_frames+4)//5)):
                                gif.seek(j)
                                items.append(descriptor(gif,species,form))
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
        # Generation 9 Pack, including optional backs and shiny palettes.
        # Build a second geometry without the lower edge for large sprites
        # partly hidden by menus. Keep every pose under its original form.
        side='Back' if view=='espalda' else 'Front'
        pack=Path(sys.argv[3])
        for species in [*range(984,996),*range(1005,1011),*range(1020,1025)]:
            folder=Path(sys.argv[1])/f'{species:04d}'/view
            for static in sorted((folder/'estatico').glob('*.png')):
                stem=static.stem
                name={'terapagos-terastal':'TERAPAGOS_1','terapagos-stellar':'TERAPAGOS_2'}.get(stem,stem.upper())
                form=mapping.get(stem,species)
                for suffix in ['','-s','-v','-v-s']:
                    f=pack/f'{name}-{side}{suffix}.png'
                    if not f.exists() and '-v' in suffix: continue
                    with Image.open(f) as raw:
                        im=raw.convert('RGBA')
                        im=im.crop(im.getbbox())
                        factor=3 if side=='Back' and '-v' not in suffix else 2
                        if all(k%factor==0 for k in im.size):
                            im=im.resize(tuple(k//factor for k in im.size),Image.Resampling.NEAREST)
                        items.append(descriptor(im,species,form))
                        if species in (1005,1024):
                            for top,bottom in [(0,.84),(.2,1)]:
                                part=im.crop((0,round(im.height*top),im.width,round(im.height*bottom)))
                                items.append(descriptor(part,species,form))
                animation=folder/'animado'/(stem+'.gif')
                if animation.exists():
                    with Image.open(animation) as gif:
                        for i in range(0,gif.n_frames,max(1,(gif.n_frames+5)//6)):
                            gif.seek(i)
                            items.append(descriptor(gif,species,form))
        # These two animations change wing geometry enough to lose a static match.
        poses=[(249,"lugia",249),(646,"kyurem-black",10022)]
        for species,stem,form in poses:
            with Image.open(Path(sys.argv[1])/f"{species:04d}"/view/"animado"/(stem+".gif")) as gif:
                for j in range(gif.n_frames):
                    gif.seek(j)
                    items.append(descriptor(gif,species,form))
                    if species==249:
                        # Keep the head and body detailed when wings dominate the frame.
                        pose=gif.convert('RGBA')
                        pose=pose.crop(pose.getbbox())
                        if pose.width>1.5*pose.height:
                            for edge in (.14,.25):
                                cut=round(pose.width*edge)
                                items.append(descriptor(pose.crop((cut,0,pose.width-cut,pose.height)),species,form))
        # Generation 9 Pack, numbered forms and both palettes.
        # Keep the form neutral when this pack uses the same pixels for both sexes.
        mega=json.loads((root/'scripts/mega-forms.json').read_text())
        mega.update({'STARMIE':121,'SCOVILLAIN':952,'GLIMMORA':970})
        # Additional poses for crowns, masks and color changes.
        mega.update(json.loads((root/'scripts/legendary-poses.json').read_text()))
        for name,form in mega.items():
            species=form if form<=1025 else catalog[str(form)][0]
            for suffix in ['', 'S']:
                f=Path(sys.argv[4])/f'{side}{suffix}-{name}.png'
                if not f.exists(): f=f.with_suffix('.PNG')
                with Image.open(f) as raw:
                    im=raw.convert('RGBA')
                    im=im.crop(im.getbbox())
                    factor=3 if side=='Back' else 2
                    if all(k%factor==0 for k in im.size):
                        im=im.resize(tuple(k//factor for k in im.size),Image.Resampling.NEAREST)
                    items.append(descriptor(im,species,form))
                    if not suffix and 10278 <= form <= 10326:
                        partial(items,im,species,form)
        items=list(dict.fromkeys(bytes(item) for item in items if item))
        assert len(items)>1200
        out.write(struct.pack('>H',len(items)))
        for item in items:out.write(item)
        print(view,len(items))
    # Central markings for compressed frames, independent of absolute colors.
    for name,box in [('TERAPAGOS_2-Back',(.08,.30,.92,.85)),('ROARINGMOON-Front',(.13,.19,.87,.82))]:
        with Image.open(pack/(name+'.png')) as f:
            im=f.convert('RGBA')
            im=im.crop(im.getbbox())
            bg=Image.new('RGB',im.size,(128,128,128))
            bg.paste(im,mask=im.getchannel('A'))
            patch=bg.crop(tuple(round(x*n) for x,n in zip(box,im.size*2)))
            out.write(patch.resize((20,16),Image.Resampling.BOX).tobytes())

    # Coarse color averages of the raised-wing Charizard X back pose.
    colors=json.loads((root/'scripts/charizard-x-colors.json').read_text())
    out.write(np.asarray(colors,dtype=np.uint8).reshape(16,20,3).tobytes())
    # White Kyurem in overdrive. Include the red cables and white markings.
    with Image.open(Path(sys.argv[4])/'Front-KYUREM_3.png') as f:
        a=np.asarray(f.convert('RGBA'),dtype=float)[38:166,21:181]
        rgb=a[:,:,:3]*a[:,:,3:]/255+128*(1-a[:,:,3:]/255)
        out.write(rgb.reshape(16,8,20,8,3).mean((1,3)).round().astype('uint8').tobytes())
