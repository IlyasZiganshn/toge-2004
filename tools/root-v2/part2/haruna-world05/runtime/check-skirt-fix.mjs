// Reconstruct the exact previously accepted runtime by reversing only the two
// source-line changes in the render-only side-skirt builder. Validate both
// versions against the same actual assembled road, lake-conditioned ground,
// and bridge. Retain the original ground/forest acceptance without pretending
// the long forest computation was repeated after this visual-only adjustment.
import vm from 'node:vm';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const [dir]=process.argv.slice(2),read=f=>fs.readFileSync(path.resolve(dir,f)),json=f=>JSON.parse(read(f)),imp=f=>import(pathToFileURL(path.resolve(dir,f))),sha=b=>createHash('sha256').update(b).digest('hex');
const current=read('haruna-runtime.mjs').toString(),previousHash='7af9edb2a74c505fea0e43ede80e9a1e12fdeb0ed1f489611771b073193cc577';
let previous=current;
for(const [a,b] of [
 ['boundaries.set(k,[a,b,net.triangles[t/3].id])','boundaries.set(k,[a,b])'],
 ["for(const [i,j,roadId] of boundaries.values()){const bury=roadId==='r28east'?.20:.05;","for(const [i,j] of boundaries.values()){_KEEP_"],
 ['aa=[a[0],Math.min(a[1]-bury,ground.at(a[0],a[2])-bury),a[2]],bb=[b[0],Math.min(b[1]-bury,ground.at(b[0],b[2])-bury),b[2]]','aa=[a[0],Math.min(a[1]-.05,ground.at(a[0],a[2])-.05),a[2]],bb=[b[0],Math.min(b[1]-.05,ground.at(b[0],b[2])-.05),b[2]]']]){
 assert.equal(previous.split(a).length,2);previous=previous.replace(a,b.replace('_KEEP_',''));
}
assert.equal(sha(previous),previousHash,'Unexpected change relative to accepted ground/forest runtime');
const [n,g,gr,br,lk]=await Promise.all(['haruna-network.mjs','haruna-runtime.mjs','world05-ground.mjs','bridge/bridge.mjs','lake/haruna-lake.mjs'].map(imp));
const data=json('haruna-road.json'),grid=json('terrain-grid.json'),net=n.buildJunction(data),bridge=br.createBridge(net),ground=gr.buildExtensionGround(net,grid,bridge,g.buildGround,g.terrainSample),lake=lk.createLake(json('lake/haruna-lake.json'),data.origin);
lake.validate(net,grid);for(const t of ground.tiles)lake.conditionGround(t.ground);
const triGeo=(T,pos,idx,uv,col)=>({pos,idx,uv,col,addGroup(...x){(this.groups??=[]).push(x)}});
class Mesh{constructor(geometry,material){this.geometry=geometry;this.material=material}}class Material{constructor(props){Object.assign(this,props)}}
const T={Mesh,Material,pbr:()=>({})};
const snapshot=source=>{const start=source.indexOf('function addTerrainAndRoad('),end=source.indexOf('export function planHouse(',start);assert(start>=0&&end>start);
 const draw=vm.runInNewContext('('+source.slice(start,end).trim()+')',{triGeo,buildExtensionGround:()=>ground,buildGround(){},terrainSample(){}}),out=[];
 draw(T,{add:m=>out.push(m)},net,grid,bridge,{conditionGround(){}});return out};
const before=snapshot(previous),after=snapshot(current);assert.equal(before.length,after.length);let A,B,sameMeshes=0;
function arrEqual(a,b){assert(a===b||a!==undefined&&b!==undefined&&a.length===b.length&&a.every((v,i)=>v===b[i]))}
for(let i=0;i<before.length;i++){
 assert.equal(before[i].name,after[i].name);const a=before[i].geometry,b=after[i].geometry;
 if(before[i].name==='Shoulder / terrain seams'){A=a;B=b;continue}
 for(const k of ['pos','idx','uv','col'])arrEqual(a[k],b[k]);sameMeshes++;
}
assert(A&&B);assert.equal(A.pos.length,B.pos.length);arrEqual(A.idx,B.idx);arrEqual(A.col,B.col);
const boundaries=new Map(),idx=net.indices;
for(let t=0;t<idx.length;t+=3)for(let e=0;e<3;e++){const a=idx[t+e],b=idx[t+(e+1)%3],k=Math.min(a,b)+':'+Math.max(a,b);if(boundaries.has(k))boundaries.delete(k);else boundaries.set(k,[a,b,net.triangles[t/3].id])}
let q=0,kept=0,deepened=0,changedEastVertices=0;
for(const [i,j,id] of boundaries.values()){
 const a=net.positions.slice(i*3,i*3+3),b=net.positions.slice(j*3,j*3+3);
 for(const seg of bridge.solidEdgeIntervals(a[0],a[2],b[0],b[2])){
  const east=id==='r28east';if(east)deepened++;else kept++;
  for(let k=0;k<12;k++){const dy=east&&(k===7||k===10)?-.15:0;
   if(dy){assert(Math.abs(B.pos[12*q+k]-A.pos[12*q+k]-dy)<1e-11);changedEastVertices++}
   else assert.equal(B.pos[12*q+k],A.pos[12*q+k])}
  for(let k=0;k<8;k++){const dv=east&&(k===5||k===7)?-.05:0;assert(Math.abs(B.uv[8*q+k]-A.uv[8*q+k]-dv)<1e-11)}
  q++;
 }
}
assert.equal(q,A.pos.length/12);assert(deepened>0&&kept>0);
console.log(JSON.stringify({method:'Inverse source patch regenerates exact runtime from previous ground/forest acceptance, then executes both actual addTerrainAndRoad functions with the same verified native scene geometry in a CPU capture adapter. No terrain, physics or other file changes. Each old/non-east shoulder position remains bit exact; only the two bottom vertices per new east shoulder quad lower by 0.15m; corresponding UV-v shifts by -0.05. All other drawn mesh arrays match.',previousAcceptedRuntimeSHA256:previousHash,correctedRuntimeSHA256:sha(current),otherDrawnMeshesBitExact:sameMeshes,nonEastSkirtQuadsBitExact:kept,eastSkirtQuadsDeepened:deepened,eastBottomVerticesLowered:changedEastVertices,extraBurialM:.15},null,2));
