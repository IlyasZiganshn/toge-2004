// Zero extra rendering: native WebGL renderer uploads the exact instance and
// geometry buffers with its own disposal/listener/cache semantics. Ordinary
// drawing later updates the same BufferAttributes, not proxy copies.
export function createResidentInstancedWarmQueue({T,renderer,root,camera,clock=()=>performance.now(),minSpacingMs=10}){
 if(typeof renderer.togeWarmNativeInstancedBuffers!=='function')throw Error('Native direct instance buffer hook missing');const queue=[],seen=new WeakMap(),warmed=new WeakSet(),compiled=new Set();let active=null,last=-Infinity,maxMs=0,maxCompileDispatchMs=0,completed=0,failed=0,disposed=false;
 function warm(src){if(!src?.isInstancedMesh)throw Error('Instance warm requires actual source mesh');if(warmed.has(src))return Promise.resolve();if(seen.has(src))return seen.get(src);let resolve,reject;const p=new Promise((ok,no)=>{resolve=ok;reject=no});seen.set(src,p);queue.push({src,resolve,reject,phase:'compile'});return p}
 function pump(){if(disposed||clock()-last<minSpacingMs||renderer.getContext().isContextLost())return false;if(!active){active=queue.shift();if(!active)return false}const j=active,src=j.src;if(j.error){failed++;seen.delete(src);j.reject(j.error);active=null;return false}
 if(j.phase==='compile'){
  const k=(Array.isArray(src.material)?src.material:[src.material]).map(m=>m.uuid+':'+m.customProgramCacheKey()).join(',')+'|'+Object.keys(src.geometry.attributes).sort().join(',')+'|'+!!src.instanceColor+'|'+src.receiveShadow+'|'+src.castShadow;if(compiled.has(k)){j.phase='upload';return true}
  const p=new T.Instanced(src.geometry,src.material,0);p.instanceMatrix=src.instanceMatrix;p.instanceColor=src.instanceColor;p.count=Math.max(1,Math.min(src.count,1));p.frustumCulled=false;p.visible=true;p.receiveShadow=src.receiveShadow;p.castShadow=src.castShadow;p.layers.mask=src.layers.mask;j.phase='pending';Promise.resolve().then(()=>{const t=clock(),job=renderer.compileAsync(p,camera,root);maxCompileDispatchMs=Math.max(maxCompileDispatchMs,clock()-t);return job}).then(()=>{if(!disposed){compiled.add(k);j.phase='upload'}},e=>{j.error=e});return true;
 }
 if(j.phase!=='upload')return false;const start=clock();try{if(renderer.togeWarmNativeInstancedBuffers(src)!==true)throw Error('Native instance buffer warm proof missing');warmed.add(src);completed++;j.resolve()}
 catch(e){failed++;seen.delete(src);j.reject(e)}finally{last=clock();maxMs=Math.max(maxMs,last-start);active=null}return true;
 }
 return {warm,pump,resetMetrics(){maxMs=0;maxCompileDispatchMs=0},isWarm:x=>warmed.has(x),snapshot:()=>({queued:queue.length,active:!!active,completed,failed,maxMs,maxCompileDispatchMs,directNativeBuffers:true}),dispose(){disposed=true;const e=Error('Native instance queue retired');if(active)active.reject(e);for(const j of queue)j.reject(e);queue.length=0;}}
}
