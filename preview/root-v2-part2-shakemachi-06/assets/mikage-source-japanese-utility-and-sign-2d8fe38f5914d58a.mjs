// QA candidate only. Actual authorized downloaded original Japanese traffic assets,
// Erik Kinč CC BY 4.0 and official legal 40 km/h graphic (MLIT/Monaneko).
// No route, input, collision, power network or graphics settings changes.
const POLE='b05530e3448018180c575ec62c9d4abb06aa5dfc7c2fe9b232fe16c48f19e0ab';
const SIGN='04acc1938a809ea3ad57d047a56f8f306a21cac6ab62b07f391f74a67a73a513';
const ROOT='/toge-2004/models/roadside/';
const sourceDigest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const insist=(v,msg)=>{if(!v)throw Error(msg);return v};
async function exact(name,sha,size,fetcher){const url=ROOT+name,r=await fetcher(url,{credentials:'same-origin',cache:'force-cache'});insist(r.ok,'Public source HTTP '+r.status);const b=await r.arrayBuffer();insist(b.byteLength===size&&await sourceDigest(b)===sha,'Exact source asset SHA '+name);return {b,url}}
export async function loadJapaneseConcretePole(T,loader,nativeGeometry,fetcher=fetch){
 const {b,url}=await exact('japanese-concrete-pole-source-b05530e344801818.glb',POLE,1955048,fetcher);
 const {scene}=await loader.parseAsync(b,new URL('.',new URL(url,document.baseURI)).href),source=scene.getObjectByName('pasted__trafficpolethinmesh_TrafficPoles_0');
 insist(source?.isMesh&&source.userData.sourceNode===133&&source.geometry.index.count===168&&source.material.map?.isTexture&&source.material.normalMap?.isTexture&&source.material.roughnessMap?.isTexture,'Exact source pole geometry/material');
 const g=source.geometry.clone();nativeGeometry.computeBoundingBox();g.computeBoundingBox();const a=g.boundingBox,bound=nativeGeometry.boundingBox,as=a.getSize(new T.Vector3()),bs=bound.getSize(new T.Vector3()),ac=a.getCenter(new T.Vector3()),bc=bound.getCenter(new T.Vector3()),s=bs.divide(as);
 g.translate(-ac.x,-ac.y,-ac.z);g.scale(s.x,s.y,s.z);g.translate(bc.x,bc.y,bc.z);g.computeBoundingBox();g.computeBoundingSphere();
 const oldBounds=[bound.min.toArray(),bound.max.toArray()],newBounds=[g.boundingBox.min.toArray(),g.boundingBox.max.toArray()];insist(oldBounds.flat().every((v,i)=>Math.abs(v-newBounds.flat()[i])<1e-5),'Actual native pole bounds changed');
 const mat=source.material.clone();mat.name='Japanese concrete utility pole — Erik Kinč source';mat.userData={...mat.userData,sourceRoadsideUtility:true,sourceSHA256:POLE};
 return Object.freeze({geometry:g,material:mat,sourceSHA256:POLE,sourceTriangles:56,oldBounds,newBounds,sourceNode:133,fit:s.toArray(),sourceTextureCount:3});
}
export async function loadOfficialSpeed40(T,fetcher=fetch){const {b}=await exact('japan-road-sign-323-40-source-04acc1938a809ea3.png',SIGN,48644,fetcher),bitmap=await createImageBitmap(new Blob([b],{type:'image/png'}));insist(bitmap.width===512&&bitmap.height===512,'Exact official source sign size');const c=document.createElement('canvas');c.width=c.height=512;c.getContext('2d').drawImage(bitmap,0,0);bitmap.close();const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;texture.userData={sourceRoadSign40:true,sourceSHA256:SIGN};texture.needsUpdate=true;return texture;}
