import test from 'node:test';
import assert from 'node:assert/strict';
import {refillState,refillFromMenu,createRefillMenu} from './astra-refill.mjs';
import {TANK_L,refuel} from './astra-fuel.mjs';
const car=()=>({fuel:0,v:0,lateral:0,engine:false,ignition:{phase:'off'},
  get fuelLitres(){return this.fuel*TANK_L},refuel(litres){return refuel(this,litres)}});
test('empty tank recovery is available anywhere when paused, stopped and off',()=>{
  const c=car();let saved=0;
  assert.equal(refillState(c,true,true).ready,true);
  assert.equal(refillFromMenu(c,true,true,()=>saved++),55);
  assert.equal(c.fuel,1);assert.equal(c.engine,false);assert.equal(saved,1);
  assert.equal(refillFromMenu(c,true,true,()=>saved++),0);assert.equal(saved,1);
});
test('no fuel changes during driving, movement, ignition or inactive menu',()=>{
  for(const options of [{v:.3},{lateral:.3},{engine:true},{ignition:{phase:'stopping'}}]){
    const c=Object.assign(car(),options);let saved=false;
    assert.equal(refillFromMenu(c,true,true,()=>saved=true),0);assert.equal(c.fuel,0);assert.equal(saved,false);
  }
  const c=car();assert.equal(refillFromMenu(c,true,false,()=>assert.fail()),0);
  assert.equal(refillFromMenu(c,false,true,()=>assert.fail()),0);
});
test('actual menu factory click saves only once; language and disabled state update',()=>{
  // Minimal DOM contract fixture: the application-wide browser smoke is separate.
  let button,listener,active=false,paused=true,saved=0;
  globalThis.document={createElement(tag){assert.equal(tag,'button');
    return {setAttribute(){},hidden:false,disabled:false};}};
  const resume={after(b){button=b;}},language={value:'ru',addEventListener(event,cb){assert.equal(event,'change');listener=cb;}};
  const c=car(),m=createRefillMenu({resume,language,getCar:()=>c,isRide:()=>active,
    isPaused:()=>paused,onSave:()=>saved++});
  m.refresh();assert.equal(button.hidden,true);
  active=true;m.refresh();assert.equal(button.hidden,false);assert.equal(button.disabled,false);
  assert.match(button.textContent,/0.0\/55/);
  button.onclick();assert.equal(saved,1);assert.equal(c.fuel,1);assert.equal(button.disabled,true);
  button.onclick();assert.equal(saved,1);
  language.value='en';listener();assert.match(button.textContent,/Tank full/);
  paused=false;m.refresh();assert.equal(button.hidden,true);
  assert.match(m.emptyHint(),/Out of fuel/);
  delete globalThis.document;
});
