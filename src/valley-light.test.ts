import {it,expect} from 'vitest';
import {Vector3} from 'three';
import {segmentInSphere,extinction} from './valley-light';
const v=(x:number,y=0,z=0)=>new Vector3(x,y,z);
it('stops in-scattering at an opaque foreground and at the finite luminaire boundary',()=>{
  expect(segmentInSphere(v(0),v(12),v(20),5)).toBe(0);
  expect(segmentInSphere(v(0),v(18),v(20),5)).toBe(3);
  expect(segmentInSphere(v(0),v(40),v(20),5)).toBe(10);
  expect(segmentInSphere(v(20),v(21),v(20),5)).toBe(1);
  expect(segmentInSphere(v(0,8),v(40,8),v(20),5)).toBe(0);
});
it('preserves near-field black and separates increasing depths with humidity',()=>{
 expect(extinction(0,1)).toBe(0);expect(extinction(80,1)).toBeGreaterThan(extinction(30,1));expect(extinction(30,1)).toBeGreaterThan(extinction(30,0));expect(extinction(30,1)).toBeLessThan(.3);
});
