"""Rebuild twice and run package/geometry/native-control regressions against pinned data.
No browser, GPU, audio or physical input device result is inferred from these tests.
"""
import argparse,json,sys,subprocess,shutil
from pathlib import Path
from build_world04 import build,assemble,tree_hash,disjoint,NAME,ENTRY,HERE,require
from verify_world04 import audit
from pack_checkpoint import package
def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('world03overlay','world03mirror','world01mirror','out'):p.add_argument(k,type=Path)
    a=p.parse_args();base,cache,w1,out=(k.resolve() for k in vars(a).values())
    require(not out.exists() and all(disjoint(path,out) for path in (base,cache,w1,HERE)),'Use a new scratch directory outside all sources')
    out.mkdir(parents=True);proof=out/'proof';proof.mkdir()
    def save(label,data):
        (proof/(label+'.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
    def run(label,cmd):
        s=subprocess.run(list(map(str,cmd)),capture_output=True,text=True)
        if s.returncode:
            name=(label or 'routes')+'-failure.txt'
            (out/name).write_text(s.stderr+'\n'+s.stdout,encoding='utf-8')
            raise RuntimeError('Check failed: '+str(out/name)+'\n'+s.stderr[-1800:])
        if s.stderr:print(s.stderr,file=sys.stderr)
        if label:save(label,json.loads(s.stdout))
    assembled=[]
    for key in ('candidate','repeat'):
        overlay=out/key/'overlay';mirror=out/key/'mirror'
        r=build(base,overlay);r['verifiedURLs']=assemble(overlay,cache,mirror,NAME);r['mirrorTree']=tree_hash(mirror);assembled.append(r)
    require(assembled[0]==assembled[1],'Two builds did not match');save('rebuild',assembled)
    overlay=out/'candidate/overlay';mirror=out/'candidate/mirror';assets=overlay/'assets';game=overlay/ENTRY
    save('http',audit(mirror,overlay,base))
    run('geodata',[sys.executable,'-B',HERE/'geodata/test_geodata.py','--base',base/'assets','--sources',assets])
    run('control-regression',[sys.executable,'-B',HERE/'check_control.py',w1,mirror])
    run('native-ui',[sys.executable,'-B',HERE.parent/'haruna-world03/check_native_ui.py',overlay])
    run('seam-drive',['node',HERE/'runtime/check-seam-drive.mjs',base/'assets',assets])
    run('extension',['node',HERE/'runtime/check-extension.mjs',base/'assets',assets,'--forest'])
    run(None,['node',HERE.parents[3]/'qa/haruna-network/check-fork.mjs',game,assets/'haruna-road.json',assets/'haruna-network.mjs',proof/'full-routes.json','--ends'])
    routes=json.loads((proof/'full-routes.json').read_bytes());require(all(t['pass'] for t in routes['checks'].values()),'An end-to-end route check failed')
    name='TOGE-World04-offline-'+assembled[0]['mirrorTree']['sha256'][:12]+'.zip'
    archive=package(mirror,out/name);second=package(out/'repeat/mirror',out/'repeat'/name)
    require(archive==second,'ZIP bytes differ');save('archive',archive)
    print(json.dumps({'file':name,**archive,'proof':str(proof)},sort_keys=True))
if __name__=='__main__':main()
