"""Replay World 01's committed numerical/DOM fixtures on both compiled entries.
Only two exact extraction anchors change because the optional region now guards
pause/resume. No application sources or test assertions are removed or muted.
"""
import argparse,json,pathlib,subprocess,tempfile
ROOT=pathlib.Path(__file__).resolve().parents[2]
FIX=ROOT/'qa/part2-functional'
old='root-v2-part2-world-01'
new='root-v2-part2-shakemachi-02'
def run(args):
    return subprocess.run([str(s) for s in args],check=True,text=True,capture_output=True).stdout
def main():
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('world1',type=pathlib.Path);cli.add_argument('world2',type=pathlib.Path)
    a=cli.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        temp=pathlib.Path(temp)
        menu1=json.loads(run(['node',FIX/'check-integrated-menu.mjs',a.world1,old]))
        original=(FIX/'check-integrated-menu.mjs').read_text()
        updates=[('function mN(){_j=!1,__fMenu.refresh()','function mN(){if(__region?.active){__region.resume();return}_j=!1,__fMenu.refresh()'),('function fN(){_j=!0,lN()','function fN(){if(__region?.active){__region.pause();return}_j=!0,lN()')]
        for before,after in updates:
            assert original.count(before)==1,before
            original=original.replace(before,after)
        script=temp/'menu-world02.mjs';script.write_text(original)
        menu2=json.loads(run(['node',script,a.world2,new]))
        assert menu1['checks']==menu2['checks'] and menu1['result']==menu2['result']=='PASS'
        geo=[]
        for mirror,name in [(a.world1,old),(a.world2,new)]:
            p=mirror/'toge-2004'/'preview'/name
            idx=json.loads((p/'asset-origins.json').read_text())
            assert idx['logicalSnapshot']==name
            entry=[p/k for k,v in idx['resources'].items() if k.startswith('assets/game-') and v['url'].startswith('/toge-2004/preview/'+name+'/')]
            assert len(entry)==1
            out=temp/(name+'.json')
            run(['node',FIX/'check-native-world.mjs',entry[0],out])
            geo.append(json.loads(out.read_text()))
        assert geo[0]['tests']==geo[1]['tests'] and geo[0]['observations']==geo[1]['observations']
        assert all(t['status']=='PASS' for t in geo[0]['tests'].values())
        print(json.dumps({'source':'Pinned compiled game entries, synthetic world/DOM fixtures; no actual renderer.', 'entries':[menu1['entryBlob'],menu2['entryBlob']], 'controlMenu':menu2,'controlGeometryTestCount':len(geo[0]['tests']),'allControlGeometryMetricsUnchanged':True,'result':'PASS'},ensure_ascii=False,indent=2))
if __name__=='__main__':main()
