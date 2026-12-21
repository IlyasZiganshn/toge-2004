from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
from subprocess import check_output
import json
version=json.loads(Path("package.json").read_text())["version"].removesuffix('.0')
for project in [False,True]:
 path=Path('..')/("Toge-2004-"+("project" if project else "play")+"-v"+version+".zip")
 with ZipFile(path,'w',ZIP_DEFLATED) as z:
  if project:
   for f in check_output(["git","ls-files"],text=True).splitlines():
    z.write(f)
  else:
   for f in ['README.md','LICENSES.md','KNOWN_ISSUES.md','ASSET_REGISTRY.md']:
    z.write(f)
  for f in Path('dist').rglob('*'):
   if f.is_file(): z.write(f,f if project else f.relative_to('dist'))
 with ZipFile(path) as z:
  assert z.testzip() is None
  assert ('dist/Play.html' if project else 'Play.html') in z.namelist()
  print(path,len(z.namelist()),path.stat().st_size)
