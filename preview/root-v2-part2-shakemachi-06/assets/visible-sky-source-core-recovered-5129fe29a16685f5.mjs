// New source-only recovery, not the lost original file. Original official
// Poly Haven RGBE photographs are unchanged and SHA-pinned. RGB9_E5 retains
// every upper-hemisphere source RGBE radiance value exactly.
export const WIDTH=2048,HEIGHT=512;
export const SKY_SOURCES=Object.freeze([{"key":"clear","file":"kloppenheim_03_puresky-cf28b37889826b2c.hdr","path":"/toge-2004/assets/hdr/visible-sky/kloppenheim_03_puresky-cf28b37889826b2c.hdr","sourceURL":"https://polyhaven.com/a/kloppenheim_03_puresky","sha256":"cf28b37889826b2c9af5059b67110d11fff159d6cef31226ba117034e27c7287","bytes":5324445,"alt":1.0231651855197226,"az":0.6304661038209985,"inner":0.04974188368183839,"outer":0.06544984694978735,"mean":[0.5735511558810488,0.5884519984253638,0.6424840565629549],"exponents":[126,144],"peakRadiance":40192.0},{"key":"overcast","file":"overcast_soil_puresky-5414e1ac0c35e451.hdr","path":"/toge-2004/assets/hdr/visible-sky/overcast_soil_puresky-5414e1ac0c35e451.hdr","sourceURL":"https://polyhaven.com/a/overcast_soil_puresky","sha256":"5414e1ac0c35e451d28595b2a2cba05e2ca301fdeb755b0a469408443093dafc","bytes":4568000,"alt":0.6059224112148283,"az":-0.20708740636456155,"inner":0.0,"outer":0.0,"mean":[1.4964448050812298,1.4831578388031468,1.4898693129232117],"exponents":[127,131],"peakRadiance":5.75},{"key":"twilight","file":"kloppenheim_01_puresky-93ca2257ab8e20f7.hdr","path":"/toge-2004/assets/hdr/visible-sky/kloppenheim_01_puresky-93ca2257ab8e20f7.hdr","sourceURL":"https://polyhaven.com/a/kloppenheim_01_puresky","sha256":"93ca2257ab8e20f71c1ae4680b015e6748af27c909bd3228fb7cd0fdd369611e","bytes":3187954,"alt":0.056757289151768725,"az":0.6151262959421421,"inner":0.05235987755982989,"outer":0.11344640137963143,"mean":[0.8355766897872563,0.9434990475624054,1.2382138896399966],"exponents":[127,136],"peakRadiance":153.0}].map(Object.freeze));
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function smooth(a,b,x){const q=clamp((x-a)/(b-a));return q*q*(3-2*q)}
export function photoWeights(elev,wet){
 if(!Number.isFinite(elev)||elev<=-5)return [0,0,0];
 const w=clamp(Number.isFinite(wet)?wet:0),fade=.9*smooth(-5,-1,elev),tw=1-smooth(2,11,elev);
 return [fade*(1-w)*(1-tw),fade*w,fade*(1-w)*tw];
}
export function warpAltitude(h,captured,reference){
 const r=clamp(reference,Math.PI/180,85*Math.PI/180);
 return h<=r?h*captured/r:captured+(h-r)*(Math.PI*.5-captured)/(Math.PI*.5-r);
}
export function projectedSource(source,h,relativePhi,framePhi,reference){
 const horizon=smooth(.012,.11,Math.sin(h));
 if(source.key==='overcast')return {h,phi:framePhi,mask:horizon};
 const q=warpAltitude(h,source.alt,reference),mu=Math.sin(q)*Math.sin(source.alt)+Math.cos(q)*Math.cos(source.alt)*Math.cos(relativePhi);
 const keep=1-smooth(Math.cos(source.outer),Math.cos(source.inner),mu);
 return {h:q,phi:relativePhi+source.az,mask:horizon*keep};
}
export function unpackRGB9E5(v){const scale=2**((v>>>27)-24);return [(v&511)*scale,((v>>>9)&511)*scale,((v>>>18)&511)*scale]}
const asser=(ok,s)=>{if(!ok)throw Error('Official sky source: '+s)};
export function decodeOfficialRGBE(buffer,source){
 const b=new Uint8Array(buffer);asser(b.length===source.bytes,'size');
 const header='#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1024 +X 2048\n';
 asser(new TextDecoder().decode(b.subarray(0,header.length))===header,'exact source scanline header');
 let i=header.length,min=255,max=0,peak=0,exact=0;const packed=new Uint32Array(WIDTH*HEIGHT),row=new Uint8Array(WIDTH*4);
 for(let y=0;y<1024;y++){
  asser(b[i]===2&&b[i+1]===2&&b[i+2]===8&&b[i+3]===0,'scanline '+y);i+=4;
  for(let c=0;c<4;c++){let x=0;while(x<WIDTH){const code=b[i++];asser(code>0&&i<b.length,'RLE packet');if(code>128){const n=code-128,v=b[i++];asser(x+n<=WIDTH,'RLE run');row.fill(v,c*WIDTH+x,c*WIDTH+x+n);x+=n}else{asser(x+code<=WIDTH&&i+code<=b.length,'RLE literal');row.set(b.subarray(i,i+code),c*WIDTH+x);i+=code;x+=code}}}
  if(y>=HEIGHT)continue;
  for(let x=0;x<WIDTH;x++){const e=row[WIDTH*3+x];min=Math.min(min,e);max=Math.max(max,e);if(!e){packed[y*WIDTH+x]=0;exact++;continue}
   const q=clamp(e-112,0,31),f=2**(e-112-q),r=row[x]*f,g=row[x+WIDTH]*f,z=row[x+2*WIDTH]*f;
   asser([r,g,z].every(v=>Number.isInteger(v)&&v>=0&&v<=511),'not exactly representable RGB9_E5');
   packed[y*WIDTH+x]=(r|(g<<9)|(z<<18)|(q<<27))>>>0;exact++;peak=Math.max(peak,Math.max(r,g,z)*2**(q-24));
  }
 }
 asser(i===b.length&&exact===WIDTH*HEIGHT,'complete source census');asser(min===source.exponents[0]&&max===source.exponents[1]&&peak===source.peakRadiance,'source radiance proof');
 return {packed,stats:{exactUpperPixels:exact,sourceExponentRange:[min,max],sourcePeakRadiance:peak,width:WIDTH,height:HEIGHT}};
}
