// Main TŌGE (night-only) physically bounded HDRI environment.
// The source is a real CC0 daylight capture; it is NOT a real nocturnal photo.
// Only its cloud-scale relative luminance modulates the existing dark night
// environment. Never touches visible sky, lights, time, weather or physics.
import { HDRI_SOURCE, loadTogeHDRI } from './toge-hdri-a450f37d329a8db1.mjs';
export const MAIN_NIGHT_HDRI=Object.freeze({mix:0.45,fixtureShadowRadius:1.5,baseFixtureShadowRadius:1,fetchTimeoutMs:9000});
const sat=x=>Math.min(1,Math.max(0,x)),smooth=x=>{x=sat(x);return x*x*(3-2*x)};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const f32=new Float32Array(1),u32=new Uint32Array(f32.buffer);
function half(x){
 f32[0]=x;const bits=u32[0],ex=((bits>>>23)&255)-112,m=bits&0x7fffff;
 if(ex<=0){if(ex<-10)return 0;const x=(m|0x800000)>>(1-ex);return (x+0xfff+((x>>13)&1))>>13;}
 if(ex>=31)return 0x7bff;
 let rounded=m+0xfff+((m>>13)&1);return ((ex+(rounded>=0x800000?1:0))<<10)|((rounded>>13)&1023);
}
export function fromHalf(x){const exp=(x>>>10)&31,m=x&1023;return exp?2**(exp-15)*(1+m/1024):m*2**-24}
const baseAt=(dy,colors)=>{const t=Math.pow(Math.abs(dy),dy>0?.6:.45),e=dy>0?colors[0]:colors[2];return colors[1].map((v,c)=>v+(e[c]-v)*t)};
// Source decode is north/top-first; native EquirectangularReflectionMapping
// expects v=0 at south, so the actual uploaded rows are explicitly reversed.
// The output is pure linear RGBA16F, with no tone-map or sRGB reinterpretation.
export function makeNightEnvelope(decoded,colors){
 const {width:w,height:h,rgba}=decoded||{};
 if(w!==HDRI_SOURCE.width||h!==HDRI_SOURCE.height||!(rgba instanceof Float32Array)||rgba.length!==4*w*h)throw Error('Invalid normalized HDRI data');
 if(!Array.isArray(colors)||colors.length!==3||colors.some(v=>!Array.isArray(v)||v.length!==3||v.some(x=>!Number.isFinite(x)||x<=0||x>.1)))throw Error('Invalid native night gradient');
 const detail=new Float32Array(w*h),row=[],sum=[0,0,0],den=[0,0,0],prev=[0,0,0],next=[0,0,0],before=[0,0,0],after=[0,0,0];
 for(let y=0;y<h;y++){
  const theta=Math.PI*(y+.5)/h,dy=Math.cos(theta),base=baseAt(dy,colors);
  // A smooth fade to zero in the horizon belt leaves ground/horizon continuous.
  const mix=dy>0?MAIN_NIGHT_HDRI.mix*smooth((dy-.025)/.225):0,weight=Math.max(0,dy)*Math.sin(theta);row.push({base,mix,weight,dy});
  if(dy<=0)continue;
  for(let x=0;x<w;x++){
   const i=(y*w+x)*4,l=.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2];
   if(!Number.isFinite(l)||l<0)throw Error('Invalid HDRI luminance');const v=clamp(l,.35,2.15);detail[y*w+x]=v;
   for(let c=0;c<3;c++){const q=base[c]*weight;prev[c]+=q;sum[c]+=q*mix*detail[y*w+x];den[c]+=q*mix;}
  }
 }
 const center=sum.map((v,c)=>v/den[c]),data=new Uint16Array(4*w*h);let maxLowerHalfDelta=0,minFactor=1,maxFactor=1,maxValue=0,changedUpper=0;
 for(let y=0;y<h;y++){
  const {base,mix,weight,dy}=row[y];for(let x=0;x<w;x++){
   const i=((h-1-y)*w+x)*4,d=detail[y*w+x];let changed=false;
   for(let c=0;c<3;c++){
    const factor=1+mix*(d-center[c]),v=base[c]*factor,q=half(v),old=half(base[c]);data[i+c]=q;maxValue=Math.max(maxValue,fromHalf(q));
    if(dy>0){minFactor=Math.min(minFactor,factor);maxFactor=Math.max(maxFactor,factor);next[c]+=v*weight;before[c]+=fromHalf(old)*weight;after[c]+=fromHalf(q)*weight;changed||=q!==old;}
    else maxLowerHalfDelta=Math.max(maxLowerHalfDelta,Math.abs(q-old));
   }
   if(changed)changedUpper++;
   data[i+3]=0x3c00;
  }
 }
 const relative=after.map((v,c)=>v/before[c]-1),analyticRelative=next.map((v,c)=>v/prev[c]-1);
 if(maxLowerHalfDelta!==0||relative.some(x=>Math.abs(x)>.0005)||analyticRelative.some(x=>Math.abs(x)>1e-9)||minFactor<=0||maxValue>.1||changedUpper<.1*w*h)throw Error('HDRI night normalization did not preserve native ambient');
 return {data,width:w,height:h,diagnostics:Object.freeze({sourceSHA256:HDRI_SOURCE.sha256,source:'Poly Haven Overcast Soil Pure Sky / CC0 (daylight capture, dark night envelope)',mix:MAIN_NIGHT_HDRI.mix,upperRelativeRGB:relative,upperAnalyticRelativeRGB:analyticRelative,lowerHalfDelta:maxLowerHalfDelta,changedUpperPixels:changedUpper,totalUpperPixels:w*h/2,minFactor,maxFactor,maxLinearRGB:maxValue,angularMeanCenterRGB:center,realNightPhoto:false})};
}
export function makeNightPMREM(pmrem,DataTexture,decoded,colors){
 if(typeof pmrem?.fromEquirectangular!=='function'||typeof DataTexture!=='function')throw Error('Native PMREM unavailable');
 const {data,width,height,diagnostics}=makeNightEnvelope(decoded,colors);
 const raw=new DataTexture(data,width,height,1023,1016);raw.name='TŌGE / shared CC0 sky, normalized night envelope';raw.mapping=303;raw.wrapS=1000;raw.wrapT=1001;raw.minFilter=raw.magFilter=1006;raw.flipY=false;raw.generateMipmaps=false;raw.colorSpace='srgb-linear';raw.needsUpdate=true;
 let target;
 try{target=pmrem.fromEquirectangular(raw);}finally{raw.dispose();}
 if(!target?.texture?.isPMREMTexture||!target.texture.isRenderTargetTexture){target?.dispose?.();throw Error('Invalid native PMREM target');}
 target.texture.name='TŌGE / CC0 real HDRI night-envelope PMREM';
 return {target,texture:target.texture,diagnostics};
}
export async function makeMainNightHDRI(pmrem,DataTexture,colors){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),MAIN_NIGHT_HDRI.fetchTimeoutMs);
 let decoded;
 try{decoded=await loadTogeHDRI((url,options)=>fetch(url,{...options,signal:controller.signal}));}finally{clearTimeout(timeout);}
 return makeNightPMREM(pmrem,DataTexture,decoded,colors);
}
