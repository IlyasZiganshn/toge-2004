"""Native shelf acceptance on the exact c003 production input and shipped GLB.
No FPS or whole-scene quality claims. Python 3 + Node, standard libraries only.
"""
from pathlib import Path
import argparse, json, math, struct, subprocess, hashlib
from astra_part2_environment import patch

HERE=Path(__file__).resolve().parent
MODEL=HERE/"astra-kuwadai-shelter.glb"
PIN="c003c01f750f6ebb3630f9193b2a3dfa85002690"
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def parse_glb(p):
 b=p.read_bytes()
 assert struct.unpack_from("<4sII",b)==(b"glTF",2,len(b))
 length,kind=struct.unpack_from("<II",b,12)
 assert kind==0x4E4F534A
 gltf=json.loads(b[20:20+length])
 n,typ=struct.unpack_from("<II",b,20+length)
 assert typ==0x004E4942 and len(b)==28+length+n
 return gltf,b[28+length:]
def accessor(gltf,data,ind):
 a=gltf["accessors"][ind];v=gltf["bufferViews"][a["bufferView"]]
 n={"SCALAR":1,"VEC2":2,"VEC3":3}[a["type"]]
 code={5123:"H",5125:"I",5126:"f"}[a["componentType"]]
 width=struct.calcsize("<"+code)*n
 stride=v.get("byteStride",width)
 off=v.get("byteOffset",0)+a.get("byteOffset",0)
 return [struct.unpack_from("<"+code*n,data,off+i*stride) for i in range(a["count"])]
def node(s, *, check=False):
 p=subprocess.run(["node","--input-type=module",*(["--check"] if check else []),"-"], input=s,text=True,capture_output=True)
 assert p.returncode==0,p.stderr[-2000:]
 return p.stdout
def main(base):
 raw=base.read_bytes();assert blob(raw)==PIN;old=raw.decode();new=patch(old);node(new,check=True)
 try:patch(new)
 except ValueError:pass
 else:raise AssertionError("double patch permitted")
 j,d=parse_glb(MODEL)
 assert not j.get("images") and all("uri" not in bu for bu in j["buffers"])
 assert len(j["materials"])==len(j["meshes"])==6
 assert len(j["nodes"])==7
 material={m["name"]:m for m in j["materials"]}
 assert all(m["name"].startswith("Astra Shelter ") for m in material.values())
 assert material["Astra Shelter aged window glass"]["alphaMode"]=="BLEND"
 assert 0<material["Astra Shelter aged window glass"]["pbrMetallicRoughness"]["baseColorFactor"][3]<.4
 triangles=vertices=0
 min_lateral=100;max_lateral=-100;window_min=100;timber_max=0
 area_min=100
 for mesh in j["meshes"]:
  for p in mesh["primitives"]:
   attrs=p["attributes"]
   points=accessor(j,d,attrs["POSITION"])
   norms=accessor(j,d,attrs["NORMAL"])
   uvs=accessor(j,d,attrs["TEXCOORD_0"])
   ids=[i[0] for i in accessor(j,d,p["indices"])]
   assert len(points)==len(norms)==len(uvs) and len(ids)%3==0
   assert all(math.isfinite(x) for v in points+norms+uvs for x in v)
   assert all(abs(math.sqrt(sum(i*i for i in n))-1)<1e-3 for n in norms)
   assert all(0<=i<len(points) for i in ids)
   for x,y,z in points:
    # Nominal local shelter lateral projection uses production placement
    # ry=-1.02; outer radius remains beyond continuous protective railing.
    lateral=7.85+math.cos(-1.02)*x+math.sin(-1.02)*z
    min_lateral=min(min_lateral,lateral);max_lateral=max(max_lateral,lateral)
    if "window glass" in mesh["name"]:window_min=min(window_min,y)
    if "scanned timber" in mesh["name"]:timber_max=max(timber_max,y)
   for ia,ib,ic in zip(ids[::3],ids[1::3],ids[2::3]):
    a,b,c=points[ia],points[ib],points[ic]
    u=[i-k for i,k in zip(b,a)];v=[i-k for i,k in zip(c,a)]
    area=.5*math.sqrt(sum((u[(k+1)%3]*v[(k+2)%3]-u[(k+2)%3]*v[(k+1)%3])**2 for k in range(3)))
    area_min=min(area_min,area);assert area>1e-9,(mesh["name"],area)
   triangles+=len(ids)//3;vertices+=len(points)
 assert min_lateral>5.25
 assert window_min-timber_max>.07
 # The exact production installation code succeeds only with five known
 # old and three retained meshes; incomplete or invalid replacement retains all.
 start=new.index("const astraKuwadaiState=")
 stop=new.index("if(new URLSearchParams(location.search)",start)
 install=new[start:stop]
 fixture='''
 import assert from 'node:assert/strict';
 const nameOld=["Kaido cast and patched concrete","Kaido faded opal green","Kaido oxidised zinc","Kaido sawn scanned timber","Kaido window glass"];
 const nameKeep=["Kaido cream baked enamel","Kaido printed original plates","Kaido diffused fixture"];
 const parts=["Astra Shelter cast and patched concrete","Astra Shelter sawn scanned timber","Astra Shelter faded opal enamel","Astra Shelter seal and bearing","Astra Shelter rolled zinc","Astra Shelter aged window glass"];
 class G{
   constructor(name){this.name=name;this.children=[];this.isMesh=false}
   getObjectByName(n){if(this.name===n)return this;for(const child of this.children){const found=child.getObjectByName(n);if(found)return found}}
   traverse(fn){fn(this);for(const c of this.children)c.traverse(fn)}
   add(c){this.children.push(c);c.parent=this}
   removeFromParent(){this.parent.children.splice(this.parent.children.indexOf(this),1)}
   clone(){const g=new G(this.name);g.isMesh=this.isMesh;g.material=this.material;g.geometry=this.geometry;for(const child of this.children)g.add(child.clone());return g}
 }
 function mesh(name,valid=true){const g=new G(name);g.isMesh=true;g.material={name,isMeshStandardMaterial:valid};g.geometry={attributes:{position:{count:3},normal:{},uv:{}}};return g}
 async function run(mode){
  const i=new G("model"),original=new G("Kuwadai_Bus_Shelter");i.add(original);
  for(const name of [...nameOld,...nameKeep])original.add(mesh(name));
  const replacement=new G("Astra_Kuwadai_shelter_structure"),container=new G("incoming");container.add(replacement);
  for(const name of parts)replacement.add(mesh(name,mode!=="invalid"));
  if(mode==="missing")replacement.children.pop();
  const c7=async()=>{if(mode==="network")throw Error("fixture network failure");return container};
  const console={warn:()=>{}};
 '''+install.replace('new URL("./astra-kuwadai-shelter.glb",import.meta.url).href','"mock.glb"')+'''
  if(mode==="success"){
   assert(astraKuwadaiState.installed);assert.equal(original.children.length,4);
   assert(nameKeep.every(name=>original.children.some(ch=>ch.material?.name===name)));
   assert.equal(original.children.at(-1).children.length,6);
  }else{
   assert(!astraKuwadaiState.installed);assert.equal(original.children.length,8);
   assert(nameOld.every(name=>original.children.some(ch=>ch.material?.name===name)));
  }
 }
 for(const mode of ["success","missing","invalid","network"])await run(mode);
 console.log("Transactional shell installation 4/4");
 '''
 status=node(fixture).strip()
 result={"productionPin":PIN,"syntax":"pass","geometryBytes":MODEL.stat().st_size,
 "materialBatches":len(material),"triangles":triangles,"vertices":vertices,"minTriangleAreaM2":area_min,
 "nominalLateralBoundsM":[round(min_lateral,3),round(max_lateral,3)],
 "verticalGlassClearanceAboveBoardM":round(window_min-timber_max,4),"transaction":status}
 print(json.dumps(result,indent=2))
if __name__=="__main__":
 cli=argparse.ArgumentParser();cli.add_argument("base",type=Path);a=cli.parse_args();main(a.base)
