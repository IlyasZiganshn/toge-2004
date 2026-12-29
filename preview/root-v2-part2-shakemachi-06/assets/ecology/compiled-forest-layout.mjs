// Exact offline ecology placement data in compact typed streams. Retain every
// original row property (including provenance/id) and separate layout/
// renderLayout lists; no runtime random generation, root fitting, or scans.
const FIELDS=['x','z','y','h','r','rot','tone','road'],TYPES=['kind','variant','stage'];
const stable=x=>JSON.stringify(x,Object.keys(x).sort()); // ordinary row scalars; nested extras keyed separately below
function canonical(x){if(Array.isArray(x))return x.map(canonical);if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));return x}
export function compileForestLayout(q){
 const lists=['layout','renderLayout','shadowExtra'],dict=new Map(),rows=[],ids={};
 for(const key of lists){ids[key]=Uint32Array.from(q[key].map(r=>{const k=JSON.stringify(canonical(r));let i=dict.get(k);if(i===undefined){i=rows.length;rows.push(r);dict.set(k,i)}return i}))}
 const f=new Float64Array(rows.length*FIELDS.length),t=new Uint8Array(rows.length*TYPES.length),extra=[];
 for(let i=0;i<rows.length;i++){const r=rows[i];for(let j=0;j<FIELDS.length;j++){const v=r[FIELDS[j]];if(!Number.isFinite(v))throw Error('Invalid exact native placement field '+FIELDS[j]);f[i*FIELDS.length+j]=v}
  for(let j=0;j<TYPES.length;j++){const v=r[TYPES[j]];if(!Number.isInteger(v)||v<0||v>255)throw Error('Invalid exact native placement kind');t[i*TYPES.length+j]=v}
  const e={};for(const [k,v] of Object.entries(r))if(!FIELDS.includes(k)&&!TYPES.includes(k))e[k]=v;extra.push(e);
 }
 const h={version:1,rows:rows.length,extra,stats:q.stats,streams:{}},parts=[];let size=0;
 for(const [k,a] of Object.entries({f,t,...ids})){const pad=(8-size%8)%8;if(pad){parts.push(new Uint8Array(pad));size+=pad}const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);h.streams[k]={type:a.constructor.name,offset:size,count:a.length,bytes:b.byteLength};parts.push(b);size+=b.byteLength}
 const meta=new TextEncoder().encode(JSON.stringify(h)),start=Math.ceil((8+meta.length)/8)*8,out=new Uint8Array(start+size),v=new DataView(out.buffer);v.setUint32(0,0x544f474c);v.setUint32(4,meta.length);out.set(meta,8);let pos=start;for(const p of parts){out.set(p,pos);pos+=p.byteLength}
 return out
}
export function readCompiledForestLayout(buffer){
 const v=new DataView(buffer);if(v.getUint32(0)!==0x544f474c)throw Error('Wrong forest layout asset');
 const n=v.getUint32(4),start=Math.ceil((8+n)/8)*8,h=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(new Uint8Array(buffer,8,n)));
 if(h.version!==1||start>buffer.byteLength||h.extra.length!==h.rows)throw Error('Native forest layout header mismatch');
 const types={Float64Array,Uint8Array,Uint32Array},a=k=>{const s=h.streams[k],A=types[s?.type];if(!A||s.bytes!==s.count*A.BYTES_PER_ELEMENT||s.offset<0||start+s.offset+s.bytes>buffer.byteLength)throw Error('Forest layout buffer range');return new A(buffer,start+s.offset,s.count)},f=a('f'),t=a('t');
 if(f.length!==h.rows*FIELDS.length||t.length!==h.rows*TYPES.length)throw Error('Forest layout numeric size mismatch');
 const row=i=>{if(i>=h.rows)throw Error('Forest row index');const r={...h.extra[i]};for(let j=0;j<FIELDS.length;j++)r[FIELDS[j]]=f[i*FIELDS.length+j];for(let j=0;j<TYPES.length;j++)r[TYPES[j]]=t[i*TYPES.length+j];return r};
 const result={version:1,stats:h.stats};for(const k of ['layout','renderLayout','shadowExtra'])result[k]=Array.from(a(k),row);return result
}
