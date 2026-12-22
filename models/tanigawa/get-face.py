"""Fetch the original CC0 photogrammetry with its own UV and bake physically consistent lightweight derivatives."""
import subprocess as S,json,io
from pathlib import Path as P
from PIL import Image
D=P(__file__).resolve().parent;dst=P('/tmp/tani-scan');dst.mkdir(exist_ok=True);get=lambda u: S.check_output(['curl','-fsSL','--retry','2','--max-time','60',u])
root=json.loads(get('https://api.polyhaven.com/files/rock_face_02'))['gltf']['1k']['gltf'];src=json.loads(get(root['url']))
for file,info in root['include'].items():
 p=dst/file;p.parent.mkdir(exist_ok=True,parents=True);b=get(info['url']);
 if file.endswith('.jpg'):
  im=Image.open(io.BytesIO(b));im.thumbnail((768,768));im.save(p,quality=86,optimize=True)
 else:p.write_bytes(b)
(dst/'source.gltf').write_text(json.dumps(src))
(D/'outcrop-license.json').write_text(json.dumps(dict(source='https://polyhaven.com/a/rock_face_02',authors=['Dario Barresi','Rico Cilliers'],license='CC0',referenceWidthMetres=4.9,files=root),indent=2))
print([(n.get('name'),n.get('scale'),n.get('rotation')) for n in src['nodes']],flush=True)
