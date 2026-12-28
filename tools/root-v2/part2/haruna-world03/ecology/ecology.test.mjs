// Run in checkout; optional argument points to World02 pinned overlay/assets (native Three).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {buildJunction} from '../../haruna-network/haruna-network.mjs';
import {buildGround,planHouse} from '../../haruna-network/haruna-runtime.mjs';
import {createBridge} from '../bridge/bridge.mjs';
import {makeMask,planEcology,SPECIES} from './layout.mjs';
import {loadEcologyAssets,buildEcology} from './ecology.mjs';
import {form} from './forms.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex'),read=n=>fs.readFileSync(new URL(n,import.meta.url));
const digests={'SugiGrove.glb':'bc3f11f98aa12072a488671c4463c01773927b3a5472e9c98a96122348a8f666','FernBank.glb':'3c73a63906064365502481e9a1d31aa017562918cbf97f27b6b5607e98954b12','fern-scan.webp':'75e02620ec9366f65427bb83c61e3cdeb0ca5c0a0065469273d4936b8a223d4f','sugi-droop.webp':'51bb5721f00af6ac87f23c231cdd1656c73178bbd50583eecd3edc6e6fd3c53c'};
for(const [n,q] of Object.entries(digests))assert.equal(hash(read(n)),q);
const assets=await loadEcologyAssets(async url=>Uint8Array.from(fs.readFileSync(new URL(url))).buffer);
assert.equal(Object.keys(assets.cedar).length,6);assert.equal(Object.keys(assets.fern).length,4);
const data=k=>JSON.parse(read('../../haruna-geodata/'+k)),net=buildJunction(data('haruna-road.json')),grid=data('terrain-grid.json'),bridge=createBridge(net),ground=bridge.reshapeGround(buildGround(net,grid),grid),house=planHouse(net,ground);
const args={net,ground,grid,house,exclude:bridge.contains,assets},layout=planEcology(args),mask=makeMask(net,grid,house,bridge.contains);
assert.equal(hash(JSON.stringify(planEcology(args))),hash(JSON.stringify(layout)),'reproducible native source placement');
const counts=[0,0,0,0,0],age=[0,0,0],arms=new Set(),formsUsed=new Set();
for(const p of layout){counts[p.kind]++;if(p.kind<3)age[p.stage]++;if(p.id.startsWith('u:'))arms.add(p.id.split(':')[1]);formsUsed.add(p.kind+':'+p.variant);
 assert.equal(ground.at(p.x,p.z),p.y);assert.ok(!mask.blocked(p.x,p.z,p.r));assert.ok(!bridge.contains(p.x,p.z,p.r));assert.ok(!net.hit(p.x,p.z));
 if(house)assert.ok(Math.hypot(p.x-house.x,p.z-house.z)>4.8);for(let j=0;j<16;j++){const a=j*Math.PI/8;assert.ok(!net.hit(p.x+p.r*Math.cos(a),p.z+p.r*Math.sin(a)),'crown crosses paved triangle')}
}assert.ok(counts.every(x=>x>100));assert.ok(age.every(x=>x>100));assert.equal(arms.size,3);
const tri={};
for(const k of formsUsed){let [kind,v]=k.split(':').map(Number),L=kind<3?3:1,seq=[];for(let l=0;l<L;l++){
 let p=form(kind,v,l,assets),n=0,r=0,h=-1,ymin=999;for(const a of p){assert.equal(a.p.length,a.c.length);assert.equal(a.uv.length/2,a.p.length/3);
  assert.ok(a.idx.every(i=>Number.isInteger(i)&&i>=0&&i<a.p.length/3));assert.ok(a.p.every(Number.isFinite));assert.ok(a.c.every(Number.isFinite));assert.ok(a.uv.every(Number.isFinite));
  for(let j=0;j<a.p.length;j+=3){r=Math.max(r,Math.hypot(a.p[j],a.p[j+2]));h=Math.max(h,a.p[j+1]);ymin=Math.min(ymin,a.p[j+1])}n+=a.idx.length/3}
 assert.ok(Math.abs(r-1)<1e-6&&Math.abs(h-1)<1e-6&&ymin<.01);seq.push(n);
 }if(L===3)assert.ok(seq[0]>seq[1]&&seq[1]>seq[2],k+': LOD triangles '+seq);
 tri[k]=seq;}
const report={trees:counts.slice(0,3).reduce((a,b)=>a+b),understory:counts[3]+counts[4],counts:Object.fromEntries(SPECIES.map((n,i)=>[n,counts[i]])),canopyAge:age,positionsSHA256:hash(JSON.stringify(layout.map(o=>[o.id,o.x,o.y,o.z]))),trianglesPerPrototype:tri,terrainMismatch:0,roadHouseWaterIntrusions:0};
if(process.argv[2]){
 const dir=path.resolve(process.argv[2]),entry=fs.readdirSync(dir).find(n=>/^game-.*\.js$/.test(n));assert.ok(entry);const src=fs.readFileSync(path.join(dir,entry),'utf8'),a=src.indexOf('var e=`attached`'),b=src.indexOf(',v4=512,y4=',a);assert.ok(b>a&&a>=0);
 const T=vm.runInNewContext(src.slice(a,b)+';({Geometry:xo,Attr:q,Mesh:J,Material:Y,Group:hi,Color:K,Instanced:hl,Matrix:fr})',{console,performance,TextEncoder,TextDecoder,setTimeout,clearTimeout},{timeout:3000});T.pbr=()=>({});T.ecologyTexture=()=>null;
 const eco=buildEcology(T,args);let active=[];
 const key=(x,z)=>Math.fround(x)+':'+Math.fround(z),byCoord=new Map(layout.map(o=>[key(o.x,o.z),o]));assert.equal(byCoord.size,layout.length);
 for(const arm of net.arms)for(let s of [12,arm.length*.5,arm.length-6,arm.length*.5,12]){
  let p=arm.pt(s);eco.update(p[0],p[2]);const totals=eco.stats.active;
  assert.ok(totals[0]>0&&totals[1]>0&&totals[2]>0);active.push([...totals]);
  const roots=new Set(),countLOD=[0,0,0];let seenTrees=0;
  for(const m of eco.group.children){
   assert.ok(m.isInstancedMesh);assert.ok(m.count>=0&&m.count<=m.instanceMatrix.count);assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite));
   const [model,variant,lod,mat]=m.name.split(' '),isCrown=(model==='sugi'&&mat==='sugi');
   for(let i=0;i<m.count;i++){
    const a=m.instanceMatrix.array,j=i*16,k=key(a[j+12],a[j+14]),o=byCoord.get(k);
    assert.ok(o,'world-space native instance is a planned stem');assert.equal(o.variant,Number(variant));assert.equal(SPECIES[o.kind],model);
    assert.equal(Math.fround(o.y),a[j+13]);assert.equal(Math.fround(o.h),a[j+5]);assert.ok(Math.abs(Math.hypot(a[j],a[j+2])-o.r)<1e-5);
    if(!isCrown){assert.ok(!roots.has(k),'same specimen visible simultaneously at multiple LOD');roots.add(k);countLOD[Number(lod.slice(1))]++;if(o.kind<3)seenTrees++}
   }
  }
  assert.equal(seenTrees,report.trees);assert.deepEqual(countLOD,[...totals]);
  // 28 m tile hysteresis: inner zone always visible, outside 52+tile diagonal never visible.
  for(const o of layout)if(o.kind>=3){const d=Math.hypot(o.x-p[0],o.z-p[2]),shown=roots.has(key(o.x,o.z));if(d<44)assert.ok(shown);if(d>52+28*Math.SQRT2)assert.ok(!shown)}
 }report.native={engine:'pinned bundled Three',instanceBatches:eco.group.children.length,activeByDetailSample:active.slice(0,3)};eco.dispose();assert.equal(eco.group.children.length,0);
}
console.log(JSON.stringify(report,null,2));
