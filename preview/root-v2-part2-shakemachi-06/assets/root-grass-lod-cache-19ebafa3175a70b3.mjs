// Exact source grass roots/color/UV. Distant source blades reduced in count
// and longitudinal sampling, never move a plant or modify a nearby clump.
export function simplifyGrass(b){
 const p=b.position,c=b.color,uv=b.uv,n=b.bladeCount;if(p.length!==n*19*3)throw Error('Unknown native grass topology');
 const keep=new Set();for(let i=0;i<n;i+=3)keep.add(i);
 // Preserve silhouette extrema and tallest native blade.
 for(const axis of [0,1,2])for(const sign of [-1,1]){let best=-Infinity,k=0;for(let i=0;i<n;i++)for(let j=0;j<19;j++){const v=sign*p[(i*19+j)*3+axis];if(v>best){best=v;k=i}}keep.add(k)}
 const position=[],color=[],tex=[],indices=[];
 function vertex(i){const k=position.length/3;position.push(...p.slice(i*3,i*3+3));color.push(...c.slice(i*3,i*3+3));tex.push(...uv.slice(i*2,i*2+2));return k}
 for(const i of [...keep].sort((a,b)=>a-b)){
  let prior=null;for(const ring of [0,2,4,5]){const row=[0,1,2].map(j=>vertex(i*19+ring*3+j));if(prior)for(let k=0;k<2;k++)indices.push(prior[k],row[k],prior[k+1],prior[k+1],row[k],row[k+1]);prior=row}
  const tip=vertex(i*19+18);indices.push(prior[0],tip,prior[1],prior[1],tip,prior[2]);
 }
 return {position,color,uv:tex,indices,selected:keep.size,sourceBlades:n};
}
const scenes=new WeakMap(),owners=new WeakMap(),MAX_CAMERA_SLOTS=4;
function makeSlot(high,low,existing=false){
 const cap=high.instanceMatrix.count,C=high.instanceMatrix.constructor;
 const attr=(n,size)=>new C(new Float32Array(n*size),size);
 return {nearM:attr(cap,16),nearC:attr(cap,3),farM:existing?low.instanceMatrix:attr(cap,16),farC:existing?low.instanceColor:attr(cap,3),nearIds:new Int32Array(cap),farIds:new Int32Array(cap),lastNear:new Int32Array(cap),lastFar:new Int32Array(cap),nearCount:-1,farCount:-1,lastNearCount:-1,lastFarCount:-1,m:null,c:null,ma:null,ca:null,mv:-1,cv:-1,lastM:null,lastC:null,lastMA:null,lastCA:null,lastMV:-1,lastCV:-1,n:-1,px:NaN,pz:NaN,world:new Float64Array(16),selection:false,nearReady:false,farReady:false};
}
export function installRootGrassLOD(T,scene,high,data){
 const lowData=simplifyGrass(data),g=new T.Geometry();
 g.setAttribute('position',new T.Attr(lowData.position,3));g.setAttribute('color',new T.Attr(lowData.color,3));g.setAttribute('uv',new T.Attr(lowData.uv,2));g.setIndex(lowData.indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.boundingBox.expandByScalar(.065);g.boundingSphere.radius+=.065;
 const cap=high.instanceMatrix.count,low=new T.Instanced(g,high.material,cap);
 low.name=high.name+' distant native blade LOD';low.count=0;low.visible=false;low.frustumCulled=false;low.castShadow=high.castShadow;low.receiveShadow=high.receiveShadow;low.customDepthMaterial=high.customDepthMaterial;
 low.instanceColor=new high.instanceMatrix.constructor(new Float32Array(cap*3),3);low.layers.mask=high.layers.mask;scene.add(low);
 const b={high,low,lowData,slots:new Map(),fallback:makeSlot(high,low,true),retired:false};
 owners.set(high,b);owners.set(low,b);let list=scenes.get(scene);if(!list)scenes.set(scene,list=[]);list.push(b);return low
}
// Called only by the actual native WebGLObjects disposal hook. Original
// geometry/scene ownership unchanged; all bounded alternate buffers released.
export function releaseRootGrassLODAttributes(mesh,remove){
 const b=owners.get(mesh);if(!b||typeof remove!=='function')return;
 const attrs=new Set();for(const s of [b.fallback,...b.slots.values()])for(const a of [s.nearM,s.nearC,s.farM,s.farC])if(a&&a!==mesh.instanceMatrix&&a!==mesh.instanceColor)attrs.add(a);
 for(const a of attrs)remove(a);b.retired=true;b.slots.clear();owners.delete(b.high);owners.delete(b.low);
 if(b.low!==mesh)b.low.visible=false;
}
function slotFor(b,camera){let s=b.slots.get(camera);if(s)return s;if(b.slots.size>=MAX_CAMERA_SLOTS)return b.fallback;s=makeSlot(b.high,b.low);b.slots.set(camera,s);return s}
function sameWorld(s,w){for(let i=0;i<16;i++)if(!Object.is(s.world[i],w[i]))return false;return true}
function choose(s,m,c,n,pos,world){
 if(s.selection&&s.m===m&&s.c===c&&s.ma===m.array&&s.ca===c.array&&s.mv===m.version&&s.cv===c.version&&s.n===n&&Object.is(s.px,pos.x)&&Object.is(s.pz,pos.z)&&sameWorld(s,world))return false;
 let close=0,far=0;
 for(let i=0;i<n;i++){const off=i*16,x=m.array[off+12],y=m.array[off+13],z=m.array[off+14],wx=world[0]*x+world[4]*y+world[8]*z+world[12],wz=world[2]*x+world[6]*y+world[10]*z+world[14];
  // EXACT original course/world root hash and distance, no changed LOD.
  const hash=Math.imul(Math.round(wx*100),0x9e3779b1)^Math.imul(Math.round(wz*100),0x85ebca6b),radius=42+((hash>>>0)/4294967296-.5)*8,isFar=(wx-pos.x)**2+(wz-pos.z)**2>radius*radius;
  if(isFar)s.farIds[far++]=i;else s.nearIds[close++]=i;
 }
 s.nearCount=close;s.farCount=far;s.m=m;s.c=c;s.ma=m.array;s.ca=c.array;s.mv=m.version;s.cv=c.version;s.n=n;s.px=pos.x;s.pz=pos.z;s.world.set(world);s.selection=true;return true;
}
function equalIDs(a,b,n){for(let i=0;i<n;i++)if(a[i]!==b[i])return false;return true}
function sync(s,near,m,c,stats){
 const n=near?s.nearCount:s.farCount,ids=near?s.nearIds:s.farIds,last=near?s.lastNear:s.lastFar,ready=near?s.nearReady:s.farReady,prior=near?s.lastNearCount:s.lastFarCount,dm=near?s.nearM:s.farM,dc=near?s.nearC:s.farC;
 // Same source typed attribute identity/version and exact same ordered prefix:
 // no copies, no needsUpdate, no GPU upload. Original low/high counts exact.
 if(ready&&s.lastM===m&&s.lastC===c&&s.lastMA===m.array&&s.lastCA===c.array&&s.lastMV===m.version&&s.lastCV===c.version&&prior===n&&equalIDs(ids,last,n)){stats.stablePrefixes++;return}
 let md=false,cd=false,mFirst=n,mLast=-1,cFirst=n,cLast=-1;const typed=m.array instanceof Float32Array&&c.array instanceof Float32Array&&dm.array instanceof Float32Array&&dc.array instanceof Float32Array;
 const bits=a=>typed?new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length):a.array,ma=bits(m),ca=bits(c),mm=bits(dm),cc=bits(dc);
 for(let j=0;j<n;j++){
  const i=ids[j];last[j]=i;let a=false,b=false;
  for(let k=0;k<16;k++){const v=ma[i*16+k];if(!Object.is(mm[j*16+k],v)){a=true;mm[j*16+k]=v}}
  for(let k=0;k<3;k++){const v=ca[i*3+k];if(!Object.is(cc[j*3+k],v)){b=true;cc[j*3+k]=v}}
  if(a){md=true;mFirst=Math.min(mFirst,j);mLast=j}if(b){cd=true;cFirst=Math.min(cFirst,j);cLast=j}
 }
 // Count-only changes with an already identical prefix do not invalidate
 // GPU bytes. Native renderer uploads a new attribute once on first binding.
 const dirty=(a,start,count)=>{let lo=start,hi=start+count;for(const r of a.updateRanges){lo=Math.min(lo,r.start);hi=Math.max(hi,r.start+r.count)}a.clearUpdateRanges();a.addUpdateRange(lo,hi-lo);a.needsUpdate=true;stats.dirtyAttributes++;stats.dirtyBytes+=(hi-lo)*4};
 // Preserve any pending ranges when a previous auxiliary view did not draw
 // the bank (native uploader clears ranges only after actual GPU upload).
 if(md)dirty(dm,mFirst*16,(mLast-mFirst+1)*16);
 if(cd)dirty(dc,cFirst*3,(cLast-cFirst+1)*3);
 if(near){s.nearReady=true;s.lastNearCount=n}else{s.farReady=true;s.lastFarCount=n}
}
export function rootGrassLODScope(scene,camera,draw){
 const list=scenes.get(scene);if(!list?.length)return draw();
 const pos=camera.getWorldPosition(camera.position.clone()),restore=[],stats={near:0,far:0,oldTriangles:0,newTriangles:0,selectionRuns:0,selectionReuses:0,stablePrefixes:0,dirtyAttributes:0,dirtyBytes:0,legacyDirtyBytes:0,cameraSlots:0};
 try{
  for(const b of list){const {high,low}=b,n=high.count,m=high.instanceMatrix,c=high.instanceColor;if(b.retired||!high.visible||!n||!c)continue;
   const s=slotFor(b,camera),world=high.matrixWorld.elements;if(choose(s,m,c,n,pos,world))stats.selectionRuns++;else stats.selectionReuses++;
   const close=s.nearCount,far=s.farCount;stats.cameraSlots=Math.max(stats.cameraSlots,b.slots.size);if(!far)continue;
   sync(s,true,m,c,stats);sync(s,false,m,c,stats);s.lastM=m;s.lastC=c;s.lastMA=m.array;s.lastCA=c.array;s.lastMV=m.version;s.lastCV=c.version;
   restore.push({high,low,m,c,n,visible:high.visible,lowM:low.instanceMatrix,lowC:low.instanceColor,lowN:low.count,lowVisible:low.visible});
   high.instanceMatrix=s.nearM;high.instanceColor=s.nearC;high.count=close;low.instanceMatrix=s.farM;low.instanceColor=s.farC;low.count=far;low.visible=true;
   stats.near+=close;stats.far+=far;stats.oldTriangles+=n*high.geometry.index.count/3;stats.newTriangles+=close*high.geometry.index.count/3+far*low.geometry.index.count/3;stats.legacyDirtyBytes+=n*76;
  }
  if(typeof window!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1')window.qaRootGrassLOD=stats;
  return draw()
 }finally{for(const b of restore){b.high.instanceMatrix=b.m;b.high.instanceColor=b.c;b.high.count=b.n;b.high.visible=b.visible;b.low.instanceMatrix=b.lowM;b.low.instanceColor=b.lowC;b.low.count=b.lowN;b.low.visible=b.lowVisible}}
}
