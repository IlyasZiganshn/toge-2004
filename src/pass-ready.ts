import * as T from 'three';
declare global{interface Window{passBoot?:{again:()=>void;phase:(n:number,label:string,detail?:string)=>void;detail:(s:string)=>void;gate:()=>Promise<void>;finish:()=>void;fail:(s:string)=>void;metrics:Record<string,number>};}}
export const boot=window.passBoot??{again(){},phase(){},detail(){},gate:async()=>{},finish(){},fail(){},metrics:{}};
const start=performance.now();
export async function phase(n:number,_label:string,_detail=''){boot.metrics['phase'+n]=performance.now()-start;}
export const turn=()=>Promise.resolve();
let open=0,done=0,last=0;const missing=new Set<string>();const m=T.DefaultLoadingManager,add=m.itemStart.bind(m),end=m.itemEnd.bind(m);
m.itemStart=(u:string)=>{open++;last=performance.now();add(u);};
m.itemEnd=(u:string)=>{open=Math.max(0,open-1);done++;last=performance.now();end(u);};
const oldError=m.itemError.bind(m);m.itemError=(url:string)=>{missing.add(url.startsWith('data:')?'embedded asset':url.split('/').pop()?.slice(0,85)||'asset');oldError(url)};
export async function waitAssets(){
 const deadline=performance.now()+30000;
 while((open>0||performance.now()-last<20)&&performance.now()<deadline){await new Promise(r=>setTimeout(r,10));}
 if(missing.size)console.warn('Missing asset:',Array.from(missing).slice(0,3).join(', '));
 boot.metrics.assets=done;
}
export async function uploadTextures(scene:T.Scene,r:T.WebGLRenderer){
 const textures=new Set<T.Texture>();
 scene.traverse(o=>{const mesh=o as T.Mesh;if(!mesh.material)return;for(const mat of (Array.isArray(mesh.material)?mesh.material:[mesh.material])){for(const item of Object.values(mat))if(item instanceof T.Texture&&item.source?.data!=null&&!item.isRenderTargetTexture)textures.add(item);}});
 for(const tx of textures)r.initTexture(tx);
 boot.metrics.textures=textures.size;
}
export async function compileVariants(scene:T.Scene,camera:T.Camera,ren:T.WebGLRenderer){
 // Unhide pooled hidden objects (houses, traffic, lamps, gallery bays, ghost) and compile
 // asynchronously using KHR_parallel_shader_compile without freezing the UI thread.
 const changed:T.Object3D[]=[];
 scene.traverse(o=>{if(!o.visible&&(o.userData?.kaido||o.name.includes('Coachwork')||o.name.includes('Gallery Bay')||o.name.includes('Personal best ghost')||o.name.includes('Ramen')||o.name.includes('Konbini')||o.name.includes('House')||o.name.includes('Drinks'))){changed.push(o);o.visible=true}});
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  await Promise.race([ren.compileAsync(scene,camera),new Promise<void>(r=>{timer=setTimeout(r,15000)})]);
 }finally{
  if(timer)clearTimeout(timer);
  changed.forEach(o=>o.visible=false);
 }
}
