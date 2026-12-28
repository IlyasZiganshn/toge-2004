"""Build from exact World 04 twice, verify native joins and offline provenance, pack two matching ZIPs.
Default tests are offline; passing them does not imply human driving, a GPU result or completion of Part II.
"""
import argparse,json,sys,subprocess,zipfile,hashlib
from pathlib import Path
from build_world05 import HERE,BASE,NAME,require,disjoint,tree_hash,checked_parent,build,assemble,prefix
from verify_world05 import audit
sys.path.insert(0,str(HERE))  # Prior fixtures also have a module named check_control.
from pack_checkpoint import package
from check_control import test as control_test

def save(proof,name,obj):
    (proof/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
def call(proof,name,argv,need_json=True):
    r=subprocess.run([str(k) for k in argv],capture_output=True,text=True)
    if r.returncode:
        path=proof/(name+'-failure.txt');path.write_text(r.stdout+'\n'+r.stderr)
        raise RuntimeError(f'{name} failed: {path}\n{r.stderr[-900:]}')
    try:body=json.loads(r.stdout)
    except ValueError:
        if need_json:raise
        body={'stdout':r.stdout.strip(),'exit':r.returncode}
    save(proof,name,body)
    return body
def main():
    sys.dont_write_bytecode=True
    ap=argparse.ArgumentParser(description=__doc__)
    for x in ('world04mirror','world04zip','out'):ap.add_argument(x,type=Path)
    a=ap.parse_args();base,original,out=(v.resolve() for v in vars(a).values())
    require(not out.exists() and all(disjoint(p,out) for p in (base,original,HERE)), 'Fresh output outside source/parent required')
    parent=checked_parent(base,original)
    out.mkdir(parents=True);proof=out/'proof';proof.mkdir();save(proof,'parent',parent)
    prior=base/prefix(BASE)[1:];assemblies=[]
    for k in ('candidate','repeat'):
        overlay=out/k/'overlay';mirror=out/k/'mirror'
        result=build(prior,overlay)
        result.update(verifiedURLs=assemble(overlay,base,mirror,NAME),mirrorTree=tree_hash(mirror))
        assemblies.append(result)
    require(assemblies[0]==assemblies[1], 'Independent builds differ')
    save(proof,'rebuild',assemblies)
    overlay=out/'candidate/overlay';mirror=out/'candidate/mirror'
    assets=overlay/'assets';old=prior/'assets';qa=HERE.parents[3]/'qa/haruna-world05'
    save(proof,'http',audit(mirror,overlay,base))
    call(proof,'geodata',[sys.executable,'-B',assets/'world05-geodata/test_geodata.py','--base',assets/'world04-geodata'])
    call(proof,'lake-derivation',[sys.executable,'-B',assets/'lake/derive_lake.py','--check'],False)
    call(proof,'lake-scene',['node',HERE/'lake/check-lake.mjs',assets,'--ecology'])
    call(proof,'ground-and-ecology',['node',HERE/'runtime/check-ground.mjs',old,assets])
    call(proof,'six-junction-turns',['node',HERE/'runtime/check-junction-drive.mjs',assets])
    call(proof,'saved-old-terminal',['node',HERE/'runtime/check-saved-cap.mjs',old,assets])
    call(proof,'new-terminal-caps',['node',qa/'check-caps.mjs',assets])
    call(proof,'skirt-render-delta',['node',HERE/'runtime/check-skirt-fix.mjs',assets])
    call(proof,'independent-surfaces',['node',qa/'independent-surfaces.mjs',old,assets])
    call(proof,'independent-lineage',[sys.executable,'-B',qa/'independent-lineage.py',prior,overlay])
    call(proof,'world05-geometry',['node',HERE/'runtime/check-world05.mjs',old,assets])
    save(proof,'control-regression',control_test(base,mirror))
    call(proof,'native-ui',[sys.executable,'-B',HERE/'check_region_ui.py',overlay])
    call(proof,'all-native-routes',['node',qa/'check-routes.mjs',assets])
    # An old terminal can become a live junction. The legacy driver must keep
    # the original W04 destination station; never treat the new node as a wall.
    call(proof,'legacy-routes',[sys.executable,'-B',qa/'check-legacy.py',old,assets])
    name='TOGE-World05-offline-'+assemblies[0]['mirrorTree']['sha256'][:12]+'.zip'
    a=package(mirror,out/name);b=package(out/'repeat/mirror',out/'repeat'/name)
    require(a==b,'Different ZIP bytes or members');save(proof,'archive',a)
    require(checked_parent(base,original)==parent, 'Previous verified package changed')
    print(json.dumps({'file':name,'proof':str(proof),**a},sort_keys=True))
if __name__=='__main__':main()
