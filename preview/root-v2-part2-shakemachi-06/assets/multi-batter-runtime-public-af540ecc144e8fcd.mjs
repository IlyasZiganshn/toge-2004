// Extend (never replace) the previously verified Lake s1500 support.
// Every additional support owns a distinct exact existing native terrain
// group/material bank. Same geometry in coarse and detail; no new draw.
import {appendLakeBatter,verifyLakeBatterReceipt,lakeBatterProof,prepareLakeBatterRoots,verifyLakeBatterRender,verifyLakeBatterShadow} from './lake-batter-runtime-public-890b6c4995192e9d.mjs';
import {LAKE_BATTER_DATA} from './lake-batter-data-ea926219cdf3453a.mjs';
import {NEXT_BATTERS} from './next-batter-data-8ef2d104f97854b0.mjs';
const attrs=['color','normal','position','uv','uv1'],constructors={Float32Array,Uint16Array},GROUPS=new Map,ROOTS=new Map,ROOTS_FIRST=new Set(LAKE_BATTER_DATA.roots.map(r=>r.index));
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
const sameBounds=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===6&&equal(a,b);
const inside=(a,b)=>a.every((v,i)=>i<3?v>=b[i]-1e-5:v<=b[i]+1e-5);
const rowMatches=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>Object.is(a[k],v));
function freezeTree(x){if(x&&typeof x==='object'){Object.values(x).forEach(freezeTree);Object.freeze(x)}return x}
for(const d of NEXT_BATTERS){
 if(GROUPS.has(d.groupKey)||d.groupKey===LAKE_BATTER_DATA.groupKey||d.sourceRoadSHA!==LAKE_BATTER_DATA.sourceRoadSHA||d.sourceForestSHA!==LAKE_BATTER_DATA.sourceForestSHA||d.material!==0||!d.faces||!d.vertices||Object.keys(d.groupPins).length!==2)throw Error('Additional support group census mismatch');
 freezeTree(d);
 const proof=Object.freeze({section:d.section,key:d.groupKey,material:d.material,faces:d.faces,vertices:d.vertices,sourceRoadSHA:d.sourceRoadSHA,sourceForestSHA:d.sourceForestSHA,sourceProofSHA:d.sourceProofSHA,rootRows:d.roots.length,treeRows:0});
 GROUPS.set(d.groupKey,{d,proof,payload:null});
 for(const r of d.roots){if(ROOTS.has(r.index)||ROOTS_FIRST.has(r.index)||r.index>=118946||r.expected.kind<3||r.packed||!Number.isFinite(r.newY))throw Error('Additional support root disjoint low-plant requirement');ROOTS.set(r.index,r)}
}
export const nextBatterProof=Object.freeze({faces:NEXT_BATTERS.reduce((n,d)=>n+d.faces,0),vertices:NEXT_BATTERS.reduce((n,d)=>n+d.vertices,0),rootRows:ROOTS.size,treeRows:0,groups:Object.freeze([...GROUPS.values()].map(x=>x.proof))});
if(nextBatterProof.faces!==1936||nextBatterProof.vertices!==1230||nextBatterProof.rootRows!==73||GROUPS.size!==2)throw Error('Unexpected approved additional support budget');
async function loadData(entry){return entry.payload??=(async()=>{
 const d=entry.d,A={};for(const k of attrs){const a=d.attributes[k],array=new constructors[a.type](Uint8Array.from(atob(a.data),c=>c.charCodeAt(0)).buffer);if(array.length!==a.count||array.constructor!==Float32Array||array.length!==d.vertices*(k==='uv'||k==='uv1'?2:3)||await sha(array)!==a.sha)throw Error('Exact additional support stream '+k);A[k]=array;}
 const a=d.index,I=new constructors[a.type](Uint8Array.from(atob(a.data),c=>c.charCodeAt(0)).buffer);if(I.constructor!==Uint16Array||I.length!==d.faces*3||await sha(I)!==a.sha||I.some(i=>i>=d.vertices))throw Error('Exact additional support index checksum');
 for(let i=0;i<A.position.length;i+=3){const j=i/3*2,x=A.position[i],y=A.position[i+1],z=A.position[i+2],n=Math.hypot(A.normal[i],A.normal[i+1],A.normal[i+2]);if(![x,y,z,n,A.color[i],A.color[i+1],A.color[i+2]].every(Number.isFinite)||Math.abs(n-1)>1e-5||Math.abs(A.uv[j]-x/5)>1e-4||Math.abs(A.uv[j+1]+z/5)>1e-4||A.uv[j]!==A.uv1[j]||A.uv[j+1]!==A.uv1[j+1])throw Error('Additional support metric stream mismatch')}
 return {attributes:A,index:I}
})()}
async function nativeBankMatches(bank,ref){if(bank.material!==ref.id||bank.attributes.position.array.length/3!==ref.vertices||bank.index.length!==ref.faces*3||bank.index.constructor.name!==ref.indexType||!sameBounds(bank.bounds,ref.bounds)||Object.keys(bank.attributes).sort().join('|')!==attrs.join('|')||await sha(bank.index)!==ref.indexSHA)throw Error('Additional support native source bank changed');for(const k of attrs){const a=bank.attributes[k],b=ref.attrs[k];if(!a||a.array.constructor.name!==b.type||a.itemSize!==b.itemSize||a.normalized!==b.normalized||await sha(a.array)!==b.sha)throw Error('Additional support native attribute changed '+k)}}
export async function appendMultiBatter(rec,merged){
 // First Lake patch code and validation remain byte-identical, even for
 // calls on unrelated groups. Additional keys are strictly disjoint.
 merged=await appendLakeBatter(rec,merged);
 const entry=GROUPS.get(rec?.key);if(!entry){if(merged.some(m=>m.nextBatter))throw Error('Unexpected additional support elsewhere');return merged}
 const d=entry.d,pin=d.groupPins[rec.sha256];if(!pin||rec.filename!==pin.filename||!sameBounds(rec.bounds,pin.groupBounds)||merged.length!==pin.materials.length||merged.some(m=>m.lakeBatter||m.nextBatter))throw Error('Wrong exact additional terrain group');
 for(let i=0;i<merged.length;i++)await nativeBankMatches(merged[i],pin.materials[i]);
 const at=merged.findIndex(x=>x.material===d.material),bank=merged[at];if(at<0||!bank)throw Error('Additional support native material missing');const N=bank.attributes.position.array.length/3;if(N+d.vertices>=65536||!inside(d.bounds,bank.bounds))throw Error('Additional support outside native shared sector');
 const patch=await loadData(entry),attributes={};
 for(const k of attrs){const a=bank.attributes[k],v=new a.array.constructor(a.array.length+patch.attributes[k].length);v.set(a.array);v.set(patch.attributes[k],a.array.length);attributes[k]={...a,array:v}}
 const index=new bank.index.constructor(bank.index.length+patch.index.length);index.set(bank.index);for(let i=0;i<patch.index.length;i++)index[bank.index.length+i]=N+patch.index[i];
 const result=merged.slice();result[at]={...bank,index,attributes,nextBatter:{...entry.proof,sourceFaces:bank.index.length/3,sourceVertices:N,sourceGroupSHA:rec.sha256}};return result
}
export function verifyMultiBatterReceipt(rec,merged){
 const lakeFaces=verifyLakeBatterReceipt(rec,merged),entry=GROUPS.get(rec?.key),b=merged.filter(m=>m.nextBatter);
 if(!entry){if(b.length)throw Error('Additional support unexpected receipt');return {lakeFaces,nextFaces:0}}
 const d=entry.d,pin=d.groupPins[rec.sha256];if(!pin||rec.filename!==pin.filename||b.length!==1||merged.length!==pin.materials.length||lakeFaces!==0)throw Error('Additional support receipt missing');const m=b[0],r=m.nextBatter,p=pin.materials.find(x=>x.id===d.material);
 if(m.material!==d.material||Object.entries(entry.proof).some(([k,v])=>!Object.is(r[k],v))||r.sourceGroupSHA!==rec.sha256||r.sourceFaces!==p.faces||r.sourceVertices!==p.vertices||m.index.length/3!==p.faces+d.faces||m.attributes.position.array.length/3!==p.vertices+d.vertices)throw Error('Additional support receipt exact source mismatch');
 for(const x of merged)if(x!==m){const s=pin.materials.find(p=>p.id===x.material);if(!s||x.index.length/3!==s.faces||x.attributes.position.array.length/3!==s.vertices)throw Error('Unrelated additional support material bank changed')}
 return {lakeFaces,nextFaces:d.faces}
}
const TOKENS=new WeakSet;
export function prepareMultiBatterRoots(rows,horizon,publicToken){
 // Original first support validates exact public source and constructs its
 // original 42 rows / one packed tree copy. We never mutate that token.
 const first=prepareLakeBatterRoots(rows,horizon,publicToken);
 verifyLakeBatterRender(first,first.rows,first.horizon,publicToken);
 const adjusted=first.rows.slice();
 for(const [i,r]of ROOTS){const p=first.rows[i];if(p!==first.sourceRows[i]||!rowMatches(p,r.expected)||r.expected.kind<3||!Number.isFinite(r.newY)||r.newY<=p.y||Math.abs((r.newY-r.support)-(p.y-r.oldDetail))>1e-9)throw Error('Exact additional low-plant root source changed: '+i);adjusted[i]=Object.freeze({...p,y:r.newY})}
 const token=Object.freeze({first,rows:Object.freeze(adjusted),horizon:first.horizon,publicToken,proof:first.proof,nextProof:nextBatterProof});TOKENS.add(token);return token
}
export function verifyMultiBatterRender(t,rows,horizon,publicToken){
 if(!TOKENS.has(t)||t.rows!==rows||t.horizon!==horizon||t.publicToken!==publicToken||horizon!==t.first.horizon||rows.length!==118946)throw Error('Unapproved multi-support visual root token');
 verifyLakeBatterRender(t.first,t.first.rows,t.first.horizon,publicToken);
 for(let i=0;i<rows.length;i++){const r=ROOTS.get(i);if(r){if(!rowMatches(rows[i],{...r.expected,y:r.newY})||rows[i]===t.first.rows[i])throw Error('Invalid adjusted additional support low plant')}else if(rows[i]!==t.first.rows[i])throw Error('Unrelated first support/original root changed')}
 return t.nextProof
}
export function verifyMultiBatterShadow(t,layout,shadowRows,publicToken){
 verifyMultiBatterRender(t,t.rows,t.horizon,publicToken);
 if(shadowRows.length!==118995||t.rows.some((p,i)=>shadowRows[i]!==p))throw Error('Multi-support shadow layout mismatch');
 // First native shadow check remains exact. Only the 73 extra low plants
 // are restored for old validation; native selector ignores kind>=3.
 verifyLakeBatterShadow(t.first,layout,t.first.rows.concat(shadowRows.slice(118946)),publicToken);
 return t.nextProof
}
export {lakeBatterProof};
