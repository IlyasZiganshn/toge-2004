import {it,expect} from "vitest";
import {Vehicle} from "./vehicle";
import {roadEdge} from "./roadside";
import {surfaceAt} from "./dynamics";
import {curbLimit} from "./district-plan";
const run=(c:Vehicle,n:number,gas=0,brake=0,steer=0)=>{for(let i=0;i<n;i++)c.step(1/120,gas,brake,steer,false,0,0,0);};

it("drives backwards on throttle after choosing R and never leaves R by itself",()=>{
  const c=new Vehicle();
  expect(c.chooseDirection()).toBe("R");
  expect(c.chooseDirection()).toBe("busy");
  run(c,360,1);
  expect(c.gear).toBe(0);
  expect(c.v).toBeLessThan(-1);
  expect(c.chooseDirection()).toBe("moving");
  run(c,360,0,1);
  expect(Math.abs(c.v)).toBeLessThan(.05);
  expect(c.gear).toBe(0);
  expect(c.chooseDirection()).toBe("D");
  run(c,360,1);
  expect(c.gear).toBeGreaterThan(0);
  expect(c.v).toBeGreaterThan(1);
});
it("refuses to select reverse while rolling",()=>{
  const c=new Vehicle();c.v=8;
  expect(c.chooseDirection()).toBe("moving");
  expect(c.gear).toBe(1);
});
it("winds the rack without overshoot for a held key",()=>{
  const c=new Vehicle();let last=0;
  for(let i=0;i<120;i++){run(c,1,0,0,1);expect(c.steer).toBeGreaterThanOrEqual(last-1e-9);expect(c.steer).toBeLessThanOrEqual(1);last=c.steer;}
});
it("restores a save made before the new tyre model with finite motion",()=>{
  const wheels=Array.from({length:4},()=>({load:3200,slipAngle:0,slipRatio:0,travel:0,velocity:0,lateralForce:0,capacity:1}));
  const c=new Vehicle().restore({s:500,x:-2,v:12,gear:2,rpm:3000,brakeLine:.4,wheels} as unknown as Partial<Vehicle>);
  run(c,240,.6);
  expect(c.s).toBeGreaterThan(510);
  for(const n of [c.s,c.x,c.v,c.yaw,c.rpm,...c.wheels.map(w=>w.load)])expect(Number.isFinite(n)).toBe(true);
});
it("opens the physical road edge and tarmac at the stopping forecourts",()=>{
  expect(roadEdge(116,-1)).toBeCloseTo(4.36+curbLimit(116));
  expect(roadEdge(116,1)).toBe(4.36);
  expect(surfaceAt(116,-6)).toBe("asphalt");
  expect(surfaceAt(300,-6)).toBe("grass");
});
