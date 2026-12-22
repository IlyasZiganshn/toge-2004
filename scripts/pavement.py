from pathlib import Path
from PIL import Image
import os
from urllib.request import urlopen
import hashlib
sources={'Diffuse':('diff','fa19772d4817754c3efab708c651f5a8'),'nor_gl':('nor_gl','338da8de636ea36133170578cac82e8e'),'arm':('arm','33820445f43af5e5ee484674b6939271'),'Displacement':('disp','2699b93c9eacfcf2e10582bccf849287')}
maps={}
for key,(suffix,digest) in sources.items():
 p=Path(os.environ.get('TEMP','/tmp'))/('toge-'+key+'.jpg')
 if not p.exists():
  p.write_bytes(urlopen(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_{suffix}_1k.jpg').read())
 assert hashlib.md5(p.read_bytes()).hexdigest()==digest
 maps[key]=Image.open(p)
out=Path('src/pavement')
out.mkdir(exist_ok=True)
maps['Diffuse'].save(out/'stone.webp',quality=86)
maps['nor_gl'].save(out/'micro.webp',quality=92)
Image.merge('RGB',(*maps['arm'].split()[:2],maps['Displacement'])).resize((512,512),Image.Resampling.LANCZOS).save(out/'pores.webp',quality=94)
