// Lake approach: two-era MOE supported forest pockets, exact native crown
// and terrain response. Existing CC0 ForestLeaves03/BrownMudLeaves01 and
// native mineral textures are reused, not republished. No geometry or route,
// water, drainage, plant, light, driving or save modifications.
import {forestMaterial} from './forest-surface-68d24b6f6355510c.mjs';
import {pavementEdges} from './verge-wear-e21026d414a974f8.mjs';
import {LAKE_SUPPORT} from './lake-support-3bfd6bbce3933314.mjs';
const DS='Shakemachi survey DSM / road-adjusted cut and fill';
const COR='Shakemachi Route 33 / modelled metric earth shoulders';
// Tenth live's exact legacy shrine parking owner sector is reserved. Every
// original DSM face is at most 6m from its 512m centroid rectangle. The
// conservative 8.5m collar includes the 1.25m bilinear texture footprint.
const PARKING_SECTOR=DS+' / render sector 0,-1';
const parkingFade=(x,z)=>sm(0,11,Math.hypot(Math.max(0,-8.5-x),Math.max(0,-520.5-z)));

const BANKS=new Set(['Lake road / weathered fill above dry hollow (modelled)','Lake approach / lower S-bend earth terrace (modelled)']);
const PRIOR='haruna-local-forest-material-v1';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const sm=(a,b,v)=>{let t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const key=(a,b)=>a+','+b;
function indexLines(lines,pad,cell,extent){
 const map=new Map();
 for(const e of lines){
  const xa=Math.max(extent[0],Math.min(e.x,e.x+e.dx)-pad),xb=Math.min(extent[2],Math.max(e.x,e.x+e.dx)+pad);
  const za=Math.max(extent[1],Math.min(e.z,e.z+e.dz)-pad),zb=Math.min(extent[3],Math.max(e.z,e.z+e.dz)+pad);
  if(xa>xb||za>zb)continue;
  for(let x=Math.floor(xa/cell);x<=Math.floor(xb/cell);x++)for(let z=Math.floor(za/cell);z<=Math.floor(zb/cell);z++){const k=key(x,z);let b=map.get(k);if(!b)map.set(k,b=[]);b.push(e)}
 }return map;
}
function nearest(map,cell,x,z){
 let d=Infinity,s=-1;for(const e of map.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[]){
  let dx=x-e.x,dz=z-e.z,t=clamp((dx*e.dx+dz*e.dz)/e.len2),p=dx-t*e.dx,q=dz-t*e.dz,n=p*p+q*q;
  if(n<d){d=n;s=e.s+t*e.span}
 }return {distance:Math.sqrt(d),s};
}
export function decodeLakeSupport(spec=LAKE_SUPPORT){
 const {width:w,height:h,runs}=spec;if(!Number.isInteger(w*h)||w*h>600000||runs.length%3||spec.step!==1.25)throw Error('Lake habitat field dimensions changed');
 const out=new Uint8Array(w*h);let last=0;
 for(let i=0;i<runs.length;i+=3){const [start,count,value]=runs.slice(i,i+3);if(!Number.isInteger(start)||!Number.isInteger(count)||!Number.isInteger(value)||start<last||count<1||start+count>out.length||value<4||value>62||value%4>2)throw Error('Lake habitat run invalid');out.fill(value,start,start+count);last=start+count}
 return out;
}
export function bakeLakeField(net,layout,at,blocked=()=>false,spec=LAKE_SUPPORT){
 const {x0,z0,width:w,height:h,step,windows}=spec,support=decodeLakeSupport(spec),a=net.byId.lake;
 if(!a||a.length<1001||!Array.isArray(layout)||typeof at!=='function')throw Error('Lake substrate native route layout unavailable');
 const len=w*h,extent=[x0,z0,x0+w*step,z0+h*step],lines=[];
 for(let i=1;i<a.p.length;i++){
  if(a.d[i]<230||a.d[i-1]>1080)continue;
  const p=a.p[i-1],q=a.p[i],dx=q[0]-p[0],dz=q[2]-p[2],len2=dx*dx+dz*dz;
  lines.push({x:p[0],z:p[2],dx,dz,len2,s:a.d[i-1],span:a.d[i]-a.d[i-1]});
 }
 const roads=indexLines(lines,74,16,extent),edges=indexLines(pavementEdges(net).map(e=>({x:e.X,z:e.Z,dx:e.dx,dz:e.dz,len2:e.len,s:0,span:0})),12,12,extent);
 const crown=new Float32Array(len),broad=new Float32Array(len),height=new Float32Array(len),data=new Uint8ClampedArray(len*4);let trees=0;
 for(const p of layout){
  if(!p||p.kind>=3||!(p.r>0)||!Number.isFinite(p.x+p.z+p.h))continue;
  const r=Math.min(13,Math.max(3.5,p.r*2.35+1.6));if(p.x+r<x0||p.x-r>extent[2]||p.z+r<z0||p.z-r>extent[3])continue;trees++;
  const i0=clamp(Math.floor((p.x-r-x0)/step),0,w-1),i1=clamp(Math.ceil((p.x+r-x0)/step),0,w-1),j0=clamp(Math.floor((p.z-r-z0)/step),0,h-1),j1=clamp(Math.ceil((p.z+r-z0)/step),0,h-1);
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const d=Math.hypot(x0+(i+.5)*step-p.x,z0+(j+.5)*step-p.z),q=1-sm(Math.max(.9,p.r*.73),r,d);if(q<=0)continue;
   const k=j*w+i;crown[k]+=q;if(p.kind===2)broad[k]+=q;
  }
 }
 height.fill(NaN);
 const H=(i,j)=>{i=clamp(i,0,w-1);j=clamp(j,0,h-1);const k=j*w+i;if(Number.isNaN(height[k])){const y=at(x0+(i+.5)*step,z0+(j+.5)*step);if(!Number.isFinite(y))throw Error('Native lake surface has nonfinite ground');height[k]=y}return height[k]};
 // Average actual piecewise-linear DSM height before deriving larger-scale
 // hollows. Avoid imprinting a coarse terrain-lattice grid onto soil albedo.
 const blur=(i,j,r=2)=>(H(i,j)*4+H(i-r,j)+H(i+r,j)+H(i,j-r)+H(i,j+r))/8;
 const counts=windows.map(([s0,s1])=>({s0,s1,cells:0,under:0,open:0,steep:0,weightedM2:0}));
 let active=0,canopyCells=0,open=0,minClear=Infinity,excluded=0,parkingExcluded=0,extentActive=[Infinity,Infinity,-Infinity,-Infinity];
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=j*w+i,b=k*4,sup=support[k],x=x0+(i+.5)*step,z=z0+(j+.5)*step;
  data[b+3]=255;if(!sup)continue;const parking=parkingFade(x,z);if(!parking){parkingExcluded++;continue}
  const axis=nearest(roads,16,x,z),d=axis.distance,s=axis.s,e=nearest(edges,12,x,z).distance;
  const window=counts.find(q=>s>q.s0&&s<q.s1);if(!window||d<=a.half+6.05||e<=6.05||net.hit(x,z))continue;
  if(blocked(x,z,5.0)){excluded++;continue}
  // A five metre no-paint collar around river/bridge/shore/drain/model
  // exclusions, with eased distance on its outer rings.
  const protectedFade=blocked(x,z,7.5)?.28:blocked(x,z,10.)?.68:1;
  const forestConfidence=Math.floor(sup/4)/15;
  const cover=1-Math.exp(-crown[k]),actualBroad=crown[k]>.001?broad[k]/crown[k]:(sup%4)/2,habBroad=(sup%4)/2;
  const y=blur(i,j),D=7,far=(blur(i-D,j)+blur(i+D,j)+blur(i,j-D)+blur(i,j+D)+blur(i-D,j-D)+blur(i+D,j-D)+blur(i-D,j+D)+blur(i+D,j+D))/8;
  const sx=(blur(i+3,j)-blur(i-3,j))/(6*step),sz=(blur(i,j+3)-blur(i,j-3))/(6*step),steep=Math.hypot(sx,sz);
  const moisture=clamp(.19+.23*cover+.36*sm(-.2,.82,far-y)-.13*sm(.3,1.25,steep));
  // Actual forest support alone does not blanket-colour open flats; organic
  // patches require projected crowns, mineral faces require real slope.
  const localEvidence=Math.max(sm(.10,.51,cover),.84*sm(.26,.71,steep));
  const strength=forestConfidence*localEvidence*protectedFade*parking*sm(6.05,9.0,e)*
   sm(window.s0,window.s0+22,s)*(1-sm(window.s1-24,window.s1,s))*(1-sm(42,64,d));
  const level=Math.round(strength*255);if(!level)continue;
  data[b]=level;data[b+1]=Math.round(cover*255);data[b+2]=Math.round(moisture*255);
  // Additional field alpha is a bounded leaf-litter analog factor. Actual
  // conifer/broadleaf crowns dominate the two-era broad vegetation type.
  // Alpha stays above .35 so Canvas's reversible premultiplication cannot
  // erase the mask. RGB zero is exact on every excluded surface.
  data[b+3]=Math.round(255*(.38+.62*clamp(.72*actualBroad+.28*habBroad)));
  active++;window.cells++;window.weightedM2+=strength*step*step;
  if(cover>.55){canopyCells++;window.under++}if(cover<.15){open++;window.open++}if(steep>.58)window.steep++;
  minClear=Math.min(minClear,Math.min(e,d-a.half));extentActive=[Math.min(extentActive[0],x),Math.min(extentActive[1],z),Math.max(extentActive[2],x),Math.max(extentActive[3],z)];
 }
 if(!trees||!active||!canopyCells||counts.some(c=>!c.cells))throw Error('Local lake habitat pockets unavailable');
 return {width:w,height:h,bounds:[x0,z0,w*step,h*step],data,stats:{stepM:step,trees,activeCells:active,underCanopyCells:canopyCells,openSteepCells:open,nativeExclusions:excluded,reservedParkingMaskCells:parkingExcluded,minPavementClearanceM:minClear,activeExtent:extentActive,windows:counts}};
}
function texFor(source,field){
 const c=document.createElement('canvas');c.width=field.width;c.height=field.height;c.getContext('2d',{alpha:true}).putImageData(new ImageData(field.data,field.width,field.height),0,0);
 const t=new source.constructor(c);t.colorSpace='';t.flipY=false;t.premultiplyAlpha=false;t.wrapS=t.wrapT=1001;t.magFilter=t.minFilter=1006;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
export function lakeMaterial(stock,field,tex,bank=false){
 // Reuse the already accepted triplanar implementation and four verified map
 // bindings. This is one shader on these lake-only sectors, not two stacked
 // copies of all samplers and duplicated colour/normal response.
 const m=forestMaterial(stock,field,tex),previous=m.onBeforeCompile,cache=m.customProgramCacheKey();
 m.name='Haruna / supported lake forest litter and weathered mineral';
 m.onBeforeCompile=function(sh,r){
  previous.call(this,sh,r);
  const once=(a,b)=>{if(sh.fragmentShader.split(a).length!==2)throw Error('Expected immutable native forest material marker: '+a);sh.fragmentShader=sh.fragmentShader.replace(a,b)};
  // Existing verifier used vec3. Fourth channel differentiates the leaf analog
  // amount under actual conifer/broadleaf crowns; no extra sampler needed.
  once('vec3 fwFieldAt(vec2 p){\n vec2 uv=(p-fwBounds.xy)/fwBounds.zw;\n if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec3(0.);\n return texture2D(fwField,uv).rgb;\n}', 'vec4 fwFieldAt(vec2 p){\n vec2 uv=(p-fwBounds.xy)/fwBounds.zw;\n if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec4(0.,0.,0.,1.);\n return texture2D(fwField,uv);\n}');
  const q='vec2 fw_world=vFwWorld.xz;vec3 fw_field=fwFieldAt(fw_world);fwBlend=fw_field.x;';
  const fade=bank?`
    // Original published lake-bank shape and context remain intact. No
    // added effect on the shoulder crest, buried toe or native rill streak.
    float lkS=bendGrade.x,lkD=bendGrade.y,lkRise=bendGrade.z;
    float lkRill=smoothstep(.59,1.22,sin(.53*lkS+.14*lkD+.9*sin(.105*lkS))+.55*sin(.22*lkS-.23*lkD));
    fwBlend*=.84*smoothstep(2.2,4.9,lkD)*smoothstep(.08,.38,lkRise)*(1.-.70*lkRill);`:'';
  once(q,'vec2 fw_world=vFwWorld.xz;vec4 fw_field=fwFieldAt(fw_world);fwBlend=fw_field.x;'+fade);
  once('return r*u/3.6;','return r*u/4.6;');
  once('float fw_leaf=fw_carpet*(1.-.86*fw_exposed)*mix(.52,.88,fw_mottle);','float fw_leaf=fw_carpet*(1.-.86*fw_exposed)*mix(.52,.88,fw_mottle)*fw_field.a;');
  once('float fw_mud=(.10+.46*fw_pocket+.10*fw_crown)*(1.-.63*fw_exposed)*(1.-fw_leaf);','float fw_mud=(.10+.46*fw_pocket+.10*fw_crown+.22*(1.-fw_field.a)*fw_carpet)*(1.-.63*fw_exposed)*(1.-fw_leaf);');
  // Exposed steep mineral surfaces now use a second rotated/phase-shifted
  // scale of the SAME real permitted scan. Visible decimetre aggregate
  // shelves and fine grains, not giant vertically stretched horizontal UVs.
  const marker='fwRock=fwLayer(fw_warped,fwDx,fwDy,fwAxes,0);';
  once(marker,marker+`
   float lkCoarse=fw_steep*(.18+.33*smoothstep(.24,.72,fw_mottle))*(1.-.58*fw_crown);
   if(lkCoarse>.015){
    FWLayer lkStone=fwLayer(fw_warped*.64+vec3(17.34,-4.17,9.61),fwDx*.64,fwDy*.64,fwAxes,0);
    fwRock.bc=mix(fwRock.bc,lkStone.bc,lkCoarse);
    // The source normal encodings share orthonormal axes and the same
    // orientations; local scale changes only the physical chart frequency.
    fwRock.nx=mix(fwRock.nx,lkStone.nx,lkCoarse);fwRock.ny=mix(fwRock.ny,lkStone.ny,lkCoarse);fwRock.nz=mix(fwRock.nz,lkStone.nz,lkCoarse);
    fwRock.r2=mix(fwRock.r2,lkStone.r2,lkCoarse);fwRock.ao=mix(fwRock.ao,lkStone.ao,lkCoarse);
   }`);
 };
 m.customProgramCacheKey=()=>cache+'|haruna-lake-moe-forest-pockets-v1-'+(bank?'bank':'dsm');m.needsUpdate=true;return m;
}
function rect(g){let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;const p=g.attributes.position,ix=g.index.array;
 for(let k=0;k<ix.length;k++){const i=ix[k],x=p.getX(i),z=p.getZ(i);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)}
 return [minX,minZ,maxX,maxZ];
}
// The immutable inbound shader's positive blend requires station in (72,376),
// lateral distance within 70m and beyond the road collar. This conservative
// geometry-only necessary-condition proof checks the exact .75m prior field
// grid's candidate texels through the sector's max Z + interpolation margin.
// It saves re-running the expensive prior complete terrain/canopy bake and
// deliberately omits other exclusions which can only make the old mask zero.
export function priorZeroThrough(net,report,maxZ){
 const b=report?.bounds;if(!report?.enabled||report.stepM!==.75||report.stations?.[0]!==72||report.stations?.[1]!==376||!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite))return false;
 if(maxZ<b[1]-.75)return true;
 const [x0,z0,W,H]=b,a=net.byId.inbound,w=Math.round(W/.75),h=Math.round(H/.75),lines=[];
 if(!a||!w||!h||w*h>350000)return false;
 for(let i=1;i<a.p.length;i++){
  if(a.d[i]<2||a.d[i-1]>446)continue;const p=a.p[i-1],q=a.p[i],dx=q[0]-p[0],dz=q[2]-p[2];
  lines.push({x:p[0],z:p[2],dx,dz,len2:dx*dx+dz*dz,s:a.d[i-1],span:a.d[i]-a.d[i-1]});
 }
 const m=indexLines(lines,77,16,[x0,z0,x0+W,z0+H]);
 for(let j=0;j<h&&z0+(j+.5)*.75<=maxZ+.75;j++)for(let i=0;i<w;i++){
  const p=nearest(m,16,x0+(i+.5)*.75,z0+(j+.5)*.75);
  if(p.s>72&&p.s<376&&p.distance>a.half+5.25&&p.distance<70)return false;
 }
 return true;
}
function named(n){return n!==PARKING_SECTOR&&(BANKS.has(n)||n===COR||n.startsWith(COR+' / render sector ')||n===DS||n.startsWith(DS+' ')&&!n.includes('visible sectors'))}
function hitRect(r,f){
 const [x,z]=f.bounds,[w,h]=[f.width,f.height],step=f.bounds[2]/w;
 if(r[2]<x||r[0]>x+w*step||r[3]<z||r[1]>z+h*step)return false;
 const xa=clamp(Math.floor((r[0]-x)/step)-1,0,w-1),xb=clamp(Math.ceil((r[2]-x)/step)+1,0,w-1),za=clamp(Math.floor((r[1]-z)/step)-1,0,h-1),zb=clamp(Math.ceil((r[3]-z)/step)+1,0,h-1);
 for(let j=za;j<=zb;j++)for(let i=xa;i<=xb;i++)if(f.data[(j*w+i)*4])return true;
 return false;
}
export function installLakeSurface(T,scene,net,ground,ecology,gsiHabitat,data,forestSurface,blocked=()=>false){
 if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1'&&new URLSearchParams(location.search).get('lakeSurface')==='off')return {enabled:false,reason:'QA original lake substrate'};
 if(!gsiHabitat?.stats?.enabled||!data?.textures||!['leafBC','leafPack','mudBC','mudPack'].every(k=>data.textures[k]?.image?.width>0))return {enabled:false,reason:'Verified native substrate scans unavailable'};
 const staged=[],clones=new Map();let texture;
 try{
  const f=bakeLakeField(net,ecology.shadowLayout||ecology.layout,ground.at,blocked),candidates=[],bound=f.stats.activeExtent;
  let priorVerifiedThrough=-Infinity,priorSkipped=0,priorRecovered=0,parkingOwnerSkipped=0;
  scene.traverse(o=>{
   if(o.isMesh&&o.name===PARKING_SECTOR){if(o.visible)parkingOwnerSkipped++;return}
   if(!o.isMesh||!o.visible||!named(o.name)||Array.isArray(o.material)||o.material?.userData?.gsiHabitat)return;
   const b=o.geometry.boundingSphere;if(!b||b.center.x+b.radius<bound[0]-2||b.center.x-b.radius>bound[2]+2||b.center.z+b.radius<bound[1]-2||b.center.z-b.radius>bound[3]+2)return;
   const r=rect(o.geometry);if(!hitRect(r,f))return;
   let stock=o.material;
   if(stock.customProgramCacheKey().includes(PRIOR)){
    // Never replace the prior shader on any sector where its mask could have
    // contributed. The protected parking owner and residual are never selected.
    if(r[3]>priorVerifiedThrough){if(!priorZeroThrough(net,forestSurface,r[3])){priorSkipped++;return}priorVerifiedThrough=r[3]}
    const src=scene.getObjectByName(o.name.split(' / render sector ')[0]);if(!src?.isMesh||src===o||src.visible||Array.isArray(src.material)||src.material.customProgramCacheKey().includes(PRIOR)){priorSkipped++;return}
    stock=src.material;priorRecovered++;
   }
   const bank=BANKS.has(o.name);if(bank&&!o.geometry.attributes.lakeSlopeContext)return;
   candidates.push({o,stock,bank,r});
  });
  if(!candidates.length)throw Error('No suitable native lake soil render sectors');
  texture=texFor(candidates[0].stock.map,f);const field={texture,bounds:f.bounds};
  for(const q of candidates){
   const k=q.stock.uuid+'|'+q.bank;if(!clones.has(k))clones.set(k,lakeMaterial(q.stock,field,data.textures,q.bank));
   staged.push({o:q.o,old:q.o.material,next:clones.get(k)});
  }
  for(const q of staged)q.o.material=q.next;
  return {enabled:true,...f.stats,bounds:f.bounds,boundMaterials:staged.length,materialVariants:clones.size,priorRecovered,priorSkipped,priorZeroVerifiedThroughZ:Number.isFinite(priorVerifiedThrough)?priorVerifiedThrough:null,parkingOwnerSkipped,source:'Two-era official forest support, current native crowns, re-used measured CC0 scan textures; protected terrain/road untouched'};
 }catch(e){for(const q of staged)q.o.material=q.old;for(const m of clones.values())m.dispose?.();texture?.dispose?.();console.warn('Lake forest substrate retained native material:',e.message);return {enabled:false,reason:e.message}}
}
