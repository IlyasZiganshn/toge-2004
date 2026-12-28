"""Construct an isolated World 05 candidate from the shipped, pinned World 04 distribution.

A fresh overlay is constructed first; copying unverified cache or modifying an existing
snapshot is never a fallback. Run with python3 -B; offline, standard library.
"""
import argparse
import hashlib
import json
import os
import sys
import zipfile
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'haruna-world03'))
from build_world03 import Entry, assemble, blob, disjoint, once, tree_hash

BASE = 'root-v2-part2-shakemachi-04'
NAME = 'root-v2-part2-shakemachi-05'
PARENT_SOURCE = '79e9d630e250ca310eb2d4eea98531a4af930d3a'
PARENT_TREE = '71cb4dafd7196e8bc7ffa7501aae498bcfcd0dcddc7fab0566e845c384ded560'
PARENT_MIRROR = '89238180816ef5ed575c4468a39f21b410af853f88b94aa367b75e1829981c10'
PARENT_ARCHIVE = '25f32850598eddc000eebec5c381fe0a3b54ea777544dbf2878defb08417a053'
ENTRY = 'assets/game-shakemachi-0d2997b1d38c2cf6.js'
PINS = {
    ENTRY: '0d2997b1d38c2cf6c1fe08f1388cb20b53ea770a',
    'index.html': '604c544475f623b791bc3e67749683fdaa038258',
    'asset-origins.json':'1d4e11e088442f568a24f992e3a7e924e8f8f38f',
    'assets/haruna-network.mjs':'4b2f293bc40aa8879606d5243c796a5343786eae',
    'assets/haruna-runtime.mjs':'1e9259dbd191baf24d7865312f41bab4530d5b72',
    'assets/ecology/layout.mjs':'2b65a7df01ad14a7e0bb4257a1a8246ce298798b',
    'assets/haruna-road.json':'f2393d83bd85a9beb6fe325f632425f1b64ea991',
    'assets/terrain-grid.json':'f2cec23e0476cf93e8bcca5f00c527ec00bbf88b',
}
OLD_GEODATA = ('haruna-road.json','terrain-grid.json','osm-snapshot.json','cop-dem-crop.json',
               'derive.py','DATA-LICENCES.md','COPERNICUS-NOTICE.txt','fetch_sources.py',
               'test_geodata.py','junction-evidence.json','WORLD04-GEODATA.md')
LAKE_FILES = ('haruna-lake.mjs','haruna-lake.json','lake-osm-snapshot.json','LAKE-LICENCES.md','derive_lake.py')
MAIN_GEO = ('haruna-road.json','terrain-grid.json')
def require(ok, description):
    if not ok:
        raise ValueError(description)
def strip_safe(path):
    return (isinstance(path,str) and bool(path) and not path.startswith(('/','~'))
            and not any(c in path for c in ('\\',':','?','#','%'))
            and not any(s in ('','.','..') for s in path.split('/')))
def prefix(name):
    return '/toge-2004/preview/' + name + '/'
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def checked_parent(mirror, archive=None):
    base=mirror/prefix(BASE)[1:]
    require(tree_hash(mirror)=={'files':437,'sha256':PARENT_MIRROR}, 'Not the 437-file World 04 mirror')
    require(tree_hash(base)=={'files':55,'sha256':PARENT_TREE}, 'Not the shipped 55-file World 04 overlay')
    for key,pin in PINS.items():
        require(blob((base/key).read_bytes())==pin, 'Wrong World 04 file: '+key)
    m=json.loads((base/'asset-origins.json').read_bytes())
    require(m['logicalSnapshot']==BASE, 'Wrong World 04 manifest')
    inventory={}
    for record in m['resources'].values():
        rel=record['url'].removeprefix('/')
        require(strip_safe(rel) and record['url']=='/'+rel, 'Unsafe resource')
        raw=(mirror/rel).read_bytes()
        require((len(raw),blob(raw))==(record['bytes'],record['gitBlob']), 'Wrong parent resource: '+rel)
        inventory[rel]=record['gitBlob']
    require(len(inventory)==433, 'Wrong parent resource count')
    if archive is not None:
        require(archive.stat().st_size==77720914 and sha(archive)==PARENT_ARCHIVE, 'Wrong World 04 ZIP')
        with zipfile.ZipFile(archive) as z:
            require(len(z.namelist())==437 and len(set(z.namelist()))==437 and z.testzip() is None,
                    'Corrupt World 04 archive')
            for f in z.namelist():
                require(strip_safe(f) and z.read(f)==(mirror/f).read_bytes(), 'Wrong unpacked member: '+f)
    return {'sourceCommit':PARENT_SOURCE,'manifestBlob':PINS['asset-origins.json'],'uniqueResources':len(inventory),
            'baseOverlay':tree_hash(base),'mirror':tree_hash(mirror),'archiveSHA256':PARENT_ARCHIVE if archive else None}

def load_patcher():
    # Never accidentally import a predecessor's runtime namespace from sys.path.
    spec=spec_from_file_location('haruna_world05_patch',HERE/'runtime/patch_runtime.py')
    module=module_from_spec(spec);spec.loader.exec_module(module)
    return module
def build(base,out):
    base,out=base.resolve(),out.resolve()
    require(not out.exists() and disjoint(base,out), 'Use fresh, disjoint output')
    require(tree_hash(base)=={'files':55,'sha256':PARENT_TREE}, 'Wrong World 04 overlay tree')
    for k,v in PINS.items():require(blob((base/k).read_bytes())==v, 'Wrong parent '+k)
    m=json.loads((base/'asset-origins.json').read_bytes())
    require(m['logicalSnapshot']==BASE,'Wrong World 04 parent')
    old,new=prefix(BASE),prefix(NAME)
    res=m['resources']; files={}
    for key,r in res.items():
        if not r['url'].startswith(old): continue
        require(strip_safe(key) and r['url']==old+key,'Unsafe parent key '+key)
        raw=(base/key).read_bytes()
        require((len(raw),blob(raw))==(r['bytes'],r['gitBlob']),'Parent mismatch '+key)
        files[key]=raw
    require(len(files)==54, 'Incomplete parent inventory')
    def add(k,v):
        require(strip_safe(k) and k not in res and k not in files, 'Unexpected path/collision: '+k)
        files[k]=v
    for n in OLD_GEODATA:
        add('assets/world04-geodata/'+n,files['assets/'+n])
    geo=HERE/'geodata'
    for path in sorted(geo.rglob('*')):
        if not path.is_file():continue
        name=path.relative_to(geo).as_posix()
        if any(k.startswith('.') or k=='__pycache__' for k in name.split('/')):continue
        require(path.suffix in {'.md','.txt','.json','.py'} and not path.is_symlink(), 'Unexpected geodata input '+name)
        add('assets/world05-geodata/'+name,path.read_bytes())
    for n in MAIN_GEO:
        require('assets/world05-geodata/'+n in files,'Missing derived W05 data: '+n)
        files['assets/'+n]=files['assets/world05-geodata/'+n]
    # Preserve original notices with the original data. The new composite explicitly
    # links to the two derivations, rather than relabelling W04 legal text as W05.
    notice='assets/world05-geodata/DATA-LICENCES.md'
    require(notice in files,'Missing World 05 road licence')
    files['assets/DATA-LICENCES.md']=(b'# World 05 data guide\n\n'
        b'Road geometry: OpenStreetMap contributors (ODbL); heights: Copernicus GLO-30 (DSM), not a road survey. '
        b'World 05 adds the two mapped roads and a separately derived lake polygon; the old jurisdictional and historical caveats still apply.\n\n'+
        ('Профиль насыпи на восточной ветви приблизительный. На участке около 0,8 км от развилки исходная цифровая модель поверхности оказывается примерно на 8–9 м ниже обочин; модель показывает здесь боковые стенки из грунта, а не подтверждённый откос, мост или историческую конструкцию. Около 60 м пути имеют разность выше 8 м хотя бы с одной стороны. Положение и профиль не являются обмером дороги 2004 года.\n\n').encode('utf-8')+
        b'- [New road extracts, changes and licence](world05-geodata/DATA-LICENCES.md)\n'
        b'- [Rebuild the two new road branches](world05-geodata/README.md)\n'
        b'- [Unmodified prior road data and licence](world04-geodata/DATA-LICENCES.md)\n'
        b'- [Lake source, modifications and licence](lake/LAKE-LICENCES.md)\n'
        b'- [Terrain terms](COPERNICUS-NOTICE.txt)\n\n---\n\n'
        +files['assets/DATA-LICENCES.md'])
    for filename in LAKE_FILES:
        add('assets/lake/'+filename,(HERE/'lake'/filename).read_bytes())
    for optional in ('fetch_history.py',):
        if (HERE/'lake'/optional).is_file():add('assets/lake/'+optional,(HERE/'lake'/optional).read_bytes())
    p=load_patcher()
    for k,fn in [('assets/haruna-network.mjs',p.patch_network),('assets/haruna-runtime.mjs',p.patch_runtime),
                 ('assets/ecology/layout.mjs',p.patch_layout)]:
        files[k]=fn(files[k].decode()).encode()
    for k,path in p.additional_assets().items():add(k,Path(path).read_bytes())
    html=files['index.html'].decode()
    require(html.count(old)==2,'Unexpected parent HTML')
    for k in (ENTRY,'credits/COPERNICUS-NOTICE.txt'):html=once(html,old+k,new+k)
    parser=Entry();parser.feed(html)
    require(parser.modules==[new+ENTRY], 'Wrong active entry')
    files['index.html']=html.encode()
    for k,raw in files.items():
        res[k]={'url':new+k,'gitBlob':blob(raw),'bytes':len(raw)}
    m.update(logicalSnapshot=NAME,immutableBase=BASE,immutableEntryBlob=PINS[ENTRY],
             immutableSourceCommit=PARENT_SOURCE,immutableOverlaySHA256=PARENT_TREE,
             immutableMirrorSHA256=PARENT_MIRROR,immutableArchiveSHA256=PARENT_ARCHIVE)
    files['asset-origins.json']=json.dumps(m,ensure_ascii=False,separators=(',',':')).encode()
    out.mkdir(parents=True)
    for k,raw in files.items():
        dest=out/k;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(raw)
    return {'name':NAME,'entry':ENTRY,'entryBlob':PINS[ENTRY],'overlayTree':tree_hash(out)}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('world04mirror',type=Path);p.add_argument('out',type=Path)
    p.add_argument('--world04-zip',type=Path);a=p.parse_args()
    cache,out=a.world04mirror.resolve(),a.out.resolve()
    require(not out.exists() and disjoint(cache,out) and disjoint(HERE,out),'Use new disjoint output')
    prior=checked_parent(cache,a.world04_zip)
    result=build(cache/prefix(BASE)[1:],out/'overlay')
    result.update(parent=prior,verifiedURLs=assemble(out/'overlay',cache,out/'mirror',NAME),mirrorTree=tree_hash(out/'mirror'))
    print(json.dumps(result,sort_keys=True,indent=2))
