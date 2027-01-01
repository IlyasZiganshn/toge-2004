import {SKY_SOURCES,WIDTH,HEIGHT,photoWeights,smooth as skySmooth} from './visible-sky-source-core-recovered-5129fe29a16685f5.mjs';
// New reconstruction of the source-photo binding. No generated sky texture:
// only original verified RGBE source bytes, decoded losslessly to native
// RGB9_E5 upper hemisphere. Shared once per renderer, async source worker.
const slots=['togeSkyClear','togeSkyOvercast','togeSkyTwilight'],gains=['togeSkyGainClear','togeSkyGainOvercast','togeSkyGainTwilight'];
const rows=SKY_SOURCES.map(source=>({source,phase:'idle',stats:null,data:null,error:null,job:null,textures:new WeakMap()}));
function load(row){
 if(row.job||row.phase!=='idle')return row.job;
 row.phase='loading';row.job=(async()=>{
  const r=await fetch(row.source.path,{cache:'force-cache'});if(!r.ok)throw Error('Official photographs HTTP '+r.status);
  const bytes=await r.arrayBuffer();if(bytes.byteLength!==row.source.bytes)throw Error('Official photographs source size');
  const worker=new Worker(new URL('./visible-sky-source-worker-recovered-ac0667acbc5654ef.mjs',import.meta.url),{type:'module'});
  let timer;try{
   const q=await new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(Error('Official sky worker timeout')),60000);worker.onmessage=e=>{if(e.data?.ok)resolve(e.data);else reject(Error(e.data?.error??'Official sky worker rejected source'))};worker.onerror=e=>reject(Error(e.message||'Official sky worker error'));worker.postMessage({key:row.source.key,bytes},[bytes]);});
   if(q.sourceSHA256!==row.source.sha256||!(q.packed instanceof Uint32Array)||q.packed.length!==WIDTH*HEIGHT||q.stats?.exactUpperPixels!==WIDTH*HEIGHT||q.stats.width!==WIDTH||q.stats.height!==HEIGHT)throw Error('Official sky worker proof mismatch');
   row.data=q.packed;row.stats=q.stats;row.phase='decoded';
  }finally{clearTimeout(timer);worker.terminate()}
 })().catch(e=>{row.error=String(e?.message??e);row.phase='failed'});return row.job;
}
// Start only the real source photos selected by existing solar/weather weights;
// worker fetch/decode runs concurrently with native world construction.
export function preloadVisibleSky(s,wet){
 const weights=photoWeights(s?.elev,wet),active=rows.filter((r,i)=>weights[i]>0);
 return Promise.allSettled(active.map(row=>load(row)));
}
function nativeTexture(row,DataTexture,renderer){
 if(!row.data)return null;let t=row.textures.get(renderer);if(t)return t;
 // Three r188: RGBFormat=1022, UnsignedInt5999Type=35902. Native RGB9_E5
 // scene-linear values, not a baked or painted visual image.
 t=new DataTexture(row.data,WIDTH,HEIGHT,1022,35902);t.colorSpace='srgb-linear';t.flipY=false;t.unpackAlignment=1;t.generateMipmaps=false;t.wrapS=1000;t.wrapT=1001;t.minFilter=t.magFilter=1006;t.name='Official photographed sky / '+row.source.key;t.needsUpdate=true;
 row.textures.set(renderer,t);row.phase='ready';return t;
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createVisibleSkyBinding(DataTexture,V,renderer,clock=()=>performance.now()){
 const uniforms={togeSkyWeights:{value:new V()},togeSkySunAz:{value:0},togeSkyFrameAz:{value:0},togeSkyRefAlt:{value:Math.PI/180}};
 for(let i=0;i<3;i++){uniforms[slots[i]]={value:null};uniforms[gains[i]]={value:new V()};}
 const diag={enabled:false,sources:[],weights:[0,0,0],exactNight:true,nativeSkyDrawsAdded:0,existingIBLUnchanged:true,soleAnalyticSolarDisc:true,sourceReconstructed:true,reveal:[0,0,0],bootTexturePrewarms:0};let supported=null,visibleUpdate=false;const missing=[false,false,false],readyAt=[null,null,null];
 function support(){if(supported===null){const gl=renderer.getContext();supported=!!gl&&!gl.isContextLost()&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=WIDTH;}return supported;}
 function warmBeforeView(row,i){if(visibleUpdate||!row.data||!support())return;const t=nativeTexture(row,DataTexture,renderer);if(!t||uniforms[slots[i]].value===t)return;uniforms[slots[i]].value=t;if(typeof renderer.initTexture==='function'){try{renderer.initTexture(t);diag.bootTexturePrewarms++;}catch(_){/* native render still uploads normally */}}}
 function diagnostics(){diag.sources=rows.map(row=>({key:row.source.key,phase:row.phase,sourceSHA256:row.source.sha256,sourceURL:row.source.sourceURL,...(row.stats??{}),...(row.data?{gpuBytes:row.data.byteLength,nativeFormat:1022,nativeType:35902}:{}),...(row.error?{error:row.error}:{})}));}
 function update(s,wet,mean){
  support();const now=clock();
  const elev=s?.elev,valid=Number.isFinite(elev)&&Number.isFinite(s.x)&&Number.isFinite(s.z)&&Array.isArray(mean)&&mean.length===3&&mean.every(q=>Number.isFinite(q)&&q>=0),weights=valid&&supported?photoWeights(elev,wet):[0,0,0];
  const az=valid?Math.atan2(s.z,s.x):0,geo=s?.geographicSolar,frame=geo?az-Math.atan2(geo.z,geo.x):0,ref=valid?clamp(elev*Math.PI/180,Math.PI/180,85*Math.PI/180):Math.PI/180;
  uniforms.togeSkySunAz.value=az;uniforms.togeSkyFrameAz.value=frame;uniforms.togeSkyRefAlt.value=ref;if(weights.some(w=>w>0))visibleUpdate=true;
  for(let i=0;i<3;i++){
   const row=rows[i];if(weights[i]>0)load(row);const tex=row.data&&supported?nativeTexture(row,DataTexture,renderer):null;
   if(tex&&uniforms[slots[i]].value!==tex)uniforms[slots[i]].value=tex;
   if(weights[i]>0&&!tex)missing[i]=true;
   if(tex&&missing[i]&&readyAt[i]===null)readyAt[i]=now;
   const reveal=tex?(readyAt[i]===null?1:skySmooth(0,1200,now-readyAt[i])):0;
   diag.reveal[i]=reveal;diag.weights[i]=tex?weights[i]*reveal:0;
   const q=valid?mean.map((v,k)=>v/row.source.mean[k]):[0,0,0];uniforms[gains[i]].value.set(...q);
  }
  uniforms.togeSkyWeights.value.set(...diag.weights);diag.enabled=diag.weights.some(q=>q>0);diag.exactNight=!Number.isFinite(elev)||elev<=-5;diag.solarAz=az;diag.frameAz=frame;diag.elev=Number.isFinite(elev)?elev:null;diagnostics();
 }
 for(let i=0;i<rows.length;i++){const row=rows[i];if(row.data)warmBeforeView(row,i);else if(row.job)row.job.then(()=>warmBeforeView(row,i));}
 diagnostics();return {uniforms,update,diagnostics:diag};
}
const f=x=>Number(x).toPrecision(16),C=SKY_SOURCES[0],T=SKY_SOURCES[2];
// Visible dome only. Photo orientation uses the observed source solar peak
// and the real native solar azimuth. Horizon and zenith remain fixed by a
// monotone altitude chart. Native analytic direct sun is the single disc.
export const VISIBLE_SKY_GLSL=`
uniform sampler2D togeSkyClear,togeSkyOvercast,togeSkyTwilight;
uniform vec3 togeSkyWeights,togeSkyGainClear,togeSkyGainOvercast,togeSkyGainTwilight;
uniform float togeSkySunAz,togeSkyFrameAz,togeSkyRefAlt;
const float TogeSkyPi=3.14159265358979323846;
vec3 togeSkyPhoto(sampler2D source,float h,float phi){
 float u=fract(phi/(2.*TogeSkyPi)+.5),v=clamp(1.-2.*h/TogeSkyPi,.5/512.,1.-.5/512.);
 return texture2D(source,vec2(u,v)).rgb;
}
float togeSkyWarp(float h,float captured){
 float r=clamp(togeSkyRefAlt,TogeSkyPi/180.,85.*TogeSkyPi/180.);
 return h<=r?h*captured/r:captured+(h-r)*(.5*TogeSkyPi-captured)/(.5*TogeSkyPi-r);
}
float togeSkyKeep(float h,float rel,float captured,float outerCos,float innerCos){
 float mu=sin(h)*sin(captured)+cos(h)*cos(captured)*cos(rel);
 return 1.-smoothstep(outerCos,innerCos,mu);
}
vec3 togeVisibleSky(vec3 d,vec3 analytic){
 if(d.y<=0.||dot(togeSkyWeights,vec3(1.))<=0.)return analytic;
 float horizon=smoothstep(.012,.11,d.y),h=asin(clamp(d.y,0.,1.)),phi=atan(d.z,d.x),rel=phi-togeSkySunAz;
 vec3 color=analytic;
 if(togeSkyWeights.x>0.){float q=togeSkyWarp(h,${f(C.alt)}),keep=togeSkyKeep(q,rel,${f(C.alt)},${f(Math.cos(C.outer))},${f(Math.cos(C.inner))});if(keep>0.)color+=(togeSkyPhoto(togeSkyClear,q,rel+${f(C.az)})*togeSkyGainClear-analytic)*(togeSkyWeights.x*horizon*keep);}
 if(togeSkyWeights.y>0.)color+=(togeSkyPhoto(togeSkyOvercast,h,phi-togeSkyFrameAz)*togeSkyGainOvercast-analytic)*(togeSkyWeights.y*horizon);
 if(togeSkyWeights.z>0.){float q=togeSkyWarp(h,${f(T.alt)}),keep=togeSkyKeep(q,rel,${f(T.alt)},${f(Math.cos(T.outer))},${f(Math.cos(T.inner))});if(keep>0.)color+=(togeSkyPhoto(togeSkyTwilight,q,rel+${f(T.az)})*togeSkyGainTwilight-analytic)*(togeSkyWeights.z*horizon*keep);}
 return color;
}
`;
