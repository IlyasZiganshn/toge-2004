"""Create a distributable offline zip, never extra files beside the release manifest."""
from pathlib import Path
from argparse import ArgumentParser
from zipfile import ZipFile, ZIP_DEFLATED
import json
from build_preview import blob
from urllib.parse import urlsplit,unquote

def package(root,dest,preview):
    root=root.resolve();prefix=f'toge-2004/preview/{preview}/';mp=root/prefix/'asset-origins.json'
    manifest=json.loads(mp.read_bytes());entries={}
    if manifest['logicalSnapshot']!=preview:raise ValueError('Snapshot mismatch')
    for e in manifest['resources'].values():
        u=urlsplit(e['url'])
        path=unquote(u.path)
        if u.scheme or u.netloc or u.query or u.fragment or not path.startswith('/toge-2004/preview/') or '\\' in path or ':' in path or any(x in ('','.','..') for x in path[1:].split('/')):raise ValueError('Invalid asset path')
        rel=path[1:];v=(e['gitBlob'],e['bytes'])
        if entries.setdefault(rel,v)!=v:raise ValueError('Manifest conflict: '+rel)
    files={**{k:root/k for k in entries},prefix+'asset-origins.json':mp}
    files.update({name:root/name for name in ('launch_offline.py','Launch-TOGE.cmd','README-ru.txt')})
    if dest.exists():raise ValueError('Refusing to overwrite: '+str(dest))
    tmp=dest.with_name(dest.name+'.partial')
    with ZipFile(tmp,'x',compression=ZIP_DEFLATED,compresslevel=5) as z:
        for rel,p in sorted(files.items()):
            data=p.read_bytes()
            if rel in entries and (blob(data),len(data))!=entries[rel]:raise ValueError('Mismatched asset: '+rel)
            z.writestr(rel,data)
    with ZipFile(tmp) as z:
        assert z.testzip() is None and len(z.namelist())==len(files)
    tmp.replace(dest)
    print(f'{len(entries)} pinned resources + manifest and launcher, {len(files)} entries; {dest.stat().st_size} bytes, CRC verified')
if __name__=='__main__':
    p=ArgumentParser(description=__doc__);p.add_argument('mirror',type=Path);p.add_argument('destination',type=Path);p.add_argument('--preview',default='root-v2-astra')
    a=p.parse_args();package(a.mirror,a.destination,a.preview)

