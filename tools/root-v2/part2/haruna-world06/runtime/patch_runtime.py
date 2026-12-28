"""Extend the exact World 05 distributable. Never change its solver or save schema."""
from pathlib import Path
from hashlib import sha1
HERE = Path(__file__).resolve().parent
def once(s, a, b):
    if s.count(a)!=1: raise ValueError("Non-unique World05 anchor: "+a[:90])
    return s.replace(a,b,1)
def read(files,key,pin):
    b=files[key]
    if sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()!=pin:raise ValueError("Not World05: "+key)
    return b.decode()
def patch_assets(files):
    key='assets/haruna-network.mjs'
    s=read(files,key,'d4b7d45cb8724fc3863b9ba22ff50374cc6796d5')
    s="import {shoreCircuit} from './world06-network.mjs';\n"+s
    s=once(s,"r28north:3.2};","r28north:3.2,'shore-circuit':3.0};")
    s=once(s,"data.edges?.length!==5","data.edges?.length!==6")
    s=once(s,"for(const e of data.edges)for(const n of [e.from,e.to])","for(const id of ids)for(const n of [ed[id].from,ed[id].to])")
    s=once(s," const allArms=[...arms,...outgoing],"," const shore=arm(ed['shore-circuit'],'shore-west');\n const allArms=[...arms,...outgoing],")
    s=once(s," const sample=(a,s,l)=>"," const circuit=shoreCircuit(data,byId,shore);\n const sample=(a,s,l)=>")
    s=once(s,"const sample=(a,s,l)=>{const f=a.frame(s)","const sample=(a,s,l)=>{if(a===shore)return circuit.sample(s,l);const f=a.frame(s)")
    s=once(s," const cur=row(a,ds[j]);"," const cur=row(a,ds[j]);circuit.record(a,ds[j],cur);")
    s=once(s,"secondary.deck(vertex,face,xyz);","secondary.deck(vertex,face,xyz);\n circuit.build({row,face,vertex,xyz,marks,sample});allArms.push(shore);byId[shore.id]=shore;")
    s=once(s,"cut,secondary,junctions:","cut,secondary,circuit,topology:circuit.topology,junctions:")
    s=once(s,"origin:secondary.origin}],","origin:secondary.origin},{node:'shore-west',origin:circuit.origin}],")
    files[key]=s.encode()
    key='assets/world06-network.mjs'
    if key in files: raise ValueError("W06 asset collision")
    files[key]=(HERE/'world06-network.mjs').read_bytes()
    key='assets/haruna-runtime.mjs'
    s=read(files,key,'31ea0a0d8b58cca0fe84903888c2828adcc665e3')
    s=once(s,"28: дорога вдоль озера","28: дорога вдоль озера · у северо-западной развилки можно объехать озеро по кругу")
    s=once(s,"r28north:'28 · северное направление'","r28north:'28 · северное направление','shore-west':'поворот на северный берег','shore-circuit':'дорога вокруг озера Харуна'")
    s=once(s,"const bury=roadId==='r28east'?.20:.05;","const bury=roadId==='r28east'||roadId==='shore-circuit'||roadId==='shore-west'?.20:.05;")
    s=once(s,"link(notice,'Береговая линия',url('lake/lake-osm-snapshot.json'));","link(notice,'Береговая линия',url('lake/lake-osm-snapshot.json'));notice.append(' · ');link(notice,'Источники дорог вокруг озера',url('world06-geodata/DATA-LICENCES.md'));")
    s=once(s,"arms:net.arms.map(a=>[a.id,a.length]),triangles:","arms:net.arms.map(a=>[a.id,a.length]),physicalGraph:net.topology,triangles:")
    s=once(s,"from './world05-ground.mjs'","from './world06-ground.mjs'")
    files[key]=s.encode()
    key='assets/world05-ground.mjs'
    s=read(files,key,'7360f193c2203d0da22d0b630bfa27f2ce77c347')
    s=once(s,'const xs=split(cut(x0,OLD.x0,OLD.x1,x1),1600),ns=split(cut(n0,OLD.n0,OLD.n1,n1),2075)','if(x0> -600||n0> -1175||x1<2600||n1<3450)throw Error("World05 extent missing");\n const xs=split(split(cut(x0,OLD.x0,OLD.x1,x1),1600),2600),ns=split(split(cut(n0,OLD.n0,OLD.n1,n1),2075),3450)')
    s=once(s,'const prev=crop','const w05=crop(-600,-1175,2600,3450);\n const prev=crop')
    s=once(s,'?prev:source,x,z)','?prev:x>=-600&&x<=2600&&-z>=-1175&&-z<=3450?w05:source,x,z)')
    files['assets/world06-ground.mjs']=s.encode()
    key='assets/ecology/layout.mjs'
    s=read(files,key,'cba603f83968acaed8479ac8f07d8f45fbd96221')
    s=once(s,'const area04=',"const is06=a=>a.id==='shore-circuit';\nconst area05=(x,z)=>x>=-600&&x<=2600&&z>=-3450&&z<=1175;\nconst rim05=(x,z,r)=>x-r< -600||x+r>2600||z-r< -3450||z+r>1175;\nconst area04=")
    s=once(s,'segments=[],original=[],prior=[]','segments=[],original=[],prior=[],prior05=[]')
    s=once(s,'segments.push(seg);if(!newer(a))','segments.push(seg);if(!is06(a))prior05.push(seg);if(!is06(a)&&!newer(a))')
    s=once(s,'area04(x,z)?prior:segments','area04(x,z)?prior:area05(x,z)?prior05:segments')
    s=once(s,'if(kind<3&&area04','if(kind<3&&area05(x,z)&&rim05(x,z,r))return;\n  if(kind<3&&area04')
    s=once(s,'!newer(a)&&(a.seam','!is06(a)&&!newer(a)&&(a.seam')
    files[key]=s.encode()
