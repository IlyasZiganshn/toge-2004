import test from 'node:test';
import assert from 'node:assert/strict';
import {TANK_L,emptyTank,burnFuel,refuel,saveFuel,loadFuel} from './astra-fuel.mjs';
const car=(extra={})=>({fuel:.72,engine:true,ignition:{phase:'running',elapsed:0,origin:0},v:15,
 rpm:3000,throttle:.5,boost:.2,clutchTorque:120,engineTorque:155,revCut:false,cutTimer:0,...extra});
test('existing tank and exact consumption formula are unchanged',()=>{
 const c=car(),dt=1/120;let old=c.fuel;
 for(let i=0;i<7200;i++){old=Math.max(0,old-(.85+c.throttle*(3+c.rpm*.005))/55*dt/3600);burnFuel(c,dt);}
 assert.equal(c.fuel,old);assert.equal(TANK_L,55);assert.equal(c.engine,true);
});
test('empty tank cuts engine and drive, without forcibly stopping chassis',()=>{
 const c=car({fuel:1e-8});burnFuel(c,1/120);
 assert.equal(c.fuel,0);assert.equal(c.engine,false);assert.equal(c.rpm,0);assert.equal(c.ignition.phase,'off');
 for(const k of ['throttle','boost','clutchTorque','engineTorque'])assert.equal(c[k],0);
 assert.equal(c.v,15);emptyTank(c);assert.equal(c.v,15);
});
test('refuel allowed only when parked and ignition off; preserves exact volume cap',()=>{
 const c=car({fuel:.2});assert.equal(refuel(c,10),0);
 c.engine=false;c.ignition.phase='off';assert.equal(refuel(c,10),0);
 c.v=0;c.ignition.phase='stopping';assert.equal(refuel(c,10),0);
 c.ignition.phase='off';const added=refuel(c,10);
 assert.ok(Math.abs(added-10)<1e-10);assert.ok(Math.abs(c.fuel*TANK_L-21)<1e-10);
 assert.ok(Math.abs(refuel(c,1000)-34)<1e-10);assert.equal(c.fuel,1);
 assert.equal(refuel(c,10),0);assert.equal(refuel(c,-1),0);assert.equal(refuel(c,NaN),0);
});
test('fuel-only checkpoint compatible with older saves and invalid values',()=>{
 const c=car();loadFuel(c,undefined);assert.equal(c.fuel,.72);assert.equal(c.engine,true);
 loadFuel(c,{version:1,fuel:NaN,running:false});assert.equal(c.fuel,.72);assert.equal(c.engine,true);
 loadFuel(c,{version:1,fuel:4,running:true});assert.equal(c.fuel,1);
 loadFuel(c,{version:1,fuel:-2,running:true});assert.equal(c.fuel,0);assert.equal(c.engine,false);
 assert.deepEqual(saveFuel(c),{version:1,fuel:0,running:false});
 const later=car();loadFuel(later,JSON.parse(JSON.stringify(saveFuel(c))));assert.equal(later.fuel,0);assert.equal(later.rpm,0);assert.equal(later.engine,false);
 c.v=0;assert.equal(refuel(c,10),10);const newer=car({v:0});loadFuel(newer,saveFuel(c));assert.equal(newer.engine,false);assert.equal(newer.fuel,c.fuel);
});
