// Numerical replay of the actual compiled AE86 step and shipped road module.
// This test operates on local asset directories, not a hand-built road.
// Only initial poses are set; all subsequent displacement comes from driveStep.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const [dirArg, ...args]=process.argv.slice(2);
if(!dirArg)throw Error('usage: node check-routes.mjs <assets> [--legacy] [--only=from:to] [--short]');
const dir=path.resolve(dirArg), files=fs.readdirSync(dir).filter(f=>/^game-.*\.js$/.test(f));assert.equal(files.length,1);
const bundle=path.join(dir, files[0]),dbFile=path.join(dir,'haruna-road.json'),moduleFile=path.join(dir,'haruna-network.mjs');
const source=fs.readFileSync(bundle,'utf8'),data=JSON.parse(fs.readFileSync(dbFile,'utf8'));
const hash=f=>{const b=fs.readFileSync(f);return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const mod=f=>import(pathToFileURL(path.join(dir,f)).href);
const [native,tyres,fuel]=await Promise.all(['haruna-network.mjs','astra-tyres.mjs','astra-fuel.mjs'].map(mod));
const net=native.buildJunction(data);
const sl=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i&&source.lastIndexOf(a)===i,'unique '+a);return source.slice(i,j)};
const carText='var '+sl('s6={model:','function l6(e,t)')+';'+sl('var xC=e=>','function CC(e,t)')+sl('const AE86contact=','const AE86wallHull=')+sl('function ae86Track(i)','function ae86BodyClearance(car)')+sl('function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+';dw';
const Vehicle=vm.runInNewContext(carText,{__tg:tyres.treadGrip,__ts:tyres.stepTread,__tp:tyres.parkedTread,__tBrake:tyres.settleBrakes,__fTank:fuel.TANK_L,__fBurn:fuel.burnFuel,__fEmpty:fuel.emptyTank,__fRefuel:fuel.refuel,__fSave:fuel.saveFuel,__fLoad:fuel.loadFuel,C3:()=>1,l6:()=>{throw Error('native road must bind surface')},ae86BodyClearance:()=>{throw Error('native road must bind clearance')}},{timeout:2000});
const report={method:'Compiled AE86, fixed 120 Hz and actual network mesh; independent centerline controller supplies ordinary normalized pedal/rack inputs. Not a browser or measured historical fidelity test.',entryBlob:hash(bundle),vehicleSliceSHA256:createHash('sha256').update(carText).digest('hex'),dataBlob:hash(dbFile),networkBlob:hash(moduleFile),checks:{}};
const dt=1/120, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),hd=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),p3=(x,z)=>[x,0,z],rnd=x=>Number(x.toFixed(6));
const graph=new Map(),arms={};
for(const e of data.edges){
 const p=e.points.map(([x,y,n])=>[x,y,-n]); let a=e.from,b=e.to;
 if(b==='junction'){p.reverse();[a,b]=[b,a]}
 const d=[0];for(let j=1;j<p.length;j++)d.push(d[j-1]+hd(p[j-1],p[j]));
 function point(s){s=clamp(s,0,d.at(-1));let lo=0,hi=d.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(d[m]>s)hi=m;else lo=m}const w=(s-d[lo])/(d[hi]-d[lo]);return p[lo].map((c,j)=>c+w*(p[hi][j]-c));}
 function frame(s){const a=point(s-.75),b=point(s+.75);return Math.atan2(b[0]-a[0],a[2]-b[2]);}
 function lane(s,side){const q=point(s),h=frame(s);return[q[0]+side*Math.cos(h),q[1],q[2]+side*Math.sin(h)]}
 const arm={id:e.id,a,b,p,d,point,frame,lane,length:d.at(-1)};arms[e.id]=arm;
 assert(Math.abs(arm.length-net.byId[e.id].length)<.002);
 for(const [node,other] of [[a,b],[b,a]]){if(!graph.has(node))graph.set(node,[]);graph.get(node).push({id:e.id,to:other});}
}
const primary='junction', secondary='lake-limit', legacy=args.includes('--legacy'), short=args.includes('--short');
function pathEdges(from,to){
 if(legacy){return [{id:from,start:arms[from].length-(from==='lake'?100:10),end:0},{id:to,start:0,end:arms[to].length-(to==='lake'?100:12)}]}
 const a=arms[from].b,b=arms[to].b;
 assert.equal(graph.get(a).length,1);assert.equal(graph.get(b).length,1);
 const stack=[[a,[]]],seen=new Set();
 while(stack.length){const [node,route]=stack.shift();if(node===b)return route;if(seen.has(node))continue;seen.add(node);
 for(const e of graph.get(node))if(!seen.has(e.to)){const arm=arms[e.id],forward=arm.a===node;stack.push([e.to,[...route,{id:e.id,start:forward?0:arm.length,end:forward?arm.length:0}]])}}
 throw Error('No connected route');
}
function approach(e,atStart){const a=arms[e.id],s=atStart?e.start:e.end;return s<a.length/2?a.a:a.b}
function cut(arm,node){if(node===primary)return net.cut;assert.equal(node,secondary);assert(net.secondary&&Number.isFinite(net.secondary.cuts[arm.id]));return net.secondary.cuts[arm.id]}
function pathFor(from,to){
 const edges=pathEdges(from,to),out=[],junctions=[];let startStation;
 const acuteNorthern=to==='r28north'&&(from==='inbound'||from==='shrine');
 const guide=(a,s,l)=>{const normal=a.lane(s,l);if(!acuteNorthern||a.id!=='lake'&&a.id!=='r28north')return normal;
  const d=a.id==='lake'?a.length-s:s;
  if(d>100)return normal;const phase=clamp((100-d)/20,0,1),blend=phase*phase*(3-2*phase),spline=net.sample(net.byId[a.id],s,l*1.15/1.2);
  return normal.map((v,k)=>v+blend*(spline[k]-v));};
 for(let i=0;i<edges.length;i++){
  const e=edges[i],a=arms[e.id],sgn=Math.sign(e.end-e.start),first=i===0,last=i===edges.length-1;
  const atA=approach(e,true),atB=approach(e,false),start=first?(short?e.end-sgn*75:(legacy?e.start:e.start+sgn*10)):e.start+sgn*cut(a,atA);
  const end=last?(short?e.start+sgn*75:(legacy?e.end:e.end-sgn*12)):e.end-sgn*cut(a,atB);
  const lane=-sgn*((to==='shrine'&&(from==='lake'||from.startsWith('r28')))?.5:1.2);
  let s=start;if(i){const p0=out.at(-1),p3=guide(a,s,lane),prev=edges[i-1],pa=arms[prev.id],ps=Math.sign(prev.end-prev.start);
   const preS=prev.end-ps*cut(pa,atA),nativeGuide=acuteNorthern&&atA===secondary;
   const h0=wrap((nativeGuide?net.byId[pa.id].frame(preS).h:pa.frame(preS))+(ps<0?Math.PI:0)),h3=wrap((nativeGuide?net.byId[a.id].frame(s).h:a.frame(s))+(sgn<0?Math.PI:0));
   const angle=Math.abs(wrap(h3-h0)), acute=angle>1.9;
   const tightPrimary=legacy&&atA===primary&&pa.id==='lake'&&a.id==='shrine';
   const nativeReach=angle>2.3?hd(p0,p3)*.70:Math.min(cut(pa,atA),cut(a,atA))*.67;
   const handle=nativeGuide?nativeReach:cut(pa,atA)*(tightPrimary?.5:.70),handle2=nativeGuide?nativeReach:cut(a,atA)*(tightPrimary?.5:.70);
   const p1=[p0[0]+Math.sin(h0)*handle,p0[1],p0[2]-Math.cos(h0)*handle],p2=[p3[0]-Math.sin(h3)*handle2,p3[1],p3[2]+Math.cos(h3)*handle2];
   const count=nativeGuide?100:60;for(let j=1;j<=count;j++){const t=j/count,r=1-t;out.push(p0.map((x,k)=>r*r*r*x+3*r*r*t*p1[k]+3*r*t*t*p2[k]+t*t*t*p3[k]))}
   junctions.push(atA);
  }else {startStation=s;out.push(guide(a,s,lane));}
  for(s=start+sgn*.5;sgn*(end-s)>.01;s+=sgn*.5)out.push(guide(a,s,lane));
  out.push(guide(a,end,lane));
  if(last){const goal=a.point(end);for(let j=1;j<=10;j+=.5)out.push(a.lane(clamp(end+sgn*j,0,a.length),lane));return{points:out,goal,start:startStation,first:edges[0],expected:edges.flatMap((e,k)=>k?[junctions[k-1]===primary?'junction':'junction28',e.id]:[e.id]),junctions};}
 }
}
const worldWheel=(p,l,f)=>[p.x+Math.cos(p.heading)*l+Math.sin(p.heading)*f,p.z+Math.sin(p.heading)*l-Math.cos(p.heading)*f];
const secondaryOrigin=net.secondary?.origin;
function replay(from,to){
 const {points:pts,goal,start,first,expected,junctions}=pathFor(from,to),p=native.spawnPose(net,first.id,start),c=new Vehicle(),fuel0=c.fuelLitres;
 assert(hd(p3(p.x,p.z),pts[0])<1.5,'native initial pose differs from terminal reserve');
 const seen=[],startLen=pts.reduce((sum,p,i)=>i?sum+hd(p,pts[i-1]):0,0);
 const limit=120*Math.ceil(startLen*.8+45);
 let idx=0,maxStep=0,maxSpeed=0,maxDeltaYaw=0,maxGrade=0,minLoad=Infinity,off=0,t=0,maxLateral=0,finished=false,junctionTicks=0,secondJunctionTicks=0;
 for(;t<limit;t++){
  const pos=p3(p.x,p.z);let k=idx,bd=hd(pos,pts[k]);for(let j=idx+1;j<Math.min(idx+(to==='r28north'&&(from==='inbound'||from==='shrine')&&secondaryOrigin&&hd(pos,secondaryOrigin)<100?35:17),pts.length);j++){const d=hd(pos,pts[j]);if(d<bd){k=j;bd=d}}idx=k;
  const near1=Math.hypot(p.x-net.origin[0],p.z-net.origin[2]),near2=secondaryOrigin?Math.hypot(p.x-secondaryOrigin[0],p.z-secondaryOrigin[2]):Infinity,
  tight=(from==='lake'||from.startsWith('r28'))&&to==='shrine'&&near1<43, nearSecond=junctions.includes(secondary)&&near2<Math.max(...Object.values(net.secondary.cuts))+(to==='r28north'&&(from==='inbound'||from==='shrine')?40:20);
  const look=tight?5.5:nearSecond?3:clamp(2.4+Math.abs(c.v)*.38,2.6,3.9);let j=k;while(j+1<pts.length&&hd(pos,pts[j])<look)j++;const target=pts[j];
  const err=wrap(Math.atan2(target[0]-p.x,p.z-target[2])-p.heading),curv=2*Math.sin(err)/Math.max(1,hd(pos,target)),st=clamp(Math.atan(2.4*curv)/(.044+.34/(1+.0135*c.v*c.v)),-1,1);
  const wanted=nearSecond?2.5:near1>50?5.2:tight?2.9:3.2,th=clamp(.21+(wanted-c.v)*.75,0,.75),br=clamp((c.v-wanted-.20)*.8,0,.8);
  const before={...p};const hit=native.driveStep(net,p,c,dt,th,br,st,false);
  assert(hit&&Object.values(p).every(v=>typeof v!=='number'||Number.isFinite(v)),'non-finite motion');
  const d=Math.hypot(p.x-before.x,p.z-before.z);maxStep=Math.max(maxStep,d);maxSpeed=Math.max(c.v,maxSpeed);maxGrade=Math.max(maxGrade,Math.hypot(hit.normalX,hit.normalZ));maxDeltaYaw=Math.max(maxDeltaYaw,Math.abs(wrap(p.heading-before.heading)));maxLateral=Math.max(bd,maxLateral);
  assert(c.hits===0&&!p.atLimit,'unexpected road boundary '+JSON.stringify({from,to,t,idx,p,hit,cHits:c.hits,v:c.v,near1,near2,seen}));
  assert(d<=dt*(Math.abs(c.v)+Math.abs(c.lateral)+.1)+.001,'possible position teleport '+JSON.stringify({from,to,t,idx,p,hit,cHits:c.hits,v:c.v,d,near1,near2,seen}));
  assert(native.footprint(net,p),'native whole body footprint lost');
  for(let w=0;w<4;w++){const [x,z]=worldWheel(p,(w%2?1:-1)*(w<2?1.355:1.35)/2,w<2?1.12:-1.28);if(!net.hit(x,z))off++;minLoad=Math.min(minLoad,c.wheels[w].load)}
  if(seen.at(-1)!==hit.arm)seen.push(hit.arm);
  if(hit.arm==='junction')junctionTicks++;if(hit.arm==='junction28')secondJunctionTicks++;
  if(hit.arm===to&&hd(goal,pos)<2.9){finished=true;break}
  if(c.hits||t===limit-1)throw Error('route failed '+JSON.stringify({from,to,t,idx,pose:p,hits:c.hits,v:c.v,arm:hit.arm,nearest:bd,err,st,seen,near1,near2,junctionTicks,secondJunctionTicks}));
 }
 assert(finished);assert(p.travel>startLen*.97-16,'incomplete terminal-to-terminal distance');assert.deepEqual(seen,expected);assert.equal(c.hits,0);assert.equal(off,0);assert(fuel0>c.fuelLitres);assert.equal(junctionTicks>0,junctions.includes(primary));assert.equal(secondJunctionTicks>0,junctions.includes(secondary));
 return{from,to,ticks:t+1,travelM:rnd(p.travel),fuelUsedL:rnd(fuel0-c.fuelLitres),maxMps:rnd(maxSpeed),maxStepM:rnd(maxStep),maxHeadingChangeRad:rnd(maxDeltaYaw),junctionTicks,secondJunctionTicks,missingWheelContacts:off,minWheelLoadN:rnd(minLoad),hits:c.hits,maxGradeRatio:rnd(maxGrade),maxPathErrorM:rnd(maxLateral),orderedRoads:seen};
}
const pairs=legacy?[['inbound','lake'],['inbound','shrine'],['lake','inbound'],['shrine','inbound'],['shrine','lake'],['lake','shrine']]:[['inbound','r28east'],['r28east','inbound'],['inbound','r28north'],['r28north','inbound'],['shrine','r28east'],['r28east','shrine'],['shrine','r28north'],['r28north','shrine'],['r28north','r28east'],['r28east','r28north']];
const only=args.find(x=>x.startsWith('--only='))?.slice(7);
for(const [from,to] of pairs){if(only&&only!==from+':'+to)continue;try{report.checks[from+' -> '+to]={pass:true,...replay(from,to)};console.error('PASS '+from+' -> '+to)}catch(e){report.checks[from+' -> '+to]={pass:false,error:String(e)};console.error('FAIL '+from+' -> '+to,e.message)}}
assert(Object.keys(report.checks).length>0,'No matching route selected');
console.log(JSON.stringify(report,null,2));if(Object.values(report.checks).some(x=>!x.pass))process.exitCode=1;
