"""Build low-resolution luminance references from the local sprite sources."""
import gzip,json,struct,sys
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
def load(path):return json.loads((root/path).read_text())
forms=load('src/variants.json')
groups=[(k,v) for k,v in load('scripts/pattern-forms.json').items() if 10195<=v<=10227]
groups+=[(k,v) for k,v in load('scripts/mega-forms.json').items() if 10278<=v<=10326]
with gzip.GzipFile(str(root/'native/models/contrast.gz'),'wb',mtime=0) as out:
 for side,folder in [('Back','espalda'),('Front','frente')]:
  out.write(struct.pack('>H',len(groups)))
  for name,key in groups:
   species=forms[str(key)][0]
   path=(Path(sys.argv[1])/f'{species:04d}'/folder/'estatico'/(name+'.png') if key<10278
         else Path(sys.argv[2])/f'{side}-{name}.png')
   if not path.exists():path=path.with_suffix('.PNG')
   with Image.open(path) as raw:
    im=raw.convert('RGBA')
    im=im.crop(im.getbbox())
    scale=18/max(im.size)
    w,h=[max(1,round(x*scale)) for x in im.size]
    tile=Image.new('L',(20,20),128)
    im=im.resize((w,h),Image.Resampling.BOX)
    tile.paste(im.convert('L'),((20-w)//2,(20-h)//2),im.getchannel('A'))
    out.write(struct.pack('>HH',species,key)+tile.tobytes())
