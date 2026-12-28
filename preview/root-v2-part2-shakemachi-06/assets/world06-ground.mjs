// Preserve both inherited World 03 and World 04 lattice boundaries exactly.
// World 03 terrain was a 25 m source rectangle rendered on its own <6 m
// interpolated grid. Enlarging and redividing that rectangle moves every old
// triangle, the water mesh and the frontage foundation. Subdivide the enlarged
// source extent at all four old borders instead. Adjacent tiles have exactly
// the same transversal stations and the same surface function at every seam.
const OLD=Object.freeze({x0:-600,n0:-1175,x1:350,n1:700,step:25});
const cut=(lo,a,b,hi)=>[...new Set([lo,a,b,hi])].sort((x,y)=>x-y);
export function buildExtensionGround(net,source,bridge,buildGround,terrainSample){
 const {x0,n0,cols,rows,step,heights}=source,x1=x0+(cols-1)*step,n1=n0+(rows-1)*step;
 if(step!==OLD.step||!Number.isInteger((x0-OLD.x0)/step)||!Number.isInteger((n0-OLD.n0)/step)||
    x0>OLD.x0||x1<OLD.x1||n0>OLD.n0||n1<OLD.n1||heights.length!==cols*rows)throw Error('Incompatible original terrain lattice');
 const crop=(xa,na,xb,nb)=>{
  const i=(xa-x0)/step,j=(na-n0)/step,w=(xb-xa)/step+1,h=(nb-na)/step+1,hh=[];
  for(let k=j;k<j+h;k++)hh.push(...heights.slice(k*cols+i,k*cols+i+w));
  return {x0:xa,n0:na,cols:w,rows:h,step,heights:hh};
 };
 const split=(v,mid)=>[...new Set([...v,mid])].sort((a,b)=>a-b);
 if(x1<1600||n1<2075)throw Error('Missing World 04 extent');
 if(x0> -600||n0> -1175||x1<2600||n1<3450)throw Error("World05 extent missing");
 const xs=split(split(cut(x0,OLD.x0,OLD.x1,x1),1600),2600),ns=split(split(cut(n0,OLD.n0,OLD.n1,n1),2075),3450),tiles=[];
 const w05=crop(-600,-1175,2600,3450);
 const prev=crop(-600,-1175,1600,2075);
 const legacy=crop(OLD.x0,OLD.n0,OLD.x1,OLD.n1);
 const sourceAt=(x,z)=>terrainSample(x>=OLD.x0&&x<=OLD.x1&&-z>=OLD.n0&&-z<=OLD.n1?legacy:x>=-600&&x<=1600&&-z>=-1175&&-z<=2075?prev:x>=-600&&x<=2600&&-z>=-1175&&-z<=3450?w05:source,x,z);
 let core;
 for(let i=1;i<xs.length;i++)for(let j=1;j<ns.length;j++){
  const xa=xs[i-1],xb=xs[i],na=ns[j-1],nb=ns[j],isCore=xa===OLD.x0&&na===OLD.n0&&xb===OLD.x1&&nb===OLD.n1;
  const data=isCore?legacy:crop(xa,na,xb,nb);data.sourceAt=sourceAt;
  let ground=buildGround(net,data);if(isCore)ground=bridge.reshapeGround(ground,data);
  const tile={id:isCore?'legacy':(i-1)+':'+(j-1),x0:xa,x1:xb,n0:na,n1:nb,ground};
  if(isCore)core=tile;tiles.push(tile);
 }
 if(!core)throw Error('Missing bridge terrain tile');
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const at=(x,z)=>{const X=clamp(x,x0,x1),N=clamp(-z,n0,n1),t=tiles.find(t=>X>=t.x0&&X<=t.x1&&N>=t.n0&&N<=t.n1);return t.ground.at(X,-N)};
 return {tiles,at,bridgeGround:core.ground};
}
