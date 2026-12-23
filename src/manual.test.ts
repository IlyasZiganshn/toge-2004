import {it,expect} from "vitest";
import {Vehicle} from "./vehicle";
function run(c:Vehicle,steps:number,gas=0,brake=0){
 for(let i=0;i<steps;i++)c.step(1/120,gas,brake,0,false,0,0,0);
}
it("revs without driving in neutral and selects a safe gear when rolling",()=>{
 const c=new Vehicle();
 c.boost=.8;c.selectNeutral();run(c,120,1);
 expect(c.boost).toBeLessThan(.01);
 expect(c.displayedGear).toBe(-1);
 expect(c.rpm).toBeGreaterThan(4500);
 expect(c.v).toBe(0);
 expect(c.clutchTorque).toBe(0);
 c.v=26;c.shift(-1);
 expect(c.gear).toBe(-1);
 c.shift(1);
 expect(c.gear).toBeGreaterThan(1);
 expect(c.v).toBe(26);
});
it("manual service braking cannot engage reverse",()=>{
 const c=new Vehicle();c.auto=false;
 run(c,240,0,1);
 expect(c.gear).toBe(1);
 c.shift(-1);run(c,240,.6);
 expect(c.v).toBeLessThan(-1);
});
it("disconnects the driven axle when the pedal is held",()=>{
 const c=new Vehicle();c.auto=false;c.clutchPedal=1;
 run(c,15);c.autoClutch=false;
 run(c,120,.75);
 expect(c.clutch).toBe(0);
 expect(c.v).toBe(0);
 expect(c.rpm).toBeGreaterThan(2500);
 expect(c.boost).toBeLessThan(.01);
 c.clutchPedal=.5;
 run(c,20,.6);
 expect(Math.abs(c.clutchTorque)).toBeLessThanOrEqual(80.001);
 expect(c.v).toBeGreaterThan(0);
});
it("stalls with clutch dumped against locked wheels, restarts with clutch down",()=>{
 const c=new Vehicle();c.auto=false;c.autoClutch=false;
 run(c,240,0,1);
 expect(c.engine).toBe(false);
 expect(c.rpm).toBe(0);
 c.clutchPedal=1;c.toggleEngine();
 run(c,240);
 expect(c.engine).toBe(true);
 expect(c.rpm).toBeGreaterThan(800);
});
