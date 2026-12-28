"""Part II: era-plausible native Kuwadai shelter, transactional shell swap.

The pinned Pages layout, authored signage/route plate, timetable, lamp,
district light and placement survive exactly. Keep the entire old shelter on
asset or schema failure. No new physics, no road, terrain, vegetation or pole
changes. The generated GLB lives next to the candidate entry module.
"""
MODULES = ("astra-kuwadai-shelter.glb",)

def _once(s, a, b):
    count = s.count(a)
    if count != 1:
        raise ValueError(f"Kuwadai expected one production anchor, got {count}: {a[:100]!r}")
    return s.replace(a, b, 1)

def patch(s):
    # In fT only, stage the complete replacement before old materials are
    # traversed and before any cloned/placed precinct exists.
    anchor = 'let r=globalThis,i=await c7(r.togePortableModels?.[`./models/kaido-gunma-d19daeb72347.glb`]??`./models/kaido-gunma-d19daeb72347.glb`),a='
    replacement = '''let r=globalThis,i=await c7(r.togePortableModels?.[`./models/kaido-gunma-d19daeb72347.glb`]??`./models/kaido-gunma-d19daeb72347.glb`);
const astraKuwadaiState={installed:false};
try{
 const original=i.getObjectByName("Kuwadai_Bus_Shelter")??i.getObjectByName("Kuwadai Bus Shelter");
 if(!original)throw Error("Original shelter unavailable");
 const removeNames=new Set(["Kaido cast and patched concrete","Kaido faded opal green","Kaido oxidised zinc","Kaido sawn scanned timber","Kaido window glass"]);
 const old=[],oldNames=new Set(),keepNames=new Set();
 original.traverse(obj=>{
    if(obj.isMesh){
      const name=obj.material?.name;
      if(removeNames.has(name)){old.push(obj);oldNames.add(name)}
      else keepNames.add(name);
    }
 });
 if(old.length!==5||oldNames.size!==5||!["Kaido cream baked enamel","Kaido printed original plates","Kaido diffused fixture"].every(name=>keepNames.has(name)))
    throw Error("Original shelter material schema changed");
 const asset=await c7(new URL("./astra-kuwadai-shelter.glb",import.meta.url).href);
 const replacement=asset.getObjectByName("Astra_Kuwadai_shelter_structure")??asset.getObjectByName("Astra Kuwadai shelter structure");
 if(!replacement)throw Error("Missing new native shelter group");
 const expected=new Set(["Astra Shelter cast and patched concrete","Astra Shelter sawn scanned timber","Astra Shelter faded opal enamel","Astra Shelter seal and bearing","Astra Shelter rolled zinc","Astra Shelter aged window glass"]);
 const received=new Set();let count=0;
 replacement.traverse(obj=>{
    if(!obj.isMesh)return;
    const a=obj.geometry?.attributes,n=obj.material?.name;
    if(!expected.has(n)||received.has(n)||!obj.material.isMeshStandardMaterial||!a?.position?.count||!a?.normal||!a?.uv)
       throw Error("Invalid replacement shelter mesh: "+n);
    received.add(n);count++;
    if(n==="Astra Shelter aged window glass"){
       obj.material.depthWrite=false;
       obj.material.side=2;
    }
 });
 if(count!==expected.size||received.size!==expected.size)throw Error("Incomplete native shelter");
 // All validation happened before removing even one original mesh.
 const model=replacement.clone(true);
 for(const obj of old)obj.removeFromParent();
 original.add(model);
 astraKuwadaiState.installed=true;
 astraKuwadaiState.materials=[...received];
 astraKuwadaiState.retained=[...keepNames];
}catch(err){
 astraKuwadaiState.reason=String(err);
 console.warn("Kuwadai native shelter not installed; complete original retained",err);
}
if(new URLSearchParams(location.search).get("qa")==="1")
 Object.defineProperty(window,"qaPart2Kuwadai",{value:Object.freeze(astraKuwadaiState)});
let a='''
    s = _once(s, anchor, replacement)
    # Transparent, thin pane must not contribute the opaque shadow of the
    # whole back/side window or write depth before seats/timetable.
    s = _once(s,
        "let s=[],c=[];for(let e of o)e.name.includes(`sawn scanned`)",
        '''i.traverse(obj=>{if(obj.isMesh&&obj.material?.name==="Astra Shelter aged window glass"){obj.castShadow=false;obj.material.depthWrite=false;obj.material.side=2;}});
let s=[],c=[];for(let e of o)e.name.includes(`sawn scanned`)''')
    # Reuse already pinned, source-scan textures from release v2-10 for zinc,
    # with measured 1.1m tiling on 1.5m authored metric UVs.
    s = _once(s,
        "e.color.setHex(0xbdbab2),e.needsUpdate=!0);let l=o6.map(",
        '''e.color.setHex(0xbdbab2),e.needsUpdate=!0);
for(const mat of o)if(mat.name==="Astra Shelter rolled zinc"){
 const map=a("haruna-rolled-coat.1c90672a6aaf.webp",true),
 normal=a("haruna-rolled-normal.f49689c3bc61.webp"),
 arm=a("haruna-rolled-arm.23e1a6284da5.webp");
 for(const tex of [map,normal,arm])tex.repeat.set(1.5/1.1,1.5/1.1);
 mat.map=map;mat.normalMap=normal;mat.normalScale.set(.65,.65);
 mat.roughnessMap=arm;mat.metalnessMap=arm;
 mat.roughness=1;mat.metalness=1;mat.color.setHex(0xffffff);mat.needsUpdate=true;
}
let l=o6.map(''')
    return s
