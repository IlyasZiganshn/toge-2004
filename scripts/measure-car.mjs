// Reproducible game-simulation measurements only, not browser frame-rate measurements.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {Vehicle}=await import(pathToFileURL(resolve(process.argv[2]||'src/vehicle.ts')).href);
const tick=(c,n,drive,wet=1)=>{
 for(let i=0;i<Math.round(n*120);i++)c.step(1/120,drive.g||0,drive.b||0,drive.r||0,!!drive.h,wet,0,0);
};
const obs=c=>({hits:c.hits,rail:c.rail,m:+c.s.toFixed(3),kmh:+(c.v*3.6).toFixed(2),lateralMS:+c.lateral.toFixed(3),wheel:+c.steer.toFixed(3),gear:c.gear,rollDeg:+(c.roll*180/Math.PI).toFixed(3),pitchDeg:+(c.pitch*180/Math.PI).toFixed(3),slipDeg:+(Math.atan2(c.lateral,Math.max(1,c.v))*180/Math.PI).toFixed(2),contactTravelMm:c.wheels.map(w=>Math.round(w.travel*1000)),rearCable:c.rearLever??null});
const result={};let c=new Vehicle;tick(c,1.67,{g:1});result.wetLaunch167s=obs(c);tick(c,.99,{g:1});result.wetLaunch266s=obs(c);tick(c,.66,{});result.coast=obs(c);tick(c,.46,{b:1});result.footbrake=obs(c);
for(const wet of [0,1]){
 c=new Vehicle;c.v=50/3.6;c.gear=2;c.rpm=3450;c.x=0;let t=0;while(c.v>0.02&&t<5){tick(c,1/120,{b:1},wet);t+=1/120;}
 result[wet?'wet50brake':'dry50brake']={distance:+c.s.toFixed(2),time:+t.toFixed(3)};
}
c=new Vehicle;c.x=0;c.v=12;c.gear=2;c.rpm=3100;tick(c,.28,{r:.54,g:.32});result.turn=obs(c);tick(c,.36,{r:.54,h:1,g:.23});result.lock=obs(c);tick(c,.31,{r:-.66,g:.18});result.counter=obs(c);tick(c,.41,{});result.recovery=obs(c);
c=new Vehicle;c.x=-2.7;c.v=12;c.gear=2;c.rpm=3100;let maximum=0;
for(let i=0;i<192;i++){const t=i/120,k=t<.28?[.32,.54,false]:t<.53?[.23,.54,true]:t<1.05?[.18,-.68,false]:[.15,0,false];c.step(1/120,k[0],0,k[1],k[2],1,0,0);maximum=Math.max(maximum,Math.abs(Math.atan2(c.lateral,c.v))*180/Math.PI);}
result.clearLaneCatch={peakSideslip:maximum,...obs(c)};console.log(JSON.stringify(result,null,2));
