"""Content-addressed overlay for the isolated World 03 candidate. Does not edit earlier builds."""
import argparse, hashlib, json, sys
from pathlib import Path
from html.parser import HTMLParser
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[1]))
from build_astra import assemble
BASE='root-v2-part2-shakemachi-02'
NAME='root-v2-part2-shakemachi-03'
ENTRY='assets/game-shakemachi-c3622991eb863ef6.js'
PINS={ENTRY:'c3622991eb863ef6d65cd5e617abaadf7245be80','index.html':'e295bf3915f4a09075689f3d0f0b0c25042d10ea','asset-origins.json':'d8c06871e1cbf150542d80e287e313b4879ac9cd','assets/haruna-runtime.mjs':'5ccfe11df8853ba992419e84f0b95286cf058b1c','assets/haruna-network.mjs':'ef7e2ad910d0fc3dc75ccf805fa02ba5086c1ab8'}
PARENT_OVERLAY_HASH='1c914083656cdd9548e0570800e987666ad9610d1290a093731444bdaa927f2f'
def tree_hash(directory):
 h=hashlib.sha256();files=0
 for p in sorted(directory.rglob('*'),key=lambda p:p.relative_to(directory).as_posix()):
  if p.is_file():
   raw=p.read_bytes();h.update((p.relative_to(directory).as_posix()+'\0'+str(len(raw))+'\0'+hashlib.sha256(raw).hexdigest()+'\n').encode());files+=1
 return {'files':files,'sha256':h.hexdigest()}
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def once(s,a,b):
 if s.count(a)!=1:raise ValueError('Unexpected patch boundary: '+a[:72])
 return s.replace(a,b,1)
def disjoint(a,b):
 a,b=a.resolve(),b.resolve()
 return a!=b and a not in b.parents and b not in a.parents
def patch_runtime(s):
 s=once(s,"const clip=(v,a,b)","import {createBridge} from './bridge/bridge.mjs';\nimport {buildEcology,loadEcologyAssets} from './ecology/ecology.mjs';\nconst clip=(v,a,b)")
 s=once(s,"function makeScene(T,net,grid,models){","function makeScene(T,net,grid,models,assets){")
 s=once(s,"const [data,grid,...models]=await Promise.all([json('haruna-road.json'),json('terrain-grid.json'),","const [data,grid,assets,...models]=await Promise.all([json('haruna-road.json'),json('terrain-grid.json'),loadEcologyAssets(),")
 s=once(s,"loaded=makeScene(T,net,grid,models)","loaded=makeScene(T,net,grid,models,assets)")
 s=once(s,"function addTerrainAndRoad(T,scene,net,grid)","function addTerrainAndRoad(T,scene,net,grid,bridge)")
 s=once(s,"const ground=buildGround(net,grid);","const ground=bridge.reshapeGround(buildGround(net,grid),grid);")
 s=once(s,"const a=net.positions.slice(i*3,i*3+3),b=net.positions.slice(j*3,j*3+3),aa=",
    "const A=net.positions.slice(i*3,i*3+3),B=net.positions.slice(j*3,j*3+3);const lerp=t=>A.map((v,k)=>v+(B[k]-v)*t);for(const [t0,t1] of bridge.solidEdgeIntervals(A[0],A[2],B[0],B[2])){const a=lerp(t0),b=lerp(t1),aa=")
 s=once(s,"si.push(off,off+1,off+2,off,off+2,off+3)}","si.push(off,off+1,off+2,off,off+2,off+3)}}")
 s=once(s,"const ground=addTerrainAndRoad(T,scene,net,grid),house=planHouse(net,ground);",
 """const bridge=createBridge(net),ground=addTerrainAndRoad(T,scene,net,grid,bridge),house=planHouse(net,ground);
 bridge.addToScene(T,scene,ground);
 const ecology=buildEcology(T,{net,ground,grid,house,assets,exclude:(x,z,r)=>bridge.contains(x,z,r)});scene.add(ecology.group);""")
 s=once(s,'return {scene,house,models,sun,ground};','return {scene,house,models,sun,ground,ecology};')
 s=once(s,'if(ride.house){const range=','ride.ecology.update(pose.x,pose.z);\n if(ride.house){const range=')
 s=once(s,"link(notice,'Рельеф',url('COPERNICUS-NOTICE.txt'));","link(notice,'Рельеф',url('COPERNICUS-NOTICE.txt'));notice.append(' · ');link(notice,'Данные реки и моста',url('bridge/BRIDGE-LICENCES.md'));notice.append(' · ');link(notice,'Модели леса',url('ecology/ECOLOGY-SOURCES.md'));")
 return s
def additions():
 relative=['WORLD03-SOURCES.md']+['bridge/'+k for k in ['bridge.mjs','river-data.mjs','river-source.json','BRIDGE-LICENCES.md']]+['ecology/'+k for k in ['ecology.mjs','forms.mjs','layout.mjs','SugiGrove.glb','FernBank.glb','sugi-droop.webp','fern-scan.webp','ECOLOGY-SOURCES.md']]
 return {'assets/'+n:HERE/n for n in relative}
class Entry(HTMLParser):
 def __init__(self): super().__init__();self.modules=[]
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if tag=='script' and d.get('type')=='module' and d.get('src'):self.modules.append(d['src'])
def build(base,out):
 if out.exists() or not disjoint(base,out):raise ValueError('Use a fresh, disjoint output')
 if tree_hash(base)['sha256']!=PARENT_OVERLAY_HASH:raise ValueError('Not the exact immutable World 02 overlay')
 for k,h in PINS.items():
  if blob((base/k).read_bytes())!=h:raise ValueError('Wrong pinned World 02 '+k)
 manifest=json.loads((base/'asset-origins.json').read_bytes());res=manifest['resources'];old='/toge-2004/preview/'+BASE+'/';new='/toge-2004/preview/'+NAME+'/'
 if manifest['logicalSnapshot']!=BASE:raise ValueError('Wrong parent')
 files={}
 for k,v in res.items():
  if v['url'].startswith(old) and k not in (ENTRY,'index.html'):
   if v['url']!=old+k:raise ValueError('Unexpected parent path '+k)
   raw=(base/k).read_bytes()
   if blob(raw)!=v['gitBlob'] or len(raw)!=v['bytes']:raise ValueError('Bad input '+k)
   files[k]=raw
 files['assets/haruna-runtime.mjs']=patch_runtime(files['assets/haruna-runtime.mjs'].decode()).encode()
 code=once((base/ENTRY).read_text(),'Fog:Ci,pbr:xw,load:c7,','Fog:Ci,pbr:xw,load:c7,ecologyTexture:href=>bw(href,true,1,1),Instanced:hl,Matrix:fr,').encode()
 name='assets/game-shakemachi-'+blob(code)[:16]+'.js';files[name]=code
 html=once((base/'index.html').read_text(),old+ENTRY,new+name)
 html=once(html,old+'credits/COPERNICUS-NOTICE.txt',new+'credits/COPERNICUS-NOTICE.txt')
 check=Entry();check.feed(html)
 if check.modules!=[new+name]:raise ValueError('Wrong game bootstrap')
 files['index.html']=html.encode()
 for n,p in additions().items():
  if n in res or n in files:raise ValueError('Colliding new asset '+n)
  files[n]=p.read_bytes()
 for k,v in files.items():res[k]={'url':new+k,'gitBlob':blob(v),'bytes':len(v)}
 manifest.update(logicalSnapshot=NAME,immutableBase=BASE,immutableEntryBlob=PINS[ENTRY])
 files['asset-origins.json']=json.dumps(manifest,ensure_ascii=False,separators=(',',':')).encode()
 out.mkdir(parents=True)
 for path,b in files.items():
  f=out/path;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
 return dict(name=NAME,entry=name,entryBlob=blob(code),overlayTree=tree_hash(out))
def main():
 cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('base',type=Path);cli.add_argument('output',type=Path);cli.add_argument('--cache',type=Path);cli.add_argument('--mirror',type=Path);a=cli.parse_args()
 if bool(a.mirror)!=bool(a.cache):cli.error('Pair --mirror and --cache')
 if a.mirror and (a.mirror.exists() or not all(disjoint(x,a.mirror) for x in [a.base,a.output,a.cache]) or not disjoint(a.output,a.cache)):cli.error('Use disjoint fresh output paths')
 r=build(a.base,a.output)
 if a.mirror:
  r['verifiedURLs']=assemble(a.output,a.cache,a.mirror,NAME);r['mirrorTree']=tree_hash(a.mirror)
 print(json.dumps(r,sort_keys=True))
if __name__=='__main__':main()
