const types={Float32Array,Float64Array,Uint8Array,Uint32Array};
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
export function readForestSector(buffer){
 const v=new DataView(buffer);if(v.getUint32(0)!==0x544f4746)throw Error('Invalid forest sector magic');
 const n=v.getUint32(4),start=Math.ceil((8+n)/8)*8,h=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,8,n)));
 if(h.version!==1||start>buffer.byteLength)throw Error('Forest sector header mismatch');const streams={};
 for(const [key,s] of Object.entries(h.streams)){const A=types[s.type];if(!A||s.offset<0||s.count<0||s.bytes!==s.count*A.BYTES_PER_ELEMENT||start+s.offset+s.bytes>buffer.byteLength)throw Error('Forest sector stream bounds');streams[key]=new A(buffer,start+s.offset,s.count)}
 if(streams.matrix.length!==h.trees*16||streams.color.length!==h.trees*3||streams.tile.length!==h.trees||streams.detail.length!==h.rows*7||streams.type.length!==h.rows*3||streams.index.length!==h.rows)throw Error('Forest asset count mismatch');
 return {header:h,...streams};
}
export async function fetchForestSector(url,rec,{fetcher=fetch,signal}={}){
 const r=await fetcher(url,{signal,cache:'force-cache'});if(!r.ok||!r.body)throw Error('Forest sector HTTP '+r.status);
 const compressed=await r.arrayBuffer();if(compressed.byteLength!==rec.bytes||await hex(compressed)!==rec.gzipSHA256)throw Error('Forest compressed asset checksum');
 const buffer=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 if(buffer.byteLength!==rec.rawBytes||await hex(buffer)!==rec.sha256)throw Error('Forest sector native data checksum');
 const d=readForestSector(buffer);if(d.header.key!==rec.key)throw Error('Forest sector coordinate binding');return buffer;
}
