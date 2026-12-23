import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {MeshoptDecoder} from "meshoptimizer/decoder";
import {readFile,readdir,writeFile,stat} from "node:fs/promises";
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder});
const files=await readdir("src");
const code=(await Promise.all(files.filter(x=>x.endsWith(".ts")).map(x=>readFile("src/"+x,"utf8")))).join(" ");
const rows=[];
for(const name of (await readdir("models/packed")).filter(x=>x.endsWith(".glb"))){
 const path="models/packed/"+name;
 const root=(await io.read(path)).getRoot();
 const meshes=root.listMeshes().flatMap(m=>m.listPrimitives());
 const maps=root.listTextures().map(t=>({name:t.getName(),size:t.getSize()}));
 const surfaces=root.listMaterials().map(m=>({name:m.getName(),metal:m.getMetallicFactor(),rough:m.getRoughnessFactor()}));
 const nodes=root.listNodes().filter(n=>n.getMesh()).map(n=>({node:n.getName(),tris:n.getMesh().listPrimitives().reduce((v,p)=>v+(p.getIndices()||p.getAttribute("POSITION")).getCount()/3,0)}));
 const active=code.includes("packed/"+name);
 const level=!active?"legacy":/Cabin|Cockpit|Driver/.test(name)?"hero":name.includes("Woodland")?"near to distant":"near to mid";
 rows.push({path,active,level,bytes:(await stat(path)).size,triangles:nodes.reduce((v,n)=>v+n.tris,0),source:"models/"+name.replace(".glb",".blend"),embeddedMaps:maps,surfaces,nodes,missingUV:meshes.filter(p=>!p.getAttribute("TEXCOORD_0")).length,missingNormal:meshes.filter(p=>!p.getAttribute("NORMAL")).length});
}
console.table(rows.map(({path,level,triangles,missingUV})=>({path,level,triangles,missingUV})));
await writeFile("qa/production-review/models.json",JSON.stringify(rows,null,2));
