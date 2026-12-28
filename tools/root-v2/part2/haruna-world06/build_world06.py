"""Build an isolated, self-contained World 06 from the exact World 05 ZIP or its verified extraction.
Offline. This operates on release assets selected by the real HTML, not the unrelated src/ prototype.
No Git write, credentials, caches, downloads or parent modifications.
"""
import argparse, hashlib, importlib.util, json, sys, zipfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'haruna-world05'))
from build_world05 import strip_safe, sha, require, prefix, Entry, assemble as assemble_parent, blob, disjoint, once, tree_hash
BASE='root-v2-part2-shakemachi-05';NAME='root-v2-part2-shakemachi-06'
PARENT_SOURCE='c8a31cbd466603a7401f691607162cf4f0ef8a3a'
PARENT_ARCHIVE='5fd621c18bd4475e596ea24e982ed287f83078a6170b8821a08ee34148817def'
PARENT_MIRROR='d71cc6727061f3743343ebbb343cd1be594d4ee40522ba10e36c443f4c647d4b'
PARENT_TREE='a6e00da4ccf27654385522a7ca6646b112cce0d26f6678a621b40d60f04e5424'
ENTRY='assets/game-shakemachi-0d2997b1d38c2cf6.js'
PINS={ENTRY:'0d2997b1d38c2cf6c1fe08f1388cb20b53ea770a','asset-origins.json':'b0ad0e7ed7fac5bfa30ddfac227897e8b01bfe36',
      'index.html':'71f68050176e8d3e50c8e14ee562a5614b6c7a45','assets/haruna-road.json':'bbd186ca14048fb9213ff2a396112542484ae9d5','assets/terrain-grid.json':'5e97af51670231e063b9aff75df6fdd004bd73cf',
      'assets/haruna-runtime.mjs':'31ea0a0d8b58cca0fe84903888c2828adcc665e3','assets/haruna-network.mjs':'d4b7d45cb8724fc3863b9ba22ff50374cc6796d5','assets/ecology/layout.mjs':'cba603f83968acaed8479ac8f07d8f45fbd96221'}
ALLOWED_OLD_CHANGES={'index.html','assets/haruna-road.json','assets/terrain-grid.json','assets/DATA-LICENCES.md','assets/haruna-network.mjs','assets/haruna-runtime.mjs','assets/ecology/layout.mjs'}
def checked_parent(mirror,archive=None):
    base=mirror/prefix(BASE)[1:]
    require(tree_hash(mirror)=={'files':466,'sha256':PARENT_MIRROR} and tree_hash(base)=={'files':84,'sha256':PARENT_TREE},'Not the exact immutable World 05 distribution')
    for k,v in PINS.items():require(blob((base/k).read_bytes())==v,'Wrong W05 '+k)
    m=json.loads((base/'asset-origins.json').read_bytes())
    require(m['logicalSnapshot']==BASE,'Wrong W05 manifest')
    urls=set()
    for k,v in m['resources'].items():
        rel=v['url'].removeprefix('/')
        require(v['url']=='/'+rel and strip_safe(rel),'Unsafe URL')
        raw=(mirror/rel).read_bytes()
        require((len(raw),blob(raw))==(v['bytes'],v['gitBlob']),'Bad W05 resource: '+k)
        urls.add(rel)
    require(len(urls)==462,'Wrong W05 inventory')
    if archive is not None:
        require(archive.stat().st_size==78105999 and sha(archive)==PARENT_ARCHIVE,'Incorrect W05 ZIP')
        with zipfile.ZipFile(archive) as z:
            require(len(z.namelist())==len(set(z.namelist()))==466 and z.testzip() is None,'Corrupt W05 ZIP')
            for n in z.namelist():require(strip_safe(n) and z.read(n)==(mirror/n).read_bytes(),'Different W05 member: '+n)
    return dict(source=PARENT_SOURCE,mirrorTree=tree_hash(mirror),overlayTree=tree_hash(base),archiveSHA256=PARENT_ARCHIVE if archive else None,manifestBlob=PINS['asset-origins.json'],urls=len(urls))
def module(name,local):
    f=HERE/local
    spec=importlib.util.spec_from_file_location(name,f)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    return mod
def build(base,out):
    require(disjoint(base,out) and not out.exists(),'Use fresh separate output')
    require(tree_hash(base)=={'files':84,'sha256':PARENT_TREE},'Wrong immutable W05 overlay')
    old,new=prefix(BASE),prefix(NAME)
    m=json.loads((base/'asset-origins.json').read_bytes());res=m['resources']; files={}
    for k,r in res.items():
        if not r['url'].startswith(old):continue
        require(strip_safe(k) and r['url']==old+k,'Invalid W05 local key')
        b=(base/k).read_bytes()
        require((len(b),blob(b))==(r['bytes'],r['gitBlob']),'Invalid W05 bytes '+k)
        files[k]=b
    require(len(files)==83,'Incomplete W05 inventory')
    prior=files.copy()
    for path in sorted((HERE/'geo').rglob('*')):
        rp=path.relative_to(HERE/'geo').as_posix()
        if any(n.startswith('.') or n=='__pycache__' for n in rp.split('/')):continue
        require(not path.is_symlink(),'No symlinks in geodata')
        if not path.is_file():continue
        require(strip_safe(rp) and path.suffix in {'.json','.geojson','.md','.txt','.py','.csv'},'Unexpected geodata '+rp)
        key='assets/world06-geodata/'+rp
        require(key not in res,'Collision '+key)
        files[key]=path.read_bytes()
    for k in ('haruna-road.json','terrain-grid.json'):files['assets/'+k]=files['assets/world06-geodata/'+k]
    require(b'OpenStreetMap' in files['assets/world06-geodata/DATA-LICENCES.md'],'Missing attribution')
    files['assets/DATA-LICENCES.md']=('# World 06: Lake Haruna circuit / 榛名湖\n\n'
        'Новый участок: [источники, условия и ограничения реконструкции](world06-geodata/DATA-LICENCES.md). '
        '[Прокат лодок](environment/CONCESSION-SOURCES.md) и [игровая насыпь](terrain-detail/EARTHWORKS-NOTICE.md) являются художественной реконструкцией. '
        'На новой дуге заложены земляные боковины: местами дорога стоит примерно на 8,4 м выше модели поверхности. Это игровая аппроксимация, не высота реальной насыпи. '
        'Картография и высоты не являются обмером 2004 года. Ниже сохранена исходная памятка World 05.\n\n').encode()+files['assets/DATA-LICENCES.md']
    for label,src in [('road','runtime/patch_runtime.py'),('environment','environment/patch_environment.py'),('terrain','terrain-detail/patch_terrain.py')]:
        module('haruna_w06_'+label,src).patch_assets(files)
    html=files['index.html'].decode()
    require(html.count(old)==2,'Wrong W05 bootstrap')
    for k in (ENTRY,'credits/COPERNICUS-NOTICE.txt'):html=once(html,old+k,new+k)
    parser=Entry();parser.feed(html);require(parser.modules==[new+ENTRY],'Wrong W06 bootstrap')
    files['index.html']=html.encode()
    changed={k for k,b in prior.items() if files.get(k)!=b}
    require(changed<=ALLOWED_OLD_CHANGES and not(set(prior)-set(files)),'W05 resources removed or overwritten: '+str(changed-ALLOWED_OLD_CHANGES))
    for k,b in files.items():
        require(strip_safe(k) and isinstance(b,bytes) and (k in prior or k not in res),'Insecure/colliding new path '+k)
        res[k]={'url':new+k,'gitBlob':blob(b),'bytes':len(b)}
    m.update(logicalSnapshot=NAME,immutableBase=BASE,immutableEntryBlob=PINS[ENTRY],immutableSourceCommit=PARENT_SOURCE,immutableOverlaySHA256=PARENT_TREE,immutableMirrorSHA256=PARENT_MIRROR,immutableArchiveSHA256=PARENT_ARCHIVE)
    files['asset-origins.json']=json.dumps(m,ensure_ascii=False,separators=(',',':')).encode()
    out.mkdir(parents=True)
    for k,b in files.items():
        p=out/k;p.parent.mkdir(exist_ok=True,parents=True);p.write_bytes(b)
    return dict(name=NAME,entry=ENTRY,entryBlob=PINS[ENTRY],overlayTree=tree_hash(out),changedParentKeys=sorted(changed))
def assemble(overlay,cache,mirror,name):
    require(name==NAME,'Wrong assembly target')
    urls=assemble_parent(overlay,cache,mirror,name)
    f=mirror/'README-ru.txt'
    with f.open('a',encoding='utf-8',newline='\n') as o:
        o.write('\nВ главном меню нажмите «Харуна · Сякамати (отдельный участок)». Это отдельная дорожная сеть: основной заезд в горах не заменён. Чтобы попасть к озеру, держитесь направления «озеро Харуна» на дороге 33. На развилке 33/28 оба направления выводят на кольцо; на северной ветви есть отдельный поворот к северному берегу. Длина круга около 6,88 км; восточная часть проходит по плато, не по самому берегу. У западной стороны озера на дороге 28 расположен небольшой игровой пункт проката лодок.\n\nПауза: Esc. Кнопка «В меню» возвращает на прежнюю трассу, не меняя её сохранение. Эта контрольная сборка не означает, что вся часть II закончена.\n')
    return urls
def distribution(parent,out,archive=None):
    require(not out.exists() and disjoint(parent,out) and disjoint(HERE,out),'Choose new disjoint output')
    prior=checked_parent(parent,archive)
    result=build(parent/prefix(BASE)[1:],out/'overlay')
    result.update(parent=prior,verifiedURLs=assemble(out/'overlay',parent,out/'mirror',NAME),mirrorTree=tree_hash(out/'mirror'))
    return result
if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    for x in ('world05mirror','out'):cli.add_argument(x,type=Path)
    cli.add_argument('--world05-zip',type=Path);a=cli.parse_args();print(json.dumps(distribution(a.world05mirror.resolve(),a.out.resolve(),a.world05_zip),indent=2))
