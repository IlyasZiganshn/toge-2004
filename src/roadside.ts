// Distance from road centre to the traffic face of the W beam, in metres.
export function roadEdge(s:number,side:number){
  const local=((s%640)+640)%640;
  const taper=Math.max(0,Math.min(1,(local-195)/12,(253-local)/12));
  return 4.36+(side<0?3.05*taper:0);
}
