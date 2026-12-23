import {it,expect} from "vitest";
import {Vehicle} from "./vehicle";
import {wheelMix} from "./wheel-mix";
it("leaves ordinary turns quiet and exposes each contact independently",()=>{
 const c=new Vehicle();
 for(const w of c.wheels){w.load=3200;w.slipAngle=.04}
 c.wheels[0].surface="gravel";
 c.wheels[2].slipRatio=-1;
 c.wheels[3].grounded=false;
 const [gravel,dry,lock,air]=c.wheels.map(w=>wheelMix(w,22,0));
 expect(gravel.roll).toBeGreaterThan(dry.roll);
 expect(dry.sliding).toBe(0);
 expect(lock.sliding).toBeGreaterThan(0);
 expect(air.roll+air.spray+air.sliding+air.impact).toBe(0);
 expect(wheelMix(c.wheels[1],22,1).spray).toBeGreaterThan(0);
 expect(wheelMix(c.wheels[1],0,1).roll).toBe(0);
});
