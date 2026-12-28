// Actual 68d0 and exact fuel-only compiled Vehicle code with a declared flat
// asphalt fixture and old tyre module. No renderer or physical calibration claims.
// node astra-fuel-route.mjs <68d0 base .js> [candidate .js]
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {treadGrip as __tg,stepTread as __ts,parkedTread as __tp,settleBrakes as __tBrake} from '../astra-tyres.mjs';
import {TANK_L as __fTank,burnFuel as __fBurn,emptyTank as __fEmpty,refuel as __fRefuel,saveFuel as __fSave,loadFuel as __fLoad} from './astra-fuel.mjs';
const [baseline,candidate='--patch']=process.argv.slice(2);if(!baseline)throw Error('Specify pinned 68d0 baseline.');
const here=fileURLToPath(new URL('.',import.meta.url));
const patch=file=>execFileSync('python3',['-B','-c',
 'import sys; from pathlib import Path; sys.path[:0]=[sys.argv[1],str(Path(sys.argv[1]).parent)]; from astra_fuel import patch; from build_preview import once; sys.stdout.buffer.write(patch(Path(sys.argv[2]).read_bytes().decode("utf8"),once).encode("utf8"))',
 here,file],{encoding:'utf8',maxBuffer:32*1024*1024});
function extract(source) {
 const sl=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i&&source.lastIndexOf(a)===i,'unique '+a);return source.slice(i,j);};
 const src='var '+sl('s6={model:','function l6(e,t)')+';'+sl('var xC=e=>','function CC(e,t)')+
 sl('const AE86contact=','const AE86wallHull=')+sl('function ae86Track(i)','function ae86BodyClearance(car)')+
 sl('function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+';dw';
 return runInNewContext(src,{C3:()=>1,l6:()=> 'asphalt',ae86BodyClearance:()=>100,
 __tg,__ts,__tp,__tBrake,__fTank,__fBurn,__fEmpty,__fRefuel,__fSave,__fLoad},{timeout:2500});
}
const old=extract(readFileSync(baseline,'utf8')),now=extract(candidate==='--patch'?patch(baseline):readFileSync(candidate,'utf8'));
const dt=1/120,round=v=>Math.round(v*1000)/1000;
const step=(c,g=0,b=0,h=false,wet=0)=>c.step(dt,g,b,0,h,wet,0,0);
function normal(C,wet) {
 const c=new C();let sprint=0;
 while(c.v<100/3.6&&sprint<25){step(c,1,0,false,wet);sprint+=dt;}
 assert.ok(sprint<25);
 let braking=0,oldS=c.s;while(c.v>.05&&braking<20){step(c,0,1,false,wet);braking+=dt;}
 assert.ok(braking<20);
 return {sprintS:sprint,stopM:c.s-oldS,stopS:braking,fuel:c.fuel,temp:c.temp,rpm:c.rpm,ax:c.ax,
  treadC:c.wheels.map(w=>w.treadC),treadWear:c.wheels.map(w=>w.treadWear)};
}
const dry0=normal(old,0),dry1=normal(now,0),wet0=normal(old,1),wet1=normal(now,1);
assert.deepEqual(JSON.parse(JSON.stringify(dry1)),JSON.parse(JSON.stringify(dry0)));
assert.deepEqual(JSON.parse(JSON.stringify(wet1)),JSON.parse(JSON.stringify(wet0)));

const c=new now();c.v=24;c.rpm=3400;c.gear=3;c.fuel=.00002;
let cutAt=null,cutS=null;for(let i=0;i<500;i++){step(c,1);if(!c.engine&&cutAt===null){cutAt=i*dt;cutS=c.s;}}
assert.ok(cutAt!==null);assert.equal(c.fuel,0);assert.equal(c.engineTorque,0);assert.equal(c.clutchTorque,0);assert.equal(c.rpm,0);
assert.ok(c.s>cutS+10&&c.v>0);const rolling={cutAt,continuedM:c.s-cutS,endSpeedKmh:c.v*3.6};
for(let i=0;i<1500;i++)step(c,0,1);
assert.ok(c.v<=.05);c.toggleEngine();assert.equal(c.ignition.phase,'off');
assert.ok(Math.abs(c.refuel(10)-10)<1e-8);assert.ok(Math.abs(c.fuelLitres-10)<1e-8);
c.toggleEngine();for(let i=0;i<480;i++)step(c,1);
assert.equal(c.engine,true);assert.ok(c.v>1);

const rev=new now();rev.chooseDirection();
for(let i=0;i<350;i++)step(rev,1);assert.ok(rev.v< -2);
rev.fuel=.000001;const revS=rev.s;
for(let i=0;i<180;i++)step(rev,1);
assert.equal(rev.engine,false);assert.equal(rev.rpm,0);assert.equal(rev.clutchTorque,0);
assert.ok(rev.s<revS&&rev.v> -5.2);
for(let i=0;i<600;i++)step(rev,0,1);
assert.ok(Math.abs(rev.v)<.01);
const saved=__fSave(rev),copy=new now();__fLoad(copy,saved);assert.equal(copy.fuel,0);assert.equal(copy.engine,false);
const ordinary=new now();ordinary.toggleEngine();for(let i=0;i<120;i++)step(ordinary);assert.equal(ordinary.engine,false);assert.ok(ordinary.fuel>0);
console.log(JSON.stringify({fixture:'compiled v2 and fuel-only v2, dry/wet contact at 120Hz',identicalNormalDryWet:true,
 dry:{sprintS:round(dry1.sprintS),brakeM:round(dry1.stopM),fuelL:(.72-dry1.fuel)*55},
 wet:{sprintS:round(wet1.sprintS),brakeM:round(wet1.stopM),fuelL:(.72-wet1.fuel)*55},
 forwardStarvation:rolling,reverseStarvationM:round(rev.s-revS),refuelRestart:c.engine,zeroSaveRestored:copy.fuel===0&&!copy.engine},null,2));
