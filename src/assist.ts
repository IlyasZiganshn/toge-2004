import type { Vehicle } from "./vehicle";
const limit = (x:number, bound=1) => Math.max(-bound,Math.min(bound,x));

// Bounded steering support. Ease off before a bend using distance to the bend.
export function assist(car: Vehicle, angle:(s:number)=>number, wet:number,
  input:number, gas:number, brake:number, touring:boolean) {
  const {s,v,x,yaw,yawRate} = car;
  if (v<1 || car.gear===0) return {right:input,gas,brake};
  const k = (d:number)=>(angle(s+d+2)-angle(s+d-2))*.25;
  const bend = k(v*.28);
  const delta = .026+.31/(1+.018*v*v);
  const steer = ((3.15+.0028*v*v)*bend - .66*yaw - .105*(yawRate-v*bend)
    - (touring ? .038 : .009)*limit(x+2,2.8))/delta;
  // Yield to countersteering and throttle modulation after handbrake release.
  const slip = Math.abs(Math.atan2(car.lateral,v));
  const blend = Math.max(0,Math.min(1,(slip-.045)/.115));
  const authority = blend*blend*(3-2*blend);
  const driver = input*(.94-.14*Math.min(1,v/23));
  const correction = limit(steer,touring ? 1 : .48);
  const assisted = car.rail ? limit(input-car.rail*.85) : limit(driver+correction*(1-.4*Math.abs(limit(input))));
  const right = car.rail ? assisted : limit(assisted+(input-assisted)*authority);
  const pedal = gas;
  if (touring && gas>0 && !brake) {
    let target = 25;
    for(let d=0;d<=Math.max(12,v*2.6);d+=5) {
      const safe2 = (4.8-1.2*wet)/Math.max(.001,Math.abs(k(d)));
      target = Math.min(target,Math.sqrt(safe2+Math.max(0,d-v*.72)*7));
    }
    gas = Math.min(gas, .57+Math.min(.43,Math.max(0,v-11)*.08));
    gas *= Math.max(0,Math.min(1,(target-v)*.58+.12));
    gas += (pedal-gas)*authority;
    brake = Math.min(.58,Math.max(0,(v-target-.25)*.2))*(1-authority);
  }
  return {right,gas,brake};
}
