// Actual W04 cap save -> W05: same coordinates, travel, heading and fuel;
// drive off the former hard stop using normal controls in the same car.
import assert from 'node:assert/strict';import {fixture} from './native-driver.mjs';
const [before,after]=process.argv.slice(2),old=await fixture(before),now=await fixture(after),a=old.net.byId.lake,s=a.length-18,init=old.net.sample(a,s,-1.2),p={x:init[0],z:init[2],heading:a.frame(s).h,travel:501.33},c=new old.Vehicle();c.fuel=.417;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));let ticks=0;
for(;ticks<2300&&!p.atLimit;ticks++)old.native.driveStep(old.net,p,c,1/120,clamp(.22+(2-c.v)*.65,0,.7),clamp((c.v-2.2)*.75,0,.7),0,false);
assert(p.atLimit&&c.hits===1&&c.v===0,'did not encounter real original boundary');const storage=JSON.stringify({version:1,pose:p,fuel:old.fuel.saveFuel(c)});
const v=JSON.parse(storage);assert(v.version===1&&[v.pose.x,v.pose.z,v.pose.heading,v.pose.travel].every(Number.isFinite)&&v.pose.travel>=0&&now.native.footprint(now.net,v.pose));
const z={...v.pose},car=new now.Vehicle();now.fuel.loadFuel(car,v.fuel);assert.equal(car.fuelLitres,c.fuelLitres);const initial=car.fuelLitres;assert.deepEqual(z,p);assert.equal(now.net.hit(z.x,z.z).arm,'junction28');const b=now.net.byId.r28east,targets=[];for(let k=2;k<55;k+=.4)targets.push(now.net.sample(b,k,-1.2));let j=0,k=0,maxStepM=0,hit;
for(;k<3400;k++){const pos=[z.x,z.z],distance=q=>Math.hypot(q[0]-z.x,q[2]-z.z);while(j<targets.length-1&&distance(targets[j])<4.3)j++;const t=targets[j],err=Math.atan2(Math.sin(Math.atan2(t[0]-z.x,z.z-t[2])-z.heading),Math.cos(Math.atan2(t[0]-z.x,z.z-t[2])-z.heading)),rack=clamp(Math.atan(4.8*Math.sin(err)/Math.max(.1,distance(t)))/(.044+.34/(1+.0135*car.v*car.v)),-1,1);
 hit=now.native.driveStep(now.net,z,car,1/120,clamp(.22+.7*(2.5-car.v),0,.7),clamp(.8*(car.v-2.7),0,.7),rack,false);
 assert(!z.atLimit&&car.hits===0&&now.native.footprint(now.net,z));for(let w=0;w<4;w++)assert(now.net.hit(...now.native.worldPoint(z,w<2?1.12:-1.28,(w%2?1:-1)*(w<2?1.355:1.35)/2)));
 const d=Math.hypot(z.x-pos[0],z.z-pos[1]);assert(d<=(Math.abs(car.v)+Math.abs(car.lateral)+.1)/120+.001);maxStepM=Math.max(maxStepM,d);
 if(hit.arm==='r28east'&&z.travel-v.pose.travel>32)break}
assert(k<3400&&initial>car.fuelLitres&&hit.arm==='r28east');console.log(JSON.stringify({method:'Real W04 end stop, encode actual version 1 pose and fuel, W05 identical-pose restore then normal pedals/steering into the R28/33 east branch without repositioning. CPU only.',version:v.version,savedPose:v.pose,savedFuelLitres:c.fuelLitres,restoredFuelLitres:initial,legacyTicks:ticks,restartTicks:k+1,postRestoreTravelM:z.travel-v.pose.travel,restoredArm:'junction28',arrivedArm:hit.arm,hits:car.hits,maxStepM,fourWheelProbes:4*(k+1),fuelUsedLitres:initial-car.fuelLitres},null,2));
