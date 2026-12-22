// Route aligned watershed field. Distances/heights in metres; fixed local slope and no camera-space noise.
const sin=Math.sin,cos=Math.cos,abs=Math.abs,exp=Math.exp;
export const ease=(u:number)=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u)};
const gate=(x:number,a:number,b:number)=>ease((x-a)/(b-a));
const bell=(v:number,w:number)=>exp(-v*v/(w*w));
const wrap=(v:number,k:number)=>(v%k+k)%k;
export const bankEdge=(side:number)=>side<0?-13.6:14.4;
export const widths=[0,3,7,12,18,25,33,42,53,68,86,108,136,169,207,248,298];
// Shelves and clefts cross the slope diagonally. Bank ends are pinned to the real road terrain.
export function watershed(s:number,d:number,side:number){
 const u=s+(side<0?61:0),zone=.5+.5*sin(u*.0049-.61),tilt=.5+.5*cos(u*.0131+side*1.24),meander=43+17*sin(u*.009)+8*cos(u*.027-.83);
 const cutLine=wrap(u*.94+d*.74+7.6*sin(d*.075)+25*sin(u*.012+.7),109)-54.5;
 const rav=bell(cutLine,5.5+9.7*(1-tilt)),spur=bell(cutLine+24,13+6*tilt);
 const ribs=.56*sin(u*.035-d*.106)+.28*cos(u*.091+d*.15+.55*sin(u*.10))+.16*sin(u*.20-d*.33);
 const benchAt=14+20*zone+5*sin(u*.043),bench=gate(d,benchAt-2.1,benchAt+1.3)-.70*gate(d,benchAt+8,benchAt+25);
 const worn=gate(d,0,8);const crag=gate(d,5,21)*(1-gate(d,75,110));let y:number;
 if(side>0){
  const run=36*(1-exp(-d/66))+(.066+.081*zone)*d;
  const spine=(7.5+13*zone)*sin(u*.0101+d*.027-.6)+4.4*cos(u*.022-d*.064)+3.6*sin(u*.033+d*.012);
  y=bankEdge(side)+run+worn*((spine+4.3*ribs)*gate(d,0,61)+(4.3+4.7*tilt)*bench+(6.6*spur-11.4*rav)*gate(d,0,45));
 }else{
  const floor=-12.5*gate(d,0,meander)+.225*Math.max(0,d-meander);
  const outline=(13.0+7.0*zone)*sin(u*.0108+d*.029+.7)+5.1*sin(u*.026-d*.047);
  y=bankEdge(side)+floor+worn*((outline+4.9*ribs)*gate(d,14,92)+(.5+4.3*tilt)*bench-(9.2*rav-5.8*spur)*gate(d,0,58));
 }
 const rock=Math.min(.96,Math.max(0,(.15+.74*tilt)*crag*(.18+1.65*bench+.74*spur-.46*rav)+.22*gate(d,60,130)*Math.max(0,ribs)));
 const moisture=Math.max(0,Math.min(1,.34+.52*rav+.24*(1-tilt)+(side<0?.23*bell(d-meander,23):0)-.38*rock));
 return {y,rock,moisture,ribs,rav,spur};
}
export function terrainAngle(s:number,d:number,side:number){const a=watershed(s,d,side);return{...a,grade:(watershed(s,d+1,side).y-watershed(s,Math.max(0,d-1),side).y)/(d<1?1:2),along:(watershed(s+1,d,side).y-watershed(s-1,d,side).y)/2};}
export function bankRelief(s:number,x:number){const d=abs(x),side=Math.sign(x),grow=gate(d,8.6,16)*(1-gate(d,23,32));const fold=sin(s*.064+d*.27)+.55*cos(s*.133-d*.41)+.29*cos(s*.041+d*.68);const g=wrap(s+d*.73+8*sin(d*.19),71)-35.5;const ledge=side>0?(1.5*gate(d,12.2,14.1)-1.1*gate(d,16,23))*(.54+.46*sin(s*.035)):0;return grow*((side>0?1.22:1.52)*fold-2.5*bell(g,5.1)+ledge);}
export function ecology(s:number,d:number,side:number){const h=terrainAngle(s,d,side),a=.5+.5*sin(s*.021+d*.034+.8*sin(s*.007)),edge=.5+.5*sin(s*.054-d*.071+side);const exposure= Math.min(1,Math.max(0,.36+.39*h.rock+.30*Math.max(0,h.grade)+.22*(1-h.moisture)));
 // Group continuity, not uniformly jittered silhouettes. The creek floor is open; stone fells carry fewer trees.
 const channel=side<0?(.72*h.rav*(1-gate(d,75,130))+.20*bell(d-(43+17*sin((s+61)*.009)),12)):0;
 const density=Math.min(.97,Math.max(.05,.66+.32*(a-.50)+.18*(edge-.5)-.49*h.rock-.35*Math.min(1,Math.abs(h.grade)*.60)-channel));
 const species=h.rock>.63||exposure>.78?4:h.rav>.60&&h.moisture>.72?2:a>.75?0:a<.22?3:edge>.68?1:2;
 return {...h,exposure,density,species};
}
