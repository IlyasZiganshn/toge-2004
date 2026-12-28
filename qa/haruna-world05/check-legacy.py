"""Replay the same six legacy routes on immutable W04 and on W05. Keep the former
Lake-approach endpoint 100m shy of the edited W05 collar, retaining the exact
old source centerline and native controls. Equality includes all dynamics metrics.
Neither browser rendering nor physical input devices are asserted.
"""
import argparse,concurrent.futures,json,pathlib,subprocess
HERE=pathlib.Path(__file__).resolve().parent
def run(root):
    cmd=['node',str(HERE/'check-routes.mjs'),str(root),'--legacy']
    return json.loads(subprocess.run(cmd,check=True,stdout=subprocess.PIPE,text=True).stdout)
def compare(old,new):
    assert old['entryBlob']==new['entryBlob']=='0d2997b1d38c2cf6c1fe08f1388cb20b53ea770a'
    assert old['vehicleSliceSHA256']==new['vehicleSliceSHA256']=='e31a941b52265abffab58f575ea8058397089c253b70c2d4758b28701f11d94e'
    assert len(old['checks'])==len(new['checks'])==6
    for k,v in old['checks'].items():
        assert v['pass'] and new['checks'][k]==v,(k,v,new['checks'][k])
    return {'method':'Paired fixed-step native AE86 replay of all original routes. Lake terminal reserve 100 m compared exactly outside the new second-junction transition; other endpoints unchanged. No graphical or browser assertion.',
            'legacyEntryBlob':old['entryBlob'],'vehicleSliceSHA256':old['vehicleSliceSHA256'],
            'oldDataBlob':old['dataBlob'],'oldNetworkBlob':old['networkBlob'],
            'candidateDataBlob':new['dataBlob'],'candidateNetworkBlob':new['networkBlob'],
            'allSixChecksIdentical':True,'checks':new['checks']}
def main():
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('w04_assets',type=pathlib.Path);a.add_argument('w05_assets',type=pathlib.Path);args=a.parse_args()
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        old,new=pool.map(run,(args.w04_assets,args.w05_assets))
    print(json.dumps(compare(old,new),indent=2))
if __name__=='__main__':main()
