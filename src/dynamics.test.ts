import {it,expect} from "vitest";
import {Vehicle} from "./vehicle";
import {coupe,surfaceAt} from "./dynamics";
const step=(c:Vehicle,gas=0,brake=0,steer=0,wet=0)=>c.step(1/120,gas,brake,steer,false,wet,0,0);

it("balances gravity at rest and distinguishes wheel patches on a split surface",()=>{
 const c=new Vehicle();
 step(c);
 expect(c.wheels.reduce((sum,w)=>sum+w.load,0)).toBeCloseTo(coupe.mass*coupe.g,5);
 expect(surfaceAt(0,3.59)).toBe("paint");
 expect(surfaceAt(0,4.15)).toBe("gravel");
 expect(surfaceAt(215,-5)).toBe("asphalt");
 c.roadSurface=(_,x)=>x< -2?"mud":"asphalt";
 c.v=18;
 for(let n=0;n<24;n++)step(c,0,1,0,.5);
 expect(c.wheels.map(t=>t.surface)).toEqual(["mud","asphalt","mud","asphalt"]);
 expect(c.wheels[0].gripLimit).toBeLessThan(c.wheels[1].gripLimit);
 expect(Math.abs(c.yawRate)).toBeGreaterThan(.01);
});

it("unloads over a drop, falls ballistically and settles after landing",()=>{
 const c=new Vehicle();
 c.roadDisplacement=()=>-.21;
 step(c,1);
 expect(c.wheels.every(w=>!w.grounded&&w.longitudinalForce===0&&w.corneringForce===0)).toBe(true);
 expect(c.heaveRate).toBeCloseTo(-9.81/120,6);
 for(let i=0;i<360;i++)step(c);
 expect(c.heave).toBeCloseTo(-.21,3);
 expect(c.heaveRate).toBeCloseTo(0,3);
 expect(c.wheels.every(w=>w.grounded)).toBe(true);
});

it("responds independently to one raised contact and inner wheel steering",()=>{
 const c=new Vehicle();
 c.roadDisplacement=(s,x)=>s>0&&x< -2?.012:0;
 step(c,0,0,1);
 expect(c.wheels[0].load).toBeGreaterThan(c.wheels[1].load);
 expect(c.wheels[1].steerAngle).toBeGreaterThan(c.wheels[0].steerAngle);
 expect(c.rollRate).toBeLessThan(0);
 expect(c.pitchRate).toBeGreaterThan(0);
});

it.each([true,false])("logs a wet level 100-0 stop with slip modulation %s",enabled=>{
 const c=new Vehicle();
 c.v=100/3.6;c.gear=4;c.absEnabled=enabled;
 let seen=false,locked=false;
 for(let n=0;n<1800&&c.v>.05;n++){
   step(c,0,1,0,1);
   seen ||= c.wheels.some(w=>w.absActive);
   locked ||= c.v>10&&c.wheels.some(w=>w.slipRatio<-.99);
 }
 console.log("wet brake",enabled,c.s,seen,locked);
 expect(seen).toBe(enabled);
 expect(c.v).toBeLessThan(.051);
 if(!enabled)expect(locked).toBe(true);
});

it("keeps the default vehicle snapshot cloneable across IndexedDB",()=>{
 const c=new Vehicle();
 step(c,1);
 const snapshot=structuredClone(c);
 const restored=Object.assign(new Vehicle(),snapshot);
 step(restored,1);
 expect(restored.wheels[0].surface).toBe("asphalt");
 expect(restored.v).toBeGreaterThan(c.v);
});

it("pulses a fuel-cut rev limiter in neutral without overspeeding past 7750 RPM",()=>{
 const c=new Vehicle();
 c.selectNeutral();
 let cuts=0,releases=0,prev=false,peak=0;
 for(let i=0;i<360;i++){
   step(c,1);
   if(c.revCut&&!prev)cuts++;
   if(!c.revCut&&prev)releases++;
   prev=c.revCut;
   peak=Math.max(peak,c.rpm);
 }
 expect(cuts).toBeGreaterThanOrEqual(4);
 expect(releases).toBeGreaterThanOrEqual(3);
 expect(peak).toBeLessThan(7750);
 expect(c.v).toBe(0);
});

it("holds on a slope with handbrake and accelerates downhill when released",()=>{
 const held=new Vehicle(),rolling=new Vehicle();
 held.selectNeutral();rolling.selectNeutral();
 for(let i=0;i<180;i++){
   held.step(1/120,0,0,0,true,0,0,-.08);
   rolling.step(1/120,0,0,0,false,0,0,-.08);
 }
 expect(held.v).toBeCloseTo(0,2);
 expect(held.s).toBeCloseTo(0,2);
 expect(rolling.v).toBeGreaterThan(0.95);
 expect(rolling.s).toBeGreaterThan(0.7);
});

it("builds steady lateral load transfer and damped yaw response under step steer",()=>{
 const c=new Vehicle();
 c.auto=false;c.gear=3;c.v=16;c.x=0;
 const initialYaw=c.yaw;
 step(c,.3,0,.6);
 expect(Math.abs(c.yaw-initialYaw)).toBeLessThan(.01);
 for(let i=0;i<90;i++)step(c,.25,0,.45);
 expect(c.ay).toBeGreaterThan(2);
 expect(c.wheels[0].load).toBeGreaterThan(c.wheels[1].load);
 expect(c.wheels[2].load).toBeGreaterThan(c.wheels[3].load);
 expect(c.roll).not.toBe(0);
});

it("produces deterministic trajectories across 30, 60 and 120 FPS fixed-step accumulation",()=>{
 const simulate=(fps:number)=>{
   const c=new Vehicle();
   let acc=0,t=0;
   const frame=1/fps;
   while(t<10-1e-9){
     acc+=frame;
     while(acc>=1/120-1e-12){
       const gas=t<6?0.9:0;
       const steer=t>2&&t<4?0.35:t>=4&&t<5.5?-0.35:0;
       const brake=t>=7?0.7:0;
       c.step(1/120,gas,brake,steer,false,0.2,0,0);
       acc-=1/120;t+=1/120;
     }
   }
   return {v:c.v,s:c.s,x:c.x,yaw:c.yaw};
 };
 const r30=simulate(30),r60=simulate(60),r120=simulate(120);
 expect(Math.abs(r30.v-r120.v)).toBeLessThanOrEqual(Math.max(.01,r120.v*.01));
 expect(Math.abs(r60.v-r120.v)).toBeLessThanOrEqual(Math.max(.01,r120.v*.01));
 expect(Math.abs(r30.s-r120.s)).toBeLessThan(0.5);
 expect(Math.abs(r60.s-r120.s)).toBeLessThan(0.5);
});

it("trades lateral force for longitudinal braking in a turn (QA-06)",()=>{
 const coast=new Vehicle(),braking=new Vehicle();
 for(const c of [coast,braking]){
   c.auto=false;c.gear=3;c.v=24;c.lateral=2.9;c.steer=.85;
   for(let i=0;i<6;i++)c.step(1/120,0,0,.85,false,.9,0,0);
 }
 braking.brakePressure=1;
 coast.step(1/120,0,0,.85,false,.9,0,0);
 braking.step(1/120,0,1,.85,false,.9,0,0);
 const rearLat=(c:Vehicle)=>Math.abs(c.wheels[2].corneringForce)+Math.abs(c.wheels[3].corneringForce);
 expect(rearLat(braking)).toBeLessThan(rearLat(coast));
 expect(braking.wheels.every(w=>Math.hypot(w.longitudinalForce,w.corneringForce)<=w.gripLimit+1e-6)).toBe(true);
});

it("maintains velocity continuity across upshift, downshift and neutral transitions (QA-09)",()=>{
 const c=new Vehicle();
 c.auto=false;c.gear=2;c.v=18;c.rpm=4600;
 const beforeUp=c.v;
 c.shift(1);c.step(1/120,.8,0,0,false,0,0,0);
 expect(Math.abs(c.v-beforeUp)).toBeLessThan(.25);
 for(let i=0;i<60;i++)step(c,.5);
 const beforeDown=c.v;
 c.shift(-1);c.step(1/120,0,0,0,false,0,0,0);
 expect(Math.abs(c.v-beforeDown)).toBeLessThan(.25);
});

it("accelerates faster downhill than flat and slower uphill at equal throttle (BEH-08)",()=>{
 const runGrade=(grade:number)=>{
   const c=new Vehicle();
   for(let i=0;i<480;i++)c.step(1/120,.75,0,0,false,0,0,grade);
   return c.v;
 };
 const up=runGrade(.06),flat=runGrade(0),down=runGrade(-.06);
 expect(up).toBeLessThan(flat-1);
 expect(down).toBeGreaterThan(flat+1);
});
