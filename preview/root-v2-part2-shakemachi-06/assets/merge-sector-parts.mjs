// Worker-side merge for parts sharing the actual native material identity.
// Source positions/normal/UV/color arrays bit-exact; no transform needed
// because captured regional terrain sources all have identity local matrix.
export function mergeSectorParts(parts,keyFor){
 const groups=new Map();
 for(const part of parts){const key=keyFor(part.source),d=part.decoded;if(key==null||!d?.attributes?.position)throw Error('Missing native sector material binding');
  // Multiple material slots require classification before merge, not guessed.
  if(d.groups?.length)throw Error('Multi-material part needs separate binding');
  let a=groups.get(key);if(!a)groups.set(key,a=[]);a.push(part)
 }
 const result=[];
 for(const [material,items] of groups){const first=items[0].decoded,keys=Object.keys(first.attributes).sort();let count=0,indexCount=0;const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(const {decoded:d} of items){count+=d.attributes.position.array.length/3;indexCount+=d.index.length;for(let i=0;i<6;i++)bounds[i]=(i<3?Math.min:Math.max)(bounds[i],d.bounds[i]);if(Object.keys(d.attributes).sort().join('|')!==keys.join('|'))throw Error('Native attributes differ between material parts')}
  const index=new (count<=65536?Uint16Array:Uint32Array)(indexCount),attributes={};let off=0,base=0;
  for(const {decoded:d} of items){for(let i=0;i<d.index.length;i++)index[off+i]=base+d.index[i];off+=d.index.length;base+=d.attributes.position.array.length/3}
  for(const k of keys){const a=first.attributes[k],v=new a.array.constructor(count*a.itemSize);let offset=0;for(const {decoded:d} of items){const f=d.attributes[k];if(f.itemSize!==a.itemSize||f.normalized!==a.normalized||f.array.constructor!==a.array.constructor)throw Error('Native material streams incompatible');v.set(f.array,offset);offset+=f.array.length}attributes[k]={array:v,itemSize:a.itemSize,normalized:!!a.normalized}}
  result.push({material,index,attributes,bounds,groups:[],sourceParts:items.length});
 }
 return result
}
