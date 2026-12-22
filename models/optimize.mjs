import {NodeIO} from "@gltf-transform/core"
import {ALL_EXTENSIONS} from "@gltf-transform/extensions"
import {meshopt,prune,weld} from "@gltf-transform/functions"
import {MeshoptDecoder} from "meshoptimizer/decoder"
import {MeshoptEncoder} from "meshoptimizer/encoder"
import {mkdir,readdir,stat} from "node:fs/promises"
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.decoder":MeshoptDecoder,"meshopt.encoder":MeshoptEncoder})
await mkdir("models/packed",{recursive:true})
for(const file of (await readdir('models')).filter(f=>f.endsWith(".glb") && (!process.argv[2] || f===process.argv[2]))){
 const input='models/'+file,output='models/packed/'+file
 const doc=await io.read(input)
 const count=doc.getRoot().listMaterials().length
 const hadUV=doc.getRoot().listMeshes().some(m=>m.listPrimitives().some(p=>p.getAttribute("TEXCOORD_0")))
 await doc.transform(weld(),prune({keepLeaves:true,keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:"medium",quantizePosition:15,quantizeNormal:10}))
 await io.write(output,doc)
 const test=await io.read(output)
 if(test.getRoot().listMaterials().length!==count)throw Error('Material count changed: '+file)
 if(hadUV&&!test.getRoot().listMeshes().some(m=>m.listPrimitives().some(p=>p.getAttribute("TEXCOORD_0"))))throw Error('TEXCOORD_0 stripped: '+file)
 if(file==="Village.glb"){
  const roots=test.getRoot().listNodes().filter(n=>/^Residence[0-3]$/.test(n.getName()))
  if(roots.length!==4)throw Error("Missing residence")
  for(const root of roots){
   const surfaces=root.listChildren().flatMap(n=>n.getMesh()?.listPrimitives()??[])
   if(!surfaces.some(p=>p.getMaterial()?.getName()==="Pane"))throw Error("Missing glazing")
   if(surfaces.some(p=>!p.getAttribute("COLOR_0")||!p.getAttribute("TEXCOORD_0")))throw Error("Missing baked shade or UV")
  }
 }
 if(file==="Cabin.glb"){
  const names=test.getRoot().listNodes().map(n=>n.getName())
  if(!names.includes("Selector")||!names.includes("Handbrake")||!names.includes("DriverSeat"))throw Error('Missing pivot')
 }
 if(file==="Cockpit.glb"){
  const names=test.getRoot().listNodes().map(n=>n.getName())
  if(!names.includes("Wheel"))throw Error('Missing Wheel pivot in Cockpit.glb')
 }
 if(file==="Driver.glb"){
  const names=test.getRoot().listNodes().map(n=>n.getName())
  if(!names.includes("Glove")||!names.includes("Sleeve"))throw Error('Missing Glove/Sleeve in Driver.glb')
 }
 console.log(file,(await stat(input)).size,(await stat(output)).size)
}
