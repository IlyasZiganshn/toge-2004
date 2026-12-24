import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
const model=(p)=>{const buf=readFileSync(new URL(p,import.meta.url));expect(buf.toString('ascii',0,4)).toBe('glTF');return JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));};
describe('Driver sculpt and contact asset contract',()=>{
 it('ships one pigmented continuous hand surface and an animated plate and edge for every nail in the portable model',()=>{
  const d=model('../models/packed/Driver.glb'),skin=d.meshes.find(m=>m.name.includes('continuous dorsal palm'));
  const q=skin.primitives[0];expect(q.attributes.COLOR_0).toBeDefined();expect(q.targets?.[0].POSITION).toBeDefined();
  expect(d.meshes.filter(m=>m.extras?.targetNames?.includes('Release'))).toHaveLength(11);
  expect(d.nodes.map(n=>n.name)).toEqual(expect.arrayContaining(['Glove','Sleeve']));
  const tris=d.meshes.flatMap(m=>m.primitives).reduce((t,p)=>t+d.accessors[p.indices].count/3,0);
  expect(tris).toBeGreaterThan(20000);expect(tris).toBeLessThan(42000);
 });
 it('retains the functional Wheel pivot and independent leather, binding, horn and spoke surfaces',()=>{
  const g=model('../models/packed/Cockpit.glb');expect(g.nodes.some(n=>n.name==='Wheel')).toBe(true);
  expect(g.materials.map(m=>m.name)).toEqual(expect.arrayContaining(['Wheel worn hide','Wheel side hide','Wheel horn urethane','Wheel graphite reveal','Wheel crimson stitch','Wheel spoke satin','Wheel emblem chrome']));
 });
});
