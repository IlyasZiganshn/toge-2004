"""Audit World 03's actual delivered launcher, HTTP resources, ESM and unchanged control patches."""
import argparse,hashlib,json,sys,re,struct
from pathlib import Path
from urllib.parse import unquote,urlsplit
from build_world03 import NAME,BASE,ENTRY,PINS,tree_hash,blob,HERE
sys.path.insert(0,str(HERE.parent/'haruna-network'))
import verify_haruna as prior

def audit(mirror,overlay,base):
 # Reuse all 02 HTTP assertions, including fetching the actual entrypage and
 # recursively checking JS over the shipped GameHandler. Only its input pins change.
 prior.NAME,prior.BASE,prior.ENTRY,prior.PINS=NAME,BASE,ENTRY,PINS
 r=prior.audit(mirror);m=json.loads((overlay/'asset-origins.json').read_bytes())
 entry=overlay/r['candidateEntry'];old=(base/ENTRY).read_text();new=entry.read_text()
 assert new.count('ecologyTexture:href=>bw(href,true,1,1),Instanced:hl,Matrix:fr,')==1
 assert new.replace('ecologyTexture:href=>bw(href,true,1,1),Instanced:hl,Matrix:fr,','')==old
 registered={}
 for k,info in m['resources'].items():
  if info['url'].startswith(r['route']):
   f=overlay/k
   assert f.is_file() and (mirror/info['url'][1:]).read_bytes()==f.read_bytes()
   registered[k]=f
 runtime=(overlay/'assets/haruna-runtime.mjs').read_text()
 for n in ['bridge/bridge.mjs','ecology/ecology.mjs']:
  assert "from './"+n+"'" in runtime
 assert "loadEcologyAssets()" in runtime and "ride.ecology.update(pose.x,pose.z)" in runtime
 # Validate the new binary closures, not merely their headers or filenames.
 binary={}
 for i in ['ecology/SugiGrove.glb','ecology/FernBank.glb']:
  raw=registered['assets/'+i].read_bytes()
  magic,version,n=struct.unpack_from('<4sII',raw);assert (magic,version,n)==(b'glTF',2,len(raw))
  nj,tj=struct.unpack_from('<I4s',raw,12);assert tj==b'JSON';j=json.loads(raw[20:20+nj])
  nb,tb=struct.unpack_from('<I4s',raw,20+nj);assert tb==b'BIN\0' and nb<=len(raw)-(28+nj)
  assert not any('uri' in a for a in j.get('buffers',[]))
  assert all(v.get('byteOffset',0)+v['byteLength']<=nb for v in j['bufferViews'])
  assert j['meshes'] and j['accessors'];binary[i]={'sha256':hashlib.sha256(raw).hexdigest(),'meshes':len(j['meshes'])}
 for i in ['ecology/sugi-droop.webp','ecology/fern-scan.webp']:
  raw=registered['assets/'+i].read_bytes();assert raw[:4]==b'RIFF' and struct.unpack_from('<I',raw,4)[0]+8==len(raw) and raw[8:12]==b'WEBP'
  binary[i]={'sha256':hashlib.sha256(raw).hexdigest()}
 for i in ['bridge/BRIDGE-LICENCES.md','ecology/ECOLOGY-SOURCES.md']:
  assert registered['assets/'+i].stat().st_size>200 and "url('"+i+"')" in runtime
 assert '60716302' in registered['assets/bridge/river-source.json'].read_text()
 r.update(controlBundleOtherwiseByteExact=True,networkAndWheelSolverUnchanged=blob(registered['assets/haruna-network.mjs'].read_bytes())==PINS['assets/haruna-network.mjs'],newAssets=binary,overlayTree=tree_hash(overlay),mirrorTree=tree_hash(mirror))
 return r

if __name__=='__main__':
 sys.dont_write_bytecode=True;cli=argparse.ArgumentParser(description=__doc__)
 for k in ['mirror','overlay','world02overlay']:cli.add_argument(k,type=Path)
 a=cli.parse_args();print(json.dumps(audit(a.mirror.resolve(),a.overlay,a.world02overlay),ensure_ascii=False,sort_keys=True,indent=2))
