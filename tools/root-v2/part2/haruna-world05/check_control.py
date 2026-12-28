"""Compare the exact HTML-selected control bundle in the W04 distribution and the W05 candidate.
The game code is never modified; two fixture anchors teach the earlier menu fixture the
already checked optional region pause/resume guards. The DOM, input and renderer are fakes.
"""
import argparse,json,subprocess,tempfile
from pathlib import Path
from build_world05 import HERE,ENTRY,BASE,NAME,PINS,prefix,once,blob,require
def run(cmd):
    return subprocess.run([str(k) for k in cmd],check=True,capture_output=True,text=True).stdout
def test(parent,candidate):
    qa=HERE.parents[3]/'qa/part2-functional'
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp)
        source=(qa/'check-integrated-menu.mjs').read_text()
        for x,y in [('function mN(){_j=!1,__fMenu.refresh()', 'function mN(){if(__region?.active){__region.resume();return}_j=!1,__fMenu.refresh()'),
                    ('function fN(){_j=!0,lN()', 'function fN(){if(__region?.active){__region.pause();return}_j=!0,lN()')]:
            source=once(source,x,y)
        script=tmp/'menu.mjs';script.write_text(source)
        menu=[];world=[]
        for d,s in [(parent,BASE),(candidate,NAME)]:
            entry=d/prefix(s)[1:]/ENTRY
            require(blob(entry.read_bytes())==PINS[ENTRY],'Wrong compiled input')
            menu.append(json.loads(run(['node',script,d,s])))
            output=tmp/(s+'.json')
            run(['node',qa/'check-native-world.mjs',entry,output])
            world.append(json.loads(output.read_bytes()))
        require(menu[0]['result']==menu[1]['result']=='PASS' and menu[0]['checks']==menu[1]['checks'],'Control menu regression')
        require(world[0]['tests']==world[1]['tests'] and world[0]['observations']==world[1]['observations'],'Control geometry/metrics regression')
        require(all(i['status']=='PASS' for i in world[1]['tests'].values()),'Failed control')
        return {'scope':'Both shipped HTML/entries, DOM fixtures and numerical control; not actual browser/GPU.','controlEntryBlob':PINS[ENTRY],'menu':menu,'controlGeometryTests':world[1]['tests'],'sameGeometryObservations':True}
if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__)
    for k in ('world04mirror','candidate'):a.add_argument(k,type=Path)
    args=a.parse_args();print(json.dumps(test(*(v.resolve() for v in vars(args).values())),indent=2,sort_keys=True))
