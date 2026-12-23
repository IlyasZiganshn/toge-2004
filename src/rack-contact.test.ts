import {it,expect} from 'vitest';
import {Vehicle} from './vehicle';
import {gripPose} from './arm-ik';
const dt=1/120;
it('has finite steering acceleration, responds to a held key and self-centres without oscillation',()=>{
 const c=new Vehicle();c.step(dt,0,0,1,false,1,0,0);expect(c.steer).toBeGreaterThan(0);expect(c.steer).toBeLessThan(.025);
 for(let i=0;i<85;i++)c.step(dt,0,0,1,false,1,0,0);expect(c.steer).toBeGreaterThan(.99);
 for(let i=0;i<90;i++)c.step(dt,0,0,0,false,1,0,0);expect(Math.abs(c.steer)).toBeLessThan(.002);
});
it('never exceeds four independent tyre contact budgets under a wet braking/lock/countersteer sequence',()=>{
 const c=new Vehicle();c.v=14;c.gear=2;let max=0,rear=0;
 for(let i=0;i<130;i++){c.step(dt,.27,i>40&&i<69?.76:0,i<46?.63:-.67,i>=36&&i<85,1,.014,0);
  for(const w of c.wheels){const n=Math.hypot(w.longitudinalForce,w.corneringForce)/w.gripLimit;max=Math.max(max,n);expect(n).toBeLessThanOrEqual(1.000001);}
  if(i===85)rear=c.rearLever;
 }expect(max).toBeGreaterThan(.95);expect(rear).toBeGreaterThan(.91);expect(c.rearLever).toBeLessThan(rear*.16);
});
it('one-handed shifting or handbraking never lifts or opens the hand which holds the rim',()=>{
 for(let t=-2.42;t<=2.42;t+=.018){const pose=gripPose(t,1,1);expect(pose.lift).toBe(0);expect(pose.release).toBe(0);expect(Math.abs(pose.angle-.235)).toBeLessThan(1.19);}
});

it('keeps the supporting palm on the rim during the last centimetres of lever return',()=>{
 for(let t=-2.42;t<=2.42;t+=.02)for(const reach of [.011,.035,.06,.118,.20]){
  const u=Math.max(0,Math.min(1,reach/.26));const g=gripPose(t,1,u*u*(3-2*u),true);
  expect(g.release).toBe(0);expect(g.lift).toBe(0);
 }
});
