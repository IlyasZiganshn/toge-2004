// Replay a World 03 pose and fuel snapshot on the expanded scene. Back across
// the old end in reverse gear, brake, select drive and return across it using
// only native pedals/gear calls. No state corrections or route snapping.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import vm from 'node:vm';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const [old,dir]=process.argv.slice(2);assert(old&&dir);const read=(r,p)=>fs.readFileSync(path.join(r,p)),imp=(r,p)=>import(pathToFileURL(path.resolve(r,p))),db=r=>JSON.parse(read(r,'haruna-road.json'));
const [before,now,tyres,fuel]=await Promise.all([imp(old,'haruna-network.mjs'),imp(dir,'haruna-network.mjs'),imp(dir,'astra-tyres.mjs'),imp(dir,'astra-fuel.mjs')]),oldNet=before.buildJunction(db(old)),net=now.buildJunction(db(dir));
const [entry]=fs.readdirSync(dir).filter(n=>/^game-.*\.js$/.test(n));const raw=read(dir,entry),s=raw.toString(),cut=(a,b)=>{let i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&s.lastIndexOf(a)===i&&j>i,a);return s.slice(i,j)};
const record='var '+cut('s6={model:','function l6(e,t)')+';'+cut('var xC=e=>','function CC(e,t)')+cut('const AE86contact=','const AE86wallHull=')+cut('function ae86Track(i)','function ae86BodyClearance(car)')+cut('function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+';dw';
const Car=vm.runInNewContext(record,{__tg:tyres.treadGrip,__ts:tyres.stepTread,__tp:tyres.parkedTread,__tBrake:tyres.settleBrakes,__fTank:fuel.TANK_L,__fBurn:fuel.burnFuel,__fEmpty:fuel.emptyTank,__fRefuel:fuel.refuel,__fSave:fuel.saveFuel,__fLoad:fuel.loadFuel,C3:()=>1,l6:()=>{throw Error('unbound wheel')},ae86BodyClearance:()=>{throw Error('unbound body')}},{timeout:4000});
const arm=net.byId.lake,legacy=oldNet.byId.lake,cutS=legacy.length,initial=new Car();initial.fuel=.413;const checkpoint=JSON.stringify({version:1,pose:before.spawnPose(oldNet,'lake',cutS-6),fuel:fuel.saveFuel(initial)}),v=JSON.parse(checkpoint);
assert.equal(v.version,1);assert(now.footprint(net,v.pose));let p={...v.pose},c=new Car();fuel.loadFuel(c,v.fuel);assert.equal(c.fuelLitres,initial.fuelLitres);const origL=c.fuelLitres;
const f=arm.frame(cutS),ax=Math.sin(f.h),az=-Math.cos(f.h),progress=()=>ax*(p.x-f.p[0])+az*(p.z-f.p[2]);let steps=0,contactCount=0,maxStep=0,minWheelLoad=Infinity;
function tick(g,b){
 let x=p.x,z=p.z,hit=now.driveStep(net,p,c,1/120,g,b,0,false);assert.equal(hit.arm,'lake');assert(now.footprint(net,p));assert(!p.atLimit);assert.equal(c.hits,0);
 const d=Math.hypot(p.x-x,p.z-z);assert(d<(Math.abs(c.v)+Math.abs(c.lateral)+.1)/120+.001);maxStep=Math.max(d,maxStep);
 for(let k=0;k<4;k++){const h=p.heading,l=(k%2?1:-1)*(k<2?1.355:1.35)/2,u=k<2?1.12:-1.28;assert(net.hit(p.x+u*Math.sin(h)+l*Math.cos(h),p.z-u*Math.cos(h)+l*Math.sin(h)));contactCount++;minWheelLoad=Math.min(minWheelLoad,c.wheels[k].load)}
 steps++;
}
const start=progress();assert(start< -5);assert.equal(c.chooseDirection(),'R');
for(let i=0;i<2400&&progress()<4;i++)tick(Math.min(.70,Math.max(0,.23+(2.5-Math.abs(c.v))*.57)),0);
const past=progress();assert(past>=4&&c.v<-.2,'Reverse gear did not cross the old stub');
for(let i=0;i<400;i++)tick(0,1);assert(Math.abs(c.v)<.23,'Brake did not arrest reverse on grade');const braked=c.v;assert.equal(c.chooseDirection(),'D');
for(let i=0;i<2400&&progress()>-4;i++)tick(Math.min(.5,Math.max(0,.20+(2.5-c.v)*.57)),Math.min(.7,Math.max(0,(c.v-2.7)*.6)));
assert(progress()<=-4&&c.v>.2,'Forward return did not cross the old stub');assert(c.fuelLitres<origL);
console.log(JSON.stringify({method:'Actual shipped AE86 solver at 120 Hz, old version-1 checkpoint validation/fuel transfer, reverse uphill across old end, brake and forward return without resetting pose. CPU, no browser claim.',entry,entrySHA256:createHash('sha256').update(raw).digest('hex'),checkpointVersion:v.version,startSignedM:start,maxReverseSignedM:past,returnSignedM:progress(),fuelLoadedL:origL,burnedL:origL-c.fuelLitres,brakedMps:braked,fixedTicks:steps,geometricWheelContacts:contactCount,minNativeWheelLoadN:minWheelLoad,travelM:p.travel,maxStepM:maxStep,hits:c.hits},null,2));
