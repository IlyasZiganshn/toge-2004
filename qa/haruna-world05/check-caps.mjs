// Actual native AE86 solver and W05 dataset: two physical terminal caps,
// one expected forward stop at each, native reverse/braking without relocation.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import vm from 'node:vm';import {createHash} from 'node:crypto';
const dir=path.resolve(process.argv[2]),dataset=JSON.parse(fs.readFileSync(path.join(dir,'haruna-road.json'),'utf8'));
const mod=f=>import(pathToFileURL(path.join(dir,f))),[lib,tyres,fuel]=await Promise.all(['haruna-network.mjs','astra-tyres.mjs','astra-fuel.mjs'].map(mod));
const game=fs.readdirSync(dir).filter(f=>/^game-.*\.js$/.test(f));assert.equal(game.length,1);const source=fs.readFileSync(path.join(dir,game[0]),'utf8');
const sl=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i&&i===source.lastIndexOf(a));return source.slice(i,j);};
const carText='var '+sl('s6={model:','function l6(e,t)')+';'+sl('var xC=e=>','function CC(e,t)')+sl('const AE86contact=','const AE86wallHull=')+sl('function ae86Track(i)','function ae86BodyClearance(car)')+sl('function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+';dw';
const unbound=()=>{throw Error('unbound native road hook')},Vehicle=vm.runInNewContext(carText,{__tg:tyres.treadGrip,__ts:tyres.stepTread,__tp:tyres.parkedTread,__tBrake:tyres.settleBrakes,__fTank:fuel.TANK_L,__fBurn:fuel.burnFuel,__fEmpty:fuel.emptyTank,__fRefuel:fuel.refuel,__fSave:fuel.saveFuel,__fLoad:fuel.loadFuel,C3:()=>1,l6:unbound,ae86BodyClearance:unbound});
const net=lib.buildJunction(dataset),dt=1/120,clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x)),sha=v=>createHash('sha256').update(v).digest('hex');
function test(id){
 const a=net.byId[id],s0=a.length-19.5,lane=-1.2,q=net.sample(a,s0,lane),end=net.sample(a,a.length,0),h=a.frame(a.length).h;
 const p={x:q[0],z:q[2],heading:a.frame(s0).h,travel:0},c=new Vehicle();
 function capDistance(x,z){return(end[0]-x)*Math.sin(h)-(end[2]-z)*Math.cos(h)}
 function closest(){let s=a.length-32,d=Infinity;for(let k=a.length-32;k<=a.length+.0001;k+=.25){const q=net.sample(a,k,lane),v=Math.hypot(p.x-q[0],p.z-q[2]);if(v<d){d=v;s=k}}return s}
 let ticks=0,maxStep=0,wheelContactChecks=0,throttleTicks=0;
 function drive(gas,brake,steer){
  const {x,z}=p;lib.driveStep(net,p,c,dt,gas,brake,steer,false);
  const dsp=Math.hypot(x-p.x,z-p.z);maxStep=Math.max(dsp,maxStep);assert(dsp<.08);
  assert(lib.footprint(net,p));for(const [f,track] of [[1.12,1.355],[-1.28,1.35]])for(const side of [-1,1]){const xyz=lib.worldPoint(p,f,side*track/2),hit=net.hit(...xyz);assert(hit&&hit.arm===id);wheelContactChecks++}
  ++ticks;if(gas)throttleTicks++;
 }
 for(let i=0;i<120*25&&!p.atLimit;i++){
  const s=closest(),target=net.sample(a,Math.min(a.length,s+4.5),lane),ext=Math.max(0,s+4.5-a.length);
  target[0]+=Math.sin(h)*ext;target[2]-=Math.cos(h)*ext;
  const err=wrap(Math.atan2(target[0]-p.x,p.z-target[2])-p.heading),curv=2*Math.sin(err)/Math.max(1,Math.hypot(target[0]-p.x,target[2]-p.z)),steer=clamp(Math.atan(2.4*curv)/(.044+.34/(1+.0135*c.v*c.v)),-1,1);
  drive(clamp(.23+(2.1-c.v)*.65,0,.75),clamp((c.v-2.3)*.75,0,.75),steer);
 }
 assert(p.atLimit&&c.hits===1&&c.v===0,'native cap stop not reached '+JSON.stringify({p,hits:c.hits,v:c.v}));
 const stop={ticks,travelM:p.travel,centreToCapM:capDistance(p.x,p.z),frontCornerToCapM:Math.min(...[-.82,.82].map(w=>capDistance(...lib.worldPoint(p,1.96,w))))};
 assert(stop.frontCornerToCapM>=-.0002&&stop.frontCornerToCapM<.002&&stop.centreToCapM>1.8&&stop.centreToCapM<2.1,'not stopped at actual terminal face');
 assert.equal(c.chooseDirection(),'R');
 for(let i=0;i<120*8&&capDistance(p.x,p.z)<7;i++)drive(.48,0,0);
 assert(!p.atLimit&&capDistance(p.x,p.z)>7&&c.v<0&&c.hits===1,'failed to leave cap in reverse');const back={ticks:ticks-stop.ticks,centreToCapM:capDistance(p.x,p.z),speedMps:c.v};
 for(let i=0;i<480;i++)drive(0,1,0);assert(Math.abs(c.v)<.02&&c.hits===1);
 return{pass:true,edge:id,terminalNode:dataset.nodes.find(n=>n.id===dataset.edges.find(e=>e.id===id).to).osmNode,stop,reverse:back,finalSpeedMps:c.v,entireReplayHits:c.hits,expectedCapStops:1,missingWheelContacts:0,wheelContactChecks,maximumStepM:maxStep,normalInputTicks:ticks,throttleTicks};
}
const results={};for(const id of ['r28east','r28north'])try{results[id]=test(id)}catch(e){results[id]={pass:false,error:String(e)}}
console.log(JSON.stringify({method:'Actual compiled AE86 and native road mesh, 120 Hz forward stop then reverse and normal brake without relocating. Not a browser or physical controller test.',vehicleSliceSHA256:sha(carText),dataSHA256:sha(fs.readFileSync(path.join(dir,'haruna-road.json'))),networkSHA256:sha(fs.readFileSync(path.join(dir,'haruna-network.mjs'))),checks:results},null,2));if(Object.values(results).some(x=>!x.pass))process.exitCode=1;
