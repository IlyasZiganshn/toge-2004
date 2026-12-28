import {test} from "node:test";
import assert from "node:assert/strict";
import {createRoadIndex} from "./road-index.mjs";
import {makeFrameMonitor,summarize} from "./frame-monitor.mjs";

const attr=(entries,itemSize)=>({
  count:entries.length,itemSize,version:0,
  getX:i=>entries[i][0],getY:i=>entries[i][1],getZ:i=>entries[i][2],
});
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const mk=(s,receiveShadow=true)=>{
  const survey=attr([[0,s],[2,s],[0,s+2]],2);
  const positions=attr([[0,.1,-s],[2,.1,-s],[0,.2,-s-2]],3);
  return {isMesh:true,receiveShadow,visible:true,matrixWorld:{elements:[...identity]},
    updateWorldMatrix(){},
    geometry:{index:null,getAttribute:k=>k==="survey"?survey:positions}};
};
const scene=(...meshes)=>({traverseVisible(callback){meshes.filter(x=>x.visible).forEach(callback);}});

test("retains original contact tuple, multiple lanes and signed chainage bins",()=>{
  const bins=new Map();
  const activity=createRoadIndex();
  const sample=scene(mk(-1),mk(50));
  const first=activity.fill(sample,0,bins);
  assert.deepEqual(first,{meshes:1,triangles:1,cacheMisses:1});
  assert.deepEqual([...bins.keys()],["-1:0","-1:1","0:0","0:1"]);
  const tri=[0,.1,1,2,.1,1,0,.2,-1,-.25,true,0,0,2,-1,1];
  assert.deepEqual(bins.get("0:1"),[tri]);
  bins.clear();
  assert.equal(activity.fill(sample,8,bins).cacheMisses,0);
  assert.deepEqual(bins.get("0:1"),[tri]);
});

test("invalidates changed transforms, mesh visibility and route resets",()=>{
  const bins=new Map();
  const activity=createRoadIndex();
  const mesh=mk(0),sample=scene(mesh);
  activity.fill(sample,0,bins);
  bins.clear();
  mesh.matrixWorld.elements[13]=.4;
  assert.equal(activity.fill(sample,0,bins).cacheMisses,1);
  assert.equal(bins.get("0:1")[0][1],.5);
  mesh.visible=false;
  bins.clear();
  assert.equal(activity.fill(sample,0,bins).meshes,0);
  assert.equal(bins.size,0);
  mesh.visible=true;
  activity.clear();
  assert.equal(activity.fill(sample,0,bins).cacheMisses,1);
});

test("uses mean reciprocal frame time and refuses a statistically empty tail",()=>{
  assert.equal(summarize([10,30]).fps,50);
  assert.equal(summarize(Array(101).fill(16)).low01,null);
  assert.equal(summarize(Array(1000).fill(16)).low01,62.5);
  assert.equal(summarize(Array(100).fill(16).concat(90)).p99,16);
});

test("lowers pixel scale on sustained misses and leaves recording and fixed mode alone",()=>{
  let t=0;
  const monitor=makeFrameMonitor({adaptive:true,now:()=>t});
  for(let i=0;i<60;i++)monitor.frame(30,t-5,14,100,10000);
  assert.equal(monitor.adjust(1000,0,1,true),false);
  assert.equal(monitor.adjust(1000,0,1.25,false),false);
  assert.equal(monitor.adjust(1000,0,1,false),true);
  assert.equal(monitor.scale,.88);
  assert.equal(monitor.adjust(1100,0,1,false),false);
  assert.equal(monitor.snapshot().display.count,60);
  assert.equal(makeFrameMonitor().adjust(3000,0,1,false),false);
});

test("accepts the three-component survey attribute used by deployed Haruna roads",()=>{
 const mesh=mk(321);
 mesh.geometry.getAttribute("survey").itemSize=3;
 const bins=new Map(),road=createRoadIndex();
 assert.equal(road.fill(scene(mesh),321,bins).triangles,1);
 assert.equal(bins.get("160:0").length,1);
});

import {trackLoads} from "./loads.mjs";
import {installScatter} from "./scatter.mjs";
test("resource statistics ignore stale callbacks and strip query strings",()=>{
  let send;
  class Observer{constructor(cb){send=x=>cb({getEntries:()=>x})}observe(){}}
  const loads=trackLoads({now:()=>100},Observer);
  const info={memory:{textures:2,geometries:3}};
  const record={name:"http://local/r.glb?q=a",responseEnd:80,duration:42,transferSize:78};
  send([record]);
  assert.equal(loads.snapshot(info).slowest,"r.glb");
  loads.reset();
  send([record,{...record,responseEnd:120}]);
  assert.equal(loads.snapshot(info).transferBytes,78);
});
test("scatter shares depth and skips dry air or exterior bypass",()=>{
  let pass,draws=0;
  class Target{setSize(w,h){this.size=[w,h]}texture={}}
  class Pass{material={};uniforms={};render(){draws++}}
  const optics={enabled:true,material:{fragmentShader:"uniform sampler2D uSceneDepth; uniform float uTime; col+=airLight(uv);"},uniforms:{opticalDepth:{value:0},uSceneDepth:{}}};
  installScatter({addPass:p=>pass=p},optics,Pass,Target,0);
  const draw=()=>pass.render(null,null,{depthTexture:42});
  draw();optics.uniforms.opticalDepth.value=.001;draw();optics.enabled=false;draw();
  assert.equal(draws,1);
  assert.equal(optics.uniforms.uSceneDepth.value,42);
});
