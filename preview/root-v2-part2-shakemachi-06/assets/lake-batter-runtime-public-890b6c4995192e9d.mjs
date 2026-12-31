// One bounded modeled earthwork extension, native road contact and original
// source bytes left immutably intact. All geometry is identical in both LODs.
import {LAKE_BATTER_DATA as D} from './lake-batter-data-ea926219cdf3453a.mjs';
import {verifyPublicForestRender,verifyPublicForestShadow} from './ecology/public-forest-structural-guard-c9816b0adce3ab87.mjs';
const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),v=>v.toString(16).padStart(2,'0')).join('');
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
const attrs=['color','normal','position','uv','uv1'],constructors={Float32Array,Uint16Array};
const sameBounds=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===6&&equal(a,b);
const inside=(a,b)=>a.every((v,i)=>i<3?v>=b[i]-1e-5:v<=b[i]+1e-5);
const RECEIPT=Object.freeze({key:D.groupKey,material:D.material,faces:D.faces,vertices:D.vertices,sourceRoadSHA:D.sourceRoadSHA,sourceForestSHA:D.sourceForestSHA,sourceProofSHA:D.sourceProofSHA,rootRows:D.roots.length,treeRows:D.roots.filter(p=>p.packed).length});
const descriptor=(r)=>({array:constructors[r.type]?new constructors[r.type](Uint8Array.from(atob(r.data),c=>c.charCodeAt(0)).buffer):null,ref:r});
let payloadPromise=null;
function loadData(){return payloadPromise??=(async()=>{
 const A={};for(const k of attrs){const {array,ref}=descriptor(D.attributes[k]);if(!array||array.length!==ref.count||await sha(array)!==ref.sha||array.constructor!==Float32Array)throw Error('Exact Lake batter attribute checksum '+k);A[k]=array}
 const {array:I,ref}=descriptor(D.index);if(!I||I.constructor!==Uint16Array||I.length!==D.faces*3||await sha(I)!==ref.sha||I.some(i=>i>=D.vertices))throw Error('Exact Lake batter index checksum');
 for(let i=0;i<A.position.length;i+=3){
  const j=i/3*2,x=A.position[i],y=A.position[i+1],z=A.position[i+2],n=Math.hypot(A.normal[i],A.normal[i+1],A.normal[i+2]);
  if(![x,y,z,n,A.color[i],A.color[i+1],A.color[i+2]].every(Number.isFinite)||Math.abs(n-1)>1e-5||Math.abs(A.uv[j]-x/5)>1e-4||Math.abs(A.uv[j+1]+z/5)>1e-4||A.uv[j]!==A.uv1[j]||A.uv[j+1]!==A.uv1[j+1])throw Error('Exact Lake batter metric stream mismatch');
 }
 return {attributes:A,index:I}
})()}
async function nativeBankMatches(bank,ref){
 if(bank.material!==ref.id||bank.attributes.position.array.length/3!==ref.vertices||bank.index.length!==ref.faces*3||bank.index.constructor.name!==ref.indexType||!sameBounds(bank.bounds,ref.bounds)||Object.keys(bank.attributes).sort().join('|')!==attrs.join('|')||await sha(bank.index)!==ref.indexSHA)throw Error('Native Lake support source bank changed');
 for(const k of attrs){const a=bank.attributes[k],b=ref.attrs[k];if(!a||a.array.constructor.name!==b.type||a.itemSize!==b.itemSize||a.normalized!==b.normalized||await sha(a.array)!==b.sha)throw Error('Native Lake support source attribute changed '+k)}
}
export async function appendLakeBatter(rec,merged){
 if(rec?.key!==D.groupKey){if(merged.some(m=>m.lakeBatter))throw Error('Unexpected Lake batter elsewhere');return merged}
 const pin=D.groupPins[rec.sha256];if(!pin||rec.filename!==pin.filename||!sameBounds(rec.bounds,pin.groupBounds)||merged.length!==pin.materials.length||merged.some(m=>m.lakeBatter))throw Error('Wrong exact Lake terrain group');
 for(let i=0;i<merged.length;i++)await nativeBankMatches(merged[i],pin.materials[i]);
 const at=merged.findIndex(x=>x.material===D.material),bank=merged[at],N=bank.attributes.position.array.length/3;
 if(at<0||N+D.vertices>=65536||!inside(D.bounds,bank.bounds))throw Error('Lake batter outside native shared sector');
 const patch=await loadData(),attributes={};
 for(const k of attrs){const a=bank.attributes[k],v=new a.array.constructor(a.array.length+patch.attributes[k].length);v.set(a.array);v.set(patch.attributes[k],a.array.length);attributes[k]={...a,array:v}}
 const index=new bank.index.constructor(bank.index.length+patch.index.length);index.set(bank.index);for(let i=0;i<patch.index.length;i++)index[bank.index.length+i]=N+patch.index[i];
 const result=merged.slice();result[at]={...bank,index,attributes,lakeBatter:{...RECEIPT,sourceFaces:bank.index.length/3,sourceVertices:N,sourceGroupSHA:rec.sha256}};return result
}
export function verifyLakeBatterReceipt(rec,merged){
 const b=merged.filter(m=>m.lakeBatter);
 if(rec.key!==D.groupKey){if(b.length)throw Error('Lake batter unexpected receipt');return 0}
 const pin=D.groupPins[rec.sha256];if(!pin||rec.filename!==pin.filename||b.length!==1||merged.length!==pin.materials.length)throw Error('Lake batter receipt missing');
 const d=b[0],r=d.lakeBatter,p=pin.materials.find(m=>m.id===D.material);
 if(d.material!==D.material||Object.entries(RECEIPT).some(([k,v])=>!Object.is(r[k],v))||r.sourceGroupSHA!==rec.sha256||r.sourceFaces!==p.faces||r.sourceVertices!==p.vertices||d.index.length/3!==p.faces+D.faces||d.attributes.position.array.length/3!==p.vertices+D.vertices)throw Error('Lake batter receipt exact source mismatch');
 for(const m of merged)if(m!==d){const s=pin.materials.find(x=>x.id===m.material);if(!s||m.index.length/3!==s.faces||m.attributes.position.array.length/3!==s.vertices)throw Error('Unrelated Lake material bank changed')}
 return D.faces
}
export const lakeBatterProof=RECEIPT;
const TOKENS=new WeakSet,rootPins=new Map(D.roots.map(r=>[r.index,r]));
const rowMatches=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.entries(b).every(([k,v])=>Object.is(a[k],v));
export function prepareLakeBatterRoots(rows,horizon,publicToken){
 // Never weaken or substitute the exact public source guard.
 verifyPublicForestRender(publicToken,rows,horizon);
 if(rootPins.size!==42||rows.length!==118946||horizon.sectors.length!==193)throw Error('Lake batter root pin count');
 const adjusted=rows.slice(),sectors=horizon.sectors.slice(),packedRows=D.roots.filter(p=>p.packed);
 if(packedRows.length!==1)throw Error('Lake batter tree pin count');
 for(const r of D.roots){const p=rows[r.index];if(!rowMatches(p,r.expected)||r.index>=118946||!Number.isFinite(r.newY)||r.newY<=p.y||Math.abs((r.newY-r.support)-(p.y-r.oldDetail))>1e-9)throw Error('Exact Lake batter root source changed: '+r.index);adjusted[r.index]=Object.freeze({...p,y:r.newY});}
 const r=packedRows[0],at=sectors.findIndex(s=>s.header.key===r.packed.key);if(at<0)throw Error('Lake batter tree sector missing');
 const old=sectors[at],i=old.index.indexOf(r.index);if(i<0||!equal(Array.from(old.matrix.subarray(i*16,i*16+16)),r.packed.expectedMatrix)||!equal(Array.from(old.color.subarray(i*3,i*3+3)),r.packed.expectedColor)||old.tile[i]!==r.packed.expectedTile)throw Error('Exact Lake batter source tree packed transform changed');
 const matrix=old.matrix.slice(),bounds=old.header.bounds.slice();matrix[i*16+13]=r.packed.newY;bounds[1]=Math.min(bounds[1],r.packed.bottom);bounds[4]=Math.max(bounds[4],r.packed.top);
 // New bank's mutable streaming arrays must not touch the original checked bank.
 sectors[at]={header:{...old.header,bounds},index:old.index.slice(),matrix,color:old.color.slice(),tile:old.tile.slice()};const next={...horizon,sectors};
 const token=Object.freeze({sourceRows:rows,sourceHorizon:horizon,rows:Object.freeze(adjusted),horizon:next,publicToken,proof:RECEIPT});TOKENS.add(token);return token
}
export function verifyLakeBatterRender(t,rows,horizon,publicToken){
 if(!TOKENS.has(t)||t.rows!==rows||t.horizon!==horizon||t.publicToken!==publicToken||rows.length!==118946||horizon.trees!==95082||horizon.sectors.length!==193)throw Error('Unapproved Lake batter visual support token');
 verifyPublicForestRender(publicToken,t.sourceRows,t.sourceHorizon);
 for(let i=0;i<rows.length;i++){const pin=rootPins.get(i);if(pin){if(!rowMatches(rows[i],{...pin.expected,y:pin.newY})||rows[i]===t.sourceRows[i])throw Error('Invalid adjusted Lake batter row')}else if(rows[i]!==t.sourceRows[i])throw Error('Unrelated native root changed');}
 const r=D.roots.find(p=>p.packed),sect=horizon.sectors.find(s=>s.header.key===r.packed.key),i=sect?.index.indexOf(r.index)??-1;if(i<0||sect.matrix[i*16+13]!==r.packed.newY)throw Error('Lake batter shifted far tree mismatch');return t.proof
}
export function verifyLakeBatterShadow(t,layout,shadowRows,publicToken){
 verifyLakeBatterRender(t,t.rows,t.horizon,publicToken);
 if(shadowRows.length!==118995||t.rows.some((p,i)=>shadowRows[i]!==p))throw Error('Lake batter caster row support mismatch');
 // Restore exact old prefix for the original token validation; actual native
 // shadow selector still receives the adjusted visual root rows.
 verifyPublicForestShadow(publicToken,layout,t.sourceRows.concat(shadowRows.slice(118946)));
 return t.proof
}
