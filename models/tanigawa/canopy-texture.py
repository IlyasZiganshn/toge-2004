"""Create one opaque, tiling leaf-mass sample from our own rendered leaf fans; no external image."""
from pathlib import Path
from PIL import Image,ImageOps
import random
d=Path(__file__).resolve().parent
im=Image.open(d.parent/'botany/broadleaf.webp').convert('RGBA');r=random.Random(1977);size=192
c=Image.new('RGBA',(size,size),(46,59,45,255))
for i in range(310):
 h=r.randrange(28,81);m=im.resize((h,h),Image.Resampling.LANCZOS).rotate(r.randrange(360),resample=Image.Resampling.BILINEAR,expand=True);x=r.randrange(size);y=r.randrange(size)
 for X in (x-size,x):
  for Y in (y-size,y):c.alpha_composite(m,(X,Y))
c.convert('RGB').save(d/'crown-mass.webp',quality=86,method=5)
