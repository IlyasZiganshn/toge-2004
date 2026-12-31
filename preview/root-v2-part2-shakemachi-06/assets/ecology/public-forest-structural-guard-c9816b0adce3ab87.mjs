// The exact already-published native source, no F50/LakeArt/EastArt append.
// Source receipt is derived in the existing verified compiled-layout worker,
// then sealed on its direct transfer. All subsequent terrain-root overlays
// use an explicit WeakSet token and preserve canonical original row refs.
export const PUBLIC_FOREST_PROOF=Object.freeze({sourceSHA:'485fb4d4c62ab65593691c37a8966d3fb226d6826c46e8cfee2789fc02416a4a',atlasSHA:'0f0056076f869061add0690596571fd0189b2a5f4761f63f9d1f952d8e422568',atlasObjectSHA:'7ea1c825a512a4aca4d2061fc0dc1992b1412d74d7eec66262ce8955708cb8b5',layoutSHA:'bfda816d77935fc5747627e091e2ac99dc02c9e34d8870e1b846092cb257c985',renderSHA:'0dbc2ef40df2434777fc863683919064ddfb911100d3f8506a0ebf185b4f552d',proxySHA:'1eb18fc521a3575d13fb0dbbcf1942056ef285515ede676ecc2d1e7648eb06d6',layoutRows:114809,renderRows:118946,shadowRows:118995,trees:95082,sectors:193,proxyRows:49,unpublishedPlacementRows:0});
const P=PUBLIC_FOREST_PROOF,CAPS=Object.freeze({'0:2':1173,'0:1':1227,'1:2':587,'2:2':706,'2:0':685,'2:1':649,'0:0':1230,'1:1':583,'1:0':620,'0:7':744,'0:6':763,'2:4':326,'0:8':813,'2:3':343,'2:5':322,'0:3':315,'0:5':319,'0:4':351,'3:2':809,'3:1':810,'3:0':778,'3:3':777,'4:0':793,'4:2':798,'4:1':768,'2:7':86,'2:8':81,'2:6':89});
const SEALED=new WeakSet(),TOKENS=new WeakSet();
const sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),v=>v.toString(16).padStart(2,'0')).join('');
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const equals=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
function shape(q){return q?.version===1&&q.layout?.length===P.layoutRows&&q.renderLayout?.length===P.renderRows&&q.shadowExtra?.length===P.proxyRows&&!q.r33Mature&&!q.r33MatureProof&&q.horizon?.trees===P.trees&&q.horizon.sectors?.length===P.sectors;}
// Worker owns the large content checks off the main frame thread. Raw source
// and atlas bytes were SHA-checked by the existing original worker first.
export async function createPublicForestReceipt(q,atlas,sourceSHA,atlasSHA){
 if(!shape(q)||sourceSHA!==P.sourceSHA||atlasSHA!==P.atlasSHA||await sha(q.layout)!==P.layoutSHA||await sha(q.renderLayout)!==P.renderSHA||await sha(q.shadowExtra)!==P.proxySHA||await sha(atlas)!==P.atlasObjectSHA)throw Error('Exact public native forest ledger mismatch');
 return P;
}
export function sealPublicForestWorkerResult(q){
 if(!shape(q)||!equals(q.publicForestProof,P))throw Error('Missing exact public native forest worker receipt');
 // A direct source transfer is immutable before any caller can mutate roots.
 for(const list of [q.layout,q.renderLayout,q.shadowExtra]){for(const p of list)Object.freeze(p);Object.freeze(list)}
 SEALED.add(q);return q;
}
export async function approvePublicForest(q,atlas){
 if(!SEALED.has(q)||!shape(q)||!equals(q.publicForestProof,P)||!atlas||await sha(atlas)!==P.atlasObjectSHA)throw Error('Unapproved public native forest transfer');
 // Exact source horizon ledger and each actual Three float matrix. The
 // source worker's native packing uses these same formulas; no re-generation
 // or new authored placement takes place here. One bounded boot-only pass.
 const expected=new Map();for(let i=0;i<q.renderLayout.length;i++){const r=q.renderLayout[i];if(r.kind>=3)continue;const k=Math.floor(r.x/320)+','+Math.floor(r.z/320);let a=expected.get(k);if(!a)expected.set(k,a=[]);a.push(i)}
 if(expected.size!==P.sectors)throw Error('Public horizon source sector count');
 const keys=new Set();let trees=0;
 for(const bank of q.horizon.sectors){const {header,index,matrix,color,tile}=bank,a=expected.get(header?.key);if(!a||keys.has(header.key)||header.trees!==a.length||index?.constructor!==Uint32Array||matrix?.constructor!==Float32Array||color?.constructor!==Float32Array||tile?.constructor!==Float32Array||index.length!==a.length||matrix.length!==a.length*16||color.length!==a.length*3||tile.length!==a.length)throw Error('Public native packed bank census mismatch');keys.add(header.key);trees+=a.length;
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let j=0;j<a.length;j++){if(index[j]!==a[j])throw Error('Public native packed row order changed');const r=q.renderLayout[a[j]],m=atlas.models[r.kind+':'+r.variant];if(!m)throw Error('Public native packed model missing');const c=Math.cos(r.rot)*r.r*m.radius,s=Math.sin(r.rot)*r.r*m.radius,h=r.h*(m.hi-m.lo),y=r.y+m.lo*r.h,rad=Math.abs(r.r)*m.radius;
   const M=[c,0,-s,0,0,h,0,0,s,0,c,0,r.x,y,r.z,1],C=[r.tone,r.tone*(r.kind===2?1.015:1),r.tone*(.97+.01*r.stage)],v=m.views[0];
   for(let k=0;k<16;k++)if(matrix[j*16+k]!==Math.fround(M[k]))throw Error('Public native packed matrix changed '+a[j]);for(let k=0;k<3;k++)if(color[j*3+k]!==Math.fround(C[k]))throw Error('Public native packed tint changed '+a[j]);if(tile[j]!==Math.fround((v.x-4)/128+8*(v.y-4)/196))throw Error('Public native packed atlas tile changed '+a[j]);
   bounds[0]=Math.min(bounds[0],r.x-rad);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.min(bounds[2],r.z-rad);bounds[3]=Math.max(bounds[3],r.x+rad);bounds[4]=Math.max(bounds[4],r.y+m.hi*r.h);bounds[5]=Math.max(bounds[5],r.z+rad);
  }
  if(!Array.isArray(header.bounds)||header.bounds.length!==6||bounds.some((x,i)=>x!==header.bounds[i]))throw Error('Public native packed bounds changed');
 }
 if(trees!==P.trees)throw Error('Public native horizon tree total changed');
 const token=Object.freeze({layout:q.layout,rows:q.renderLayout,proxy:q.shadowExtra,horizon:q.horizon,proof:P});TOKENS.add(token);return token;
}
export function verifyPublicForestRender(token,rows,horizon=token?.horizon){if(!TOKENS.has(token)||rows!==token.rows||horizon!==token.horizon||rows.length!==P.renderRows||horizon.trees!==P.trees||horizon.sectors.length!==P.sectors)throw Error('Unapproved public native render token');return P;}
export function verifyPublicForestCaps(token,caps){if(!TOKENS.has(token)||caps.size!==Object.keys(CAPS).length||Object.entries(CAPS).some(([k,v])=>caps.get(k)!==v))throw Error('Public native local ecological capacity changed');return P;}
export function verifyPublicForestShadow(token,layout,rows){if(!TOKENS.has(token)||layout!==token.layout||rows.length!==P.shadowRows||token.rows.some((r,i)=>rows[i]!==r)||!equals(canonical(rows.slice(P.renderRows)),canonical(token.proxy)))throw Error('Public native shadow token source changed');return P;}
