from pathlib import Path
from urllib.request import urlopen
import hashlib,io
from PIL import Image
out=Path('src/bark')
out.mkdir(exist_ok=True)
for suffix,digest in [('diff','6669cca520594bdca19f94084984ab72'),('nor_gl','1cad3fe0349a44df2d4d1c2859c79920')]:
 data=urlopen(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_brown_02/bark_brown_02_{suffix}_1k.jpg',timeout=25).read()
 assert hashlib.md5(data).hexdigest()==digest
 Image.open(io.BytesIO(data)).resize((512,512),Image.Resampling.LANCZOS).save(out/(suffix+'.webp'),quality=91)
