// Replay the shipping and candidate Vehicle classes on a declared straight,
// wide, flat asphalt fixture; not a renderer, full route or hardware signoff.
// Usage: node astra-vehicle-route.mjs BASE_BUNDLE.js CANDIDATE_BUNDLE.js
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {stepTread as __ts,treadGrip as __tg,parkedTread as __tp,settleBrakes as __tBrake} from './astra-tyres.mjs';
const [baseline,candidate="--patch"]=process.argv.slice(2);
if(!baseline)throw Error('Pass the v2-11 bundle and optionally the generated candidate bundle.');
function slice(s,a,b) {
  assert.equal(s.split(a).length,2,'unique start '+a);assert.equal(s.split(b).length,2,'unique end '+b);
  assert.ok(s.indexOf(a)<s.indexOf(b)); return s.slice(s.indexOf(a),s.indexOf(b));
}
function car(file) {
  const s=file==='--patch' ? execFileSync('python',['-B','-c',
    'import sys; from pathlib import Path; sys.path.insert(0,sys.argv[1]); from build_preview import BASE_BLOB,blob,once; from astra_vehicle import patch_vehicle; data=Path(sys.argv[2]).read_bytes(); assert blob(data)==BASE_BLOB; sys.stdout.buffer.write(patch_vehicle(data.decode("utf8"),once).encode("utf8"))',
    fileURLToPath(new URL('.',import.meta.url)),baseline],{encoding:'utf8',maxBuffer:32*1024*1024}) : readFileSync(file,'utf8');
  const definition='var '+slice(s,'s6={model:', 'function l6(e,t)')+'\n'+
    slice(s,'var xC=e=>','function CC(e,t)')+'\n'+slice(s,'const AE86contact=','const AE86wallHull=')+
    '\n'+slice(s,'function ae86Track(i)','function ae86BodyClearance(car)')+
    '\n'+slice(s,'function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+'; dw';
  return runInNewContext(definition,{__ts,__tp,__tg,__tBrake, C3:()=>1, l6:()=> 'asphalt', ae86BodyClearance:()=>100},
    {timeout:2500,contextCodeGeneration:{strings:false,wasm:false}});
}
const dt=1/120,round=v=>Math.round(v*1000)/1000;
function drive(Car,wet,wear=0) {
 const c=new Car();if('treadWear'in c.wheels[0])for(const w of c.wheels)w.treadWear=wear;
 let time=0;
 while(c.v<100/3.6&&time<25){c.step(dt,1,0,0,false,wet,0,0);time+=dt;}
 assert.ok(time>4&&time<20,'reachable 100 km/h');
 const start=c.s,road=c.v*3.6;
 let braking=0;while(c.v>.05&&braking<15){c.step(dt,0,1,0,false,wet,0,0);braking+=dt;}
 assert.ok(braking<12&&c.v<=.05,'finite stable stop');assert.equal(c.hits,0);
 return {sprintS:round(time),brakeStartKmh:round(road),stopM:round(c.s-start),stopS:round(braking),
  temps:c.wheels.map(w=>w.treadC==null?null:round(w.treadC)),wear:c.wheels.map(w=>w.treadWear??null)};
}
const old=car(baseline),now=car(candidate);
const dry=drive(now,0),wet=drive(now,1),worn=drive(now,1,.85),oldDry=drive(old,0),oldWet=drive(old,1);
assert.ok(dry.stopM<wet.stopM&&wet.stopM<worn.stopM);
assert.ok(Math.abs(oldDry.sprintS-dry.sprintS)<.75);
assert.ok(dry.temps.every(t=>t>25));assert.ok(dry.wear.every(w=>w>0));
function hold(Car, hand, grade=0) {
  const c=new Car();for(let i=0;i<300;i++)c.step(dt,0,hand?0:1,0,hand,0,0,grade);
  return {ax:round(c.ax),pitch:round(c.pitch),s:round(c.s),v:round(c.v),fxN:round(c.wheels.reduce((a,w)=>a+w.longitudinalForce,0))};
}
const standstill={old:hold(old,false),pedal:hold(now,false),hand:hold(now,true),downhill10:hold(now,true,-.1),uphill10:hold(now,false,.1)};
assert.ok(standstill.old.ax< -7);for(const h of [standstill.pedal,standstill.hand]){assert.ok(Math.abs(h.ax)<.001);assert.ok(Math.abs(h.pitch)<.001);assert.ok(Math.abs(h.fxN)<1);}
assert.ok(Math.abs(standstill.downhill10.v)<.001&&standstill.downhill10.fxN< -800);
assert.ok(Math.abs(standstill.uphill10.v)<.001&&standstill.uphill10.fxN>800);
const reverse=new now();reverse.chooseDirection();
for(let i=0;i<480;i++)reverse.step(dt,.8,0,0,false,1,0,0);
assert.ok(reverse.s<0);assert.ok(reverse.wheels.every(w=>w.treadWear>0&&Number.isFinite(w.treadC)));
const parked=new now();parked.wheels[0].treadC=60;parked.toggleEngine();
for(let i=0;i<600;i++)parked.step(dt,1,0,0,false,0,0,0);
assert.equal(parked.v,0);assert.equal(parked.engineTorque,0);assert.equal(parked.wheels[0].treadWear,0);
assert.ok(parked.wheels[0].treadC<60);
console.log(JSON.stringify({fixture:'exact compiled classes; straight dry/wet on flat asphalt at 120 Hz',
  v211:{dry:oldDry,wet:oldWet},candidate:{dry,wet,wornWet:worn},reverseM:round(reverse.s),standstill},null,2));
