// Genuine CC0 Poly Haven night photographs; exact original source RGBE bytes.
// Static night PMREM uses the existing Mikage envelope and its original
// energy/bias rules. The daytime HDRI loader and all lighting remain intact.
import {MAIN_NIGHT_HDRI,makeNightEnvelope,makeNightPMREM} from './main-night-hdri-a6d7138eb2666c82.mjs';
export const NIGHT_WIDTH=1024,NIGHT_HEIGHT=512,NIGHT_UPPER_HEIGHT=256;
const ROOT='/toge-2004/assets/hdr/';
export const NIGHT_SOURCES=Object.freeze([
 {key:'clear',file:'qwantani-night-puresky-480d67a67c8d7f8b.hdr',asset:'qwantani_night_puresky',sourcePage:'https://polyhaven.com/a/qwantani_night_puresky',sourceURL:'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/qwantani_night_puresky_1k.hdr',md5:'e8691211295e505f77c8c3bdcf3055d9',sha256:'480d67a67c8d7f8b69fe2334461b2004d7b420a61db1f68fa9043d91ee702b98',bytes:1389258,mean:[0.6495647878776989,0.6411381863821718,0.6439222593437255],exponents:[127,136],peak:155},
 {key:'overcast',file:'kloppenheim-07-puresky-c18aa40364d1b5aa.hdr',asset:'kloppenheim_07_puresky',sourcePage:'https://polyhaven.com/a/kloppenheim_07_puresky',sourceURL:'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloppenheim_07_puresky_1k.hdr',md5:'63a735ad768ed8564fa19a19368ae2f4',sha256:'c18aa40364d1b5aa788f309f1c64d891c386e6f8e7d958c329f7470489e04f8a',bytes:1282823,mean:[0.2955338274650711,0.3316389974699699,0.387111191569726],exponents:[126,132],peak:14}
].map(r=>Object.freeze({...r,url:ROOT+r.file,mean:Object.freeze(r.mean),exponents:Object.freeze(r.exponents),license:'CC0-1.0 https://polyhaven.com/license',authors:'Greg Zaal / Jarod Guest'})));
const insist=(ok,why)=>{if(!ok)throw Error('Night sky source: '+why)};
const lookup=k=>{const source=NIGHT_SOURCES.find(r=>r.key===k);insist(source,'unknown source');return source};
export function unpackNightRGB9E5(p){const f=2**((p>>>27)-24);return [(p&511)*f,((p>>>9)&511)*f,((p>>>18)&511)*f]}
export function decodeOfficialNightRGBE(input,key){
 const source=lookup(key),b=input instanceof Uint8Array?input:new Uint8Array(input),w=NIGHT_WIDTH,h=NIGHT_HEIGHT;
 insist(b.length===source.bytes,'source length');
 const header='#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 512 +X 1024\n';
 insist(new TextDecoder().decode(b.subarray(0,header.length))===header,'source header');
 let o=header.length,lo=255,hi=0,peak=0,weightSum=0;const mean=[0,0,0],scan=new Uint8Array(w*4),packed=new Uint32Array(w*NIGHT_UPPER_HEIGHT);
 const need=k=>insist(o+k<=b.length,'truncated RGBE');
 for(let y=0;y<h;y++){
  need(4);insist(b[o]===2&&b[o+1]===2&&b[o+2]===4&&b[o+3]===0,'scanline '+y);o+=4;
  for(let c=0;c<4;c++){let x=0;while(x<w){need(1);const q=b[o++],k=q>128?q-128:q;insist(k>0&&x+k<=w,'RLE packet');if(q>128){need(1);scan.fill(b[o++],c*w+x,c*w+x+k)}else{need(k);scan.set(b.subarray(o,o+k),c*w+x);o+=k}x+=k}}
  if(y>=NIGHT_UPPER_HEIGHT)continue;
  const theta=Math.PI*(y+.5)/h,weight=Math.cos(theta)*Math.sin(theta);weightSum+=weight*w;
  for(let x=0;x<w;x++){
   const e=scan[3*w+x];lo=Math.min(lo,e);hi=Math.max(hi,e);if(!e){packed[y*w+x]=0;continue}
   const q=Math.max(0,Math.min(31,e-112)),f=2**(e-112-q),r=scan[x]*f,g=scan[w+x]*f,z=scan[2*w+x]*f;
   insist([r,g,z].every(v=>Number.isInteger(v)&&v>=0&&v<=511),'RGB9_E5 exact source representation');
   packed[y*w+x]=((q<<27)|(z<<18)|(g<<9)|r)>>>0;const s=2**(q-24);mean[0]+=r*s*weight;mean[1]+=g*s*weight;mean[2]+=z*s*weight;peak=Math.max(peak,r*s,g*s,z*s);
  }
 }
 insist(o===b.length&&lo===source.exponents[0]&&hi===source.exponents[1]&&peak===source.peak,'source exponent/peak/trailing proof');
 const actualMean=mean.map(v=>v/weightSum);insist(actualMean.every((v,c)=>Math.abs(v/source.mean[c]-1)<1e-10),'source angular mean');
 return {source,packed,stats:Object.freeze({exactUpperPixels:packed.length,width:w,height:NIGHT_UPPER_HEIGHT,sourceExponentRange:[lo,hi],sourcePeakRadiance:peak,sourceUpperMeanRGB:actualMean})};
}
const jobs=new Map();
export function loadOfficialNight(key,{fetcher=globalThis.fetch,signal}={}){
 const source=lookup(key);if(!jobs.has(key))jobs.set(key,(async()=>{
  insist(typeof fetcher==='function'&&globalThis.crypto?.subtle,'verified fetch unavailable');
  const res=await fetcher(source.url,{credentials:'same-origin',cache:'force-cache',signal});insist(res.ok,'HTTP '+res.status);
  const bytes=await res.arrayBuffer();insist(bytes.byteLength===source.bytes,'source size');
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  insist(sha===source.sha256,'source SHA-256');return decodeOfficialNightRGBE(bytes,key);
 })());return jobs.get(key);
}
// Existing night-envelope core reads only the upper half and preserves the
// native analytic lower half byte-for-byte. No second decoded night texture.
export function normalizedNightInput(row){
 insist(row?.source===lookup(row?.source?.key)&&row.packed instanceof Uint32Array&&row.packed.length===NIGHT_WIDTH*NIGHT_UPPER_HEIGHT,'decoded source receipt');
 const {packed,source}=row,rgba=new Float32Array(NIGHT_WIDTH*NIGHT_HEIGHT*4);
 for(let j=0;j<packed.length;j++){const p=packed[j],f=2**((p>>>27)-24),i=j*4;rgba[i]=(p&511)*f/source.mean[0];rgba[i+1]=((p>>>9)&511)*f/source.mean[1];rgba[i+2]=((p>>>18)&511)*f/source.mean[2];rgba[i+3]=1;}
 return {width:NIGHT_WIDTH,height:NIGHT_HEIGHT,rgba};
}
function retag(diag,source){return Object.freeze({...diag,sourceSHA256:source.sha256,source:'Poly Haven '+source.asset+' / genuine photographed night pure sky / CC0',sourceURL:source.sourceURL,sourcePage:source.sourcePage,sourceBytes:source.bytes,sourceUpperMeanRGB:source.mean,realNightPhoto:true,existingNightEnvelope:true,soleNativePMREM:true});}
export function makePhotographicNightEnvelope(row,colors){
 const q=makeNightEnvelope(normalizedNightInput(row),colors);return {...q,diagnostics:retag(q.diagnostics,row.source)};
}
export async function makeMainNightHDRI(pmrem,DataTexture,colors){
 // Static native nighttime ambient retains the low-contrast overcast family;
 // no extra PMREM, no changes to night exposure or actual directional lamps.
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),MAIN_NIGHT_HDRI.fetchTimeoutMs);let row;
 try{row=await loadOfficialNight('overcast',{signal:controller.signal});}finally{clearTimeout(timeout);}
 const q=makeNightPMREM(pmrem,DataTexture,normalizedNightInput(row),colors);q.texture.name='TŌGE / real CC0 nocturnal pure sky, native normalized envelope';return {...q,diagnostics:retag(q.diagnostics,row.source)};
}
