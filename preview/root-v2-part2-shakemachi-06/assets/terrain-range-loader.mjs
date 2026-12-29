// Immutable 4MB volume files on the canonical Pages site. Each 384m group
// fetched as a byte range, then verified before any mesh resource is exposed.
import {readPackedSector} from './pack-sector-geometry.mjs';
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
export async function readRangeGroup(url,rec,{fetcher=fetch,signal,wholeBuffer=null}={}){
 if(!(Number.isSafeInteger(rec.offset)&&rec.offset>=0&&Number.isSafeInteger(rec.bytes)&&rec.bytes>0&&rec.bytes<=4*1024*1024))throw Error('Invalid terrain range manifest');
 const end=rec.offset+rec.bytes-1;let buffer;
 if(wholeBuffer){if(!(wholeBuffer instanceof ArrayBuffer)||wholeBuffer.byteLength<=end||wholeBuffer.byteLength>4*1024*1024)throw Error('Invalid verified whole coarse volume slice');buffer=wholeBuffer.slice(rec.offset,end+1)}
 else{const r=await fetcher(url,{headers:{Range:'bytes='+rec.offset+'-'+end},cache:'force-cache',signal});
 if(r.status!==206&&r.status!==200)throw Error('Terrain range HTTP '+r.status);
 buffer=await r.arrayBuffer();
 if(r.status===206){const header=r.headers.get('Content-Range')||'';if(!header.startsWith('bytes '+rec.offset+'-'+end+'/')||buffer.byteLength!==rec.bytes)throw Error('Invalid Pages content range')}
 else{if(buffer.byteLength>4*1024*1024||buffer.byteLength<=end)throw Error('Unexpected full terrain volume');buffer=buffer.slice(rec.offset,end+1)}}
 if(await hex(buffer)!==rec.sha256)throw Error('Terrain group SHA-256 mismatch');
 const view=new DataView(buffer);if(view.getUint32(0)!==0x544f4750)throw Error('Invalid terrain group magic');
 const n=view.getUint32(4),start=Math.ceil((8+n)/8)*8;if(start>buffer.byteLength)throw Error('Terrain group header overflow');
 const h=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,8,n)));
 if(h.version!==1||h.key!==rec.key||!Array.isArray(h.parts)||h.parts.length!==rec.parts)throw Error('Terrain group binding mismatch');
 for(const p of h.parts)if(p.offset<0||p.bytes<=0||start+p.offset+p.bytes>buffer.byteLength)throw Error('Invalid terrain part range');
 return {header:h,buffer,start}
}
export async function extractGroupPart(group,filename){
 const p=group.header.parts.find(x=>x.filename===filename);if(!p)throw Error('Missing requested terrain sector');
 const begin=group.start+p.offset,b=group.buffer.slice(begin,begin+p.bytes);
 if(await hex(b)!==p.sha256)throw Error('Terrain sector SHA-256 mismatch');readPackedSector(b);return b
}
export function makeGroupCache({maxBytes=8*1024*1024,volumeBytesLimit=12*1024*1024,fetcher=fetch}={}){
 const active=new Map(),cached=new Map();let bytes=0,volumeBytes=0;const volumes=new Map(),volumeJobs=new Map();
 async function whole(url,spec){const k=url+'#'+spec.sha256;if(!Number.isInteger(spec.bytes)||spec.bytes<=0||spec.bytes>4*1024*1024||!/^[a-f0-9]{64}$/.test(spec.sha256))throw Error('Invalid pinned coarse volume');if(volumes.has(k))return volumes.get(k);if(volumeJobs.has(k))return volumeJobs.get(k);const job=(async()=>{const r=await fetcher(url,{cache:'force-cache'});if(r.status!==200)throw Error('Coarse volume HTTP '+r.status);const b=await r.arrayBuffer();if(b.byteLength!==spec.bytes||await hex(b)!==spec.sha256)throw Error('Coarse volume hash mismatch');volumes.set(k,b);volumeBytes+=b.byteLength;while(volumeBytes>volumeBytesLimit&&volumes.size>1){const [id,v]=volumes.entries().next().value;volumes.delete(id);volumeBytes-=v.byteLength}return b})().finally(()=>volumeJobs.delete(k));volumeJobs.set(k,job);return job}
 return {async load(url,rec){
  const k=url+'#'+rec.offset+':'+rec.sha256,c=cached.get(k);
  if(c){cached.delete(k);cached.set(k,c);return c}
  if(active.has(k))return active.get(k);
  const task=(rec.wholeVolume?whole(url,rec.wholeVolume).then(b=>readRangeGroup(url,rec,{fetcher,wholeBuffer:b})):readRangeGroup(url,rec,{fetcher})).then(v=>{cached.set(k,v);bytes+=v.buffer.byteLength;while(bytes>maxBytes&&cached.size>1){const [id,x]=cached.entries().next().value;cached.delete(id);bytes-=x.buffer.byteLength}return v}).finally(()=>active.delete(k));
  active.set(k,task);return task
 },snapshot:()=>({cached:cached.size,bytes,inflight:active.size,volumeBytes,volumes:volumes.size}),clear(){cached.clear();volumes.clear();bytes=volumeBytes=0}}
}
