// Strict authored local upper-habitat overlay. No drive-time new seed/pose.
import {makeMask} from './layout.mjs';
const key=(i,j)=>i+','+j,forest=new Set(['broadleaf','cedar','pine','larch']);
function inside(x,z,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
function pilotDistance(net){const inbound=net.arms.find(a=>a.id==='inbound'),lake=net.arms.find(a=>a.id==='lake');const seg=[];for(const a of[inbound,lake])for(let i=1;i<a.p.length;i++){let end=a===lake?350:a.length;if(a.d[i-1]>=end)break;seg.push([a.p[i-1],a.d[i]<=end?a.p[i]:a.pt(end)])}
 return (x,z)=>{let min=1e9,roadY=0;for(const [a,b]of seg){let dx=b[0]-a[0],dz=b[2]-a[2],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1))),X=x-a[0]-u*dx,Z=z-a[2]-u*dz,d=X*X+Z*Z;if(d<min){min=d;roadY=a[1]+u*(b[1]-a[1])}}return {dist:Math.sqrt(min),roadY}}
}
export function applyMatureGroves(layout,args,a){
 if(!a)return layout;
 if(a.schema!==1||a.source!=='exact-Shakemachi-R9+R2+Sugi+AcerV2-mature-forest-pilot'||a.baseCount!==114488||layout.length!==a.baseCount||a.baseTreeSHA256!=='389f6c5b528aa6a37de3e0342e60e9eb834662a151c95b63a7b765dce8f35132'||a.treeSHA256!=='fba985214c4e5c1855b7af9f87527150f2c26d42e71d33833f5c183323775675'||a.coneModelRadiusM!==400||a.zones?.length!==4||a.replace?.length!==3192||a.adds?.length!==321||a.sourceSHA256?.historic!=='284f639ff8bf5d6673beaf3ca30e03c34e0319455323c9aa4d9d99c1b93247cc'||a.sourceSHA256?.modern!=='ce89660e3f59609ddef27df67feb2624745ab3cc09fc0489f78578312b4b4281'||a.sourceSHA256?.layout!=='bda02983535d2417ff92a56269a388c63cb24e9a68eab7a08857dc2b00ec469b'||a.sourceSHA256?.stand!=='cc2e477bb04efed879229b1f333ef86deac5566b9c115394cc52f7c76deb1c3e'||a.sourceSHA256?.acer!=='0ceb6ad96dd176d03678d12412cca9da550ff16a8b14cfb4684ee0d7fcc8142c')throw Error('Mature grove overlay incompatible with exact R9 vegetation');
 const {net,ground,grid,house,exclude}=args,mask=makeMask(net,grid,house,exclude),dist=pilotDistance(net),zones=new Map(a.zones.map(z=>[z.id,z])),wanted=new Map(a.replace.map(r=>[r[0],r])),occ=new Map(),addedIds=new Set(),seen=new Map();
 if(wanted.size!==a.replace.length||zones.size!==4)throw Error('Duplicate pinned mature grove rows');
 function insert(p){let k=key(Math.floor(p.x/10),Math.floor(p.z/10)),q=occ.get(k);if(!q){q=[];occ.set(k,q)}q.push(p)}
 function close(p){for(let i=Math.floor((p.x-20)/10);i<=Math.floor((p.x+20)/10);i++)for(let j=Math.floor((p.z-20)/10);j<=Math.floor((p.z+20)/10);j++)for(const q of occ.get(key(i,j))||[])if(Math.hypot(p.x-q.x,p.z-q.z)<Math.max(2.9,.72*(p.r+q.r)))return true;return false}
 let count=0;for(const p of layout){const r=wanted.get(p.id);if(r){if(p.kind!==0||p.variant!==r[1]||p.variant<0||p.variant>5||[p.x,p.y,p.z,p.h,p.r,p.rot,p.tone,p.stage,p.road].some((v,i)=>!Number.isFinite(v)||!Number.isFinite(r[i+2])||Math.abs(v-r[i+2])>1e-6))throw Error('Pinned original conifer differs');
   if(p.variant<3&&dist(p.x,p.z).dist>400.00001||p.variant>=3&&![...zones.values()].some(z=>inside(p.x,p.z,z.poly)))throw Error('Mature conifer model outside bounded pilot');p.variant=6+p.variant%3;count++}
  if(p.kind<3&&p.x>=-650&&p.x<=300&&p.z>=-540&&p.z<=1200)insert(p)
 }
 if(count!==wanted.size)throw Error('Missing pinned mature conifer source');
 for(const p of a.adds){const z=zones.get(p.zone),d=dist(p.x,p.z),g=Math.hypot((ground.at(p.x+1,p.z)-ground.at(p.x-1,p.z))*.5,(ground.at(p.x,p.z+1)-ground.at(p.x,p.z-1))*.5);
  if(!z||addedIds.has(p.id)||!p.id.startsWith('mature:')||![0,2].includes(p.kind)||![6,7,8].includes(p.variant)||p.stage!==2||!forest.has(p.historicClass)||!forest.has(p.modernClass)||![p.x,p.y,p.z,p.r,p.h,p.road,p.rot,p.tone].every(Number.isFinite)||p.r<3||p.r>5.35||p.h<11.8||p.h>22.5||!inside(p.x,p.z,z.poly))throw Error('Invalid authored mature forest stem');
  if(g>z.maxGrade||d.dist<z.minDist||p.y-d.roadY<z.minRelief||Math.abs(ground.at(p.x,p.z)-p.y)>1e-5||Math.abs(mask.dist(p.x,p.z)-p.road)>1e-5||p.road-p.r<6||mask.blocked(p.x,p.z,p.r)||close(p))throw Error('Mature forest root/road/crown/terrain conflict');
  const o={...p};layout.push(o);insert(o);addedIds.add(o.id);seen.set(z.id,(seen.get(z.id)||0)+1);if(seen.get(z.id)>z.cap)throw Error('Mature forest zone cap exceeded')
 }
 if(layout.length!==a.baseCount+a.adds.length)throw Error('Mature forest count mismatch');return layout
}
