"""Compose the Part II candidate against the actual immutable fuel Pages entry.

No network, Node packages, existing previews or repository refs are modified.
Optional offline assembly validates the complete historical asset closure.
"""
import argparse
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'next'))
sys.path.insert(0,str(HERE.parent))
from build_fuel import BASE_MODULES, NEW_MODULES as FUEL_MODULES, blob, once, verified
from build_astra import assemble
import astra_part2_botany as grass
import astra_part2_drainage as drains
import astra_part2_environment as shelter
import astra_part2_route as atlas
import astra_part2_signage as signs

BASE='root-v2-astra-fuel'
ENTRY='game-fuel-c003c01f750f6ebb.js'
PINS={'index.html':'26ca91e47bfe88cc3338ede987c94f01bd9499ce',
      'asset-origins.json':'68820c361b8d943f1274590193217ca8f38cbdd0',
      'assets/'+ENTRY:'c003c01f750f6ebb3630f9193b2a3dfa85002690'}
DEFAULT_NAME='root-v2-part2-world-01'
class Modules(HTMLParser):
    def __init__(self):super().__init__();self.src=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='script' and a.get('type')=='module' and 'src' in a:self.src.append(a['src'])

def build(base,out,name=DEFAULT_NAME):
    if not re.fullmatch('root-v2-part2-[a-z0-9][a-z0-9-]*',name):
        raise ValueError('Use a new root-v2-part2-* name; refusing historical preview paths')
    if out.exists() or base.resolve() in out.resolve().parents:
        raise ValueError('Output must be new and outside the input')
    inp={k:verified(base/k,v) for k,v in PINS.items()}
    manifest=json.loads(inp['asset-origins.json'])
    if manifest['logicalSnapshot']!=BASE:raise ValueError('Wrong parent snapshot')
    resources=manifest['resources']
    def prefix(snapshot):return '/toge-2004/preview/'+snapshot+'/'
    def check_entry(html,path):
        parser=Modules();parser.feed(html)
        if parser.src!=[path]:raise ValueError('Unexpected HTML module entrypoint')
    original=inp['index.html'].decode('utf-8')
    old_url=prefix(BASE)+'assets/'+ENTRY
    check_entry(original,old_url)
    source=inp['assets/'+ENTRY].decode('utf-8')
    # Botany locates the original adjacent signage anchor; it must run first.
    source=grass.patch(source,once)
    source=signs.patch(source,once)
    source=drains.patch(source,once)
    source=shelter.patch(source)
    script=atlas.patch(source).encode('utf-8')
    entry='assets/game-part2-'+blob(script)[:16]+'.js'
    html=once(original,old_url,prefix(name)+entry)
    # Add a visible attribution / liability notice without mutating the historical asset.
    notice='credits/COPERNICUS-NOTICE.txt'
    anchor='AE86: Martin Trafas · CC BY 4.0 · Credits</a>'
    html=once(html,anchor,anchor+'<br><a href="'+prefix(name)+notice+'" target="_blank" rel="noopener noreferrer" style="color:inherit">Copernicus WorldDEM-30 · Рельеф / Terrain data notice</a>')
    check_entry(html,prefix(name)+entry)
    files={entry:script,'index.html':html.encode('utf-8'),notice:(HERE/'COPERNICUS-NOTICE.txt').read_bytes()}
    for mod in (*BASE_MODULES,*FUEL_MODULES):
        path='assets/'+mod
        source_dir=HERE.parent if mod in BASE_MODULES else HERE.parent/'next'
        files[path]=verified(source_dir/mod,resources[path]['gitBlob'])
    for asset in (*grass.MODULES,*drains.MODULES,*shelter.MODULES,*atlas.MODULES,*signs.MODULES):
        path='assets/'+asset
        if path in files or path in resources:raise ValueError('Duplicate asset: '+path)
        files[path]=(HERE/asset).read_bytes()

    # New ESM imports and the relative shelter URL resolve in the candidate's
    # assets folder; other (immutable resource) URLs retain their original pins.
    for m in re.finditer(rb'\bfrom\s*["\']\./([^"\']+\.mjs)["\']',script):
        if 'assets/'+m.group(1).decode() not in files:raise ValueError('Unresolved module '+str(m.group(1)))
    manifest.update(logicalSnapshot=name,immutableBase=BASE,immutableEntryBlob=PINS['assets/'+ENTRY])
    for path,data in files.items():
        resources[path]={'url':prefix(name)+path,'gitBlob':blob(data),'bytes':len(data)}
    files['asset-origins.json']=json.dumps(manifest,ensure_ascii=False,separators=(',',':')).encode('utf-8')
    out.mkdir(parents=True)
    for k,v in files.items():
        dest=out/k;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(v)
    return {'name':name,'entry':entry,'entryBlob':blob(script),'overlayFiles':len(files)}

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('baseline',type=Path);cli.add_argument('output',type=Path)
    cli.add_argument('--name',default=DEFAULT_NAME)
    cli.add_argument('--cache',type=Path);cli.add_argument('--mirror',type=Path)
    a=cli.parse_args()
    if bool(a.cache)!=bool(a.mirror):cli.error('--cache and --mirror must be paired')
    if a.mirror:
        out=a.output.resolve();cache=a.cache.resolve();mirror=a.mirror.resolve();base=a.baseline.resolve()
        if mirror.exists() or any(x==mirror or x in mirror.parents or mirror in x.parents for x in (out,base,cache)) or out==cache or cache in out.parents:
            cli.error('Choose disjoint fresh overlay/mirror outputs outside input paths')
    result=build(a.baseline,a.output,a.name)
    if a.mirror:result['verifiedMirrorPaths']=assemble(a.output,a.cache,a.mirror,a.name)
    print(json.dumps(result,sort_keys=True))
if __name__=='__main__':main()
