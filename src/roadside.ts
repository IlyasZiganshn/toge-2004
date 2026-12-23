import {chainage,curbLimit} from './district-plan';
// Distance from road centre to the traffic face of the rail or curb, in metres.
export function roadEdge(s:number,side:number){
  const local=chainage(s);
  const taper=Math.max(0,Math.min(1,(local-195)/12,(253-local)/12));
  return 4.36+(side<0?3.05*taper+curbLimit(s):0);
}
