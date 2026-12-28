"""Independently verify immutable asset graph, centreline route and its enclosure of the whole dated shoreline.
The actual runtime renderer is checked separately; this test does not assert legal access, current site availability or surveyed 2004 records.
Usage: python3 -B independent-lineage06.py <W05 assets> <W06 assets>"""
import hashlib,json,math,re,sys
from collections import defaultdict,deque
from pathlib import Path
from urllib.parse import urlsplit,unquote
old,new=map(lambda s:Path(s).resolve(),sys.argv[1:3]);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def j(p,k):return json.loads((p/k).read_bytes())
g='world06-geodata/'
road=j(new,'haruna-road.json');before=j(old,'haruna-road.json');src=j(new,g+'osm-snapshot.json');lake=j(new,'lake/haruna-lake.json');origin=road['origin'];branches={e['id']:e for e in road['edges']};extra=branches['shore-circuit'];ends=road['world06']['junctions'][0]
assert old!=new and before['edges']==road['edges'][:5] and before['nodes']==road['nodes'][:-1] and len(branches)==6
expected=[('77894385',5,'915604003','915604007'),('263787566',3,'915604007','915604068'),('263787567',3,'915604068','1497349410'),('197294652',3,'1497349410','742653378'),('77893070',10,'742653378','1750951967'),('214327022',6,'1750951967','1058377948')]
cut='2017-01-01T00:00:00Z';assert src['cutoffUTC']==cut and set(src['ways'])=={x[0] for x in expected}
ids=[];projPoints=[];held=[]
for wid,ver,a,b in expected:
 w=src['ways'][wid];t=w['tags'];assert w['version']==ver and w['timestamp']<=cut and t['highway'] in ('tertiary','unclassified','primary') and not t.get('service') and not any(t.get(k,'yes') not in ('yes','designated','permissive') for k in ('access','vehicle','motor_vehicle','motorcar')) and t.get('oneway','no')=='no'
 r=w['nodes'];f=r.index(a);e=r.index(b);d=1 if e>f else -1;sub=r[f:e+d:d] if e+d>=0 else r[f::-1];assert sub[0]==a and sub[-1]==b;assert not ids or ids[-1]==a;ids+=sub[bool(ids):];held.append([wid,ver,t['highway'],len(sub)])
assert len(ids)==len(set(ids))==len(src['nodes'])==122 and len(extra['points'])==1037
assert set(ids)==set(src['nodes']) and all(v['timestamp']<=cut and v['version']>0 for v in src['nodes'].values())
lat=origin['lat']*math.pi/180;e=.0066943799901413165;R=6378137;D=1-e*math.sin(lat)**2;mx=math.radians(1)*R*math.cos(lat)/math.sqrt(D);mn=math.radians(1)*R*(1-e)/D**1.5
xy=lambda p:(p[0],p[2]);route=list(map(xy,extra['points']));idx=0;residual=0
for k in ids:
 n=src['nodes'][k];v=((n['lon']-origin['lon'])*mx,(n['lat']-origin['lat'])*mn);idx=min(range(idx,len(route)),key=lambda i:math.dist(route[i],v));residual=max(residual,math.dist(route[idx],v));assert math.dist(route[idx],v)<.00071
host=branches['r28north'];east=branches['r28east'];assert extra['points'][0]==host['points'][215] and 215<len(host['points'])-1 and extra['points'][-1]==east['points'][-1] and extra['points'][0]!=host['points'][-1]
G=defaultdict(set);lengths={}
for arm in road['edges']:
 xyline=list(map(xy,arm['points']));lengths[arm['id']]=sum(math.dist(p,q) for p,q in zip(xyline,xyline[1:]));assert abs(arm['lengthM']-lengths[arm['id']])<.001 and arm['bidirectional']
 for a,b in zip(xyline,xyline[1:]):assert a!=b and b not in G[a];G[a].add(b);G[b].add(a)
seen={next(iter(G))};queue=list(seen)
for a in queue:
 for b in G[a]:
  if b not in seen:seen.add(b);queue.append(b)
assert len(seen)==len(G) and sum(map(len,G.values()))//2-len(G)+1==1
leaves=deque(k for k,v in G.items() if len(v)==1)
while leaves:
 k=leaves.popleft();v,=G.pop(k);G[v].remove(k)
 if len(G[v])==1:leaves.append(v)
assert all(len(v)==2 for v in G.values());cycle=[];p=next(iter(G));prev=None
while not cycle or p!=cycle[0]:
 cycle.append(p);n=next(q for q in G[p] if q!=prev);prev,p=p,n
assert len(cycle)==len(G)
def inside(p):return sum((a[1]>p[1])!=(b[1]>p[1]) and (p[0]<a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1])) for a,b in zip(cycle,cycle[1:]+cycle[:1]))%2
assert all(inside(q) for q in lake['ring']);loop=sum(math.dist(a,b) for a,b in zip(cycle,cycle[1:]+cycle[:1]));assert abs(loop-6884.102)<.002 and abs(sum(lengths.values())-12019.518)<.002 and abs(lengths[extra['id']]-4850.156)<.001
docs=['DATA-LICENCES.md',g+'DATA-LICENCES.md',g+'README.md','environment/CONCESSION-SOURCES.md','terrain-detail/EARTHWORKS-NOTICE.md','lake/LAKE-LICENCES.md'];links={}
for doc in docs:
 content=(new/doc).read_text();local=[]
 for u in re.findall(r'\[[^\]]+\]\(([^)]+)\)',content):
  u=urlsplit(u)
  if u.scheme or not u.path:continue
  p=((new/doc).parent/unquote(u.path)).resolve();assert p.is_relative_to(new.parent) and p.is_file(),(doc,u.path);local.append(u.path)
 links[doc]=local
for t in ['© OpenStreetMap contributors','https://opendatacommons.org/licenses/odbl/1-0/','https://www.openstreetmap.org/copyright','2017','not a 2004 road/access survey'] :assert t in (new/(g+'DATA-LICENCES.md')).read_text()
assert sha(old/'COPERNICUS-NOTICE.txt')==sha(new/'COPERNICUS-NOTICE.txt')==sha(new/(g+'COPERNICUS-NOTICE.txt'))==sha(new.parent/'credits/COPERNICUS-NOTICE.txt')
print(json.dumps({'cutoffUTC':cut,'sixWays':held,'verticesWithHistoricalCoordinates':len(ids),'maxRawOSMVertexToInstalledPositionM':residual,'loopM':loop,'totalUniqueM':sum(lengths.values()),'newRoadM':lengths[extra['id']],'visitedLakeRingVerticesInsidePhysicalLoop':len(lake['ring']),'northTailNodeNotUsedAsJunction':True,'checkedLocalNoticeLinks':links,'entryAndSourceHashes':{f:sha(new/f) for f in ['haruna-road.json','terrain-grid.json',g+'osm-snapshot.json',g+'cop-dem-crop.json','lake/haruna-lake.json',*docs]}},ensure_ascii=False,indent=2))
