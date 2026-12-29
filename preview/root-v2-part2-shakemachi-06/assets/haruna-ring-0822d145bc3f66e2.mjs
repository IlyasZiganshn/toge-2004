import {spawnPose,footprint,worldPoint} from './haruna-network-773c954f951bef58.mjs';
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const heading=(a,b)=>Math.atan2(b[0]-a[0],a[2]-b[2]);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export const RING_STATION_M=500;
export const RING_KEY='toge.haruna.ring.checkpoint.1';
export const REGION_KEY='toge.shakemachi.checkpoint.1';
// The ring's own optional departure uses the actual north-shore link and
// separate checkpoint. There is no reset, steering assist, lap timer or finish.
export function makeHarunaRing(net) {
 const N=net.byId.r28north,E=net.byId.r28east,S=net.byId['shore-circuit'];
 const J=net.secondary.origin,W=net.circuit.origin,w=net.circuit.stations.westHost;
 const links=net.topology.filter(e=>e.arm==='shore-circuit'||e.arm==='r28east'||e.arm==='r28north'&&e.to==='shore-west');
 if(links.length!==3||!N||!E||!S||w<=0||w>=N.length||RING_STATION_M<=net.circuit.stations.westBranch||RING_STATION_M>=S.length)throw Error('Missing continuous lake route');
 const degrees=new Map();
 for(const e of links)for(const v of [e.from,e.to])degrees.set(v,(degrees.get(v)||0)+1);
 if(degrees.size!==3||[...degrees.values()].some(d=>d!==2))throw Error('Lake ring is not closed');
 const metres=links.reduce((s,e)=>s+Math.abs(e.s1-e.s0),0);
 if(Math.abs(metres-6884.102)>1)throw Error('Lake ring length changed');
 const pose=spawnPose(net,S.id,RING_STATION_M);
 const corners=[[-.82,-1.9],[.82,-1.9],[-.82,1.96],[.82,1.96],[0,0]];
 if(!footprint(net,pose)||!corners.every(([x,s])=>{const h=net.hit(...worldPoint(pose,s,x));return h?.arm===S.id&&h.surface==='asphalt'}))throw Error('Lake ring departure has no paved footprint');
 // Guidance reports the actual entry/exit tangents of the welded collars,
 // not a misleading angle from a camera 60 m away on a curved approach.
 const nLow=N.frame(net.circuit.areaCut.hostStart).h,nHigh=N.frame(net.circuit.areaCut.hostEnd).h,sWest=S.frame(net.circuit.stations.westBranch).h,nJ=N.frame(net.secondary.cuts[N.id]).h,eJ=E.frame(net.secondary.cuts[E.id]).h,lJ=net.byId.lake.frame(net.secondary.incomingStation).h;
 const hostH=N.frame(w).h,hostSide=p=>(p[0]-W[0])*Math.sin(hostH)-(p[2]-W[2])*Math.cos(hostH);
 const paths=[
  {id:N.id,at:W,incoming:p=>hostSide(p)>0?nHigh+Math.PI:nLow,outgoing:sWest,label:'северный берег'},
  {id:S.id,at:W,incoming:()=>sWest+Math.PI,outgoing:nLow+Math.PI,label:'28 · западный берег'},
  {id:N.id,at:J,incoming:()=>nJ+Math.PI,outgoing:eJ,label:'28/33 · восточная дорога'},
  {id:E.id,at:J,incoming:()=>eJ+Math.PI,outgoing:nJ,label:'28 · западный берег'},
  {id:'lake',at:J,incoming:()=>lJ,outgoing:nJ,label:'28 · западный берег'},
 ];
 function cue(p,id) {
  const pos=[p.x,0,p.z];
  for(const r of paths) {
   if(id!==r.id)continue;
   const d=distance(pos,r.at);
   if(d<6||d>83)continue;
   const incoming=heading(pos,r.at);
   if(Math.cos(wrap(incoming-p.heading))<.55)continue;
   const turn=wrap(r.outgoing-r.incoming(pos));
   const direction=turn>.42?'направо →':turn<-.42?'← налево':'↑ прямо';
   return 'Кольцо: '+direction+' · '+r.label;
  }
  return '';
 }
 return {metres,spawn:()=>({...pose}),cue};
}
