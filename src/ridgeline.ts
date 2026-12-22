import {crownCore} from './canopy-volume';import massURL from '../models/tanigawa/crown-mass.webp?url&inline';
// A continuous deterministic watershed joins both edges of the actual road. The cross-sections
// use world X beyond the near bank: unlike extruded Frenet normals they cannot cross a hairpin.
import * as T from 'three';import plateURL from '../models/tanigawa/forest-plate.webp?url&inline';import{loadPBR}from'./pbr';import{mountainMaterial}from'./mountain-texture';import{watershed,ecology,terrainAngle,widths,ease}from'./mountain-field';import{verge,grade,cover}from'./district-plan';import{asset}from'./assets';
declare const __CRAG_PATH__:string;
const sin=Math.sin,cos=Math.cos,clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
const cell=24,STEP=4,NROW=139,NC=widths.length,RANGE=23;
function field(i:number){let x=i|0;return()=>{x=(Math.imul(x,1664525)+1013904223)|0;return(x>>>0)/4294967296;}}
function crown(style:number,distant:boolean){const pos:number[]=[],uv:number[]=[],ix:number[]=[],no:number[]=[];const w=distant?3:5,rows=3,axes=distant?2:3;
 const uu=style%3,vv=1-Math.floor(style/3);
 for(let face=0;face<axes;face++){const a=face*Math.PI/axes,ux=cos(a),uz=sin(a),vx=-uz,vz=ux,start=pos.length/3;
  for(let j=0;j<rows;j++)for(let i=0;i<w;i++){const t=i/(w-1),h=j/2,x=t-.5,front=(1-Math.abs(x)*1.8)*.17+.031*sin(face*1.9+h*2+t*3);
   pos.push(ux*x+vx*front,h,uz*x+vz*front);no.push(ux*x*.91+vx*.48,.54+h*.18,uz*x*.91+vz*.48);uv.push((uu+.007+.986*t)/3,(vv+.008+.984*h)/2);
   if(i&&j){const k=start+j*w+i;ix.push(k-w-1,k-w,k,k-w-1,k,k-1);}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(no,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);return g;
}
function scannedPrimitive(src:T.Object3D){let result:{geo:T.BufferGeometry;mat:T.MeshStandardMaterial}|null=null;src.updateWorldMatrix(true,true);
 src.traverse(o=>{if(result||!(o instanceof T.Mesh))return;const geo=o.geometry.clone();for(const a of ['position','normal']){const v=geo.getAttribute(a);if(v&&v.array.constructor!==Float32Array){const z:number[]=[];for(let j=0;j<v.count;j++)z.push(v.getX(j),v.getY(j),v.getZ(j));geo.setAttribute(a,new T.Float32BufferAttribute(z,3));}}
 geo.applyMatrix4(o.matrixWorld);geo.computeBoundingBox();const m=(Array.isArray(o.material)?o.material[0]:o.material).clone() as T.MeshStandardMaterial;m.color.multiplyScalar(.84);m.roughness=.95;m.userData.ridge=true;result={geo,mat:m};});if(!result)throw new Error('Invalid natural rock LOD');return result as {geo:T.BufferGeometry;mat:T.MeshStandardMaterial};}
export async function ridgeline(scene:T.Scene,point:(s:number,x:number)=>T.Vector3){
 const sources=(globalThis as typeof globalThis&{togePortableModels?:Record<string,string>}).togePortableModels;const model=await asset(sources?.[__CRAG_PATH__]??__CRAG_PATH__);
 const loader=new T.TextureLoader(),map=loader.load(plateURL);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const leaves=new T.MeshLambertMaterial({color:0xecf0df,map,alphaTest:.32,side:T.DoubleSide});leaves.userData.ridge=true;
 const scan=loadPBR('ground'),soil=mountainMaterial(new T.MeshStandardMaterial({map:scan.map,normalMap:scan.normalMap,roughnessMap:scan.roughnessMap,normalScale:new T.Vector2(.62,.62),color:0xc5c6a9,vertexColors:true,roughness:.96,side:T.DoubleSide}));
 const cap=(geo:T.BufferGeometry,mat:T.Material,max:number,name:string)=>{const g=new T.InstancedMesh(geo,mat,max);g.count=0;g.name=name;g.frustumCulled=false;scene.add(g);return g;};
 const woods=Array.from({length:12},(_,j)=>cap(crown(j%6,j>=6),leaves,j>=6?1700:1100,j===6?'Ridgeline interlocking crown groups':'Tanigawa forest community '+j));
 const leafMass=loader.load(massURL);leafMass.colorSpace=T.SRGBColorSpace;leafMass.wrapS=leafMass.wrapT=T.RepeatWrapping;
 const massMat=new T.MeshLambertMaterial({map:leafMass,color:0xd1ddbb,vertexColors:true,side:T.DoubleSide});massMat.userData.ridge=true;
 const cores=Array.from({length:3},(_,k)=>cap(crownCore(k),massMat,440,'Tanigawa three-dimensional crown cores '+k));
 const rocks=['Weathered_face_near','Weathered_face_far'].map((n,k)=>{const lod=model.getObjectByName(n)||model.getObjectByName(n.replaceAll('_',' '));if(!lod)throw Error('Missing '+n);const {geo,mat}=scannedPrimitive(lod);const o=cap(geo,mat,k?112:32,'Tanigawa surveyed natural rock '+(k?'far':'near'));o.receiveShadow=true;return o;});
 const matH=new T.MeshLambertMaterial({color:0xffffff});matH.userData.ridge=true;const homes=cap(new T.BoxGeometry(),matH,48,'Valley timber homes'),panes=cap(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffffff}),45,'Valley occupied windows');
 const g=new T.BufferGeometry(),slots=2*NROW*NC;const vp=new Float32Array(slots*3),vc=new Float32Array(slots*3),uv=new Float32Array(slots*2),gr=new Float32Array(slots*2),ix:number[]=[];
 for(let n=0;n<2;n++)for(let i=1;i<NROW;i++)for(let j=1;j<NC;j++){const v=(n*NROW+i)*NC+j;const a=v-NC-1,b=v-NC,d=v,c=v-1;if(n===0)ix.push(a,d,b,a,c,d);else ix.push(a,b,d,a,d,c);}
 for(const [name,b,d]of [['position',vp,3],['color',vc,3],['uv',uv,2],['localGround',gr,2]] as const)g.setAttribute(name,new T.BufferAttribute(new Float32Array(b.length),d).setUsage(T.DynamicDrawUsage));g.setIndex(ix);const ground=new T.Mesh(g,soil);ground.name='Mikage folded ravine sides';ground.userData.tanigawa=true;ground.frustumCulled=false;ground.receiveShadow=true;scene.add(ground);
 const obj=new T.Object3D(),tint=new T.Color(),tintWhite=new T.Color(0xffffff);const nearBase=(x:number)=>x<0?-.05-.62*Math.max(0,-x-8.6):-.05+.62*Math.max(0,x-8.6);
 const tones=[0x8d9c83,0x9ca99a,0xaaa987,0x9b9d7c,0x8a9a85,0x969b93];
 const hm=new Map<number,ReturnType<typeof watershed>[]>(),biology=new Map<string,ReturnType<typeof ecology>>();
 const hillRow=(t:number,side:number)=>{const key=t*2+(side>0?1:0),got=hm.get(key);if(got)return got;const row=widths.map(d=>watershed(t,d,side));hm.set(key,row);if(hm.size>430)hm.delete(hm.keys().next().value!);return row;};
 const habitat=(key:string,t:number,d:number,side:number)=>{const hit=biology.get(key);if(hit)return hit;const b=ecology(t,d,side);biology.set(key,b);if(biology.size>1450)biology.delete(biology.keys().next().value!);return b;};
 let row0=0;
 function sample(t:number,d:number,side:number){const n=side<0?0:1,r=clamp((t-row0)/STEP,0,NROW-1.00001),i=Math.floor(r),a=r-i;let k=0;while(k<NC-2&&d>widths[k+1])k++;const b=clamp((d-widths[k])/(widths[k+1]-widths[k])),v=((n*NROW+i)*NC+k)*3;
  // Diagonal A--D is shared by triangle mesh and vegetation/stone footings.
  const p=new T.Vector3();for(let j=0;j<3;j++){const A=vp[v+j],B=vp[v+NC*3+j],C=vp[v+3+j],D=vp[v+(NC+1)*3+j];p.setComponent(j,a>=b?(1-a)*A+(a-b)*B+b*D:(1-b)*A+(b-a)*C+a*D);}return p;}
 const population=[...woods,...cores,...rocks,homes,panes];
 const scratch=new Map<T.InstancedMesh,{m:Float32Array,c:Float32Array,n:number}>(population.map(o=>[o,{m:new Float32Array(o.instanceMatrix.count*16),c:new Float32Array(o.instanceMatrix.count*3),n:0}]));
 const normalStage=new T.BufferGeometry();normalStage.setIndex(g.index!);normalStage.setAttribute('position',new T.BufferAttribute(vp,3));normalStage.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(vp.length),3));
 g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(vp.length),3));
 function paint(target:T.InstancedMesh,p:T.Vector3,w:number,h:number,d:number,yaw:number,pitch:number,roll:number,col:T.Color){
   const b=scratch.get(target)!;if(b.n>=target.instanceMatrix.count)return;obj.position.copy(p);obj.rotation.set(pitch,yaw,roll,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();
   obj.matrix.toArray(b.m,b.n*16);col.toArray(b.c,b.n*3);b.n++;
 }
 function* build(s:number,night:boolean){const base=Math.floor(s/cell)-5;row0=base*cell;for(const p of scratch.values())p.n=0;
 for(let n=0;n<2;n++){const side=n?1:-1;for(let i=0;i<NROW;i++){const t=row0+i*STEP,anchor=point(t,side*32),profile=hillRow(t,side);
  for(let k=0;k<NC;k++){const d=widths[k],h=profile[k],idx=(n*NROW+i)*NC+k,v=idx*3;vp[v]=anchor.x+side*d;vp[v+1]=anchor.y+h.y-.025;vp[v+2]=anchor.z;uv[idx*2]=vp[v]*.31;uv[idx*2+1]=vp[v+2]*.31;gr[idx*2]=h.rock;gr[idx*2+1]=h.moisture;
   const wet=h.moisture;const soilShade=.78+.10*h.ribs+.07*h.spur;vc[v]=(.72-.11*wet)*soilShade;vc[v+1]=(.85+.03*wet)*soilShade;vc[v+2]=(.63+.10*wet)*soilShade;}if(i%12===11)yield;}}
 for(let n=0;n<2;n++){const side=n?1:-1;for(let q=0;q<RANGE;q++){const i=base+q,t0=i*cell,r=field(Math.imul(i+15431,79483)+8447*side);
  // Organised groves radiate from their own local seed, with saplings on the fringe.
  for(let patch=0;patch<18;patch++){const r=field(Math.imul(i+15431,79483)+8447*side+Math.imul(patch+27,331999));const parentT=t0+cell*r(),anchorD=patch<7?2+42*r():patch<13?25+85*r():85+190*r(),hab=habitat(i+':'+side+':'+patch,parentT,anchorD,side);const age=.72+.48*r();const screenDistance=Math.hypot(parentT-s,anchorD+32);const limit=screenDistance>240?4:screenDistance>125?5:7;
   for(let j=0;j<limit;j++){const u=r(),ang=r()*6.283,rad=Math.sqrt(r())*(7+r()*7);const t=clamp(parentT+cos(ang)*rad,row0,row0+(NROW-1)*STEP-1e-4),d=clamp(anchorD+sin(ang)*rad,.38,294);const choice=r();if(u>Math.min(.97,hab.density*(j===0?1.34:1.12)+.13))continue;let type=hab.species;if(choice<.12)type=hab.moisture>.59?2:1;else if(choice>.95&&hab.rock>.22)type=5;else if(choice>.86)type=(type+1)%5;
    const v=sample(t,d,side);let h=(12.7+r()*10.3)*age*(j>2?.89:1);if(type===5)h*=.88;v.y-=h*.029;const w=h*(type<2?.93:type===4?1.35:1.28)*(.83+r()*.23),distant=Math.hypot(t-s,d+32)>114;const occl=.84+.17*(1-hab.rav)+.12*r();tint.setHex(tones[type]).lerp(tintWhite,.36+.17*age).offsetHSL((r()-.5)*.025,(r()-.5)*.07,.028*r()).multiplyScalar(occl*1.23);const az=r()*6.28,dep=w*(.78+.29*r());
    paint(woods[(distant?6:0)+type],v,w,h,dep,az,.038*(r()-.5),.12*(r()-.5),tint);
    // Billboards alone vanish edge-on or become a single dark rectangle. A bounded,
    // spatially stable set of genuine 3D lobes gives the middle-distance treetops depth.
    const range=Math.hypot(t-s,d+32);if(type<5&&range>61&&range<212&&j===0&&patch%2===0){
      const shape=type<2?0:type===3?1:2;paint(cores[shape],v,w*.93,h*.96,dep*.92,az,0,0,tint.lerp(tintWhite,.33));}
   }}
  // A mixed crown bank follows the ground up behind each clearing instead of isolated
  // bushes on plain faces. Keep each building footprint and roof view open.
  const district=verge(t0+12,side)>.025;const clearing=((t0+12)%2048+2048)%2048,overlook=side<0&&clearing>1370&&clearing<1508;
  const steps=overlook?1:district?13:8;
  for(let k=0;k<steps;k++){const t=t0+24*(k+r())/steps,pick=r(),x=side*(district?26.2+5.5*r():20+11.7*r()),zone=ecology(t,4+Math.abs(x)-20,side);
   if(cover(t)==='bore'||overlook&&pick>.40||!district&&pick>.62||zone.rock>.74&&pick>.45)continue;
   const h=(overlook?2.5:district?7.8:7.0)+(overlook?2.0:district?7.2:5.3)*r(),type=pick<.29?0:pick>.76?3:zone.species;
   const p=point(t,x);p.y+=grade(t,x,nearBase(x))-.13;
   const w=h*(type<2?.86:1.08);paint(woods[type],p,w,h,w*.94,r()*Math.PI*2,.045*(r()-.5),.075*(r()-.5),tint.setHex(tones[type]).lerp(tintWhite,.42+.14*r()));}
  // Small-rooted transition on the actual near bank; never a tree in the forecourt or sightline.
  for(let j=0;j<8;j++){const t=t0+r()*24,x=(16+r()*15.7)*side,shape=ecology(t,Math.max(.6,Math.abs(x)-20),side);const closed=verge(t,side);if(closed>.05&&Math.abs(x)<26.6||cover(t)==='bore'||r()>.48+.25*shape.density)continue;const p=point(t,x);p.y+=grade(t,x,nearBase(x))-.11;const h=(2.7+r()*5.2)*(closed>.5?.83:1),ty=r()<.42?3:shape.species;paint(woods[ty],p,h*1.16,h,h,6.28*r(),0,.18*(r()-.5),tint.setHex(tones[ty]).multiplyScalar(1.08));}
  // The native photogrammetric mesh is approximately 2.7 m across. Place sparse ledge trains, not a rock every N metres.
  const exposure=ecology(t0+12,19,side);if(exposure.rock>.24||side>0&&((i%17)+17)%17===4){const count=1+Math.floor(r()*(exposure.rock>.6?4:2));
   for(let j=0;j<count;j++){const t=t0+2+19*r(),d=4+16*r()+j*2.3,p=sample(t,d,side),dist=Math.hypot(t-s,d+32),scale=.82+1.05*r(),target=rocks[dist<67?0:1];p.y-=.35+.35*r();paint(target,p,scale*(1.3+.69*r()),scale*(.86+r()*.51),scale*(.72+r()*.41),(side<0?Math.PI/2:-Math.PI/2)+(r()-.5)*.65,.17*(r()-.5),.25*(r()-.5),tint.setRGB(.80+.14*r(),.82+.12*r(),.74+.16*r()));}}
  // A decommissioned quarry ledge behind the silk terraces: leave the actual farm
  // footprint level and put weathered outcrop clusters on the upper bank only.
  if(side>0&&district&&clearing>683&&clearing<811){for(let j=0;j<3;j++){
   const t=t0+2+j*6.8+r()*3,x=25.2+2.7*r(),v=point(t,x);v.y+=grade(t,x,nearBase(x))-.52;
   const az=point(t,1).sub(point(t,0));const yaw=Math.atan2(-az.z,az.x)-Math.PI/2;
   paint(rocks[Math.abs(t-s)<70?0:1],v,1.65+.7*r(),1.10+.34*r(),.72+.28*r(),yaw+(r()-.5)*.33,-.09,.2*(r()-.5),tint.setHex(0xb9baa7));}}
  // Near stony noses: small isolated families buttressed by the slope. No stone crosses the permitted lane.
  if(side>0&&verge(t0+12,side)<.09&&cover(t0+12)!=='bore'&&sin(t0*.027+.8)+.53*cos(t0*.049)>.59){for(let j=0;j<2;j++){const t=t0+4+j*7+r()*4,x=12.9+r()*5.7,p=point(t,x);p.y+=grade(t,x,nearBase(x))-.68;const yaw=point(t,1).sub(point(t,0));const y=Math.atan2(-yaw.z,yaw.x)-Math.PI/2;paint(rocks[Math.abs(t-s)<60?0:1],p,1.57+r()*1.09,1.35+r()*.80,.78+r()*.49,y+(r()-.5)*.39,.13*(r()-.5),.28*(r()-.5),tint.setHex(0xd1c9ac));}}
  // Only build homes on the valley floor's landable benches, never on a vertical cliff face.
  if(side<0&&((i%6)+6)%6===2){const t=t0+5+14*r(),d=31+29*r(),h=terrainAngle(t,d,side);if(h.rock<.22&&Math.abs(h.grade)<.29&&Math.abs(h.along)<.34){const p=sample(t,d,side),yaw=.85*r(),w=6+r()*1.8,dep=4.1+r(),hh=2.85;const b=p.clone();b.y+=hh*.46;paint(homes,b,w,hh,dep,yaw,0,0,tint.setHex(0xa99a83));for(const a of [-1,1]){b.copy(p);b.y+=hh+.10;b.x+=sin(yaw)*a*dep*.24;b.z+=cos(yaw)*a*dep*.24;paint(homes,b,w+.55,.20,dep*.58,yaw,a*.33,0,tint.setHex(0x515754));}if(night){b.copy(p);b.y+=1.6;b.x+=sin(yaw)*dep*.505;b.z+=cos(yaw)*dep*.505;paint(panes,b,1.64,.71,.07,yaw,0,0,tint.setHex(0xb79966));}}}
 yield;
 }}
 normalStage.computeVertexNormals();
 const fields=[vp.slice(),vc.slice(),uv.slice(),gr.slice(),Float32Array.from(normalStage.attributes.normal.array)];
 const instances=population.map(o=>{const b=scratch.get(o)!;return {m:b.m.slice(0,b.n*16),c:b.c.slice(0,b.n*3),n:b.n};});
 const bytes=fields.reduce((v,a)=>v+a.byteLength,0)+instances.reduce((v,a)=>v+a.m.byteLength+a.c.byteLength,0);
 return {fields,instances,bytes};
 }
 type Plan=ReturnType<typeof build> extends Generator<unknown,infer P,unknown>?P:never;
 const cache=new Map<string,Plan>(),key=(i:number,night:boolean)=>i+':'+Number(night);let resident=0,epoch=0,lastCell=0,lastNight=false;
 let partial:{id:string,it:ReturnType<typeof build>}|null=null,queued=false;
 const stats={hits:0,syncBuilds:0,slices:0,peakSlice:0,resident:0,entries:0};
 const store=(id:string,p:Plan)=>{if(cache.has(id))return;cache.set(id,p);resident+=p.bytes;while(cache.size>14||resident>12*1024*1024){const k=cache.keys().next().value!;resident-=cache.get(k)!.bytes;cache.delete(k)}stats.resident=resident;stats.entries=cache.size};
 function commit(p:Plan){
   const names=['position','color','uv','localGround','normal'];for(let i=0;i<names.length;i++){const v=g.attributes[names[i]];v.array.set(p.fields[i]);v.needsUpdate=true;}
   for(let j=0;j<population.length;j++){const o=population[j],a=p.instances[j];o.count=a.n;if(!o.instanceColor)o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count*3),3);
    o.instanceMatrix.array.set(a.m);o.instanceColor.array.set(a.c);o.instanceMatrix.clearUpdateRanges();o.instanceColor.clearUpdateRanges();if(a.n){o.instanceMatrix.addUpdateRange(0,a.n*16);o.instanceColor.addUpdateRange(0,a.n*3);}o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;}
 }
 const newJob=(i:number,n:boolean)=>({id:key(i,n),it:build(i*32,n)});
 function advance(i:number,n:boolean,slice:number){const id=key(i,n);if(cache.has(id))return true;
   if(partial?.id!==id)partial=newJob(i,n);const st=performance.now();let finished=false;
   do{const next=partial.it.next();if(next.done){store(id,next.value);partial=null;finished=true;break;}}while(performance.now()-st<slice);
   if(Number.isFinite(slice)){stats.slices++;stats.peakSlice=Math.max(stats.peakSlice,performance.now()-st);}return finished;
 }
 function schedule(){if(queued)return;queued=true;const stamp=epoch;const run=()=>{queued=false;if(stamp!==epoch)return;let i=lastCell+1;while(i<=lastCell+5&&cache.has(key(i,lastNight)))i++;if(i>lastCell+5)return;advance(i,lastNight,2.4);schedule();};
   if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:120});else setTimeout(run,24);
 }
 const update=(s:number,n:boolean)=>{const i=Math.floor(s/32),id=key(i,n);lastCell=i;lastNight=n;
  if(cache.has(id))stats.hits++;else {stats.syncBuilds++;advance(i,n,Infinity);}commit(cache.get(id)!);ground.userData.streaming=stats;schedule();};
 const reset=()=>{epoch++;partial=null;cache.clear();resident=0;queued=false;};
 const prewarm=async(s:number,n:boolean,ahead:number,tick:(cur:number,total:number)=>Promise<void>)=>{
  // Work in separate typed storage. The driver's current geometry and GPU attributes
  // remain unchanged while the next terrain window is composed over multiple turns.
  epoch++;partial=null;queued=false;const i=Math.floor(s/32);for(let k=0;k<=ahead;k++){while(!advance(i+k,n,4)){await new Promise<void>(r=>setTimeout(r,0));}await tick(k+1,ahead+1);}
 };
 return Object.assign(update,{prewarm,reset});
}
