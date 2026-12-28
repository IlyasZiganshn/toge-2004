import {test} from 'node:test';import assert from 'node:assert/strict';import{selectInstances}from'./astra-cull.mjs';
const plane=(x,y,z,c)=>({normal:{x,y,z},constant:c});
const cube=(x,y,z,r)=>[plane(1,0,0,r-x),plane(-1,0,0,r+x),plane(0,1,0,r-y),plane(0,-1,0,r+y),plane(0,0,1,r-z),plane(0,0,-1,r+z)];
function eye(planes,b,i){let k=i*4;for(const p of planes)if(p.normal.x*b[k]+p.normal.y*b[k+1]+p.normal.z*b[k+2]+p.constant< -b[k+3])return false;return true;}
function shadow(zones,b,i){let k=i*4;return zones.some(z=>z.all|| (z.planes?eye(z.planes,b,i):((b[k]-z.point[0])**2+(b[k+1]-z.point[1])**2+(b[k+2]-z.point[2])**2<=(z.range+b[k+3])**2)));}
const run=(b,n,p,z,e=true,fn=eye)=>{const ids=new Int32Array(n);return [...ids.slice(0,selectInstances(b,n,p,z,ids,fn,shadow,e))];};
test('identical ordered IDs for forward camera, reverse camera and shadow pass unions',()=>{
 let seed=2004;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(const count of [0,15,127,128,129,511,4097]) {
  const b=new Float32Array(count*4);for(let i=0;i<count;i++){b[i*4]=i*.34+rnd()*3;b[i*4+1]=(rnd()-.5)*25;b[i*4+2]=Math.sin(i/60)*23;b[i*4+3]=rnd()*5;}
  for(let j=0;j<12;j++){const p=cube(j*23,0,0,32);
   for(const zones of [null,[],[{planes:cube(j*13,0,5,22)}],[{point:[j*25,2,7],range:20}],[{all:true}]])assert.deepEqual(run(b,count,p,zones),run(b,count,p,zones,false));
  }
 }
});
test('tangent sphere and a changed banking buffer remain conservative',()=>{
 const b=new Float32Array(512*4);for(let i=0;i<512;i++){b[4*i]=i<220?3:11;b[4*i+3]=1;}
 assert.deepEqual(run(b,512,cube(0,0,0,10),null),run(b,512,cube(0,0,0,10),null,false));
 const b2=b.slice();b2[0]=100;assert.equal(run(b2,512,cube(0,0,0,10),null).includes(0),false);
});
test('skips fine sphere tests for spatially coherent foliage without losing visible instances',()=>{
 const count=8192,b=new Float32Array(count*4);for(let i=0;i<count;i++){b[i*4]=i*.8;b[i*4+3]=1;}
 let fine=0;const fn=(...args)=>{fine++;return eye(...args);};
 assert.deepEqual(run(b,count,cube(100,0,0,70),null,true,fn),run(b,count,cube(100,0,0,70),null,false));
 assert.ok(fine<128,`expected fewer than 128 exact tests for ${count} spheres, got ${fine}`);
});

