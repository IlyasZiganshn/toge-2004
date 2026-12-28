// End-to-end fixture through the physical joined-mouth mesh. The spline is an input
// guide for gas/brake/steering only, never fed into vehicle position or velocity.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {fixture} from './native-driver.mjs';
const {native,net,entry,raw,Vehicle}=await fixture(process.argv[2]);
const ds=.45,clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]),wrap=t=>Math.atan2(Math.sin(t),Math.cos(t));
const approach=id=>{const a=net.byId[id],sign=id==='lake'?-1:1,s0=sign<0?a.length:0,s=t=>s0+sign*t;
 return{len:net.secondary.cuts[id],h:t=>wrap(a.frame(s(t)).h+(sign<0?Math.PI:0)),lane:(t,l)=>net.sample(a,s(t),sign*l)}};
function run(from,to,guide={}){
 const {off=1.15,handle=-1,look=3,speed=2.5}=guide,a=approach(from),b=approach(to);
 const p0=a.lane(a.len,off),p3=b.lane(b.len,-off),h0=a.h(a.len)+Math.PI,h3=b.h(b.len),ang=Math.abs(wrap(h3-h0)),
 reach=handle>0?handle:ang>2.3?dist(p0,p3)*.70:Math.min(a.len,b.len)*.67,control=(p,h,l)=>[p[0]+l*Math.sin(h),0,p[2]-l*Math.cos(h)],p1=control(p0,h0,reach),p2=control(p3,h3,-reach),pts=[];
 for(let t=a.len+36;t>a.len;t-=ds)pts.push(a.lane(t,off));pts.push(p0);
 for(let i=1;i<=100;i++){const u=i/100,v=1-u;pts.push(p0.map((x,k)=>v**3*x+3*v*v*u*p1[k]+3*v*u*u*p2[k]+u**3*p3[k]))}
 for(let t=b.len+ds;t<b.len+44;t+=ds)pts.push(b.lane(t,-off));
 const car=new Vehicle(),p={x:pts[0][0],z:pts[0][2],heading:wrap(a.h(a.len+36)+Math.PI),travel:0},goal=b.lane(b.len+34,-off),seen=[],fuelStart=car.fuelLitres;assert(native.footprint(net,p));
 let idx=0,maxStep=0,leastLoad=Infinity,maxV=0,steps=0;
 for(;steps<120*85;steps++){const P=[p.x,0,p.z];let k=idx,best=dist(P,pts[idx]);for(let j=idx+1;j<Math.min(idx+35,pts.length);j++){const d=dist(P,pts[j]);if(d<best){k=j;best=d}}idx=k;
 let j=k;while(j+1<pts.length&&dist(P,pts[j])<look)j++;const tgt=pts[j],err=wrap(Math.atan2(tgt[0]-p.x,p.z-tgt[2])-p.heading),curv=2*Math.sin(err)/Math.max(1,dist(tgt,P));
 const rack=clamp(Math.atan(2.4*curv)/(.044+.34/(1+.0135*car.v*car.v)),-1,1),gas=clamp(.21+.75*(speed-car.v),0,.70),brake=clamp(.8*(car.v-speed-.2),0,.8);
 const c=native.driveStep(net,p,car,1/120,gas,brake,rack,false),step=Math.hypot(p.x-P[0],p.z-P[2]);if(c.arm!==seen.at(-1))seen.push(c.arm);
 if(car.hits||p.atLimit)throw Error(JSON.stringify({from,to,idx,seen,steps,err,x:p.x,z:p.z,heading:p.heading}));
 assert(step<=(Math.abs(car.v)+Math.abs(car.lateral)+.1)/120+.001&&native.footprint(net,p));
 for(let w=0;w<4;w++){assert(net.hit(...native.worldPoint(p,w<2?1.12:-1.28,(w%2?1:-1)*(w<2?1.355:1.35)/2)));leastLoad=Math.min(leastLoad,car.wheels[w].load)}
 maxStep=Math.max(maxStep,step);maxV=Math.max(maxV,car.v);
 if(c.arm===to&&dist([p.x,0,p.z],goal)<1.7)break;
 }
 assert(steps<120*85);assert.deepEqual(seen,[from,'junction28',to]);assert(car.fuelLitres<fuelStart);return {from,to,seen,ticks:steps+1,metres:p.travel,maxStepM:maxStep,maxMps:maxV,leastLoadN:leastLoad,ordinaryPedalsAndRack:true,hits:car.hits,geometricWheelContacts:4*(steps+1),fuelBurnLitres:fuelStart-car.fuelLitres,guide};
}
const ids=['lake','r28north','r28east'],results=[];
for(const a of ids)for(const b of ids){if(a===b||process.env.FROM&&process.env.FROM!==a||process.env.TO&&process.env.TO!==b)continue;
 results.push(run(a,b,process.env.GUIDE?JSON.parse(process.env.GUIDE):{}))}
console.log(JSON.stringify({nativeEntry:entry,nativeEntrySHA256:createHash('sha256').update(raw(entry)).digest('hex'),method:'Actual 120Hz compiled car; no pose resets, route snapping, new driving mechanics or graphics claims.',results},null,2));
