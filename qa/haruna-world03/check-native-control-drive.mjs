// Physically replay the same deterministic closed-loop controls against both ORIGINAL/main course bundles.
// Test scene includes only the actual original-course road strips; no real GPU, browser or traffic.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';import vm from 'node:vm';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const root=path.dirname(fileURLToPath(import.meta.url)),qa=fs.readFileSync(path.join(root,'../part2-functional/check-native-world.mjs'),'utf8'),hash=x=>createHash('sha256').update(x).digest('hex');
async function run(dir){
 dir=path.resolve(dir);const entry=fs.readdirSync(dir).find(n=>/^game-.*\.js$/.test(n)),s=fs.readFileSync(path.join(dir,entry),'utf8');
 const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j)};
 const srcParts=Function('cut',qa.slice(qa.indexOf('const curve=cut('),qa.indexOf('const mod=await'))+';return {terrain,curve,surfaces,limit,hull,pavement,strip,roadQuery}')(cut);
 const pkg=await Promise.all(['road-index.mjs','astra-tyres.mjs','astra-fuel.mjs'].map(f=>import(pathToFileURL(path.join(dir,f))))),[road,tyre,fuel]=pkg;
 const T=vm.runInNewContext(cut('var e=`attached`',',v4=512,y4=')+';({xo,q,J,G,Scene:wi,Material:Y})',{console,performance,TextEncoder,TextDecoder,setTimeout,clearTimeout},{timeout:3000}),scene=new T.Scene();
 const {terrain,curve,surfaces,limit,hull,pavement,strip,roadQuery}=srcParts;
 const vv='var '+cut('s6={model:','function l6(e,t)')+cut('var xC=e=>','function CC(e,t)')+cut('function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+';';
 const context={...T,Sk:scene,ck:2004,Sw:Math.sin,Cw:Math.cos,atob,__v2Road:road.createRoadIndex(),__v2Monitor:{road(){}},__tg:tyre.treadGrip,__ts:tyre.stepTread,__tp:tyre.parkedTread,__tBrake:tyre.settleBrakes,__fTank:fuel.TANK_L,__fBurn:fuel.burnFuel,__fEmpty:fuel.emptyTank,__fRefuel:fuel.refuel,__fSave:fuel.saveFuel,__fLoad:fuel.loadFuel};
 const c=vm.runInNewContext([terrain,curve,surfaces,limit,hull,pavement,strip,roadQuery,vv,'g3(ck);({fA,pA,mA,fw,strip,__ae86PrepareRoad,__ae86Road,Car:dw})'].join('\n'),context,{timeout:5000});for(let i=-1;i<17;i++){const mesh=c.strip(i,c.fw);mesh.material=new T.Material();scene.add(mesh)}
 const car=new c.Car();car.s=16;car.x=-2;const traj=createHash('sha256'),tires=new Set(),states=[];let maxV=0,steps=0,minS=car.s,maxOff=0,nonGrounded=0,finite=0;const wanted=7;const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const startFuel=car.fuelLitres;
 while(steps<120*75&&car.s<430){
  c.__ae86PrepareRoad(car,2004);let st=car.s,err=car.x+2,curve=c.pA(st+.5)-c.pA(st-.5),grade=c.mA(st+.5)-c.mA(st-.5);
  const rack=clamp((Math.atan(2.4*curve)-.28*err-1.55*car.yaw-.18*car.lateral)/(.044+.34/(1+.0135*car.v*car.v)),-1,1);
  car.step(1/120,clamp(.21+.70*(wanted-car.v),0,.8),clamp(.8*(car.v-wanted-.2),0,.8),rack,false,0,curve,grade);
  assert.ok([car.s,car.x,car.v,car.yaw,car.fuelLitres,car.heave,...car.wheels.map(w=>w.load)].every(Number.isFinite));finite+=4;
  car.wheels.forEach(w=>{tires.add(w.surface);if(!w.grounded)nonGrounded++});maxV=Math.max(maxV,car.v);maxOff=Math.max(maxOff,Math.abs(car.x+2));steps++;
  const sample=[car.s,car.x,car.v,car.yaw,car.rpm,car.gear,car.hits,car.fuelLitres,...car.wheels.flatMap(w=>[w.load,w.travel,w.omega])];traj.update(JSON.stringify(sample)+'\n');if(steps%1200===0)states.push(sample.slice(0,8));
 }
 assert.ok(car.s>=430&&car.hits===0&&c.__ae86Road.hits>0&&c.__ae86Road.misses===0&&startFuel>car.fuelLitres,JSON.stringify({s:car.s,hits:car.hits,surface:c.__ae86Road.misses,fuel:car.fuelLitres}));
 return {entry,controlInputs:'7 m/s target speed + lateral/rack control, dry, left lane',hz:120,steps,startM:minS,endM:car.s,maxV,maxOff,geometryIndexQueries:c.__ae86Road.hits,missingRoadHits:c.__ae86Road.misses,nonGroundedWheelTicks:nonGrounded,finiteWheelSamples:finite,vehicleHits:car.hits,surfaces:[...tires],burnL:startFuel-car.fuelLitres,states,trajectorySHA256:traj.digest('hex')};
}
const [old,candidate]=await Promise.all(process.argv.slice(2,4).map(run)),{entry:a,...u}=old,{entry:b,...v}=candidate;assert.deepEqual(u,v);
console.log(JSON.stringify({method:'Compiled main-course AE86, actual original road strip/projector and indexed displacement service; native Three CPU scene, no graphics. No input/state differences across reference and candidate.',previous:a,candidate:b,result:v},null,2));
