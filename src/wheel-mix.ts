import type {Vehicle} from "./vehicle";
import {coupe} from "./dynamics";

type Wheel=Vehicle["wheels"][number];
const timbre={
  asphalt:[1,255],paint:[1.21,490],gravel:[1.7,720],grass:[1.15,195],mud:[1.4,150]
};
const unit=(x:number)=>Math.min(1,Math.max(0,x));
export function wheelMix(w:Wheel,speed:number,wet:number){
  const [rough,hz]=timbre[w.surface];
  const load=w.grounded?Math.sqrt(unit(w.load/(coupe.mass*coupe.g*.35))):0;
  const speedGain=unit(speed/32)*load;
  const slip=unit((Math.hypot(w.slipAngle,w.slipRatio*.64)-.098)*3.35);
  const surfaceSpeed=Math.abs(w.omega??0)*coupe.radius;
  const rubbing=unit(Math.max(speed,surfaceSpeed)/9)*load;
  return {
    roll:.082*speedGain*rough,
    pitch:hz+speed*6,
    slip,
    sliding:.122*rubbing*slip*(1-.67*wet)*(w.surface==="gravel"?.21:1),
    spray:.078*wet*speedGain*(w.surface==="paint"?1.16:1),
    impact:.13*unit((Math.abs(w.velocity)-.07)*2.1)*unit(speed/4)*load
  };
}
