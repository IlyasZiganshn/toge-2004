// Build-time only: compact self-contained static geometry sectors. Shared edge
// vertices are copied bit for bit, including normals and UVs; no simplification,
// physics change, material rebake or runtime generation on the driving thread.
import {planTiles} from './static-terrain-tiles.mjs';
const TYPES={Float32Array,Float64Array,Uint8Array,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array};
export function packSectorGeometry(g,span=192){
 const attrs=Object.entries(g.attributes);
 for(const [k,v] of attrs)if(!v.array||!(v.array.constructor.name in TYPES)||v.isInterleavedBufferAttribute||v.isInstancedBufferAttribute)throw Error('Unsupported sector attribute '+k);
 return planTiles(g,span).map(tile=>{
  const map=new Map(),sourceVertices=[],ids=[],groups=[];
  for(const [materialIndex,part] of tile.parts){
   const start=ids.length;
   for(const v of part){let k=map.get(v);if(k===undefined){k=sourceVertices.length;map.set(v,k);sourceVertices.push(v)}ids.push(k)}
   groups.push({start,count:ids.length-start,materialIndex});
  }
  const index=(sourceVertices.length<=65536?Uint16Array:Uint32Array).from(ids);
  const header={version:1,key:tile.key,bounds:tile.bounds,vertices:sourceVertices.length,triangles:index.length/3,groups:g.groups.length?groups:[],attributes:{},index:null};
  const blocks=[];let offset=0;
  function add(a){const pad=(8-offset%8)%8;if(pad){blocks.push(new Uint8Array(pad));offset+=pad}const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);const spec={type:a.constructor.name,offset,count:a.length,bytes:a.byteLength};blocks.push(b);offset+=b.length;return spec}
  header.index=add(index);
  for(const [k,v] of attrs){const A=v.array.constructor,a=new A(sourceVertices.length*v.itemSize);
   for(let i=0;i<sourceVertices.length;i++){let original=sourceVertices[i]*v.itemSize;for(let j=0;j<v.itemSize;j++)a[i*v.itemSize+j]=v.array[original+j]}
   header.attributes[k]={...add(a),itemSize:v.itemSize,normalized:!!v.normalized};
  }
  const raw=new Uint8Array(offset);let o=0;for(const b of blocks){raw.set(b,o);o+=b.length}
  return {header,raw,sourceVertices};
 });
}
// Worker decoder or build/QA. This does not instantiate Three objects or call GPU.
export function decodeSector(header,bytes){
 if(header.version!==1||bytes.byteOffset%8)throw Error('Invalid aligned static sector');
 const load=spec=>{const A=TYPES[spec?.type];if(!A||spec.offset<0||spec.count<0||spec.bytes!==spec.count*A.BYTES_PER_ELEMENT||spec.offset+spec.bytes>bytes.byteLength||spec.offset%A.BYTES_PER_ELEMENT)throw Error('Invalid sector stream');return new A(bytes.buffer,bytes.byteOffset+spec.offset,spec.count)};
 const index=load(header.index),attributes={};
 if(index.length!==header.triangles*3)throw Error('Invalid sector triangle count');
 for(const [k,spec] of Object.entries(header.attributes)){const a=load(spec);if(a.length!==header.vertices*spec.itemSize)throw Error('Invalid sector vertex count '+k);attributes[k]={array:a,itemSize:spec.itemSize,normalized:spec.normalized}}
 for(const i of index)if(i>=header.vertices)throw Error('Sector index outside vertices');
 return {index,attributes,groups:header.groups,bounds:header.bounds};
}
// Single immutable file per sector: 4-byte magic, 4-byte JSON length,
// UTF-8 material/geometry metadata, padding, then aligned transferable binary.
export function encodePackedSector(header,raw){
 const json=new TextEncoder().encode(JSON.stringify(header)),start=Math.ceil((8+json.length)/8)*8,buffer=new ArrayBuffer(start+raw.byteLength),bytes=new Uint8Array(buffer),v=new DataView(buffer);
 v.setUint32(0,0x544f4745);v.setUint32(4,json.length);bytes.set(json,8);bytes.set(raw,start);return bytes;
}
export function readPackedSector(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<8)throw Error('Incomplete sector resource');
 const v=new DataView(buffer);if(v.getUint32(0)!==0x544f4745)throw Error('Invalid sector magic');
 const n=v.getUint32(4),start=Math.ceil((8+n)/8)*8;if(start>buffer.byteLength)throw Error('Incomplete sector header');
 const header=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,8,n)));
 const raw=new Uint8Array(buffer,start);return {header,...decodeSector(header,raw)};
}
// Encode already compact (e.g. simplified offline LOD) streams in same
// independently loadable format. No native Three dependency.
export function encodeCompactGeometry(key,d){
 const index=d.index,header={version:1,key,bounds:d.bounds,vertices:d.attributes.position.array.length/3,triangles:index.length/3,groups:d.groups,attributes:{},index:null},blocks=[];let offset=0;
 const add=a=>{const pad=(8-offset%8)%8;if(pad){blocks.push(new Uint8Array(pad));offset+=pad}const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),spec={type:a.constructor.name,offset,count:a.length,bytes:a.byteLength};blocks.push(b);offset+=b.length;return spec};
 header.index=add(index);
 for(const [k,v] of Object.entries(d.attributes))header.attributes[k]={...add(v.array),itemSize:v.itemSize,normalized:!!v.normalized};
 const raw=new Uint8Array(offset);let p=0;for(const b of blocks){raw.set(b,p);p+=b.length}
 return encodePackedSector(header,raw)
}
