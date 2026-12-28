"""Independent offline check of installed source lineage, notices and reachable citations.
Usage: python3 -B independent-lineage.py <W04 region root> <W05 region root>
Checks bundled provenance and text; no live site, legal opinion or 2004 survey."""
import hashlib,json,math,re,sys
from pathlib import Path
from urllib.parse import urlparse,unquote
from collections import defaultdict
old,new=map(lambda p:Path(p).resolve(),sys.argv[1:3]);a=new/'assets';oa=old/'assets'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
load=lambda n:json.loads((a/n).read_text())
road=load('haruna-road.json');lake=load('lake/haruna-lake.json');raw=load('lake/lake-osm-snapshot.json');r=load('world05-geodata/osm-snapshot.json')
cut='2017-01-01T00:00:00Z'
def versions(objects):
 for o in objects:assert o['version']>=1 and o['timestamp']<=cut and (not o.get('nextEdit') or o['nextEdit']>cut)
assert raw['cutoffUTC']==r['cutoffUTC']==lake['cutoffUTC']==cut;versions([raw['relation'],*raw['ways'],*raw['nodes'],*r['ways'].values(),*r['nodes'].values()])
assert sorted((e['id'],e['version']) for e in raw['ways'])==[(72865637,6),(371973895,1)] and (raw['relation']['id'],raw['relation']['version'])==(3563406,3)
assert {k:e['version'] for k,e in r['ways'].items()}=={'77893072':13,'215105525':4}
A,B=[w['nodes'] for w in raw['ways']];assert A[0]==B[-1] and A[-1]==B[0]
ids=A+B[1:-1];assert len(ids)==len(set(ids))==len(raw['nodes'])==214;assert set(ids)=={n['id'] for n in raw['nodes']}
assert sha(a/'lake/lake-osm-snapshot.json')==lake['snapshotSHA256'];o=road['origin'];assert o==lake['origin'];rad=math.pi/180;lat=o['lat']*rad;ecc=0.0066943799901413165;W=math.sqrt(1-ecc*math.sin(lat)**2)
mx=6378137*math.cos(lat)/W*rad;my=6378137*(1-ecc)/W**3*rad
def project(p):return ((p['lon']-o['lon'])*mx,(p['lat']-o['lat'])*my)
by={n['id']:n for n in raw['nodes']};ring=list(map(project,(by[i] for i in ids)));reported=lake['ring']
best=min(max(math.dist(u,v) for u,v in zip(x,reported)) for x in (ring,ring[::-1]));assert best<.00072
assert abs(sum(x[0]*y[1]-y[0]*x[1] for x,y in zip(reported,reported[1:]+reported[:1]))*.5-lake['areaM2'])<.00051
assert abs(sum(math.dist(x,y) for x,y in zip(reported,reported[1:]+reported[:1]))-lake['perimeterM'])<.00051
arms={e['id']:e for e in road['edges']};fit={}
for item in road['r28Extension']['historicalWays']:
 e=arms[item['edge']];w=r['ways'][item['way']];pp=[project(r['nodes'][i]) for i in w['nodes'][::(-1 if item['reversed'] else 1)]];cand=[(x,z) for x,y,z in e['points']]
 assert len(pp)==item['sourceVertexCount'];fit[e['id']]=max(min(math.dist(x,y) for y in cand) for x in pp);assert fit[e['id']]<.00072
assert lake['levelMSL']==1084 and math.isclose(lake['levelMSL']-o['elevationM'],262.007,abs_tol=1e-9)
runtime=(a/'haruna-runtime.mjs').read_text();assert 'не съёмка 2004 г.' in runtime and '© OpenStreetMap contributors (ODbL)' in runtime and 'https://www.openstreetmap.org/copyright' in runtime
click=[name for name in re.findall(r"link\(notice,[^\n]*?url\('([^']+)'\)\)",runtime)];must={'DATA-LICENCES.md','COPERNICUS-NOTICE.txt','haruna-road.json','bridge/BRIDGE-LICENCES.md','ecology/ECOLOGY-SOURCES.md','lake/LAKE-LICENCES.md','lake/lake-osm-snapshot.json'};assert must<=set(click) and all((a/k).is_file() for k in click)
texts={n:(a/n).read_text() for n in ('DATA-LICENCES.md','lake/LAKE-LICENCES.md','world05-geodata/DATA-LICENCES.md','COPERNICUS-NOTICE.txt')}
lakeNotice=texts['lake/LAKE-LICENCES.md'];copper=texts['COPERNICUS-NOTICE.txt'];exact='produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.'
for t in (copper,lakeNotice):assert exact in t
assert 'не несут ответственности' in copper and '2017' in lakeNotice and 'не съёмка 2004 года' in lakeNotice and 'not a survey of 2004' in road['period'].lower()
assert all(k in lakeNotice for k in ('MLIT','2005','1,084 m','No surveyed 2004','76 м','76 m','ODbL 1.0','https://opendatacommons.org/licenses/odbl/1-0/','https://www.openstreetmap.org/copyright','NIES'))
assert all(k in texts['world05-geodata/DATA-LICENCES.md'] for k in ('© OpenStreetMap contributors','https://opendatacommons.org/licenses/odbl/1-0/','https://www.openstreetmap.org/copyright','77893072 v13','215105525 v4','COPERNICUS-NOTICE.txt'))
for hostPath in ['COPERNICUS-NOTICE.txt','world05-geodata/COPERNICUS-NOTICE.txt']:assert sha(a/hostPath)==sha(new/'credits/COPERNICUS-NOTICE.txt')==sha(oa/'COPERNICUS-NOTICE.txt')
assert all(link in texts['DATA-LICENCES.md'] for link in ['world05-geodata/DATA-LICENCES.md','world04-geodata/DATA-LICENCES.md','lake/LAKE-LICENCES.md'])
# Follow the notice documents' local links using the same directory rules as the URL.
localLinks=defaultdict(list)
for name,tx in texts.items():
 for target in re.findall(r'\[[^\]]+\]\(([^)]+)\)',tx):
  url=urlparse(target)
  if url.scheme or not url.path: continue
  f=(a/name).parent.joinpath(unquote(url.path)).resolve();assert f.is_relative_to(new) and f.is_file(),(name,target);localLinks[name].append(target)
oldAssets=[p for p in oa.rglob('*') if p.is_file()];kept=[p for p in oldAssets if (p.is_relative_to(oa/'bridge') or p.is_relative_to(oa/'ecology') or p.name.startswith('shakemachi-frontage-')) and p.name!='layout.mjs']
for p in kept:assert sha(p)==sha(a/p.relative_to(oa)),p
print(json.dumps({'method':'Packaged played-region notices and machine-readable lineages only. No external availability, visual or 2004 survey assertion.','checkedHistoricalCutUTC':cut,'roadWays':{k:e['version'] for k,e in r['ways'].items()},'lakeRelationVersion':raw['relation']['version'],'lakeWayVersions':{e['id']:e['version'] for e in raw['ways']},'shoreNodes':len(raw['nodes']),'roadNodes':len(r['nodes']),'partialRoadNextEditKnown':sum(bool(x.get('nextEdit')) for x in r['nodes'].values()),'maxShoreVertexFitM':best,'maxRoadSourceVertexFitM':fit,'nominalLakeLevelMSL':lake['levelMSL'],'lakeAreaM2':lake['areaM2'],'lakePerimeterM':lake['perimeterM'],'allDirectInGameLicenceAndSourcePaths':sorted(click),'resolvedLocalDocumentLinks':localLinks,'exactCopernicusCreditsCopies':3,'odblAndNonSurveyWordingPresent':True,'unchangedBridgeForestAndFrontageAssets':len(kept),'inputHashes':{n:sha(a/n) for n in [*texts,'lake/lake-osm-snapshot.json','world05-geodata/osm-snapshot.json','lake/haruna-lake.json','haruna-road.json','haruna-runtime.mjs']}},ensure_ascii=False,indent=2))
