// A reflector has finite area. Returning a fixed 2 m glow at 5 m spreads light
// ten times farther across the windshield than a real lamp aperture. Keep the
// geometric source active; only its faint apparent halo depends on angle/range.
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export function reflectorResponse(distance:number,lateral:number,up:number,forward:number){
  const f=Math.max(.03,forward);
  const horizontal=Math.abs(Math.atan2(lateral,f)),vertical=Math.atan2(up,f);
  const visible=forward>0?(1-smooth(.22,.8,horizontal))*(1-.78*smooth(.00,.14,vertical)):0;
  const far=smooth(7,56,distance);
  return {width:.32+.67*far,height:.20+.38*far,halo:(.115+.185*far)*(.13+.87*visible),face:.55+.65*visible};
}
// Normalized candela distribution of a dipped reflector. x/y are tangents of
// field angle in the light projector. Slight left-shoulder rise for left-hand
// traffic, while the opposing lane remains cut off. Finite spill remains above it.
export function dippedDistribution(x:number,y:number){
  const cutoff=-.010+.036*smooth(.025,.25,-x);
  const shutter=1-.982*smooth(cutoff-.011,cutoff+.012,y);
  const center=Math.exp(-((x+.028)**2/.025+(y+.044)**2/.0045));
  const verge=Math.exp(-((x+.07)**2/.081+(y+.13)**2/.015));
  return Math.min(1,shutter*(.83*center+.285*verge)+.006*verge);
}
