// Verify native WebGL2 externally supplied buffers with CPU copies retained.
// COPY_WRITE_BUFFER does not disturb Three's VAO/ARRAY_BUFFER bindings.
// Each pump performs at most one buffer allocation or small bounded upload,
// instead of first-visible draw uploading a whole terrain group.
export function createIncrementalGLWarmQueue({renderer,root,camera,clock=()=>performance.now(),chunkBytes=64*1024,spacing=12,budgetMs=1.5,maxFrameSteps=16,validateErrors=true}){
 const gl=renderer.getContext();if(!gl?.COPY_WRITE_BUFFER||!gl.bufferSubData||!gl.createBuffer)throw Error('Incremental terrain upload requires WebGL2');
 const jobs=[],owned=new Map(),compiled=new Set();let active=null,last=-Infinity,disposed=false,completed=0,steps=0,maxStepMs=0,overBudget=0;
 const directState=typeof renderer.togeAllocateNativeElementBuffer==='function';const target=gl.COPY_WRITE_BUFFER,bind=fn=>{const before=directState?null:gl.getParameter(gl.COPY_WRITE_BUFFER_BINDING);try{return fn()}finally{gl.bindBuffer(target,before)}};
 function glType(a){if(a instanceof Float32Array)return gl.FLOAT;if(a instanceof Uint8Array)return gl.UNSIGNED_BYTE;if(a instanceof Int8Array)return gl.BYTE;if(a instanceof Uint16Array)return gl.UNSIGNED_SHORT;if(a instanceof Int16Array)return gl.SHORT;if(a instanceof Uint32Array)return gl.UNSIGNED_INT;if(a instanceof Int32Array)return gl.INT;throw Error('Unsupported native terrain GPU stream')}
 function releaseGeometry(g){for(const a of [...Object.values(g.attributes),g.index]){const b=owned.get(a);if(b){gl.deleteBuffer(b);owned.delete(a);a.isGLBufferAttribute=false;delete a.buffer;delete a.type;delete a.elementSize}}}
 function warm(group){return new Promise((resolve,reject)=>{const meshes=[];if(group.isMesh)meshes.push(group);else group.traverse(o=>{if(o.isMesh)meshes.push(o)});if(!meshes.length){resolve();return}jobs.push({group,meshes,i:0,resolve,reject,phase:'compile',error:null,attributes:null,attr:0,buffer:null,offset:0})})}
 function step(){if(disposed||gl.isContextLost?.())return false;if(!active){active=jobs.shift();if(!active)return false}
  const job=active,m=job.meshes[job.i];if(job.error){cancelJob(job,job.error);active=null;return false}
  const begin=clock();try{
   if(job.phase==='compile'){
    const k=(Array.isArray(m.material)?m.material:[m.material]).map(v=>v.uuid+':'+v.customProgramCacheKey()).join(',')+'|'+Object.keys(m.geometry.attributes).sort().join(',')+'|'+m.receiveShadow+'|'+m.castShadow;
    if(compiled.has(k)){job.phase='attributes';return true}
    job.phase='pending';const clone=m.clone(false);clone.visible=true;
    Promise.resolve().then(()=>renderer.compileAsync(clone,camera,root)).then(()=>{if(!job.cancelled){compiled.add(k);job.phase='attributes'}},e=>{if(!job.cancelled)job.error=e});
    return true
   }
   if(job.phase==='pending')return false;
   if(job.phase==='attributes'){
    job.attributes=[...Object.values(m.geometry.attributes),m.geometry.index].filter(Boolean);job.attr=0;job.phase='alloc';
   }
   if(job.phase==='alloc'){
    const a=job.attributes[job.attr];
    if(!a){if(validateErrors){const err=gl.getError();if(err!==gl.NO_ERROR)throw Error('Native GPU warm error '+err)}if(gl.isContextLost())throw Error('Native GPU context lost during upload');completed++;job.i++;job.phase='compile';if(job.i===job.meshes.length){job.resolve();active=null}return true}
    if(owned.has(a)){job.attr++;return true}
    if(a.isInterleavedBufferAttribute||!a.array||a.isInstancedBufferAttribute)throw Error('Unsupported native static GPU buffer type');
    glType(a.array);const b=gl.createBuffer();if(!b)throw Error('Native GPU buffer allocation failed');
    // WebGL2 classifies first binding. Element buffers must first be
    // allocated on ELEMENT_ARRAY_BUFFER under a temporary isolated VAO.
    // Restore the actual native VAO before subsequent COPY_WRITE transfers.
    if(a===m.geometry.index&&directState)renderer.togeAllocateNativeElementBuffer(b,a.array.byteLength);else if(a===m.geometry.index){const beforeVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING),temp=gl.createVertexArray();try{gl.bindVertexArray(temp);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,a.array.byteLength,gl.STATIC_DRAW)}finally{gl.bindVertexArray(beforeVAO);gl.deleteVertexArray(temp)}}
    else bind(()=>{gl.bindBuffer(target,b);gl.bufferData(target,a.array.byteLength,gl.STATIC_DRAW)});
    job.buffer=b;job.offset=0;job.phase='upload';return true
   }
   if(job.phase==='upload'){
    const a=job.attributes[job.attr],bytes=new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength),n=Math.min(chunkBytes,bytes.length-job.offset);
    if(n>0)bind(()=>{gl.bindBuffer(target,job.buffer);gl.bufferSubData(target,job.offset,bytes.subarray(job.offset,job.offset+n))});
    job.offset+=n;if(job.offset===bytes.length){
     a.buffer=job.buffer;a.type=glType(a.array);a.elementSize=a.array.BYTES_PER_ELEMENT;a.isGLBufferAttribute=true;owned.set(a,job.buffer);
     const geom=m.geometry;if(!geom.userData.togeGPURecycle){geom.userData.togeGPURecycle=true;geom.addEventListener('dispose',()=>releaseGeometry(geom))}
     job.buffer=null;job.phase='alloc';job.attr++;
    }return true
   }
  }catch(e){if(job.buffer)gl.deleteBuffer(job.buffer);for(const m of job.meshes)releaseGeometry(m.geometry);job.reject(e);active=null;return false}
  finally{const dt=clock()-begin;maxStepMs=Math.max(maxStepMs,dt);steps++;if(dt>budgetMs)overBudget++}
 }
 function pump(){if(clock()-last<spacing)return false;const start=clock();let n=0;while(n<maxFrameSteps&&clock()-start<budgetMs){if(!step())break;n++}last=clock();return n>0}
 function cancelJob(j,e){j.cancelled=true;if(j.buffer){gl.deleteBuffer(j.buffer);j.buffer=null}for(const m of j.meshes)releaseGeometry(m.geometry);j.reject(e)}
 function cancel(group){if(active?.group===group){cancelJob(active,new DOMException('Terrain GPU warm cancelled','AbortError'));active=null;return true}const i=jobs.findIndex(j=>j.group===group);if(i>=0){const [j]=jobs.splice(i,1);j.cancelled=true;j.reject(new DOMException('Terrain GPU warm cancelled','AbortError'));return true}return false}
 warm.cancel=cancel;
 function reset(){if(active){active.cancelled=true;active.reject(Error('GPU context reset during terrain upload'));active=null}for(const j of jobs){j.cancelled=true;j.reject(Error('GPU context reset'))}jobs.length=0;
  for(const [a,b] of owned){a.isGLBufferAttribute=false;delete a.buffer;delete a.type;delete a.elementSize}owned.clear();compiled.clear()}
 renderer.domElement?.addEventListener('webglcontextlost',reset);
 return {warm,cancel,pump,resetMetrics(){steps=0;maxStepMs=0;overBudget=0;if(directState)validateErrors=false},snapshot:()=>({queued:jobs.length,active:!!active,completed,steps,maxStepMs,overBudget,ownedBuffers:owned.size}),dispose(){disposed=true;renderer.domElement?.removeEventListener('webglcontextlost',reset);if(active?.buffer)gl.deleteBuffer(active.buffer);for(const b of owned.values())gl.deleteBuffer(b);reset()}};
}
