// Source-only visible nocturnal HDRI dome, independent of native PMREM.
// Original photographs remain exact RGBE; no generated stars/clouds or geometry.
import {NIGHT_SOURCES,NIGHT_WIDTH,NIGHT_UPPER_HEIGHT,loadOfficialNight} from './main-night-photo-sky-75decc0c8dccb3cf.mjs';
const slots=['togeNightClear','togeNightOvercast'],rows=NIGHT_SOURCES.map(source=>({source,phase:'idle',data:null,stats:null,error:null,job:null,textures:new WeakMap()}));
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const insist=(ok,why)=>{if(!ok)throw Error('Visible night photo: '+why)};
export function visibleNightWeights(elev,wet){
 if(!Number.isFinite(elev)||elev>=-1)return [0,0];
 const w=clamp(Number.isFinite(wet)?wet:0),n=1-smooth(-6,-1,elev);
 return [n*(1-w),n*w];
}
async function decodeClear(row){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);let bytes;
 try{
  const res=await fetch(row.source.url,{credentials:'same-origin',cache:'force-cache',signal:controller.signal});insist(res.ok,'clear source HTTP '+res.status);
  bytes=await res.arrayBuffer();insist(bytes.byteLength===row.source.bytes,'clear source length');
 }finally{clearTimeout(timer);}
 const worker=new Worker(new URL('./visible-night-photo-worker-26ed8a96c599224e.mjs',import.meta.url),{type:'module'});let limit;
 try{
  const q=await new Promise((resolve,reject)=>{limit=setTimeout(()=>reject(Error('Clear night photo decode timeout')),60000);worker.onmessage=e=>{if(e.data?.ok)resolve(e.data);else reject(Error(e.data?.error??'Clear night photo worker rejected input'))};worker.onerror=e=>reject(Error(e.message||'Clear night photo worker failed'));worker.postMessage({key:row.source.key,bytes},[bytes]);});
  insist(q.sourceSHA256===row.source.sha256&&q.packed instanceof Uint32Array&&q.packed.length===NIGHT_WIDTH*NIGHT_UPPER_HEIGHT&&q.stats?.exactUpperPixels===q.packed.length&&q.stats.width===NIGHT_WIDTH&&q.stats.height===NIGHT_UPPER_HEIGHT,'clear worker source proof');
  return {source:row.source,packed:q.packed,stats:q.stats};
 }finally{clearTimeout(limit);worker.terminate();}
}
async function decodeOvercast(row){
 // The existing night PMREM and visible rainy sky share the same exact decoded
 // upper source. No second network request or second parse.
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
 try{return await loadOfficialNight(row.source.key,{signal:controller.signal})}finally{clearTimeout(timer);}
}
function load(row){
 if(row.job||row.phase!=='idle')return row.job;
 row.phase='loading';row.job=(row.source.key==='clear'?decodeClear(row):decodeOvercast(row)).then(q=>{
  insist(q.source===row.source&&q.packed instanceof Uint32Array&&q.packed.length===NIGHT_WIDTH*NIGHT_UPPER_HEIGHT,'verified night source identity');
  row.data=q.packed;row.stats=q.stats;row.phase='decoded';return row;
 }).catch(e=>{row.phase='failed';row.error=String(e?.message??e);return null});
 return row.job;
}
export function preloadVisibleNight(s,wet){
 const w=visibleNightWeights(s?.elev,wet);return Promise.allSettled(rows.filter((r,i)=>w[i]>0).map(load));
}
function nativeTexture(row,DataTexture,renderer){
 if(!row.data)return null;let t=row.textures.get(renderer);if(t)return t;
 // Same native RGB9_E5 linear data format as existing day sky, exact source
 // upper texel dimensions, no recoloring, no generated mip chain.
 t=new DataTexture(row.data,NIGHT_WIDTH,NIGHT_UPPER_HEIGHT,1022,35902);t.name='Official photographed night sky / '+row.source.key;t.colorSpace='srgb-linear';t.flipY=false;t.unpackAlignment=1;t.generateMipmaps=false;t.wrapS=1000;t.wrapT=1001;t.minFilter=t.magFilter=1006;t.needsUpdate=true;
 row.textures.set(renderer,t);row.phase='ready';return t;
}
export function createVisibleNightBinding(DataTexture,V,renderer,clock=()=>performance.now()){
 const uniforms={togeNightWeights:{value:new V()},togeNightFrameAz:{value:0},togeNightClear:{value:null},togeNightOvercast:{value:null}};
 const diag={enabled:false,weights:[0,0],reveal:[0,0],sources:[],sourceOnly:true,bootTexturePrewarms:0,nativeSkyDrawsAdded:0,existingLightingUnchanged:true,fullPhotoUpper:false,normalization:'native analytic clear/cloud gradient angular mean; source highlights bounded by original shader'};
 const missing=[false,false],readyAt=[null,null];let supported=null,visibleUpdate=false;
 function support(){if(supported===null){const gl=renderer.getContext();supported=!!gl&&!gl.isContextLost()&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=NIGHT_WIDTH;}return supported;}
 function warmBeforeView(row,i){try{if(visibleUpdate||!row.data||!support())return;const t=nativeTexture(row,DataTexture,renderer);if(!t||uniforms[slots[i]].value===t)return;uniforms[slots[i]].value=t;if(typeof renderer.initTexture==='function'){renderer.initTexture(t);diag.bootTexturePrewarms++;}}catch(_){/* ordinary native render/fallback remains available */}}
 function diagnostics(){diag.sources=rows.map(row=>({key:row.source.key,phase:row.phase,sourceSHA256:row.source.sha256,sourceURL:row.source.sourceURL,...(row.stats??{}),...(row.data?{gpuBytes:row.data.byteLength,nativeFormat:1022,nativeType:35902}:{}),...(row.error?{error:row.error}:{})}));}
 function update(s,wet){
  const valid=Number.isFinite(s?.elev)&&Number.isFinite(s.x)&&Number.isFinite(s.z),w=valid&&support()?visibleNightWeights(s.elev,wet):[0,0],now=clock();
  const az=valid?Math.atan2(s.z,s.x):0,geo=s?.geographicSolar,frame=geo&&Number.isFinite(geo.x)&&Number.isFinite(geo.z)?az-Math.atan2(geo.z,geo.x):0;
  uniforms.togeNightFrameAz.value=frame;if(w.some(v=>v>0))visibleUpdate=true;
  for(let i=0;i<rows.length;i++){
   const row=rows[i];if(w[i]>0)load(row);const tex=row.data&&support()?nativeTexture(row,DataTexture,renderer):null;if(tex&&uniforms[slots[i]].value!==tex)uniforms[slots[i]].value=tex;
   if(w[i]>0&&!tex)missing[i]=true;if(tex&&missing[i]&&readyAt[i]===null)readyAt[i]=now;
   const reveal=tex?(readyAt[i]===null?1:smooth(0,1200,now-readyAt[i])):0;
   diag.reveal[i]=reveal;diag.weights[i]=tex?w[i]*reveal:0;
  }
  uniforms.togeNightWeights.value.set(diag.weights[0],diag.weights[1],0);diag.enabled=diag.weights.some(x=>x>0);diag.fullPhotoUpper=diag.weights[0]+diag.weights[1]>=1;diag.elev=valid?s.elev:null;diag.frameAz=frame;diagnostics();
 }
 for(let i=0;i<rows.length;i++){const row=rows[i];if(row.data)warmBeforeView(row,i);else if(row.job)row.job.then(()=>warmBeforeView(row,i));}
 diagnostics();return {uniforms,update,diagnostics:diag};
}
// Gains verified from the exact original two source panoramas. Their masked
// angular means match the native analytic clear/cloud gradient; the upper
// cap is the old native procedural clear/moon or cloud radiance maximum.
export const NIGHT_VISIBLE_GLSL=`
uniform sampler2D togeNightClear,togeNightOvercast;
uniform vec3 togeNightWeights;
uniform float togeNightFrameAz;
const float TogeNightPi=3.14159265358979323846;
float togeNightHorizon(vec3 d){return smoothstep(.012,.11,d.y);}
bool togeNightPhotoFull(vec3 d){return togeNightHorizon(d)>=1.&&(togeNightWeights.x+togeNightWeights.y)>=1.;}
vec3 togeNightSample(sampler2D source,vec3 d){
 float phi=atan(d.z,d.x)-togeNightFrameAz,h=asin(clamp(d.y,0.,1.));
 float u=fract(phi/(2.*TogeNightPi)+.5),v=clamp(1.-2.*h/TogeNightPi,.5/256.,1.-.5/256.);
 return texture2D(source,vec2(u,v)).rgb;
}
vec3 togeNightVisible(vec3 d,vec3 analytic,float rain){
 float blend=togeNightHorizon(d);if(blend<=0.||togeNightWeights.x+togeNightWeights.y<=0.)return analytic;
 vec3 color=analytic;
 if(togeNightWeights.x>0.){vec3 photo=min(togeNightSample(togeNightClear,d)*vec3(.014654032006463374,.023847260186916547,.05028998498528666),vec3(2.8198,2.9323,3.184));color+=(photo-analytic)*(togeNightWeights.x*blend);}
 if(togeNightWeights.y>0.){vec3 photo=min(togeNightSample(togeNightOvercast,d)*vec3(.07861084506627466,.09469572086168385,.12573618744702608),vec3(.3596,.3251,.34335))*(1.-.29*clamp(rain,0.,1.));color+=(photo-analytic)*(togeNightWeights.y*blend);}
 return color;
}
`;
