// Warm each exact geometry's buffers in a 1×1 offscreen render and compile
// the actual material against authoritative root lighting. Separate utility
// camera only; never renders a new gameplay mode or changes game settings.
export function createNativeGPUWarmQueue({T,renderer,root,camera,clock=()=>performance.now(),minSpacingMs=16}){
 const scene=new T.Scene();scene.name='Toge / internal geometry warm utility';const target=new T.Target(1,1),basic=new T.Basic({color:0xffffff}),eye=new T.Perspective(45,1,.01,10000);const jobs=[];let active=null,last=-Infinity,completed=0,largestMs=0,disposed=false;
 function warm(group){return new Promise((resolve,reject)=>{const meshes=[];if(group.isMesh)meshes.push(group);else group.traverse(o=>{if(o.isMesh)meshes.push(o)});if(!meshes.length){resolve();return}jobs.push({meshes,i:0,resolve,reject,phase:'compile',error:null,compiled:false})})}
 function pump(){if(disposed||clock()-last<minSpacingMs)return false;if(!active){active=jobs.shift();if(!active)return false}
  const task=active,src=task.meshes[task.i];if(task.error){task.reject(task.error);active=null;return false}
  if(task.phase==='compile'){
   // compileAsync sees the real root scene lights/material defines, but
   // doesn't render that root again or alter its lighting or settings.
   const clone=src.clone(false);clone.visible=true;clone.updateMatrixWorld(true);task.phase='pending';
   Promise.resolve().then(()=>renderer.compileAsync(clone,camera,root)).then(()=>{task.compiled=true;task.phase='upload'},e=>task.error=e);
   return true;
  }
  if(task.phase!=='upload')return false;
  const begin=clock(),saved=renderer.getRenderTarget(),sh=renderer.shadowMap,auto=sh.autoUpdate,needs=sh.needsUpdate,enabled=sh.enabled;
  const proxy=new T.Mesh(src.geometry,basic);proxy.frustumCulled=false;scene.add(proxy);
  const b=src.geometry.boundingSphere??(src.geometry.computeBoundingSphere(),src.geometry.boundingSphere),center=b.center,r=Math.max(.1,b.radius);
  eye.position.set(center.x,center.y+r,center.z+r*2.5);eye.far=Math.max(100,r*8);eye.lookAt(center);eye.updateProjectionMatrix();eye.updateMatrixWorld(true);
  try{sh.enabled=false;sh.autoUpdate=false;sh.needsUpdate=false;renderer.setRenderTarget(target);renderer.render(scene,eye)}
  catch(e){task.reject(e);active=null}
  finally{renderer.setRenderTarget(saved);sh.enabled=enabled;sh.autoUpdate=auto;sh.needsUpdate=needs;scene.remove(proxy);last=clock();largestMs=Math.max(largestMs,last-begin)}
  if(!active)return false;completed++;task.i++;task.phase='compile';task.compiled=false;if(task.i===task.meshes.length){task.resolve();active=null}return true
 }
 return {warm,pump,snapshot:()=>({queued:jobs.length,active:!!active,completed,largestMs}),dispose(){disposed=true;if(active)active.reject(Error('Geometry warm queue disposed'));for(const j of jobs)j.reject(Error('Geometry warm queue disposed'));jobs.length=0;target.dispose();basic.dispose()}}
}
