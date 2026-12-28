import test from 'node:test';
import assert from 'node:assert/strict';
import {stepTread, treadGrip, parkedTread, roadNoise, saveTreads, loadTreads} from './astra-tyres.mjs';
const wheel = (extra={}) => ({treadC:25,treadWear:0,waterLift:0,grounded:true,load:3000,surface:'asphalt',
  omega:25/.3,longitudinalForce:0,corneringForce:0,...extra});
const run=(sec,f,hz=120)=>{for(let k=0;k<sec*hz;k++) f(1/hz);};
test('locked wheel converts dissipated contact work into heat and irreversible wear',()=>{
  const roll=wheel(),lock=wheel({omega:0,longitudinalForce:-2700});
  run(3,dt=>{stepTread(roll,dt,25,0,.3,0);stepTread(lock,dt,25,0,.3,0);});
  assert.ok(lock.treadC>roll.treadC+14);assert.ok(lock.treadWear>roll.treadWear*10);
  const prev=lock.treadWear,old=lock.treadC;run(80,dt=>parkedTread(lock,dt));
  assert.equal(lock.treadWear,prev);assert.ok(lock.treadC<old&&lock.treadC>25);
});
test('airborne tyre cannot consume tread from stale slip forces; water accelerates cooling',()=>{
  const air=wheel({grounded:false,treadC:80,longitudinalForce:2200}),wet=wheel({treadC:80}),dry=wheel({treadC:80});
  run(20,dt=>{stepTread(air,dt,25,10,.3,1);stepTread(dry,dt,25,0,.3,0);stepTread(wet,dt,25,0,.3,1);});
  assert.equal(air.treadWear,0);assert.ok(air.treadC<80);
  assert.ok(wet.treadC<dry.treadC-2);assert.ok(dry.treadWear>0);
});
test('warm compound grip peaks, worn tread loses drainage on saturated pavement but not grass',()=>{
  const warm=wheel({treadC:60}),cold=wheel(),hot=wheel({treadC:130}),worn=wheel({treadC:60,treadWear:.9});
  assert.ok(treadGrip(warm,0,10)>treadGrip(cold,0,10));
  assert.ok(treadGrip(hot,0,10)<treadGrip(warm,0,10));
  const slow=treadGrip(worn,1,10),fast=treadGrip(worn,1,38);
  assert.ok(fast<slow-.12);assert.ok(worn.waterLift>.15);assert.ok(treadGrip(warm,1,38)>fast);
  worn.surface='grass';treadGrip(worn,1,38);assert.equal(worn.waterLift,0);
});
test('load-weighted rolling bed handles asphalt pullouts, mixed patches and airborne wheels',()=>{
  const mix={};roadNoise([wheel({load:1000}),wheel({load:3000,surface:'gravel'}),wheel({load:4000,grounded:false})],mix);
  assert.equal(mix.hard,.25);assert.equal(mix.loose,.75);
  roadNoise([wheel({surface:'paint'}),wheel({surface:'asphalt'})],mix);assert.deepEqual(mix,{hard:1,loose:0});
  roadNoise([wheel({surface:'grass'}),wheel({load:0})],mix);assert.equal(mix.loose,.33);
  roadNoise([wheel({grounded:false})],mix);assert.deepEqual(mix,{hard:0,loose:0});
});
test('legacy rides initialize fresh, new snapshots restore four independent tyres without invalid values',()=>{
  const source=[wheel(),wheel({treadC:42,treadWear:.11}),wheel(),wheel({treadC:70,treadWear:.32})],out=source.map(()=>wheel());
  loadTreads(out,undefined);assert.equal(out[1].treadC,25);
  loadTreads(out,JSON.parse(JSON.stringify(saveTreads(source))));assert.deepEqual(saveTreads(out),saveTreads(source));
  loadTreads(out,[[NaN,0],[15,2],[Infinity,-1],[300,.4]]);assert.deepEqual(saveTreads(out),[[25,0],[15,1],[25,0],[170,.4]]);
});
test('energy accumulation converges at 60/120/240 Hz, remains finite during sustained sliding',()=>{
 const at=hz=>{const tire=wheel({omega:0,longitudinalForce:-2300,corneringForce:-1700});
 run(25,dt=>stepTread(tire,dt,26,3,.3,.48),hz);return tire;};
 const a=at(60),b=at(120),c=at(240);
 assert.ok(Math.abs(a.treadC-c.treadC)<.05);assert.ok(Math.abs(a.treadWear-c.treadWear)<.00002);
 assert.ok(b.treadC>75&&b.treadC<170);assert.ok(b.treadWear>0&&b.treadWear<.02);
});
