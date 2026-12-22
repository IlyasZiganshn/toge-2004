// Exact, conservative per-camera submission for world-space instance batches.
// All matrices/colours survive in their original order; no simplification or
// distance thinning. Shadow-casting batches keep their full population during
// the main pass. An auxiliary reflection must not modify the main view's list.
import * as T from "three";
type Attributes={matrix:T.InstancedBufferAttribute;color:T.InstancedBufferAttribute|null;ids:Int32Array;n:number;version:number;epoch:number};
type Batch={o:T.InstancedMesh;version:number;bounds:Float32Array;views:WeakMap<T.Camera,Attributes>};
const registries=new WeakMap<T.Scene,Batch[]>();
const lamps=new WeakMap<T.Scene,(T.DirectionalLight|T.SpotLight|T.PointLight)[]>();
type EyeCache={p:T.Vector3;q:T.Quaternion;project:T.Matrix4;epoch:number};
const eyes=new WeakMap<T.Camera,EyeCache>(),curPoint=new T.Vector3(),curQuat=new T.Quaternion();
const fr=new T.Frustum(), combo=new T.Matrix4(), tr=new T.Matrix4(), pos=new T.Vector3();const scratchIds:{a:Int32Array}={a:new Int32Array(8192)};
function hp(o:T.InstancedMesh){
 const a=o.geometry;if(!a.boundingSphere)a.computeBoundingSphere();
 const bs=a.boundingSphere!,k=new Float32Array(o.instanceMatrix.count*4);
 for(let j=0;j<o.count;j++){
   o.getMatrixAt(j,tr);pos.copy(bs.center).applyMatrix4(tr);const z=4*j;k[z]=pos.x;k[z+1]=pos.y;k[z+2]=pos.z;
   // Conservative allowance for wind/billboard displacement + floating point.
   k[z+3]=1.15+bs.radius*tr.getMaxScaleOnAxis()*1.025;
 }return k;
}
export function insidePlaneSet(p:T.Plane[],b:Float32Array,i:number){const ix=4*i,x=b[ix],y=b[ix+1],z=b[ix+2],r=b[ix+3];for(const q of p)if(q.normal.x*x+q.normal.y*y+q.normal.z*z+q.constant < -r)return false;return true;}
export function visibleInstances<TV>(scene:T.Scene,cam:T.PerspectiveCamera,main:boolean,render:()=>TV):TV{
 let reg=registries.get(scene);if(!reg){reg=[];for(const o of scene.children){if(!(o instanceof T.InstancedMesh)||o.frustumCulled||o.instanceMatrix.count<100)continue;reg.push({o,version:-1,bounds:new Float32Array(0),views:new WeakMap()})}registries.set(scene,reg)}
 let lights=lamps.get(scene);if(!lights){lights=[];scene.traverse(o=>{if(o instanceof T.SpotLight||o instanceof T.DirectionalLight||o instanceof T.PointLight)lights!.push(o)});lamps.set(scene,lights);}
 // A cached pole depth map does not request casters until its tile changes.
 // When even one shadow actually regenerates, use ALL casting instances.
 const shadowRefresh=main&&lights.some(l=>l.castShadow&&(l.shadow.autoUpdate||l.shadow.needsUpdate));
 cam.updateWorldMatrix(true,false);combo.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(combo);
 cam.getWorldPosition(curPoint);cam.getWorldQuaternion(curQuat);
 let eye=eyes.get(cam);if(!eye){eye={p:curPoint.clone(),q:curQuat.clone(),project:cam.projectionMatrix.clone(),epoch:0};eyes.set(cam,eye)}
 // A held pose reuses the packed GPU arrays. Maximum edge movement before
 // refresh < .04 m translation + .26 m angular displacement even at far clip;
 // below the 1.15 m conservative visibility allowance above. No frozen camera.
 if(eye.p.distanceToSquared(curPoint)>.04*.04||1-Math.abs(eye.q.dot(curQuat))>1-Math.cos(.26/(2*Math.max(1,cam.far)))||!eye.project.equals(cam.projectionMatrix)){
 eye.p.copy(curPoint);eye.q.copy(curQuat);eye.project.copy(cam.projectionMatrix);eye.epoch++;
 }
 const restore:{o:T.InstancedMesh;m:T.InstancedBufferAttribute;c:T.InstancedBufferAttribute|null;n:number}[]=[];
 try{
  for(const b of reg){
   const o=b.o;if(!o.visible||o.count<20||(shadowRefresh&&o.castShadow))continue;const m=o.instanceMatrix,c=o.instanceColor,n=o.count;
   if(b.version!==m.version){b.bounds=hp(o);b.version=m.version}
   const cached=b.views.get(cam);
   if(cached&&cached.epoch===eye.epoch&&cached.version===b.version){restore.push({o,m,c,n});o.instanceMatrix=cached.matrix;o.instanceColor=cached.color;o.count=cached.n;continue;}
   if(scratchIds.a.length<n)scratchIds.a=new Int32Array(n);const ids=scratchIds.a;
   let used=0;for(let i=0;i<n;i++)if(insidePlaneSet(fr.planes,b.bounds,i))ids[used++]=i;
   if(used===n){if(cached)cached.epoch=-1;continue;}
   let v=b.views.get(cam);if(!v){v={matrix:new T.InstancedBufferAttribute(new Float32Array(m.array.length),16).setUsage(T.DynamicDrawUsage),color:c?new T.InstancedBufferAttribute(new Float32Array(c.array.length),3).setUsage(T.DynamicDrawUsage):null,ids:new Int32Array(m.count),n:-1,version:-1,epoch:-1};b.views.set(cam,v)}
   let changed=v.version!==b.version||v.n!==used;
   if(!changed){for(let j=0;j<used;j++)if(v.ids[j]!==ids[j]){changed=true;break}}
   if(changed){const out=v.matrix.array,input=m.array;
    for(let i=0;i<used;i++){const src=ids[i];v.ids[i]=src;for(let k=0;k<16;k++)out[16*i+k]=input[16*src+k];if(v.color&&c)for(let k=0;k<3;k++)v.color.array[3*i+k]=c.array[3*src+k]}
    v.n=used;v.version=b.version;v.matrix.clearUpdateRanges();if(used)v.matrix.addUpdateRange(0,used*16);v.matrix.needsUpdate=true;
    if(v.color){v.color.clearUpdateRanges();if(used)v.color.addUpdateRange(0,used*3);v.color.needsUpdate=true}
   }
   v.epoch=eye.epoch;restore.push({o,m,c,n});o.instanceMatrix=v.matrix;o.instanceColor=v.color;o.count=used;
  }
  return render();
 }finally{for(const r of restore){r.o.instanceMatrix=r.m;r.o.instanceColor=r.c;r.o.count=r.n}}
}
