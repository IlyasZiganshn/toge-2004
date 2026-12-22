import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {wheelSurface,zoneAt} from './cabin-acoustics';
const src=readFileSync(new URL('./gunma-motor.worklet.js',import.meta.url),'utf8');
function chamber(){let cls;runInNewContext(src,{sampleRate:48000,AudioWorkletProcessor:class{constructor(){this.port={}}},registerProcessor:(n,c)=>{if(n==='gunma-two-litre')cls=c;},Float32Array,Math,Number});return new cls;}
function render(config,pulses=400){
 const w=chamber();w.port.onmessage({data:config});let peak=0,energy=0,jump=0,tail=0,signed=0;
 for(let j=0;j<pulses;j++){const l=new Float32Array(128),r=new Float32Array(128);w.process([],[[l,r]]);
  expect([...l,...r].every(Number.isFinite)).toBe(true);if(j>100)for(let i=0;i<128;i++){const v=l[i];peak=Math.max(peak,Math.abs(v));energy+=v*v;jump=Math.max(jump,Math.abs(v-tail));tail=v;signed+=v;}}
 return {peak,rms:Math.sqrt(energy/(Math.max(1,pulses-101)*128)),jump,signed};
}
it('generates an unbroken block stream with finite attack, no clipping, and independent mechanical/exhaust mute',()=>{
 const common={rpm:4250,load:.8,boost:.5,on:1,engine:1,exhaust:1};const a=render(common),e=render({...common,exhaust:0}),x=render({...common,engine:0}),off=render({...common,engine:0,exhaust:0});
 expect(a.rms).toBeGreaterThan(.014);expect(a.peak).toBeLessThan(.94);expect(a.jump).toBeLessThan(.25);expect(e.rms).toBeGreaterThan(.01);expect(x.rms).toBeGreaterThan(.01);expect(Math.abs(x.rms-e.rms)).toBeGreaterThan(.0004);expect(off.peak).toBe(0);
});
it('locates tunnel, town and right roadside grids from the actual route, not a rain-only flag',()=>{
 expect(zoneAt(465).tunnel).toBe(true);expect(zoneAt(465+640).tunnel).toBe(false);expect(zoneAt(465+2048).tunnel).toBe(true);expect(zoneAt(1753).gallery).toBe(true);expect(zoneAt(347).town).toBe(true);expect(zoneAt(205).town).toBe(false);
 expect(wheelSurface(12,4.87).grid).toBe(true);expect(wheelSurface(12,-4.87).grid).toBe(false);expect(wheelSurface(13,0).gravel).toBe(0);expect(wheelSurface(19,4.50).gravel).toBe(1);
});
