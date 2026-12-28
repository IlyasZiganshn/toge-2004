"""Independent geometry, embedded-texture, material and LOD checks (stdlib)."""
import hashlib,json,math,struct,sys
from pathlib import Path
here=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent
def inspect(p):
 d=p.read_bytes();magic,version,size,n,kind=struct.unpack_from('<4sIII4s',d);assert (magic,version,size,kind)==(b'glTF',2,len(d),b'JSON');g=json.loads(d[20:20+n]);nb,k=struct.unpack_from('<I4s',d,20+n);b=d[28+n:];assert k==b'BIN\0' and len(b)==nb==g['buffers'][0]['byteLength'];assert not any('uri' in z for z in g['buffers']+g['images']);assert len(g['meshes'])==1
 def data(idx):
  a=g['accessors'][idx];v=g['bufferViews'][a['bufferView']];offset=v.get('byteOffset',0)+a.get('byteOffset',0);fmt={5126:'f',5123:'H'}[a['componentType']];dim={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']];s=struct.Struct('<'+str(dim)+fmt);ln=a['count']*s.size;assert v.get('byteLength')==ln and offset+ln<=len(b);return list(s.iter_unpack(b[offset:offset+ln]))
 for im in g['images']:
  v=g['bufferViews'][im['bufferView']];assert im['mimeType']=='image/png' and b[v['byteOffset']:v['byteOffset']+8]==b'\x89PNG\r\n\x1a\n'
 tris=0;verts=0;minarea=1e10;allpos=[];badnorm=0;used=set()
 for pr in g['meshes'][0]['primitives']:
  A=pr['attributes'];P,N,T=data(A['POSITION']),data(A['NORMAL']),data(A['TEXCOORD_0']);I=[q[0] for q in data(pr['indices'])];used.add(pr['material']);assert 0<=pr['material']<len(g['materials']) and len(P)==len(N)==len(T) and len(I)%3==0 and max(I)<len(P);assert all(math.isfinite(v) for a in P+N+T for v in a) and all(abs(sum(v*v for v in normal)-1)<1e-4 for normal in N);allpos+=P;verts+=len(P)
  for j in range(0,len(I),3):
   a,bb,c=[P[k] for k in I[j:j+3]];u=[bb[k]-a[k] for k in range(3)];v=[c[k]-a[k] for k in range(3)];fn=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];area=.5*math.sqrt(sum(q*q for q in fn));assert area>1e-12,(p,j);minarea=min(minarea,area);assert sum(a*b for a,b in zip(fn,N[I[j]]))>0;tris+=1
 assert used==set(range(len(g['materials'])));lo=[min(q[k] for q in allpos) for k in range(3)];hi=[max(q[k] for q in allpos) for k in range(3)];assert 9.2<hi[0]-lo[0]<9.6 and lo[1]==0 and 6.7<hi[1]<7 and 6.8<hi[2]-lo[2]<7.3
 return dict(file=p.name,sha256=hashlib.sha256(d).hexdigest(),bytes=len(d),triangles=tris,vertices=verts,minTriangleAreaM2=minarea,materials=len(used),embeddedTextures=len(g['images']),minM=lo,maxM=hi)
r=[inspect(here/f'shakemachi-frontage-lod{i}.glb') for i in range(3)];assert r[2]['triangles']<r[1]['triangles']<r[0]['triangles'] and all(q['minM']==r[0]['minM'] and q['maxM']==r[0]['maxM'] for q in r);print(json.dumps(r,indent=2))
