"""Build an isolated preview from the immutable Pages artifact, not the older Vite app.
Optional local mirror is assembled strictly from verified cache bytes; no downloads."""
from pathlib import Path
from urllib.parse import urlsplit,unquote
import argparse, json, re, shutil
from importlib import import_module
from build_preview import build,patch,once,blob,MODULES
ROOT=Path(__file__).resolve().parent
PARTS={
 "engine":("astra_engine","patch_engine",("astra-cull.mjs","astra-stream.mjs")),
 "optics":("astra_optics_patch","apply_optics_patch",("astra-optics.mjs",)),
 "vehicle":("astra_vehicle","patch_vehicle",("astra-tyres.mjs",)),
 "car":("astra_car_art","patch",()),
 "environment":("astra_environment","patch",()),
}

def assemble(out,cache,mirror,name):
    m=json.loads((out/'asset-origins.json').read_bytes())
    prefix=f"/toge-2004/preview/{name}/"
    seen={}
    for entry in m['resources'].values():
        u=urlsplit(entry['url']); path=unquote(u.path)
        if (u.scheme or u.netloc or u.query or u.fragment or not path.startswith('/toge-2004/preview/')
            or '\\' in path or ':' in path or any(s in ('','.','..') for s in path[1:].split('/'))):
            raise ValueError(f'Unsupported path: {path}')
        if path in seen:
            if seen[path]!=entry['gitBlob']: raise ValueError(f'Conflicting origins: {path}')
            continue
        seen[path]=entry['gitBlob']
        src=out/path[len(prefix):] if path.startswith(prefix) else cache/path[1:]
        data=src.read_bytes()
        if len(data)!=entry['bytes'] or blob(data)!=entry['gitBlob']:raise ValueError(f'Unverified cache: {path}')
        dest=mirror/path[1:];dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    dest=mirror/prefix[1:]
    shutil.copyfile(out/'asset-origins.json',dest/'asset-origins.json')
    shutil.copyfile(ROOT/'launch_astra.py',mirror/'launch_offline.py')
    (mirror/'Launch-TOGE.cmd').write_bytes(('@echo off\r\npython "%~dp0launch_offline.py" "%~dp0." '+name+'\r\n').encode('ascii'))
    (mirror/'README-ru.txt').write_text(f'Распакуйте всю папку, затем запустите Launch-TOGE.cmd. Нужен Python 3 в PATH и браузер с WebGL2. Закрытие окна сервера завершает локальную игру. Игровые ресурсы не требуют сети. Локальный адрес и порт всегда одинаковы: сохранения остаются в этом профиле браузера между запусками. Используйте один и тот же браузер; не очищайте данные сайта.\nВерсия: {name}.\n',encoding='utf-8-sig')
    return len(seen)

def main():
    c=argparse.ArgumentParser(description=__doc__)
    c.add_argument('baseline',type=Path);c.add_argument('output',type=Path)
    c.add_argument('--name',default='root-v2-astra')
    c.add_argument('--parts',nargs='+',choices=PARTS,default=list(PARTS))
    c.add_argument('--cache',type=Path);c.add_argument('--mirror',type=Path)
    a=c.parse_args()
    if bool(a.cache)!=bool(a.mirror):c.error('--cache and --mirror are a pair')
    if len(set(a.parts))!=len(a.parts) or not re.fullmatch('[a-z0-9-]+',a.name):c.error('invalid parts or preview name')
    if a.name=='root-v2-11' or a.output.resolve()==a.baseline.resolve():c.error('do not overwrite the pinned input')
    # Stable order is independent of CLI switches.
    selected=[(p, import_module(PARTS[p][0])) for p in PARTS if p in a.parts]
    def transform(source):
        source=patch(source)
        for p,m in selected:
            hook=getattr(m,PARTS[p][1])
            source=hook(source) if p in ('car','environment') else hook(source,once)
        return source
    modules=list(MODULES)
    for p,m in selected:
        modules.extend(getattr(m,'MODULES',PARTS[p][2]))
    build(a.baseline,a.output,a.name,transform,tuple(dict.fromkeys(modules)))
    if a.mirror:print(f"Verified local mirror: {assemble(a.output,a.cache,a.mirror,a.name)} unique files.")
if __name__=='__main__':main()

