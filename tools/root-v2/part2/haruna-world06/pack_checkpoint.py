"""Deterministic, fresh, offline ZIP from a verified World 06 mirror."""
import argparse,hashlib,json,zipfile,os
from pathlib import Path
from build_world06 import NAME,tree_hash,blob,require,disjoint,strip_safe
def package(root,out):
    require(not out.exists() and disjoint(root,out),'Use new external ZIP path')
    route='toge-2004/preview/'+NAME+'/';mfile=route+'asset-origins.json'
    m=json.loads((root/mfile).read_bytes());require(m['logicalSnapshot']==NAME,'Wrong snapshot')
    inventory={mfile,'README-ru.txt','launch_offline.py','Launch-TOGE.cmd'}
    for v in m['resources'].values():
        rel=v['url'].lstrip('/');require(v['url']=='/'+rel and rel.startswith('toge-2004/preview/') and strip_safe(rel),'Unsafe path')
        b=(root/rel).read_bytes();require(blob(b)==v['gitBlob'] and len(b)==v['bytes'],'Invalid manifest asset '+rel);inventory.add(rel)
    require(inventory=={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()},'Unexpected mirror files')
    tmp=out.with_name(out.name+'.partial');files=sorted(inventory)
    with zipfile.ZipFile(tmp,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for rel in files:
            entry=zipfile.ZipInfo(rel,(2004,8,1,0,0,0));entry.create_system=3;entry.external_attr=0o100644<<16
            z.writestr(entry,(root/rel).read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
    with zipfile.ZipFile(tmp) as z:
        require(z.namelist()==files and z.testzip() is None,'Bad member inventory / CRC')
        for f in files:require(z.read(f)==(root/f).read_bytes(),'Unpacked mismatch '+f)
    os.link(tmp,out);tmp.unlink()
    return {'files':len(files),'bytes':out.stat().st_size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'mirrorTree':tree_hash(root),'CRCAndAllPayloadsVerified':True}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('mirror',type=Path);p.add_argument('zip',type=Path);a=p.parse_args();print(json.dumps(package(a.mirror,a.zip),sort_keys=True,indent=2))
