import {paneUV,swept,type Sweep} from "./pane-contact";
export type Bead={x:number;y:number;r:number;v:number;tail:number;skew:number};
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export class BeadField{
 items:Bead[]=[];private seed=196709;private spawnAcc=0;private fresh=true;private bins=new Int32Array(200*80);private sim=0;
 rnd(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 private spawn(){const r=.0022+this.rnd()**2.2*.0068;this.items.push({x:this.rnd(),y:this.rnd(),r,v:0,tail:0,skew:this.rnd()-.5})}
 update(dt:number,water:number,speed:number,steer:number,strokes:Sweep[],roof:boolean){
  dt=clamp(dt,0,.11);const wet=roof?0:water;if(this.fresh&&wet>.05){this.fresh=false;for(let i=0;i<Math.round(520*wet);i++)this.spawn()}
  if(!this.items.length&&wet<=.005){this.fresh=true;return}this.sim+=dt;
  this.spawnAcc+=dt*wet*(68+Math.min(140,Math.abs(speed))*1.35);
  for(;this.spawnAcc>=1;this.spawnAcc--){if(this.items.length<1400)this.spawn()}
  const qs=strokes.map(s=>({from:{inner:paneUV(s.from.inner.x,s.from.inner.y),outer:paneUV(s.from.outer.x,s.from.outer.y)},to:{inner:paneUV(s.to.inner.x,s.to.inner.y),outer:paneUV(s.to.outer.x,s.to.outer.y)}}));
  const bins=this.bins;bins.fill(-1);let n=0;
  for(let i=0;i<this.items.length;i++){const b=this.items[i];b.r-=dt*(wet>.05?.000018:.00058);if(b.r<.00075)continue;
   const wind=Math.min(1.30,Math.abs(speed)/95),grav=Math.max(0,b.r-.0036)*18;
   b.v+=(grav*(1-wind*1.48)-b.v)*Math.min(1,dt*3.2);b.y-=b.v*dt/.72;b.x+=dt*(Math.abs(b.v)*(.08*b.skew-.17*steer)+wind*.003*(b.x-.5));b.tail=clamp(b.tail+dt*(Math.abs(b.v)*7.5-b.tail*3.2),0,.048);
   if(b.y<0||b.y>1||b.x<0||b.x>1||qs.some(s=>swept(s,b)))continue;
   const key=Math.min(199,Math.floor(b.x*200))+200*Math.min(79,Math.floor(b.y*80));const j=bins[key];
   if(j>=0){const a=this.items[j];if(Math.hypot((a.x-b.x)*2.02,(a.y-b.y)*.72)<(a.r+b.r)*.78){a.r=Math.min(.0115,Math.sqrt(a.r*a.r+b.r*b.r));continue}}
   this.items[n]=b;bins[key]=n;n++;
  }this.items.length=n;
 }
}
