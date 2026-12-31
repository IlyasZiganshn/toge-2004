// Recovery of the original licensed Ricy / ngon_3d parking-brake source.
// The exact original source mesh and its previously verified fit are retained.
// Native Handbrake actuator, rotation, controls and contact pose are unchanged.
const URL='/toge-2004/models/cabins/downloaded-ricy-handbrake-082afef36931add4.glb';
const SOURCE_SHA='082afef36931add4d4d9a64580200f44296d676719ff56b7c754a159c32fac48';
const SOURCE_BYTES=15352;
const CONTACT=[0,.11394,-.2395];
// Actual r188 GLTFLoader TRS decomposition of the byte-pinned source matrix;
// retain the native loaded transform exactly, rather than applying any new fit.
const MATRIX=[-0.031037296074423265,0,0,0,0,0.003477147032952703,0.0510443829322447,0,0,0.11403065008620364,-0.007372274916196366,0,0,-0.12529507679035845,-0.0016642295405541185,1];
const ensure=(x,msg)=>{if(!x)throw Error('Downloaded stock handbrake source guard: '+msg)};
const equal=(a,b,tol=1.e-7)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<=tol);
export async function attachDownloadedStockHandbrake(load,actuator){
 ensure(typeof load==='function'&&actuator?.name==='Handbrake','native actuator');
 ensure(!actuator.getObjectByName('DownloadedCabinHandbrake'),'source not already attached');
 const old=actuator.children.filter(o=>o.isMesh);ensure(old.length>0,'original actuator meshes');
 const pos=actuator.position.toArray(),quat=actuator.quaternion.toArray(),scale=actuator.scale.toArray();
 ensure(equal(pos,[-.265,-.711,.065],.00001),'native calibrated pivot');
 ensure(globalThis.crypto?.subtle,'secure source integrity');
 const response=await fetch(URL,{credentials:'same-origin',cache:'force-cache'});
 ensure(response.ok,'source HTTP '+response.status);
 const bytes=await response.arrayBuffer();
 ensure(bytes.byteLength===SOURCE_BYTES,'source byte length');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 ensure(sha===SOURCE_SHA,'exact source SHA');
 const h=new DataView(bytes);ensure(h.getUint32(0,true)===0x46546c67&&h.getUint32(4,true)===2&&h.getUint32(8,true)===SOURCE_BYTES,'source GLB header');
 // Pass the verified self-contained source bytes to the game's same native
 // GLTFLoader via a temporary object URL, never generate substitute geometry.
 const verifiedURL=globalThis.URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
 let root;try{root=await load(verifiedURL)}finally{globalThis.URL.revokeObjectURL(verifiedURL)}
 const group=root?.getObjectByName('DownloadedCabinHandbrake');
 ensure(group&&group.children.length===1,'original source group');
 const mesh=group.children[0],g=mesh?.geometry;
 ensure(mesh?.isMesh&&mesh.name==='Source_393_RicyHandbrake'&&mesh.userData?.sourceNode===393,'original source mesh');
 ensure(g?.getAttribute('position')?.count===346&&g.getAttribute('normal')?.count===346&&g.getAttribute('uv')?.count===346&&g.index?.count===1044,'original source attributes and faces');
 ensure(mesh.material?.name==='Material_161'&&!Array.isArray(mesh.material),'original source material');
 ensure(equal(group.position.toArray(),[0,0,0])&&equal(group.quaternion.toArray(),[0,0,0,1])&&equal(group.scale.toArray(),[1,1,1]),'original source group local identity');
 mesh.updateMatrix();ensure(equal(Array.from(mesh.matrix.elements),MATRIX,1.e-7),'original tested source lever matrix');
 mesh.material.userData.downloadedCabinSource=true;
 const receipt={sha256:SOURCE_SHA,sourceNode:393,triangles:348,vertices:346,contactDatum:[...CONTACT]};
 actuator.add(group);
 for(const child of old)child.visible=false;
 actuator.userData.downloadedGripTarget=[...CONTACT];
 actuator.userData.downloadedHandbrakeSource=receipt;
 ensure(equal(actuator.position.toArray(),pos,0)&&equal(actuator.quaternion.toArray(),quat,0)&&equal(actuator.scale.toArray(),scale,0),'original actuator transform unmodified');
 if(new URLSearchParams(globalThis.location?.search??'').get('qa')==='1'){
  Object.defineProperty(globalThis,'qaDownloadedStockHandbrake',{configurable:true,get:()=>receipt});
  Object.defineProperty(globalThis,'qaStockHandbrakeSource',{configurable:true,get:()=>receipt});
 }
 return receipt;
}
