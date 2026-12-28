"""Build an isolated World 04 native region from a byte-exact World 03 overlay."""
import argparse
import json
import sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'haruna-world03'))
from build_world03 import Entry,assemble,blob,disjoint,once,tree_hash
BASE='root-v2-part2-shakemachi-03'
NAME='root-v2-part2-shakemachi-04'
PARENT_SOURCE='8dfccccbbd90cef0c03ddab988d2a63d299b748a'
PARENT_TREE='a43d4e9a8351ad19bb26fa0bc2f2b7974bf97baf6f68c1d19054490d0bfbae56'
ENTRY='assets/game-shakemachi-0d2997b1d38c2cf6.js'
PINS={ENTRY:'0d2997b1d38c2cf6c1fe08f1388cb20b53ea770a','index.html':'ce8d0d86c2dbe7bb890e7673107c516dc083a371','asset-origins.json':'e517208d05befe9627a94f524a899551b18afeb9','assets/haruna-runtime.mjs':'bb2f071feea8aa6acf6907bf5c87ab5151e38b81','assets/haruna-network.mjs':'ef7e2ad910d0fc3dc75ccf805fa02ba5086c1ab8','assets/haruna-road.json':'d6ad6d39e9f63ea585d2cacbbe8ca777d969e648','assets/terrain-grid.json':'0b5c0408495ade6ac2ce40e8d74b0a8eb38d8eef'}
GEODATA=('haruna-road.json','terrain-grid.json','osm-snapshot.json','cop-dem-crop.json','derive.py','DATA-LICENCES.md','COPERNICUS-NOTICE.txt')
def require(ok,what):
    if not ok: raise ValueError(what)
def strip_safe(path):
    return isinstance(path,str) and path and not path.startswith(('/','~')) and '\\' not in path and ':' not in path and not any(s in ('','.','..') for s in path.split('/'))
def build(base,out):
    from runtime.patch_runtime import patch_runtime,patch_network,patch_layout,additional_assets
    base,out=base.resolve(),out.resolve()
    require(not out.exists() and disjoint(base,out),'Use a fresh, disjoint output')
    require(tree_hash(base)=={'files':43,'sha256':PARENT_TREE},'Not the exact immutable World 03 overlay')
    for k,h in PINS.items(): require(blob((base/k).read_bytes())==h,'Unexpected parent '+k)
    old,new=('/toge-2004/preview/'+n+'/' for n in (BASE,NAME))
    m=json.loads((base/'asset-origins.json').read_bytes())
    require(m['logicalSnapshot']==BASE,'Manifest does not name World 03')
    res=m['resources'];files={}
    for k,v in res.items():
        if not v['url'].startswith(old): continue
        require(strip_safe(k) and old+k==v['url'],'Unexpected parent resource '+k)
        raw=(base/k).read_bytes();require((len(raw),blob(raw))==(v['bytes'],v['gitBlob']),'Parent manifest mismatch '+k)
        files[k]=raw
    require(len(files)==42,'Incomplete parent inventory')
    def add(key,raw):
        require(strip_safe(key) and key not in files and key not in res,'Unsafe or colliding new resource '+key)
        files[key]=raw
    # Preserve predecessor derived data, reduction and legal notices together,
    # giving the offline release all inputs for independent data regeneration.
    for n in GEODATA:
        k='assets/'+n
        add('assets/world03-geodata/'+n,files[k])
        files[k]=(HERE/'geodata'/n).read_bytes()
    files['credits/COPERNICUS-NOTICE.txt']=files['assets/COPERNICUS-NOTICE.txt']
    for n in ('fetch_sources.py','test_geodata.py','junction-evidence.json','README.md'):
        add('assets/'+('WORLD04-GEODATA.md' if n=='README.md' else n),(HERE/'geodata'/n).read_bytes())
    files['assets/haruna-network.mjs']=patch_network(files['assets/haruna-network.mjs'].decode()).encode()
    files['assets/haruna-runtime.mjs']=patch_runtime(files['assets/haruna-runtime.mjs'].decode()).encode()
    files['assets/ecology/layout.mjs']=patch_layout(files['assets/ecology/layout.mjs'].decode()).encode()
    for path,src in additional_assets().items():add(path,Path(src).read_bytes())
    html=files['index.html'].decode()
    require(html.count(old)==2,'Unexpected parent HTML')
    html=once(html,old+ENTRY,new+ENTRY);html=once(html,old+'credits/COPERNICUS-NOTICE.txt',new+'credits/COPERNICUS-NOTICE.txt')
    parser=Entry();parser.feed(html);require(parser.modules==[new+ENTRY],'Wrong active entry');files['index.html']=html.encode()
    for k,raw in files.items():res[k]={'url':new+k,'gitBlob':blob(raw),'bytes':len(raw)}
    m.update(logicalSnapshot=NAME,immutableBase=BASE,immutableEntryBlob=PINS[ENTRY],immutableSourceCommit=PARENT_SOURCE,immutableOverlaySHA256=PARENT_TREE)
    files['asset-origins.json']=json.dumps(m,ensure_ascii=False,separators=(',',':')).encode()
    out.mkdir(parents=True)
    for key,raw in files.items():
        f=out/key;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(raw)
    return {'name':NAME,'entry':ENTRY,'entryBlob':blob(files[ENTRY]),'overlayTree':tree_hash(out)}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ['base','output']: p.add_argument(k,type=Path)
    p.add_argument('--cache',type=Path);p.add_argument('--mirror',type=Path)
    a=p.parse_args()
    if bool(a.cache)!=bool(a.mirror):p.error('Pair --mirror and --cache')
    if a.mirror and (a.mirror.exists() or not all(disjoint(x,a.mirror) for x in (a.base,a.cache,a.output)) or not disjoint(a.output,a.cache)):p.error('Use disjoint fresh output paths')
    r=build(a.base,a.output)
    if a.mirror:
        r['verifiedURLs']=assemble(a.output,a.cache,a.mirror,NAME);r['mirrorTree']=tree_hash(a.mirror)
    print(json.dumps(r,sort_keys=True))
if __name__=='__main__':main()
