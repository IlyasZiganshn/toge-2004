// Native, compiled 120 Hz AE86. Only pedals/rack after one initial pose.
// Guidance tests are deliberately not a consumer route-selecting feature.
import assert from 'node:assert/strict';import {fixture} from '../../haruna-world05/runtime/native-driver.mjs';import {createHash} from 'node:crypto';
const [dir,which='clockwise']=process.argv.slice(2),{native,net,raw,entry,Vehicle}=await fixture(dir);
const E=net.byId.r28east,N=net.byId.r28north,S=net.byId['shore-circuit'],c=net.circuit.stations,
 w=c.westHost,g=net.secondary.cuts,pts=[],dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const seg=(a,s,t)=>({a,s,t,sg:Math.sign(t-s)}),rev=q=>q.slice().reverse().map(e=>seg(e.a,e.t,e.s)),sz=14,mid=E.length*.31;
const circle=[seg(E,mid,E.length),seg(S,S.length,c.westBranch),seg(N,w-sz,g[N.id]),seg(E,g[E.id],mid)];
const west=[seg(N,w+50,w+sz),seg(S,c.westBranch,60)];
const westLower=[seg(N,w-50,w-sz),seg(S,c.westBranch,60)];
const apex=net.circuit.hairpins[0],testTurn=[seg(S,apex.lo-35,apex.hi+35)],corner=net.byId['shore-circuit'].d[659],testCorner=[seg(S,corner-50,corner+50)];
const forms={turnForward:testTurn,turnReverse:rev(testTurn),cornerForward:testCorner,cornerReverse:rev(testCorner),clockwise:rev(circle),counterclockwise:circle,northToShore:west,shoreToNorth:rev(west),southToShore:westLower,shoreToSouth:rev(westLower)};
const rawPath=forms[which];assert(rawPath,'Unknown direction');const path=[];
for(const e of rawPath){if(e.a!==S){path.push(e);continue}
 let start=e.s;for(const k of (e.sg>0?net.circuit.hairpins:net.circuit.hairpins.slice().reverse())){const before=e.sg>0?k.lo:k.hi,after=e.sg>0?k.hi:k.lo;if((before-start)*e.sg<=0||(e.t-after)*e.sg<=0)continue;
 path.push(seg(S,start,before));start=after}path.push(seg(S,start,e.t));}
const v=(e,s)=>net.sample(e.a,s,-e.sg*1.15),h=(e,s)=>wrap(e.a.frame(s).h+(e.sg<0?Math.PI:0));
function connect(prev,cur){
 const p0=pts.at(-1),p3=v(cur,cur.s),d=dist(p0,p3);if(d<.9){pts.push(p3);return}
 const h0=h(prev,prev.t),h3=h(cur,cur.s),angle=Math.abs(wrap(h3-h0));
 const turning=prev.a===S&&cur.a===S;const reach=turning?4/3*(d/(2*Math.sin(angle/2)))*Math.tan(angle/4):angle>2.3?d*.70:d*.42,guide=(p,t,step)=>[p[0]+Math.sin(t)*step,p[1],p[2]-Math.cos(t)*step],p1=guide(p0,h0,reach),p2=guide(p3,h3,-reach);
 const n=Math.ceil(d/.25);for(let i=1;i<=n;i++){const u=i/n,b=1-u;pts.push(p0.map((p,k)=>b**3*p+3*b*b*u*p1[k]+3*b*u*u*p2[k]+u**3*p3[k]))}
}
for(let i=0;i<path.length;i++){const e=path[i];if(i)connect(path[i-1],e);else pts.push(v(e,e.s));for(let s=e.s+e.sg*.5;e.sg*(e.t-s)>1e-5;s+=e.sg*.5)pts.push(v(e,s));pts.push(v(e,e.t))}
const goal=pts.at(-1),goalIndex=pts.length-1,last=path.at(-1);for(let i=1;i<=8;i+=.5)pts.push(v(last,last.t+last.sg*i));
const car=new Vehicle(),p={x:pts[0][0],z:pts[0][2],heading:h(path[0],path[0].s),travel:0},seen=[],fuel=car.fuelLitres;
const rnd=v=>+v.toFixed(8),extent=pts.reduce((s,q,i)=>s+(i?dist(q,pts[i-1]):0),0),limit=120*Math.ceil(extent/1.8+30);
let idx=0,t=0,maxStep=0,maxV=0,maxE=0,minLoad=Infinity,wheelHits=0;
for(;t<limit;t++){const pos=[p.x,0,p.z];let k=idx,bd=dist(pos,pts[idx]);for(let i=idx+1;i<Math.min(idx+35,pts.length);i++){const v=dist(pos,pts[i]);if(v<bd){k=i;bd=v}}idx=k;
 const junction=Math.min(dist(pos,net.secondary.origin),dist(pos,net.circuit.origin),dist(pos,S.pt(corner)),...net.circuit.hairpins.map(h=>dist(pos,h.origin))),look=junction<50?3:clamp(2.5+Math.abs(car.v)*.31,3,4);let j=idx;while(j+1<pts.length&&dist(pos,pts[j])<look)j++;
 const target=pts[j],err=wrap(Math.atan2(target[0]-p.x,p.z-target[2])-p.heading),curv=2*Math.sin(err)/Math.max(1,dist(pos,target)),rack=clamp(Math.atan(2.4*curv)/(.044+.34/(1+.0135*car.v*car.v)),-1,1);
 const speed=junction<50?2.5:5.2,gas=clamp(.21+.75*(speed-car.v),0,.72),brake=clamp(.8*(car.v-speed-.2),0,.8);
 const contact=native.driveStep(net,p,car,1/120,gas,brake,rack,false);
 if(contact.arm!==seen.at(-1))seen.push(contact.arm);
 const step=Math.hypot(p.x-pos[0],p.z-pos[2]);maxStep=Math.max(step,maxStep);maxE=Math.max(maxE,bd);maxV=Math.max(maxV,car.v);
 assert(!car.hits&&!p.atLimit,'impact '+JSON.stringify({which,pos,idx,t,seen,w:p.travel,heading:p.heading,rack,goal:pts[idx]}));
 assert(step<=(Math.abs(car.v)+Math.abs(car.lateral)+.1)/120+.001&&native.footprint(net,p));
 for(let i=0;i<4;i++){const q=native.worldPoint(p,i<2?1.12:-1.28,(i%2?1:-1)*(i<2?1.355:1.35)/2);assert(net.hit(...q));wheelHits++;minLoad=Math.min(minLoad,car.wheels[i].load)}
 if(idx>=goalIndex-5&&dist([p.x,0,p.z],goal)<1.5)break;
}
assert(t<limit&&fuel>car.fuelLitres&&p.travel>extent*.95-10);
const loop=which==='clockwise'||which==='counterclockwise';
const signedAreaEN=pts.slice(0,goalIndex+1).reduce((n,p,i)=>{const q=i?pts[i-1]:pts[goalIndex];return n+(-q[0]*p[2]+p[0]*q[2])/2},0);
if(loop)assert(which==='clockwise'?signedAreaEN<0:signedAreaEN>0,'Wrong geographical orientation');
const pins=Object.fromEntries(['haruna-road.json','haruna-network.mjs','world05-junction.mjs','world06-network.mjs','astra-tyres.mjs','astra-fuel.mjs'].map(k=>[k,createHash('sha256').update(raw(k)).digest('hex')]));
const want=/^(turn|corner)/.test(which)?['shore-circuit']:loop?['r28east','shore-circuit','shore-west','r28north','junction28','r28east']:['r28north','shore-west','shore-circuit'];
assert.deepEqual(seen,(which==='clockwise'||which.startsWith('shoreTo'))?want.reverse():want);
console.log(JSON.stringify({direction:which,entry,entryHash:createHash('sha256').update(raw(entry)).digest('hex'),pins,signedAreaEN:loop?rnd(signedAreaEN):null,method:'Native 120 Hz AE86, one initial pose; only pedal and steer inputs. Every step checks body, four actual wheel positions and a displacement bound.',ticks:t+1,travelM:rnd(p.travel),actualCycle:loop,orderedContact:seen,hits:car.hits,missingWheelContacts:0,geometricWheelChecks:wheelHits,minimumLoadN:rnd(minLoad),maxSpeedMps:rnd(maxV),maxDisplacementM:rnd(maxStep),maxGuideOffsetM:rnd(maxE),fuelL:rnd(fuel-car.fuelLitres)},null,2));
