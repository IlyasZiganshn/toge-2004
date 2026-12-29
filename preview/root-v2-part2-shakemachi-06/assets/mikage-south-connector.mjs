// Modelled physical extension, not a historical map claim. The important
// source invariant is the original 2048 m Mikage and all 76,426 regional
// triangles: neither is edited. The corridor's southwest insertion follows a
// native DSM fill corridor, not the unacceptable >33m southward rock cut.
import {rigidWorldFrame} from './legacy-world-contact.mjs';
const finite=(...q)=>q.every(Number.isFinite),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,u)=>a+(b-a)*u,smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const xyz=p=>Array.isArray(p)?p:[p.x,p.y,p.z];const D=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const STATION=2048,ROAD_HALF=4.1,CONNECTOR_LENGTH=320,FAN_R=18,RING_R=11.7,PI2=2*Math.PI;
const LEGACY_END=[-113.23973041287175,-3.888715544156869,-2194.058188045501],LEGACY_H=-.02739030517882196;
const SOUTH_CENTER=[-453.1521902860562,1042.8983510916416],SOUTH_PLANE=[.06648565803447967,.060660178665432794],SOUTH_CY=-81.14051582588806;
const PORT_P=[-461.32896516793977,-81.1765245973718,1051.2667650710644],IN_H=.7738159125267671;
const ANCHOR=[-684.9672525356956,-76.99789400114844,1280.1464636535666],TRANSLATION=[-2181.9341169889517,-73.10917845699157,2888.190236628194],YAW=.8012062177055891;
export const MIKAGE_SOUTH_FRAME=Object.freeze({translation:Object.freeze(TRANSLATION),yaw:YAW});
export const MIKAGE_CONNECTOR_PORT=Object.freeze({legacyStation:STATION,legacyEnd:Object.freeze(LEGACY_END),legacyHeading:LEGACY_H,legacyAnchor:Object.freeze(ANCHOR),regionalCenter:Object.freeze(SOUTH_CENTER),regionalPlane:Object.freeze(SOUTH_PLANE),regionalPlaneCenterY:SOUTH_CY,regionalPort:Object.freeze(PORT_P),regionalInHeading:IN_H,outerRows:Object.freeze(Array.from({length:15},(_,i)=>33+i)),straightM:CONNECTOR_LENGTH-(FAN_R-RING_R),wholeM:CONNECTOR_LENGTH,turnRadius:8,ringLaneRadius:8.1,modelled:true});
// Same source profile expression is byte-identical in the root and current
// preview native bundle; caller passes the actual fw array as provenance.
const PROFILE=[-4.1,-4.01,-3.91,-3.74,-3.59,-3.4,-3.12,-2.87,-2.6,-2.05,-1.5,-1.23,-.96,0,.96,1.23,1.5,2.05,2.6,2.87,3.12,3.4,3.59,3.74,3.91,4.01,4.1].map(e=>{let t=Math.abs(Math.abs(e)-2.05)-.82,n=Math.max(0,(Math.abs(e)-3.74)/.36);return[e,-.008*Math.exp(-((t/.23)**2))-.012*n*(1-n)]});
function verifyInputs(course,profile,southPlan,regional,frame){
 if(!course||typeof course.point!=='function'||typeof course.angle!=='function'||!Array.isArray(profile)||profile.length!==27)throw Error('Missing native Mikage source profile');
 if(profile.some((p,i)=>p.length!==2||!finite(...p)||Math.abs(p[0]-PROFILE[i][0])>1e-12||Math.abs(p[1]-PROFILE[i][1])>1e-10))throw Error('Unexpected native Mikage surface');
 const end=xyz(course.point(STATION,0));if(D(end,LEGACY_END)>1e-7||Math.abs(course.angle(STATION)-LEGACY_H)>1e-10||D(frame.position(end),ANCHOR)>1e-7||Math.abs(frame.heading(course.angle(STATION))-IN_H)>1e-10)throw Error('Unexpected Mikage rigid weld');
 if(regional?.triangles?.length!==76426||regional.indices?.length!==76426*3||typeof regional.hit!=='function')throw Error('Missing complete native Haruna contacts');
 const g=southPlan?.g,s=southPlan?.spec;if(g?.triangles?.length!==640||g.rows?.length<48||D(s.C,SOUTH_CENTER)>1e-7||D(s.G,SOUTH_PLANE)>1e-7||Math.abs(s.cy-SOUTH_CY)>1e-7||Math.abs(s.Rout-RING_R)>1e-10)throw Error('Unexpected pinned native south turnaround');
 const outer=MIKAGE_CONNECTOR_PORT.outerRows.map(i=>{const k=g.rows[i][2],p=g.positions.slice(k*3,k*3+3);if(p.length!==3||!finite(...p)||Math.abs(Math.hypot(p[0]-s.C[0],p[2]-s.C[1])-RING_R)>1e-7)throw Error('Non-outer port vertex');const h=g.hit(p[0],p[2]),q=regional.hit(p[0],p[2]);if(!h||!q||q.arm!=='south-turn'||Math.abs(p[1]-h.y)>1e-7||Math.abs(p[1]-q.y)>1e-7)throw Error('Missing native south port ownership');return {i,p};});
 if(D(outer[7].p,PORT_P)>1e-7)throw Error('Wrong native connector port');
 return outer;
}
export function planMikageSouthConnector({course,profile,southPlan,regional,frame=rigidWorldFrame(TRANSLATION,YAW)}){
 const sourceOuter=verifyInputs(course,profile,southPlan,regional,frame),spec=southPlan.spec,C=spec.C,plane=spec.G,cy=spec.cy;
 const h=IN_H,uout=[-Math.sin(h),Math.cos(h)],right=[Math.cos(h),Math.sin(h)];
 const XZ=(l,r)=>[C[0]+l*right[0]+r*uout[0],C[1]+l*right[1]+r*uout[1]];
 const local=(x,z)=>[(x-C[0])*right[0]+(z-C[1])*right[1],(x-C[0])*uout[0]+(z-C[1])*uout[1]];
 const planeY=(x,z)=>cy+plane[0]*(x-C[0])+plane[1]*(z-C[1]);
 const prior=xyz(course.point(STATION-2,0)),end=xyz(course.point(STATION,0)),grade0=(end[1]-prior[1])/Math.hypot(end[0]-prior[0],end[2]-prior[2]);
 const grade1=plane[0]*Math.sin(h)-plane[1]*Math.cos(h),crossGrade=plane[0]*right[0]+plane[1]*right[1];
 const L=CONNECTOR_LENGTH-(FAN_R-RING_R),radStart=RING_R+CONNECTOR_LENGTH,startY=frame.position(end)[1],endY=planeY(...XZ(0,FAN_R));
 const centerY=s=>{const t=clamp(s/L,0,1),t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*startY+(t3-2*t2+t)*L*grade0+(-2*t3+3*t2)*endY+(t3-t2)*L*grade1};
 const crossY=(s,l,oldY)=>lerp(lerp(oldY,-.014*Math.abs(l),smooth(s/80)),crossGrade*l,smooth((s-(L-45))/45));
 const position=(s,l,oldY)=>{if(s===0){let p=frame.position(xyz(course.point(STATION,l)));p[1]+=oldY;return p;}let [x,z]=XZ(l,radStart-s);return [x,centerY(s)+crossY(s,l,oldY),z]};
 const positions=[],indices=[],uv=[],colors=[],slots=[],roadStation=[],triangles=[],bins=new Map(),CELL=6,key=(i,j)=>i+','+j;
 const vertex=(p,s,l,slot=0)=>{if(!finite(...p))throw Error('Non-finite connector vertex');let k=positions.length/3;positions.push(...p);uv.push(p[0]/4,p[2]/4);colors.push(...(slot?[.53,.46,.34]:[.62,.62,.60]));roadStation.push(STATION+s,l,ROAD_HALF,slot?0:1);return k;};
 const pos=i=>positions.slice(i*3,i*3+3);
 function face(i,j,k,slot=0){let A=pos(i),B=pos(j),C=pos(k),det=(B[0]-A[0])*(C[2]-A[2])-(B[2]-A[2])*(C[0]-A[0]);if(Math.abs(det)<1e-10)throw Error('Degenerate connector triangulation');if(det>0){[j,k]=[k,j];[B,C]=[C,B];det=-det;}indices.push(i,j,k);slots.push(slot);const t={A,B,C,det,id:'mikage-south-connector',slot};triangles.push(t);for(let x=Math.floor(Math.min(A[0],B[0],C[0])/CELL);x<=Math.floor(Math.max(A[0],B[0],C[0])/CELL);x++)for(let z=Math.floor(Math.min(A[2],B[2],C[2])/CELL);z<=Math.floor(Math.max(A[2],B[2],C[2])/CELL);z++){const k=key(x,z);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(t)}}
 const n=Math.ceil(L/2),rows=[];for(let i=0;i<=n;i++){const s=i/n*L,row=profile.map(([l,y])=>vertex(position(s,l,y),s,l));rows.push(row);if(i)for(let k=0;k<row.length-1;k++){let prev=rows[i-1];face(prev[k],row[k],row[k+1]);face(prev[k],row[k+1],prev[k+1]);}}
 // Exact end row of old Mikage has 27 profile vertices. The fan reaches the
 // existing 15-vertex outer native circle arc. Zipper triangulation uses all
 // 27 straight-mouth vertices, no T-junction or overlapping fan faces.
 const boundary=sourceOuter.map(q=>({...q,l:local(q.p[0],q.p[2])[0]})).sort((a,b)=>a.l-b.l);const oldRing=boundary.map(q=>vertex(q.p,CONNECTOR_LENGTH,q.l));const band=rows.at(-1);
 const normA=i=>(profile[i][0]+ROAD_HALF)/(2*ROAD_HALF),normB=i=>(boundary[i].l-boundary[0].l)/(boundary.at(-1).l-boundary[0].l);
 let i=0,j=0;const fanFirst=triangles.length;while(i<band.length-1||j<oldRing.length-1){if(i<band.length-1&&(j===oldRing.length-1||normA(i+1)<=normB(j+1))){face(band[i],band[i+1],oldRing[j]);i++;}else{face(band[i],oldRing[j+1],oldRing[j]);j++;}}
 // Gravel shoulders taper to zero before the fan (no overlap with the
 // native loop). Leave the first old row exact, including its existing
 // ditch/kerb geometry; new shoulder begins 1m beyond the old seam.
 const shoulderFirst=triangles.length;for(const sign of [-1,1]){let prev=null;for(let i=0;i<rows.length;i++){const s=i/n*L;if(s>L-8)break;const width=1.30*smooth(s/8)*(1-smooth((s-(L-35))/27));const edge=rows[i][sign<0?0:rows[i].length-1];if(width<1e-5){if(prev){face(prev[0],edge,prev[1],1);prev=null;}else prev=[edge,edge];continue;}const old=position(s,sign*ROAD_HALF,profile[sign<0?0:profile.length-1][1]);const l=sign*(ROAD_HALF+width),q=XZ(l,radStart-s);const side=vertex([q[0],old[1]+crossGrade*sign*width-.04*width/1.3,q[1]],s,l,1);if(prev){if(prev[0]!==prev[1])face(prev[0],edge,prev[1],1);face(prev[1],edge,side,1)}prev=[edge,side];}if(prev&&prev[0]!==prev[1]){const idx=Math.min(rows.length-1,Math.floor((L-8)/L*n)+1),edge=rows[idx][sign<0?0:rows[idx].length-1];face(prev[0],edge,prev[1],1);}}
 const hit=(x,z)=>{let best=null;for(const t of bins.get(key(Math.floor(x/CELL),Math.floor(z/CELL)))||[]){const {A,B,C,det}=t,v=((x-A[0])*(C[2]-A[2])-(C[0]-A[0])*(z-A[2]))/det,w=((B[0]-A[0])*(z-A[2])-(x-A[0])*(B[2]-A[2]))/det,u=1-v-w;if(Math.min(u,v,w)<-1e-8)continue;let y=u*A[1]+v*B[1]+w*C[1];if(!best||y>best.y)best={y,arm:t.id,surface:t.slot?'gravel':'asphalt',normalX:((B[1]-A[1])*(C[2]-A[2])-(C[1]-A[1])*(B[2]-A[2]))/det,normalZ:((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))/det}}return best;};
 let overlappingInterior=0,maxSeamError=0,minimumGrade=Infinity,maximumGrade=-Infinity;for(const t of triangles)for(const [u,v] of [[.3333333333,.3333333333],[.1,.2],[.2,.1],[.6,.2]]){const p=t.A.map((x,i)=>x*(1-u-v)+t.B[i]*u+t.C[i]*v);if(regional.hit(p[0],p[2]))overlappingInterior++;}if(overlappingInterior)throw Error('Connector intrudes native Haruna triangle interiors');
 for(let i=0;i<profile.length;i++){const p=pos(rows[0][i]),q=frame.position(xyz(course.point(STATION,profile[i][0])));q[1]+=profile[i][1];maxSeamError=Math.max(maxSeamError,D(p,q));}for(let i=0;i<oldRing.length;i++)maxSeamError=Math.max(maxSeamError,D(pos(oldRing[i]),boundary[i].p));if(maxSeamError>1e-8)throw Error('Connector physical weld changed');
 for(let s=.25;s<L-.25;s+=.5){const g=(centerY(s+.25)-centerY(s-.25))/.5;minimumGrade=Math.min(minimumGrade,g);maximumGrade=Math.max(maximumGrade,g);}if(Math.max(Math.abs(minimumGrade),Math.abs(maximumGrade))>.055)throw Error('Oversteep modelled approach');
 const state=Object.freeze({modelled:true,legacyStation:STATION,wholeM:CONNECTOR_LENGTH,straightM:L,startGrade:grade0,endGrade:grade1,minimumGrade,maximumGrade,crossGrade,sourceLegacyRows:27,sourceRingRows:15,sourceRingIndices:boundary.map(q=>q.i),seamErrorM:maxSeamError,sourceRegionalFaces:regional.triangles.length,faces:triangles.length,stripFaces:fanFirst,fanFaces:shoulderFirst-fanFirst,shoulderFaces:triangles.length-shoulderFirst,overlappingInterior,legacyAnchor:frame.position(end),nativePort:sourceOuter[7].p});
 return {positions,indices,uv,colors,slots,roadStation,triangles,hit,rows,band,oldRing,sourceOuter:boundary.map(q=>q.p),state,centerY,position,local,worldXZ:XZ,groundPlane:planeY};
}
