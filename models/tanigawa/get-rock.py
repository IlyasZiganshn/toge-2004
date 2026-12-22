from pathlib import Path as P
from PIL import Image
import subprocess,io,json
fetch=lambda url:subprocess.check_output(['curl','-fLsS','--retry','2','--max-time','65',url])
D=P(__file__).resolve().parent
j=json.loads(fetch('https://api.polyhaven.com/files/rock_face_04'));r={}
for k,n in [('Diffuse','albedo'),('nor_gl','normal'),('Rough','rough'),('Displacement','height')]:
 obj=j[k]['1k']['jpg'];src=obj['url'];im=Image.open(io.BytesIO(fetch(src))).convert('RGB');im.thumbnail((768,768));im.save(D.parent.parent/'public'/'textures'/f'tanigawa-schist-{n}.webp',quality=88,method=4);r[n]=src
(D/'rock-license.json').write_text(json.dumps(dict(title='Rock Face 04',author='Dimitrios Savva',license='CC0',source='https://polyhaven.com/a/rock_face_04',maps=r),indent=2))
