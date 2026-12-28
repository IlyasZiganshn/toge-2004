"""Retain the W03/W04 native menu, cockpit, bridge and foliage fixtures.
Only adapt the mesh label in the *fixture* to W05's actual name; additionally verify
that the two new links are present and that the bundled lake database was fetched.
"""
from pathlib import Path
from build_world05 import HERE,once
p=HERE.parent/'haruna-world03/check_native_ui.py'
s=once(p.read_text(),"script.write_text(s);", """s=once(s,'Shakemachi 33/126 — connected road contact triangles','Shakemachi 33/126/28 — connected road contact triangles')
  s=once(s,"const loadCount=assetReads.length,", """ + repr("""assert.ok(assetReads.includes('lake/haruna-lake.json'));for(const key of ['lake/LAKE-LICENCES.md','lake/lake-osm-snapshot.json'])assert.ok(notice.children.some(n=>n?.href===pathToFileURL(path.join(assets,key)).href));
 const loadCount=assetReads.length,""") + """)
  script.write_text(s);""")
exec(compile(s,str(p),'exec'),{'__name__':'__main__','__file__':str(p)})
