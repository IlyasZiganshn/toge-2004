import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS} from "@gltf-transform/extensions";
import {weld,prune,simplify,meshopt,normals} from "@gltf-transform/functions";
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from "meshoptimizer";
import {stat} from "node:fs/promises";
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const d=await io.read("models/Coupe.glb"),count=q=>q.getRoot().listMeshes().reduce((sum,m)=>sum+m.listPrimitives().reduce((n,p)=>n+(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3,0),0),hi=count(d);
// Split hard-edge normal seams would pin nearly half the near mesh. For a
// silhouette below ~70 screen pixels, weld geometry by position, decimate and
// regenerate per-surface normals; keep separate paint, glass, chrome and lenses.
for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives())p.setAttribute("NORMAL",null);
await d.transform(weld(),simplify({simplifier:MeshoptSimplifier,ratio:.17,error:.018}),normals(),weld(),prune({keepLeaves:true,keepAttributes:true}),meshopt({encoder:MeshoptEncoder,level:"medium",quantizePosition:14,quantizeNormal:8}));
await io.write('models/packed/CoupeFar.glb',d);
const r=await io.read('models/packed/CoupeFar.glb');console.log({near:hi,far:count(r),bytes:(await stat('models/packed/CoupeFar.glb')).size});
if(count(r)>=hi*.45||!r.getRoot().listMaterials().some(m=>m.getName()==='Coupe Head'))throw Error('LOD validation failed');
