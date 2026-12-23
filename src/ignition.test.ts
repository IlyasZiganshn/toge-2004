import {it,expect} from "vitest";
import {Vehicle} from "./vehicle";
import {cycle, type Ignition} from "./ignition";
it("keeps traction off through prime and crank, revs on catch then settles",()=>{
 const c=new Vehicle();
 const run=(n:number,gas=0)=>{for(let i=0;i<n;i++)c.step(1/120,gas,0,0,false,0,0,0)};
 c.toggleEngine();run(65);expect(c.rpm).toBe(0);
 c.toggleEngine();run(30,1);expect(c.rpm).toBe(0);
 run(60,1);expect(c.rpm).toBeGreaterThan(150);expect(c.v).toBe(0);
 run(75);expect(c.rpm).toBeGreaterThan(1450);
 run(150);expect(c.rpm).toBeLessThan(1300);
});
it("warm restarts fire earlier than cold restarts",()=>{
 const time=(temp:number)=>{
   const state:Ignition={phase:"prime",origin:0,elapsed:0};
   for(let i=0;i<250;i++){cycle(state,1/120,temp);if(String(state.phase)==="catch")return i;}
   throw Error("starter stuck");
 };
 expect(time(.56)).toBeLessThan(time(.14));
});
