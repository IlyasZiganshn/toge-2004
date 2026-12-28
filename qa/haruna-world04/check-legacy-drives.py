"""Compare native 120 Hz numerical drives on all original routes with the W03
geometry and the W04 geometry, keeping driver goals on exactly the original
routes. Does not edit production or alter the car/physics/oracle in check-fork.
Usage: python3 check-legacy-drives.py <W03 assets> <W04 assets> [W03 archived report]
"""
import hashlib,json,math,pathlib,tempfile,subprocess,sys
P=pathlib.Path
home=P(__file__).resolve().parent
base,fresh=map(lambda p:P(p).resolve(),sys.argv[1:3])
def gitblob(p):
    b=p.read_bytes()
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def engine(p):
    hits=list(p.glob('game-*.js'));assert len(hits)==1;return hits[0]
def run(harness,root,report):
    cmd=['node',str(harness),str(engine(root)),str(root/'haruna-road.json'),str(root/'haruna-network.mjs'),str(report),'--ends']
    subprocess.run(cmd,check=True,stdout=subprocess.DEVNULL)
    return json.loads(report.read_bytes())
old=json.loads((base/'haruna-road.json').read_bytes())
lengths={}
for e in old['edges']:
    pp=e['points'][::-1] if e['to']=='junction' else e['points']
    lengths[e['id']]=sum(math.hypot(a[0]-b[0],a[2]-b[2]) for a,b in zip(pp,pp[1:]))
src=(home.parent/'haruna-network/check-fork.mjs').read_text()
pattern='const inS=full?arms[from].length-10:42,outS=full?arms[to].length-12:35,goal='
assert src.count(pattern)==1
# Build the same cumulative lengths *in V8*, not from printed/rounded values.
alt="""const lengths=Object.fromEntries(JSON.parse(fs.readFileSync(process.env.OLD_DATABASE)).edges.map(e=>{
 const pts=e.to===net.node?e.points.slice().reverse():e.points;
 let s=0;for(let i=1;i<pts.length;i++)s+=hd(pts[i-1],pts[i]);return [e.id,s];
 }));const inS=full?lengths[from]-10:42,outS=full?lengths[to]-12:35,goal="""
assert gitblob(engine(base))==gitblob(engine(fresh))
with tempfile.TemporaryDirectory() as td:
    import os
    td=P(td);driver=td/'historical-route-ends.mjs';driver.write_text(src.replace(pattern,alt));os.environ['OLD_DATABASE']=str(base/'haruna-road.json')
    prev=json.loads(P(sys.argv[3]).read_text()) if len(sys.argv)>3 else run(driver,base,td/'old.json')
    for k,n in [('entryBlob',engine(base)),('dataBlob',base/'haruna-road.json'),('networkBlob',base/'haruna-network.mjs')]:
        assert prev[k]==gitblob(n),k
    current=run(driver,fresh,td/'new.json')
    assert current['vehicleSliceSHA256']==prev['vehicleSliceSHA256']
    targets={k:v for k,v in prev['checks'].items() if k.startswith(('driver ','reverse is ','outer boundary '))}
    assert len(targets)==8
    for k,v in targets.items():
        assert v['pass'] and current['checks'][k]==v,(k,current['checks'][k],v)
    print(json.dumps({'method':'Exact equality against shipped World03 route evidence: old 10/12m terminal reserves for same six native AE86 drives. Controls, physics, contact, inputs and all observed per-route metrics original; only targets clipped to original stations. Not a browser/device test.','candidateEntryBlob':current['entryBlob'],'candidateDataBlob':current['dataBlob'],'candidateNetworkBlob':current['networkBlob'],'vehicleSliceSHA256':current['vehicleSliceSHA256'],'allEightChecksIdentical':True,'archivedInputVerified':len(sys.argv)>3,'originalStationsM':lengths,'checks':targets},indent=2))
