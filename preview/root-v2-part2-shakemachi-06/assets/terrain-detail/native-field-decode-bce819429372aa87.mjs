// Reversible immutable CPU field asset loader. No geometry or GL. The
// predictor saves transfer and is exactly inverted; all native raw bytes are
// verified before any material or texture is made.
const sha=async bytes=>[...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function decodeNativeField(record,compressed){
 if(!(record?.width>0&&record?.height>0&&record.rawBytes===record.width*record.height*4)||record.rawBytes>80*1024*1024)throw Error('Invalid native material field dimensions');
 const src=compressed instanceof ArrayBuffer?compressed:compressed.buffer.slice(compressed.byteOffset,compressed.byteOffset+compressed.byteLength);
 if(src.byteLength!==record.gzipBytes||await sha(src)!==record.gzipSHA256)throw Error('Native material field compressed signature changed '+record.filename);
 if(typeof DecompressionStream!=='function')throw Error('Native material field gzip unavailable');
 const payload=await new Response(new Blob([src]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();let raw;
 if(record.encoding==='rgb-planar-predictor-v1'){
  const w=record.width,h=record.height,n=w*h,src=new Uint8Array(payload),modes=record.predictors;
  if(!record.alphaOpaque||record.alpha!==false||payload.byteLength!==n*3||payload.byteLength!==record.payloadBytes||!Array.isArray(modes)||modes.length!==3||modes.some(x=>!['none','dx','dy','dxy'].includes(x)))throw Error('Unsupported native field predictor');
  const dst=new Uint8Array(n*4);for(let i=3;i<dst.length;i+=4)dst[i]=255;
  for(let c=0;c<3;c++){
   const mode=modes[c],at=n*c;
   if(mode==='dy'){for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){const p=k*4+c;dst[p]=src[at+k]+(y?dst[p-w*4]:0)}}
   else if(mode==='dx'){for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){const p=k*4+c;dst[p]=src[at+k]+(x?dst[p-4]:0)}}
   else if(mode==='dxy'){for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){const p=k*4+c;dst[p]=src[at+k]+(x?dst[p-4]:0)+(y?dst[p-w*4]:0)-(x&&y?dst[p-w*4-4]:0)}}
   else for(let k=0;k<n;k++)dst[k*4+c]=src[at+k];
  }raw=dst.buffer;
 }else if(record.encoding===undefined||record.encoding==='rgba-gzip-v1')raw=payload;
 else throw Error('Unsupported native material field encoding');
 if(raw.byteLength!==record.rawBytes||await sha(raw)!==record.rawSHA256)throw Error('Native material field decoded signature changed '+record.filename);
 return raw;
}
export async function decodeNativeFields(manifest,fetchBytes){
 const required=['vergeAtlas','vergeLookup','forest','lake'];if(required.some(k=>!manifest?.fields?.[k])||typeof fetchBytes!=='function')throw Error('Native material field manifest incomplete');
 const result={};
 // Small assets and one large atlas may arrive together, but decode each
 // sequentially so transient replacement buffers stay bounded in Worker's RAM.
 // Start all fetches without serial network latency.
 const encoded=await Promise.all(required.map(k=>fetchBytes(manifest.fields[k].filename)));for(let i=0;i<required.length;i++){const k=required[i];result[k]=await decodeNativeField(manifest.fields[k],encoded[i]);}return result;
}
