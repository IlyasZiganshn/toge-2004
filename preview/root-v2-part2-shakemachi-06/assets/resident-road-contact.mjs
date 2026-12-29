// Offline packing of exact native contact triangle layers, preserving each
// source provider's grid, tolerance, triangle traversal and priority.
export function packRoadContact(layers){
 const h={version:1,layers:[],ids:[]},idMap=new Map(),parts=[];let size=0;
 const add=a=>{const pad=(8-size%8)%8;if(pad){parts.push(new Uint8Array(pad));size+=pad}const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),s={offset:size,count:a.length,type:a.constructor.name};parts.push(b);size+=b.byteLength;return s};
 for(const layer of layers){const {triangles,cell,epsilon,name}=layer;if(!(cell>0&&epsilon>0)||!Array.isArray(triangles))throw Error('Invalid road layer '+name);
  const coords=new Float64Array(triangles.length*10),slots=new Uint8Array(triangles.length),arms=new Uint16Array(triangles.length),bins=new Map();
  triangles.forEach((t,i)=>{const {A,B,C,det}=t;if(![...A,...B,...C,det].every(Number.isFinite)||!det||typeof t.id!=='string'||![0,1].includes(t.slot))throw Error('Invalid native road face');
   coords.set([...A,...B,...C,det],i*10);slots[i]=t.slot;
   let a=idMap.get(t.id);if(a===undefined){a=h.ids.length;idMap.set(t.id,a);h.ids.push(t.id)}arms[i]=a;
   for(let x=Math.floor(Math.min(A[0],B[0],C[0])/cell);x<=Math.floor(Math.max(A[0],B[0],C[0])/cell);x++)for(let z=Math.floor(Math.min(A[2],B[2],C[2])/cell);z<=Math.floor(Math.max(A[2],B[2],C[2])/cell);z++){const k=x+','+z;let b=bins.get(k);if(!b)bins.set(k,b=[]);b.push(i)}
  });
  const bcoords=new Int32Array(bins.size*2),offsets=new Uint32Array(bins.size+1),ids=new Uint32Array([...bins.values()].reduce((n,a)=>n+a.length,0));let k=0,offset=0;
  for(const [key,arr] of bins){bcoords.set(key.split(',').map(Number),k*2);offsets[k]=offset;ids.set(arr,offset);offset+=arr.length;k++}offsets[k]=offset;
  h.layers.push({name,cell,epsilon,faces:triangles.length,bins:bins.size,coords:add(coords),slots:add(slots),arms:add(arms),bcoords:add(bcoords),offsets:add(offsets),ids:add(ids)});
 }
 const metadata=new TextEncoder().encode(JSON.stringify(h)),start=Math.ceil((8+metadata.length)/8)*8,out=new Uint8Array(start+size),view=new DataView(out.buffer);view.setUint32(0,0x54524744);view.setUint32(4,metadata.length);out.set(metadata,8);let offset=start;for(const b of parts){out.set(b,offset);offset+=b.length}
 return out
}
export function readRoadContact(buffer){
 const v=new DataView(buffer);if(v.getUint32(0)!==0x54524744)throw Error('Invalid contact resource');
 const n=v.getUint32(4),start=Math.ceil((8+n)/8)*8,h=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,8,n)));
 if(h.version!==1||start>buffer.byteLength)throw Error('Invalid contact version');
 const types={Float64Array,Uint8Array,Uint16Array,Uint32Array,Int32Array};
 const arr=s=>{const A=types[s.type];if(!A||s.offset<0||s.count<0||s.offset+s.count*A.BYTES_PER_ELEMENT>buffer.byteLength-start)throw Error('Contact data out of bounds');return new A(buffer,start+s.offset,s.count)};
 const out=[];
 for(const l of h.layers){const coords=arr(l.coords),slots=arr(l.slots),arms=arr(l.arms),bcoords=arr(l.bcoords),offsets=arr(l.offsets),triIds=arr(l.ids),bins=new Map();
  if(coords.length!==l.faces*10||slots.length!==l.faces||arms.length!==l.faces||offsets.length!==l.bins+1||bcoords.length!==l.bins*2||offsets[l.bins]!==triIds.length)throw Error('Contact index size mismatch');
  for(let i=0;i<l.bins;i++)bins.set(bcoords[i*2]+','+bcoords[i*2+1],i);
  const hit=(x,z)=>{const bin=bins.get(Math.floor(x/l.cell)+','+Math.floor(z/l.cell));if(bin===undefined)return null;let best=null;
   for(let j=offsets[bin];j<offsets[bin+1];j++){const i=triIds[j],o=i*10,ax=coords[o],ay=coords[o+1],az=coords[o+2],bx=coords[o+3],by=coords[o+4],bz=coords[o+5],cx=coords[o+6],cy=coords[o+7],cz=coords[o+8],det=coords[o+9];
    const t=((x-ax)*(cz-az)-(cx-ax)*(z-az))/det,w=((bx-ax)*(z-az)-(x-ax)*(bz-az))/det,u=1-t-w;
    if(Math.min(u,t,w)<-l.epsilon)continue;const y=u*ay+t*by+w*cy;
    if(!best||y>best.y)best={y,arm:h.ids[arms[i]],surface:slots[i]===1?'gravel':'asphalt',normalX:((by-ay)*(cz-az)-(cy-ay)*(bz-az))/det,normalZ:((bx-ax)*(cy-ay)-(cx-ax)*(by-ay))/det};
   }return best
  };out.push({name:l.name,faces:l.faces,hit});
 }
 const regional=out.filter(x=>x.name!=='connector'),connector=out.find(x=>x.name==='connector');if(!connector)throw Error('Missing continuous road connector');
 return {header:h,regional:{hit(x,z){for(const l of regional){const q=l.hit(x,z);if(q)return q}return null}},connector,providers:out}
}
// Ready-to-use resident road physics asset. Verify bytes before adopting.
// Can call in a dedicated worker; decoder maps bin index in a few milliseconds.
export async function loadResidentRoadContact(url,{sha256='63246256efa70a4d9e2c208c7ed24c371bf9c948e500a0cdffd2fd589e5d4bdf',signal}={}){
 const response=await fetch(url,{signal,cache:'force-cache'});if(!response.ok||!response.body)throw Error('Road physics HTTP '+response.status);
 const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const sum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))).map(v=>v.toString(16).padStart(2,'0')).join('');
 if(sum!==sha256)throw Error('Road physics checksum mismatch');
 return readRoadContact(buffer)
}
