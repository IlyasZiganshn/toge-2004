"""Independent read-only audit: distributed source-way order, *every* game
sample against that ordered polyline, dates, proof-only terminal ways, unchanged
DSM overlap and canonical hash/closure of every declared runtime resource.
Usage: python3 check-dataset.py <W03 overlay> <W04 overlay> <W04 mirror>
"""
from pathlib import Path
from hashlib import sha256,sha1
from math import hypot,sin,cos,sqrt,radians
import json,sys
base,ov,mirror=[Path(n).resolve() for n in sys.argv[1:]]
def load(root,n):return json.loads((root/n).read_bytes())
def geo(root,n):return load(root,'assets/'+n+'.json')
old,now=geo(base,'haruna-road'),geo(ov,'haruna-road');s=geo(ov,'osm-snapshot');osm0=geo(base,'osm-snapshot');j=geo(ov,'junction-evidence')
edges=lambda d:{e['id']:e for e in d['edges']}
eb,ea=edges(old),edges(now);assert set(ea)==set(eb)=={'inbound','lake','shrine'}
for k in ('inbound','shrine'):assert eb[k]==ea[k]
A,B=eb['lake'],ea['lake'];pp=B['points'];n=len(A['points']);assert pp[:n]==A['points']
ways=B['osmWays'][len(A['osmWays']):];assert B['osmWays'][:len(A['osmWays'])]==A['osmWays']
cutoff=s['cutoffUTC'];assert cutoff=='2017-01-01T00:00:00Z' and j['cutoffUTC']==cutoff
ids=[];links=[]
assert set(s['ways'])>=set(osm0['ways'])
for id,obj in osm0['ways'].items():
    assert all(s['ways'][id][f]==v for f,v in obj.items())
for id,obj in osm0['nodes'].items():
    assert all(s['nodes'][id][f]==v for f,v in obj.items())
for id in ways:
    w=s['ways'][id];assert w['timestamp']<=cutoff and w['tags']['ref']=='33'
    path=list(reversed(w['nodes']));assert not ids or ids[-1]==path[0]
    ids.extend(path[bool(ids):]);links.append({'way':id,'version':w['version'],'timestamp':w['timestamp']})
assert len(set(ids))==len(ids);assert ids[0]=='922090554' and ids[-1]==j['junctionNode']=='915594904'
assert all(s['nodes'][id]['timestamp']<=cutoff for id in ids)
for w in j['connectedWaysNotInDriveableGraph']:
    assert '28' in w['roadRef'].split(';') and str(j['junctionNode']) in map(str,[w['firstNode'],w['lastNode']])
    assert w['timestamp']<=cutoff<w['nextEdit'];assert w['way'] not in set().union(*(set(e['osmWays']) for e in ea.values()))
# Independent WGS84 differential tangent projection onto the fork.
o=now['origin'];lat,lon=radians(o['lat']),radians(o['lon']);e2=1-(6356752.314245/6378137.)**2;v=1-e2*sin(lat)**2
def xy(id):
    p=s['nodes'][id];return ((radians(p['lon'])-lon)*6378137.*cos(lat)/sqrt(v),(radians(p['lat'])-lat)*6378137.*(1-e2)/v**1.5)
mapped=[xy(id) for id in ids];game=[(p[0],p[2]) for p in pp[n-1:]]
idx=[];start=0
for p in mapped:
    while start<len(game) and hypot(game[start][0]-p[0],game[start][1]-p[1])>.00072:start+=1
    assert start<len(game),'missing historic control point';idx.append(start);start+=1
assert idx[0]==0 and idx[-1]==len(game)-1
maxerror=0
for i in range(1,len(mapped)):
    a,b=mapped[i-1:i+1];u=b[0]-a[0];v=b[1]-a[1];square=u*u+v*v;previous=-1
    for p in game[idx[i-1]:idx[i]+1]:
        along=((p[0]-a[0])*u+(p[1]-a[1])*v)/square;err=abs((p[0]-a[0])*v-(p[1]-a[1])*u)/sqrt(square)
        assert along>previous and -.00072<along*sqrt(square)<sqrt(square)+.00072 and err<.00072,'non-source chord, deviation or reversal'
        maxerror=max(err,maxerror);previous=along
oldSegments=set()
def xykey(a,b):return tuple(sorted(((a[0],a[2]),(b[0],b[2]))))
for e in eb.values():
    for a,b in zip(e['points'],e['points'][1:]):oldSegments.add(xykey(a,b))
newSegments=set()
for a,b in zip(pp[n-1:],pp[n:]):
    k=xykey(a,b);assert k not in oldSegments|newSegments;newSegments.add(k)
def length(pp):return sum(hypot(b[0]-a[0],b[2]-a[2]) for a,b in zip(pp,pp[1:]))
actual={k:length(e['points']) for k,e in ea.items()}
ob,nb=geo(base,'terrain-grid'),geo(ov,'terrain-grid')
assert ob['origin']==nb['origin'] and ob['step']==nb['step']==25
for j0 in range(ob['rows']):
 for i in range(ob['cols']):
    x=ob['x0']+ob['step']*i;n0=ob['n0']+ob['step']*j0;ix,rx=divmod(x-nb['x0'],25);iz,rz=divmod(n0-nb['n0'],25)
    assert not rx and not rz and ob['heights'][j0*ob['cols']+i]==nb['heights'][iz*nb['cols']+ix]
m=load(ov,'asset-origins.json');seen=set()
for key,v in m['resources'].items():
    url=v['url'];assert url.startswith('/toge-2004/preview/') and '..' not in Path(url).parts
    path=mirror/url[1:];b=path.read_bytes();assert len(b)==v['bytes'] and sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==v['gitBlob']
    if '/root-v2-part2-shakemachi-04/' in url:assert (ov/key).read_bytes()==b;seen.add(key)
assert seen|{'asset-origins.json'}=={p.relative_to(ov).as_posix() for p in ov.rglob('*') if p.is_file()}
# All reachable sources are present and checked by byte length and blob in the offline mirror.
print(json.dumps({'method':'Distributed historical data and canonical offline manifest; no external survey or 2004 road assertion. Every new EN sample must be on correct source interval, ordered with no reversals.','cutoffUTC':cutoff,'sourceWayVersions':links,'controlNodesInOrder':len(ids),'newMappedGameSegments':len(newSegments),'newAddedM':length(pp[n-1:]),'uniqueNetworkUnroundedM':sum(actual.values()),'sumOfAlreadyRoundedArmLengthsInManifestM':now['uniqueHorizontalM'],'armLengthsUnroundedM':actual,'historicalEndpoint':j['junctionNode'],'ref28EvidenceOnlyWays':j['connectedWaysNotInDriveableGraph'],'maxGameSampleToCorrectHistoricalSegmentM':maxerror,'priorLakeSamplesPreserved':n,'oldDSMPostsPreserved':ob['cols']*ob['rows'],'resourceClosure':{'verifiedReferences':len(m['resources']),'registeredOwnedFiles':len(seen),'overlayManifestSHA256':sha256((ov/'asset-origins.json').read_bytes()).hexdigest()}},ensure_ascii=False,indent=2))
