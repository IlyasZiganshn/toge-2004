"""Prepare licensed scan for TŌGE. Source and license: https://polyhaven.com/a/mossy_stone_wall (Amal Kumar, CC0, photographed 2 m patch). No game/reference assets used."""
import json,urllib.request,hashlib,io,tempfile,concurrent.futures
from pathlib import Path as P
from PIL import Image
import numpy as np
out=P(__file__).resolve().parents[2]/"public"/"textures"
def fetch(u):return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'TOGE-2004 independent asset preparation'}),timeout=65).read()
db=json.loads(fetch('https://api.polyhaven.com/files/mossy_stone_wall'))
def produce(pair):
 k,n=pair;props=db[k]['1k']['jpg'];b=fetch(props['url']);assert len(b)==props['size'] and hashlib.md5(b).hexdigest()==props['md5']
 im=Image.open(io.BytesIO(b))
 if k=='Displacement':
  im=im.convert('L').resize((144,144),Image.Resampling.LANCZOS);im.save(out/'ishi-height.png',optimize=True)
 else:
  im=im.convert('RGB');im.save(out/('ishi-'+n+'.webp'),'webp',quality=88 if k=='Diffuse' else 93,method=6)
 return [k,props['url'],hashlib.sha256(b).hexdigest(),im.size]
with concurrent.futures.ThreadPoolExecutor(4) as pool:r=list(pool.map(produce,[('Diffuse','albedo'),('nor_gl','normal'),('arm','arm'),('Displacement','height')]))
(P(__file__).resolve().parent/'ishi-provenance.json').write_text(json.dumps({'asset':'Mossy Stone Wall','author':'Amal Kumar','license':'CC0','license_and_reference':'https://polyhaven.com/a/mossy_stone_wall','capture_scale_metres':2,'components':r},indent=2))
