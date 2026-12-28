// Static, local, designed grove layer. No drive-time seeding.
import {makeMask} from './layout.mjs';
const key=(a,b)=>a+','+b;
function inside(x,z,p){let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
export function applyApproachStand(layout,args,asset){
 if(!asset)return layout;
 const {net,ground,grid,house,exclude}=args;
 if(asset.schema!==1||asset.source!=='1cf917a9+route33-edge-r2-6854d8f760d193e1'||asset.baseProof?.roadEdgeSHA256!=='6854d8f760d193e1265af211c5d4c78ae6a2a5abdd58b59cc1328652d4921db3'||asset.baseProof?.newLayoutCount!==asset.totalOriginal||asset.totalOriginal!==layout.length||asset.adds?.length>420||asset.replace?.length>1200||!(asset.zones?.length===5))throw Error('Local cedar overlay incompatible with current vegetation');
 const wanted=new Map(asset.replace.map(q=>[q[0],q]));if(wanted.size!==asset.replace.length)throw Error('Duplicate cedar replacement ID');
 const zones=new Map(asset.zones.map(z=>[z.id,z])),occupied=new Map(),size=8;
 function insert(o){if(o.kind>=3)return;const k=key(Math.floor(o.x/size),Math.floor(o.z/size));let a=occupied.get(k);if(!a){a=[];occupied.set(k,a)}a.push(o)}
 function nearby(x,z,d){let out=[];for(let i=Math.floor((x-d)/size);i<=Math.floor((x+d)/size);i++)for(let j=Math.floor((z-d)/size);j<=Math.floor((z+d)/size);j++)for(const p of occupied.get(key(i,j))||[])if(Math.hypot(x-p.x,z-p.z)<=d)out.push(p);return out}
 let installed=0;
 for(const p of layout){
  const q=wanted.get(p.id);
  if(q){
   if(p.kind!==0||p.variant!==q[1]||[p.x,p.y,p.z,p.h,p.r].some((v,i)=>!Number.isFinite(v)||!Number.isFinite(q[2+i])||Math.abs(v-q[2+i])>1e-5))throw Error('Cedar source instance differs from pinned layout');
   p.variant+=3;installed++
  }
  if(p.x>-540&&p.x<200&&p.z>-310&&p.z<1020)insert(p);
 }
 if(installed!==wanted.size)throw Error('Missing pinned local cedar instance');
 const original=layout.length,mask=makeMask(net,grid,house,exclude),addedIds=new Set(),count=new Map();
 for(const p of asset.adds){
  const z=zones.get(p.zone);
  if(!z||addedIds.has(p.id)||!p.id.startsWith('stand:')||p.kind!==0||!Number.isInteger(p.variant)||p.variant<3||p.variant>5||![p.x,p.y,p.z,p.r,p.h,p.rot,p.tone,p.road].every(Number.isFinite)||p.r<=0||p.h<=0||!inside(p.x,p.z,z.poly))throw Error('Invalid authored cedar row');
  const y=ground.at(p.x,p.z),slope=Math.hypot((ground.at(p.x+1,p.z)-ground.at(p.x-1,p.z))*.5,(ground.at(p.x,p.z+1)-ground.at(p.x,p.z-1))*.5);
  if(Math.abs(y-p.y)>.00001||slope>.85||mask.dist(p.x,p.z)<p.r+5.5||mask.blocked(p.x,p.z,p.r))throw Error('Cedar ground / road / site conflict');
  const near=nearby(p.x,p.z,24);
  if(!near.some(t=>t.kind===0&&!String(t.id).startsWith('stand:'))||near.some(t=>Math.hypot(p.x-t.x,p.z-t.z)<Math.max(3.0,.74*(p.r+t.r)+.12)))throw Error('Cedar stand spacing conflict');
  const o={...p};layout.push(o);insert(o);addedIds.add(o.id);count.set(z.id,(count.get(z.id)||0)+1)
  if(count.get(z.id)>z.cap)throw Error('Authored grove cap exceeded')
 }
 if(layout.length!==original+asset.adds.length)throw Error('Cedar installation count differs');
 return layout
}
