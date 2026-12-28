// Original metric cross-drain asset, using native road/ground coordinates.
// Two authored outlets beneath existing storm grates in the fictional course.
// No surveyed culvert, terrain excavation, road collision or fluid solver claim.
export const DRAIN_SITES=Object.freeze([364,860]);
export const PIPE=Object.freeze({inX:4.87,inner:.22,outer:.275,segments:24});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const finite=(...values)=>values.every(Number.isFinite);
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));

export function drainagePlan(station, point, ground) {
  const input=point(station,PIPE.inX);
  const inY=input.y-.55; // top beneath the existing precast ditch invert -0.239 m
  if(!finite(input.x,input.y,input.z)) return null;
  const samples=(x,hw)=>Math.max(...[-hw,0,hw].map(ds=>ground(station+ds,x)));
  let best=null;
  for(let outX=-10.25;outX>=-13.25;outX-=.25){
    const faceGround=samples(outX,.26),outY=faceGround+.045+PIPE.inner;
    const end=point(station,outX),run=dist(input,end),grade=(inY-outY)/run;
    if(!finite(faceGround,outY,grade)||grade<.012||grade>.09)continue;
    const center=x=>mix(inY,outY,(PIPE.inX-x)/(PIPE.inX-outX));
    let cover=Infinity;
    for(let x=-4.1;x<=4.1;x+=.4){
      cover=Math.min(cover,point(station,x).y-center(x)-PIPE.outer);
    }
    if(cover<.11)continue;
    // Chute follows actual native triangles, not an arbitrary horizontal deck.
    const start=outY-PIPE.inner-.012, rows=[];
    for(let i=0;i<=6;i++){
      const x=outX-.025-i*.4,hw=mix(.30,.49,i/6);
      const y=i===0?start:samples(x,hw)+.045;
      const maxGround=samples(x,hw);
      const minGround=Math.min(...[-hw,0,hw].map(ds=>ground(station+ds,x)));
      if(!finite(y,maxGround,minGround)||y<maxGround+.003||y-minGround>.32||
         i>0&&(rows[i-1].y-y<.018||rows[i-1].y-y>.36)){rows.length=0;break;}
      rows.push({x,y,hw,maxGround,minGround});
    }
    if(rows.length!==7)continue;
    const drop=rows[0].y-rows.at(-1).y;
    if(drop<.18||drop>2.0)continue;
    const score=Math.abs(grade-.037)+.02*Math.abs(drop-.8)+.006*Math.abs(outX+11);
    if(!best||score<best.score)best={station,inY,outY,outX,run,grade,cover,rows,drop,score};
  }
  return best;
}

function mesh(){
  const positions=[],uvs=[],indices=[];
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  return {positions,uvs,indices,face(points,uv=null){
    const base=positions.length/3;
    const w=distance(points[0],points[1]),h=distance(points[0],points.at(-1));
    const fallback=[[0,0],[w,0],[w,h],[0,h]];
    for(let i=0;i<points.length;i++){positions.push(...points[i]);uvs.push(...(uv?.[i]||fallback[i]||[0,0]));}
    for(let i=1;i<points.length-1;i++)indices.push(base,base+i,base+i+1);
  }};
}
export function drainageGeometry(plan, point) {
  const concrete=mesh(),inside=mesh(),water=mesh();
  const s=plan.station, inX=PIPE.inX,outX=plan.outX,R=PIPE.inner,O=PIPE.outer,N=PIPE.segments;
  const xyz=(ds,x,y)=>{const p=point(s+ds,x);return [p.x,y,p.z];};
  const cy=x=>mix(plan.inY,plan.outY,(inX-x)/(inX-outX));
  const theta=k=>2*Math.PI*k/N;
  const ring=(x,r,k)=>xyz(r*Math.cos(theta(k)),x,cy(x)+r*Math.sin(theta(k)));
  // Full cylindrical pipe; buried under the unchanged carriageway. Inner wall
  // and visible mouth are true hollow geometry, not a painted black circle.
  const sections=Math.ceil((inX-outX)/2);
  for(let j=0;j<sections;j++){
    const a=mix(inX,outX,j/sections),b=mix(inX,outX,(j+1)/sections);
    for(let k=0;k<N;k++){
      concrete.face([ring(a,O,k),ring(a,O,k+1),ring(b,O,k+1),ring(b,O,k)]);
      inside.face([ring(a,R,k+1),ring(a,R,k),ring(b,R,k),ring(b,R,k+1)]);
    }
  }
  // Square-to-circle annular headwall. Open aperture, outer slab thickness
  // .22 m, toe extends into native earth, bonded to the pipe sleeve.
  const halfW=.565,halfH=.41,back=outX+.22,front=outX;
  const wallOuter=(x,k)=>{
    const t=theta(k),c=Math.cos(t),d=Math.sin(t);
    const r=Math.min(halfW/Math.max(Math.abs(c),1e-9),halfH/Math.max(Math.abs(d),1e-9));
    return xyz(r*c,x,plan.outY+r*d);
  };
  const wallInner=(x,k)=>xyz(R*Math.cos(theta(k)),x,plan.outY+R*Math.sin(theta(k)));
  for(let k=0;k<N;k++){
    concrete.face([wallOuter(front,k),wallOuter(front,k+1),wallInner(front,k+1),wallInner(front,k)]);
    concrete.face([wallOuter(back,k+1),wallOuter(back,k),wallInner(back,k),wallInner(back,k+1)]);
    concrete.face([wallOuter(back,k),wallOuter(back,k+1),wallOuter(front,k+1),wallOuter(front,k)]);
    inside.face([ring(front,O,k),ring(front,R,k),ring(front,R,k+1),ring(front,O,k+1)]);
  }
  // Cast open chute with an actual .08 m floor and two low .10 m cheeks.
  const row=(r,side,dy=0,extra=0)=>xyz(side*(r.hw+extra),r.x,r.y+dy);
  for(let i=0;i<plan.rows.length-1;i++){
    const a=plan.rows[i],b=plan.rows[i+1];
    concrete.face([row(a,-1),row(a,1),row(b,1),row(b,-1)]);
    for(const side of [-1,1]){
      concrete.face([row(a,side,0),row(b,side,0),row(b,side,.10),row(a,side,.10)]);
      concrete.face([row(a,side,.10),row(b,side,.10),row(b,side,.10,.07),row(a,side,.10,.07)]);
      concrete.face([row(a,side,.10,.07),row(b,side,.10,.07),row(b,side,-.08,.07),row(a,side,-.08,.07)]);
    }
    const wet=(r,side)=>xyz(side*clamp(r.hw*.47,.10,.24),r.x,r.y+.006);
    water.face([wet(a,-1),wet(a,1),wet(b,1),wet(b,-1)]);
  }
  for(const r of [plan.rows[0],plan.rows.at(-1)]){
    concrete.face([row(r,-1),row(r,-1,-.08),row(r,1,-.08),row(r,1)]);
    for(const side of [-1,1])
      concrete.face([row(r,side,.10),row(r,side,.10,.07),row(r,side,-.08,.07),row(r,side,-.08)]);
  }
  return {concrete,inside,water};
}

export function drainCell(cell, point, ground, enabled) {
  if(!enabled)return [];
  const out=[];
  for(const s of DRAIN_SITES){
    if(Math.floor(s/64)!==cell) continue;
    const plan=drainagePlan(s,point,ground);
    if(plan)out.push({plan,geometry:drainageGeometry(plan,point)});
  }
  return out;
}
