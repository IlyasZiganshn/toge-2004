// Independent numerical acceptance of the Haruna road fork. Use the actual
// compiled Vehicle record, native solver and the exact data/modules shipped.
// No renderer, invented road coordinates, keyboard simulation or FPS claims.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const [bundle,dbFile,moduleFile,output] = process.argv.slice(2);
if (!moduleFile) throw Error('usage: node check-fork.mjs <compiled-game.js> <haruna-road.json> <haruna-network.mjs> [results.json]');
const source=fs.readFileSync(bundle,'utf8'), data=JSON.parse(fs.readFileSync(dbFile,'utf8'));
const hash=f=>{const b=fs.readFileSync(f);return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const mod=async p=>import(pathToFileURL(path.resolve(p)));
const native=await mod(moduleFile),net=native.buildJunction(data),local=f=>path.resolve(path.dirname(bundle),f);
const tyres=await mod(local('astra-tyres.mjs')), fuel=await mod(local('astra-fuel.mjs'));
const sl=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i&&source.lastIndexOf(a)===i,'unique '+a);return source.slice(i,j)};
const carText='var '+sl('s6={model:','function l6(e,t)')+';'+sl('var xC=e=>','function CC(e,t)')+sl('const AE86contact=','const AE86wallHull=')+sl('function ae86Track(i)','function ae86BodyClearance(car)')+sl('function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+';dw';
const Vehicle=vm.runInNewContext(carText,{__tg:tyres.treadGrip,__ts:tyres.stepTread,__tp:tyres.parkedTread,__tBrake:tyres.settleBrakes,__fTank:fuel.TANK_L,__fBurn:fuel.burnFuel,__fEmpty:fuel.emptyTank,__fRefuel:fuel.refuel,__fSave:fuel.saveFuel,__fLoad:fuel.loadFuel,C3:()=>1,l6:()=>{throw Error('network must bind actual tyre surface')},ae86BodyClearance:()=>{throw Error('network must bind body clearance')}},{timeout:2000});
const report={method:'Compiled AE86 step at fixed 120 Hz; ordinary normalized pedal/rack inputs. Independent geometric oracle from indexed road mesh. No browser, frame timing or historical fidelity claims.',entryBlob:hash(bundle),vehicleSliceSHA256:createHash('sha256').update(carText).digest('hex'),dataBlob:hash(dbFile),networkBlob:hash(moduleFile),checks:{}};
const dt=1/120, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),hd=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),p3=(x,z)=>[x,0,z],xyz=i=>net.positions.slice(i*3,i*3+3),rnd=x=>Number(x.toFixed(6));
const check=(n,fn)=>{try{const out=fn();report.checks[n]={pass:true,...out}}catch(e){report.checks[n]={pass:false,error:String(e)};console.error(n,e.message)}};
const arms={};
for(const e of data.edges){
 const p=e.points.map(([x,y,n])=>[x,y,-n]);if(e.to===net.node)p.reverse();
 const d=[0];for(let j=1;j<p.length;j++)d.push(d[j-1]+hd(p[j-1],p[j]));
 function point(s){s=clamp(s,0,d.at(-1));let i=1;while(i<d.length-1&&d[i]<s)i++;const w=(s-d[i-1])/(d[i]-d[i-1]);return p[i].map((c,j)=>p[i-1][j]+w*(c-p[i-1][j]));}
 function frame(s){const a=point(s-.75),b=point(s+.75);return Math.atan2(b[0]-a[0],a[2]-b[2])}
 function lane(s,side){const q=point(s),h=frame(s);return[q[0]+side*Math.cos(h),q[1],q[2]+side*Math.sin(h)]}
 arms[e.id]={p,d,point,frame,lane,length:d.at(-1)};
}
check('licensed data graph and geographic orientation',()=>{
 assert.deepEqual(Object.keys(arms).sort(),['inbound','lake','shrine']);
 assert(data.edges.every(e=>e.id==='inbound'?e.to===net.node:e.from===net.node),'incoming/outgoing orientation');
 const total=Object.values(arms).reduce((s,a)=>s+a.length,0);
 for(const id of Object.keys(arms))assert(Math.abs(arms[id].length-net.byId[id].length)<.001);
 const h=wrap(arms.inbound.frame(4)+Math.PI), turn=id=>wrap(arms[id].frame(4)-h);
 assert(turn('lake')<turn('shrine'),'lake should be left of shrine from the inbound road');
 return {uniqueArms:3,horizontalCenterlineMetres:rnd(total),initialBearingDegrees:Object.fromEntries(Object.keys(arms).map(k=>[k,rnd(arms[k].frame(4)*180/Math.PI)])),lakeVsShrineTurnSign:'left of shrine',historicalShape2004:'NOT_VERIFIED'};
});
check('indexed mesh topology and independent barycentric contacts',()=>{
 const touching=new Map(),edges=new Map(),areas=[],deltas=[],gradients=[];
 const peak={all:0,junction:0,asphalt:0,gravel:0};let peakIndex=-1,junctionFaces=0,tested=0;
 const n=net.positions.length/3;assert(Number.isInteger(n)&&net.positions.every(Number.isFinite));
 for(let i=0;i<net.indices.length;i+=3){
  const ids=net.indices.slice(i,i+3);assert(ids.every(k=>Number.isInteger(k)&&k>=0&&k<n));const [a,b,c]=ids.map(xyz);
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  const den=ux*vz-uz*vx;assert(den< -1e-8,'upwards triangles only');areas.push(-den/2);
  const planeX=(uy*vz-vy*uz)/den,planeZ=(ux*vy-vx*uy)/den,grade=Math.hypot(planeX,planeZ);
  const surface=net.slots[i/3]===1?'gravel':'asphalt';peak[surface]=Math.max(peak[surface],grade);
  if(grade>peak.all){peak.all=grade;peakIndex=i/3}
  if(net.triangles[i/3].id==='junction'){peak.junction=Math.max(peak.junction,grade);junctionFaces++}
  for(let k=0;k<3;k++){const v=ids[k],w=ids[(k+1)%3],key=Math.min(v,w)+','+Math.max(v,w);edges.set(key,(edges.get(key)||0)+1);(touching.get(v)||touching.set(v,new Set()).get(v)).add(w)}
  for (const [f,g] of [[.3,.4],[.17,.12]]){
   const x=a[0]+f*ux+g*vx,z=a[2]+f*uz+g*vz,y=a[1]+f*uy+g*vy, hit=net.hit(x,z);assert(hit,'mesh contact absent');
   const dy=Math.abs(hit.y-y),slopeX=(uy*vz-vy*uz)/den,slopeZ=(ux*vy-vx*uy)/den;
   deltas.push(dy);gradients.push(Math.hypot(slopeX-hit.normalX,slopeZ-hit.normalZ));tested++;
   assert(dy<.002 && gradients.at(-1)<.001,'overlapping triangle / different contact plane '+JSON.stringify({x,z,dy,k:i/3}));
  }
 }
 const seen=new Set([0]),q=[0];for(let j=0;j<q.length;j++)for(const v of touching.get(q[j])||[])if(!seen.has(v)){seen.add(v);q.push(v)}
 assert.equal(seen.size,n);assert(Math.max(...edges.values())<=2,'edge incidence >2');
 assert(junctionFaces>0&&peak.junction<=.09+1e-7,'9% junction face slope budget');
 // Explicit candidate QA regression ceiling, not a claim of surveyed grades.
 assert(peak.all<=.20,'road/shoulder triangle grade exceeds 20% candidate QA ceiling');
 return {peakGradeRatio:Object.fromEntries(Object.entries(peak).map(([k,v])=>[k,rnd(v)])),peakTriangleIndex:peakIndex,junctionFaces,vertices:n,triangles:net.indices.length/3,uniqueEdges:edges.size,boundaryEdges:[...edges.values()].filter(x=>x===1).length,meshComponents:1,probes:tested,maxContactHeightErrorM:rnd(Math.max(...deltas)),maxGradientError:rnd(Math.max(...gradients)),smallestProjectedAreaM2:rnd(Math.min(...areas))};
});
const full=process.argv.includes('--ends');
function pathFor(id1,id2,inS,outS){
 const a=arms[id1],b=arms[id2],tight=id1==="lake"&&id2==="shrine",dLane=tight?.5:1.2,pts=[],cut=net.cut;
 for(let s=inS;s>=cut;s-=.5)pts.push(a.lane(s,dLane));
 const p0=a.lane(cut,dLane),p3=b.lane(cut,-dLane),h0=wrap(a.frame(cut)+Math.PI),h3=b.frame(cut);
 // Bezier tangent handles are references for the input controller only. The
 // vehicle is never moved or projected onto this path at runtime.
 const handle=cut*(tight?.5:.70),p1=[p0[0]+Math.sin(h0)*handle,p0[1],p0[2]-Math.cos(h0)*handle],p2=[p3[0]-Math.sin(h3)*handle,p3[1],p3[2]+Math.cos(h3)*handle];pts.push(p0);
 for(let i=1;i<=60;i++){const t=i/60,r=1-t;pts.push(p0.map((x,j)=>r*r*r*x+3*r*r*t*p1[j]+3*r*t*t*p2[j]+t*t*t*p3[j]))}
 for(let s=cut+.5;s<=outS+10;s+=.5)pts.push(b.lane(s,-dLane));return pts;
}
const worldWheel=(p,l,f)=>[p.x+Math.cos(p.heading)*l+Math.sin(p.heading)*f,p.z+Math.sin(p.heading)*l-Math.cos(p.heading)*f];
check('two-lane footprint coverage over all three arms',()=>{
 const result={};let positions=0,wheelProbes=0;
 for(const [id,arm] of Object.entries(arms)){
  let tested=0;
  // A static envelope sweep, not a complete driving replay. No long-axis
  // body can stay inside the clipped network at its very last endpoint.
  for(let s=3;s<=arm.length-3;s+=1)for(const direction of [-1,1]){
   const lane=arm.lane(s,-direction*1.2),p={x:lane[0],z:lane[2],heading:wrap(arm.frame(s)+(direction<0?Math.PI:0))};
   assert(native.footprint(net,p),'footprint '+id+' at '+s+' direction '+direction);
   for(let w=0;w<4;w++){
    const [x,z]=worldWheel(p,(w%2?1:-1)*(w<2?1.355:1.35)/2,w<2?1.12:-1.28);
    assert(net.hit(x,z),'wheel '+id+' at '+s);wheelProbes++;
   }
   tested++;positions++;
  }
  result[id]=tested;
 }
 return {stationSpacingM:1,laneOffsetM:1.2,testedPositions:positions,wheelProbes,perArm:result,method:'static footprint and four geometric wheel queries, both left-hand directions; clipped endpoint margin 3 m'};
});
function replay(from,to){
 const inS=full?arms[from].length-10:42,outS=full?arms[to].length-12:35,goal=arms[to].point(outS);
 const pts=pathFor(from,to,inS,outS),p=native.spawnPose(net,from,inS),c=new Vehicle(),seen=new Set(),startFuel=c.fuelLitres;
 const limit=120*(full?Math.ceil((inS+outS)*.7+30):65);
 let idx=0,maxStep=0,maxSpeed=0,maxDeltaYaw=0,maxGrade=0,minLoad=Infinity,off=0,t=0,junctionSteps=0,maxLateral=0,finished=false;
 for(;t<limit;t++){
  const pos=p3(p.x,p.z);let k=idx,bd=hd(pos,pts[k]);for(let j=idx+1;j<Math.min(idx+17,pts.length);j++){const d=hd(pos,pts[j]);if(d<bd){k=j;bd=d}}idx=k;
  const tight=from==="lake"&&to==="shrine"&&(!full||Math.hypot(p.x-net.origin[0],p.z-net.origin[2])<43),look=tight?5.5:clamp(2.4+Math.abs(c.v)*.38,2.6,3.9);let j=k;while(j+1<pts.length&&hd(pos,pts[j])<look)j++;const target=pts[j];
  const err=wrap(Math.atan2(target[0]-p.x,p.z-target[2])-p.heading),curv=2*Math.sin(err)/Math.max(1,hd(pos,target)),st=clamp(Math.atan(2.4*curv)/(.044+.34/(1+.0135*c.v*c.v)),-1,1);
  const wanted=full&&Math.hypot(p.x-net.origin[0],p.z-net.origin[2])>50?5.2:tight?2.9:3.2,th=clamp(.21+(wanted-c.v)*.75,0,.75),br=clamp((c.v-wanted-.20)*.8,0,.8);
  const before={...p};const hit=native.driveStep(net,p,c,dt,th,br,st,false);
  assert(hit&&Object.values(p).every(v=>typeof v!=='number'||Number.isFinite(v)),'non-finite motion');
  const d=Math.hypot(p.x-before.x,p.z-before.z);maxStep=Math.max(maxStep,d);maxSpeed=Math.max(c.v,maxSpeed);maxGrade=Math.max(maxGrade,Math.hypot(hit.normalX,hit.normalZ));maxDeltaYaw=Math.max(maxDeltaYaw,Math.abs(wrap(p.heading-before.heading)));maxLateral=Math.max(bd,maxLateral);
  assert(d<=dt*(Math.abs(c.v)+Math.abs(c.lateral)+.1)+.001,'possible position teleport');
  for(let w=0;w<4;w++){const [x,z]=worldWheel(p,(w%2?1:-1)*(w<2?1.355:1.35)/2,w<2?1.12:-1.28);if(!net.hit(x,z))off++;minLoad=Math.min(minLoad,c.wheels[w].load)}
  seen.add(hit.arm);if(hit.arm==='junction')junctionSteps++;
  if(hit.arm===to&&hd(goal,pos)<2.9){finished=true;break}
  if(c.hits||t===limit-1)throw Error('route failed '+JSON.stringify({from,to,t,idx,pose:p,hits:c.hits,v:c.v,arm:hit.arm,nearest:bd,err,st,junctionSteps}));
 }
 assert(finished);assert.deepEqual([...seen],[from,'junction',to]);assert.equal(c.hits,0);assert.equal(off,0);assert(startFuel>c.fuelLitres);assert(junctionSteps>0);
 return {from,to,scope:full?'end corridors, 10/12m centreline reserves':'junction',ticks:t+1,travelM:rnd(p.travel),fuelUsedL:rnd(startFuel-c.fuelLitres),maxMps:rnd(maxSpeed),maxStepM:rnd(maxStep),maxHeadingChangeRad:rnd(maxDeltaYaw),junctionTicks:junctionSteps,missingWheelContacts:off,minWheelLoadN:rnd(minLoad),hits:c.hits,maxGradeRatio:rnd(maxGrade),maxPathErrorM:rnd(maxLateral)};
}
for(const [a,b] of [['inbound','lake'],['inbound','shrine'],['lake','inbound'],['shrine','inbound'],['shrine','lake'],['lake','shrine']])check('driver '+a+' → '+b,()=>replay(a,b));
check('reverse is continuous and normal brake holds',()=>{
 const p=native.spawnPose(net,'inbound',48),start={...p},c=new Vehicle();assert.equal(c.chooseDirection(),'R');
 for(let i=0;i<360;i++)native.driveStep(net,p,c,dt,.55,0,0,false);assert(c.v<-.5);const backM=Math.hypot(p.x-start.x,p.z-start.z);assert(backM>2);
 const fwdAdvance=(p.x-start.x)*Math.sin(start.heading)-(p.z-start.z)*Math.cos(start.heading);assert(fwdAdvance< -2);
 for(let i=0;i<240;i++)native.driveStep(net,p,c,dt,0,1,0,false);assert(Math.abs(c.v)<.02);
 return{reverseDistanceM:rnd(backM),forwardSignedM:rnd(fwdAdvance),hits:c.hits,finalSpeedMps:rnd(c.v)};
});
check('outer boundary stops whole vehicle',()=>{
 const p=native.spawnPose(net,'inbound',35),c=new Vehicle();p.heading=wrap(p.heading+Math.PI/2);
 assert(native.footprint(net,p));let first=null;for(let i=0;i<720;i++){native.driveStep(net,p,c,dt,.6,0,0,false);assert(native.footprint(net,p));if(c.hits&&first===null)first=i}
 assert.notEqual(first,null,'perimeter never detected');assert(p.travel<8);return{firstImpactTick:first,stoppedAtPerimeter:true,travelM:rnd(p.travel),hits:c.hits};
});
if(output)fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));if(Object.values(report.checks).some(x=>!x.pass))process.exitCode=1;
