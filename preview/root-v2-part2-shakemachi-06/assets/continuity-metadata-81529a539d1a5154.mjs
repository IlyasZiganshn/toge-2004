// Display/graph metadata only: all old line arms and original physical graph
// remain an exact prefix, and the original native hit() remains first.
export function continuityMetadata(net,states){
 const topology=net.topology.slice(),supplement=[];
 for(const [id,host,node,w] of [['north-turn','r28north','r28north-limit',4.05],['south-turn','inbound','south',3.97]]){
  const s=states[id];if(!s?.active)continue;
  const junction=id+'-loop',r=(s.loopInnerRadiusM+s.loopOuterRadiusM)/2;
  const access=s.mappedStemM+s.modelledLeadM+Math.max(0,Math.sqrt(s.loopOuterRadiusM**2-w*w)-r),loop=2*Math.PI*r;
  // Modeled centreline metrics, not surveyed unique real-world road kilometres.
  topology.push({arm:id,from:node,to:junction,s0:0,s1:access,kind:'modelled-turn-access',mappedLeadM:s.mappedStemM,modelledGeometry:true},{arm:id,from:junction,to:junction,s0:0,s1:loop,kind:'modelled-forward-loop',modelledGeometry:true});
  supplement.push({id,host,terminus:node,kind:'modelled-forward-return',modelledAccessM:access,modelledLoopCentreM:loop,mappedLeadM:s.mappedStemM,contactFaces:s.triangles});
 }
 const sh=states['shrine-parking'];if(sh?.active){
  // A real historic access area before the genuine narrow shrine foot
  // approach, not a fabricated linear road or false link to shrine-limit.
  topology.push({arm:'shrine-parking',from:'shrine-approach-3923796949',to:'shrine-parking',hostArm:'shrine',hostOsmNode:'3923796949',kind:'drivable-area-return',returnTo:'shrine',source2016:true,modelled:true,s0:null,s1:null,areaM2:sh.areaM2,testedReturnM:116.007});
  supplement.push({id:'shrine-parking',host:'shrine',kind:'drivable-area-return',source2016:true,areaM2:sh.areaM2,contactFaces:sh.contactFaces,pedestrianEndRetained:true});
 }
 return {...net,topology,continuityArms:supplement};
}
export const continuityLabels={'north-turn':'28 · северный разворот','south-turn':'33 · южный разворот','shrine-parking':'126 · парковка / разворот'};
// One early advisory on approaching historical mapped parking. No forced
// reset, route snap, turning on behalf of the driver or invented access.
export function shrineReturnCue(net,p,id,enabled){
 if(!enabled||id!=='shrine'||!net?.byId?.shrine)return '';
 const a=net.byId.shrine;let nearest=Infinity,station=0;
 for(let i=1;i<a.p.length;i++){const A=a.p[i-1],B=a.p[i],dx=B[0]-A[0],dz=B[2]-A[2],L2=dx*dx+dz*dz,px=p.x-A[0],pz=p.z-A[2],u=Math.max(0,Math.min(1,(px*dx+pz*dz)/(L2||1))),d=(px-u*dx)**2+(pz-u*dz)**2;if(d<nearest){nearest=d;station=a.d[i-1]+u*Math.sqrt(L2)}}
 if(nearest>42||station<120)return '';
 const forward=Math.cos(a.frame(station).h-p.heading),mouth=177;
 if(forward>.55&&station<mouth-2)return '← Парковка и разворот: '+Math.max(0,Math.round(mouth-station))+' м';
 if(forward>.55&&station>mouth+3)return 'Впереди узкая тропа · парковка позади';
 if(forward<-.55&&station>mouth+2)return '→ Парковка и разворот';
 return '';
}
