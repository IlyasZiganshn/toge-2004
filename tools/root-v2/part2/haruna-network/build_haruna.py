"""Create an isolated playable World 02 candidate from the exact World 01 overlay and licensed region database."""
import argparse,hashlib,json,re,sys,shutil
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[1]))
from build_astra import assemble
from astra_haruna_patch import patch,once
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
NAME='root-v2-part2-shakemachi-02';BASE='root-v2-part2-world-01'
ENTRY='assets/game-part2-b69eec857a0ff603.js'
PINS={ENTRY:'b69eec857a0ff60312c17c498309782d65c82fa9','index.html':'c34979e85040c220c7da3dac3cdc2fcbf0be9093','asset-origins.json':'bd73fc284fb949b4152d1ba64c9e831efc854828'}
def build(base,out):
 if out.exists() or base.resolve() in out.resolve().parents:raise ValueError('Use a fresh, separate candidate output')
 for k,h in PINS.items():
  if blob((base/k).read_bytes())!=h:raise ValueError('Wrong World 01 '+k)
 manifest=json.loads((base/'asset-origins.json').read_text());res=manifest['resources'];old='/toge-2004/preview/'+BASE+'/';new='/toge-2004/preview/'+NAME+'/'
 if manifest['logicalSnapshot']!=BASE:raise ValueError('Wrong baseline')
 files={}
 for k,v in res.items():
  if v['url'].startswith(old) and k not in (ENTRY,'index.html'):
   raw=(base/k).read_bytes()
   if blob(raw)!=v['gitBlob'] or len(raw)!=v['bytes']:raise ValueError('Bad input '+k)
   files[k]=raw
 code=patch((base/ENTRY).read_text()).encode()
 name='assets/game-shakemachi-'+blob(code)[:16]+'.js';files[name]=code
 html=once((base/'index.html').read_text(),old+ENTRY,new+name)
 html=once(html,old+'credits/COPERNICUS-NOTICE.txt',new+'credits/COPERNICUS-NOTICE.txt')
 files['index.html']=html.encode()
 dat=HERE.parent/'haruna-geodata';art=HERE.parent/'haruna-assets'
 for n in ['haruna-network.mjs','haruna-runtime.mjs']:files['assets/'+n]=(HERE/n).read_bytes()
 for n in ['haruna-road.json','terrain-grid.json','DATA-LICENCES.md']:files['assets/'+n]=(dat/n).read_bytes()
 # Each ODbL database is offered as a separate machine-readable download under its notice.
 for n in ['osm-snapshot.json','cop-dem-crop.json','derive.py','COPERNICUS-NOTICE.txt']:files['assets/'+n]=(dat/n).read_bytes()
 for i in range(3):
  n='shakemachi-frontage-lod'+str(i)+'.glb';files['assets/'+n]=(art/n).read_bytes()
 for k,v in files.items():res[k]={'url':new+k,'gitBlob':blob(v),'bytes':len(v)}
 manifest.update(logicalSnapshot=NAME,immutableBase=BASE,immutableEntryBlob=PINS[ENTRY])
 files['asset-origins.json']=json.dumps(manifest,ensure_ascii=False,separators=(',',':')).encode()
 out.mkdir(parents=True)
 for path,v in files.items():
  f=out/path;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(v)
 return dict(name=NAME,entry=name,entryBlob=blob(code),files=len(files))
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('base',type=Path);p.add_argument('output',type=Path);p.add_argument('--cache',type=Path);p.add_argument('--mirror',type=Path);a=p.parse_args()
 if bool(a.cache)!=bool(a.mirror):p.error('--cache and --mirror must be paired')
 if a.mirror and (a.mirror.exists() or any(p.resolve()==a.mirror.resolve() or p.resolve() in a.mirror.resolve().parents or a.mirror.resolve() in p.resolve().parents for p in (a.output,a.cache,a.base))):p.error('Use disjoint fresh paths')
 r=build(a.base,a.output)
 if a.mirror:r['verifiedPaths']=assemble(a.output,a.cache,a.mirror,NAME)
 print(json.dumps(r,sort_keys=True))
if __name__=='__main__':main()
