// Shared, original RGBE loader for the exact CC0 Poly Haven HDRI used only
// in the indirect lighting probe. No network request to an external host,
// no new direct emitter, and no panorama in the visible background.
export const HDRI_SOURCE=Object.freeze({
 url:'/toge-2004/assets/hdr/overcast-soil-puresky-2dbbbbb1323a8e89.hdr',
 width:1024,height:512,bytes:1195816,
 sha256:'2dbbbbb1323a8e8989db2e8306bd13099b215539e5adba41b85738a250a7904e',
 upperMeanRGB:Object.freeze([1.4964367444844613,1.483153402578305,1.4898716479589624])
});
export function decodeHDRI_RGBE(input){
 const b=input instanceof Uint8Array?input:new Uint8Array(input),{width:w,height:h,upperMeanRGB:n}=HDRI_SOURCE;
 if(b.length!==HDRI_SOURCE.bytes)throw Error('Unexpected HDRI byte length');
 const header='#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 512 +X 1024\n',prefix=new TextDecoder().decode(b.subarray(0,header.length));if(prefix!==header)throw Error('Unexpected HDRI Radiance header');
 let o=header.length;const scan=new Uint8Array(4*w),rgba=new Float32Array(4*w*h),need=k=>{if(o+k>b.length)throw Error('Truncated HDRI scanline')};
 for(let y=0;y<h;y++){
  need(4);if(b[o]!==2||b[o+1]!==2||b[o+2]!==4||b[o+3]!==0)throw Error('Invalid HDRI scanline width');o+=4;
  for(let c=0;c<4;c++){let x=0;while(x<w){need(1);const q=b[o++],k=q>128?q-128:q;if(!k||x+k>w)throw Error('Invalid HDRI RLE run');
   if(q>128){need(1);scan.fill(b[o++],c*w+x,c*w+x+k)}else{need(k);scan.set(b.subarray(o,o+k),c*w+x);o+=k}x+=k}}
  for(let x=0;x<w;x++){const i=(y*w+x)*4,e=scan[3*w+x],f=e?2**(e-136):0;for(let c=0;c<3;c++)rgba[i+c]=scan[c*w+x]*f/n[c];rgba[i+3]=1}
 }
 if(o!==b.length)throw Error('Unexpected HDRI trailing bytes');
 return {width:w,height:h,rgba};
}
let cached;
export function loadTogeHDRI(fetcher=globalThis.fetch){
 if(!cached)cached=(async()=>{
  if(typeof fetcher!=='function'||!globalThis.crypto?.subtle)throw Error('HDRI secure fetch unavailable');
  const r=await fetcher(HDRI_SOURCE.url,{credentials:'same-origin',cache:'force-cache'});if(!r.ok)throw Error('HDRI HTTP '+r.status);
  const b=await r.arrayBuffer();
  if(b.byteLength!==HDRI_SOURCE.bytes)throw Error('HDRI size mismatch');
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
  if(digest!==HDRI_SOURCE.sha256)throw Error('HDRI SHA mismatch');return decodeHDRI_RGBE(b);
 })();
 return cached;
}
// Native Three DataTexture constructor injected by caller. RGBAFormat
// 1023, FloatType 1015, NearestFilter 1003, Repeat/Clamp 1000/1001.
// Manual bilinear fetch in the probe shader needs no FLOAT_LINEAR extension.
export function makeHDRITexture(DataTexture,decoded){
 if(typeof DataTexture!=='function'||decoded?.width!==HDRI_SOURCE.width||decoded?.height!==HDRI_SOURCE.height||!(decoded.rgba instanceof Float32Array)||decoded.rgba.length!==4*decoded.width*decoded.height)throw Error('Native HDRI data texture unavailable');
 const t=new DataTexture(decoded.rgba,decoded.width,decoded.height,1023,1015);
 t.name='Poly Haven CC0 / Overcast Soil Pure Sky (linear normalized HDRI)';
 t.minFilter=t.magFilter=1003;t.wrapS=1000;t.wrapT=1001;t.flipY=false;t.generateMipmaps=false;t.colorSpace='';t.needsUpdate=true;return t;
}
const clamp01=x=>Math.max(0,Math.min(1,x));
export function hdriWeight(elev,peak=.50){const t=clamp01((elev-2)/12);return peak*t*t*(3-2*t)}
// Upper sky only. Per-channel normalization makes incoming cosine-weighted
// irradiance of the real map equal to PI; caller scales by existing native
// skyIrradiance / PI. This is substituted into, not added over, analytic IBL.
export const HDRI_PROBE_GLSL=`
uniform sampler2D togeHDRI;
uniform vec3 togeSkyScale;
uniform float togeHDRIWeight;
vec3 togeHDRISample(vec3 d){
 vec2 uv=vec2(atan(d.z,d.x)*.1591549430918953+.5,.5-asin(clamp(d.y,-1.,1.))*.3183098861837907);
 vec2 size=vec2(1024.,512.),p=uv*size-.5,a=fract(p),base=(floor(p)+.5)/size,px=1./size;
 vec3 c0=mix(texture2D(togeHDRI,base).rgb,texture2D(togeHDRI,base+vec2(px.x,0.)).rgb,a.x);
 vec3 c1=mix(texture2D(togeHDRI,base+vec2(0.,px.y)).rgb,texture2D(togeHDRI,base+px).rgb,a.x);
 return mix(c0,c1,a.y)*togeSkyScale;
}
vec3 togeIndirectSky(vec3 d,vec3 analytic){
 if(d.y<0.||togeHDRIWeight<=0.)return analytic;
 return mix(analytic,togeHDRISample(d),clamp(togeHDRIWeight,0.,1.));
}`;
