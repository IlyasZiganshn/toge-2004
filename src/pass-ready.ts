import * as T from 'three';
declare global{interface Window{passBoot?:{again:()=>void;phase:(n:number,label:string,detail?:string)=>void;detail:(s:string)=>void;gate:()=>Promise<void>;finish:()=>void;fail:(s:string)=>void;metrics:Record<string,number>};}}
export const boot=window.passBoot??{again(){},phase(){},detail(){},gate:async()=>{},finish(){},fail(){},metrics:{}};
const start=performance.now();
export async function phase(n:number,label:string,detail=''){await boot.gate();boot.phase(n,label,detail);boot.metrics['phase'+n]=performance.now()-start;await turn();}
export const turn=()=>new Promise<void>(r=>setTimeout(r,0));
let open=0,done=0,began=0,last=0;let assetPhase=true;const missing=new Set<string>();const m=T.DefaultLoadingManager,add=m.itemStart.bind(m),end=m.itemEnd.bind(m);
m.itemStart=(u:string)=>{open++;began++;last=performance.now();add(u);};
m.itemEnd=(u:string)=>{open=Math.max(0,open-1);done++;last=performance.now();end(u);if(assetPhase&&done%4===0)boot.detail('Ресурсы загружены: '+done+' / '+began);};
const oldError=m.itemError.bind(m);m.itemError=(url:string)=>{missing.add(url.startsWith('data:')?'embedded asset':url.split('/').pop()?.slice(0,85)||'asset');oldError(url)};
export async function waitAssets(){
 let deadline=performance.now()+80000;while(open>0||performance.now()-last<40){const before=performance.now();await boot.gate();deadline+=performance.now()-before;boot.detail('Ресурсы загружены: '+done+' / '+began);if(performance.now()>deadline)throw new Error('Не все файлы маршрута загрузились. Проверьте соединение и повторите.');await new Promise(r=>setTimeout(r,40));}assetPhase=false;if(missing.size)throw new Error('Не загружен ресурс: '+Array.from(missing).slice(0,2).join(', '));boot.metrics.assets=done;
}
export async function uploadTextures(scene:T.Scene,r:T.WebGLRenderer){
 const textures=new Set<T.Texture>();scene.traverse(o=>{const mesh=o as T.Mesh;if(!mesh.material)return;for(const mat of (Array.isArray(mesh.material)?mesh.material:[mesh.material])){for(const item of Object.values(mat))if(item instanceof T.Texture&&item.source?.data!=null&&!item.isRenderTargetTexture)textures.add(item);}});
 let count=0,since=performance.now();for(const tx of textures){r.initTexture(tx);count++;if(performance.now()-since>4||count%5===0){boot.detail('Текстуры в видеопамяти: '+count+' / '+textures.size);await boot.gate();await turn();since=performance.now();}}
 boot.metrics.textures=count;
}
export async function compileVariants(scene:T.Scene,camera:T.Camera,ren:T.WebGLRenderer){
 // Existing traffic LODs, instruments and lamps are included even if the current start position hides them.
 const changed:T.Object3D[]=[];scene.traverse(o=>{if(!o.visible&&(o.name.includes('Coachwork')||o.name.includes('Gallery Bay')||o.name.includes('Personal best ghost'))){changed.push(o);o.visible=true}});
 let timer:ReturnType<typeof setTimeout>|undefined;try{await Promise.race([ren.compileAsync(scene,camera),new Promise<never>((_,rej)=>{timer=setTimeout(()=>rej(Error('Видеодрайвер не завершил подготовку шейдеров.')),75000)})]);}
 finally{if(timer)clearTimeout(timer);changed.forEach(o=>o.visible=false)}
}
