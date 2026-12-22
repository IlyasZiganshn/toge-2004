from pathlib import Path as P
from PIL import Image
import subprocess,io,json
fetch=lambda url:subprocess.check_output(['curl','-fLsS','--retry','2','--max-time','65',url])
D=P(__file__).resolve().parent
j=json.loads(fetch('https://api.polyhaven.com/files/wood_planks'));r={}
for k,n in [('Diffuse','wood'),('nor_gl','normal'),('Rough','rough')]:
 obj=j[k]['1k']['jpg'];src=obj['url'];im=Image.open(io.BytesIO(fetch(src))).convert('RGB');im.thumbnail((768,768));im.save(D.parent.parent/'public'/'textures'/f'kaido-wood-{n}.webp',quality=88,method=4);r[n]=src
(D/'wood-license.json').write_text(json.dumps(dict(title='Wood Planks',author='Amal Kumar',license='CC0',source='https://polyhaven.com/a/wood_planks',maps=r),indent=2))
