import {createBakedFarForestBank} from './baked-forest-impostor-bank.mjs';
import {verifyPublicForestRender} from './public-forest-structural-guard-c9816b0adce3ab87.mjs';
import {verifyMultiBatterRender} from '../multi-batter-runtime-public-af540ecc144e8fcd.mjs';
import {verifyAlternateForestPlan,alternateBank} from './alternate-forest-public-6786a55f250122dc.mjs';
// One exact, cheap six-triangle fallback per 320m sector. All authored distant
// crowns are present before a regional frame; near/mid transitions swap rows
// inside fixed typed arrays (no duplicate immutable matrix buffer, no per-frame
// regeneration or texture allocation). Visible detailed sectors can be pumped
// independently with the permanent horizon still intact.
export function createResidentPackedHorizon(T,rows,horizon,group,material,publicToken,lakeBatterToken=null,alternatePlan=null){
 if(lakeBatterToken)verifyMultiBatterRender(lakeBatterToken,rows,horizon,publicToken);else verifyPublicForestRender(publicToken,rows,horizon);if(alternatePlan)verifyAlternateForestPlan(alternatePlan,rows);
 if(horizon?.trees!==95082||horizon.sectors.length!==193||rows.length!==118946)throw Error('Native packed horizon census mismatch');const rowBank=new Int16Array(rows.length).fill(-1),offset=new Int32Array(rows.length).fill(-1),banks=[],dirty=new Map();let active=0;
 for(const sourceData of horizon.sectors){const data=alternatePlan?alternateBank(alternatePlan,sourceData):sourceData;const bank={data,mesh:createBakedFarForestBank(T,data,material),count:data.header.trees};bank.mesh.name='Haruna distant forest impostor '+data.header.key;group.add(bank.mesh);const id=banks.length;for(let j=0;j<data.index.length;j++){const i=data.index[j];if(i>=rows.length||rows[i].kind>=3||rowBank[i]!==-1)throw Error('Native packed tree member mismatch');rowBank[i]=id;offset[i]=j;}banks.push(bank);active+=bank.count}
 const scratch16=new Float32Array(16),scratch3=new Float32Array(3);
 function swap(b,a,c){if(a===c)return;const {matrix,color,tile,index}=b.data;let i=index[a],j=index[c];index[a]=j;index[c]=i;offset[i]=c;offset[j]=a;scratch16.set(matrix.subarray(a*16,a*16+16));matrix.copyWithin(a*16,c*16,c*16+16);matrix.set(scratch16,c*16);scratch3.set(color.subarray(a*3,a*3+3));color.copyWithin(a*3,c*3,c*3+3);color.set(scratch3,c*3);const t=tile[a];tile[a]=tile[c];tile[c]=t;const d=dirty.get(b)??[Infinity,-Infinity];d[0]=Math.min(d[0],a,c);d[1]=Math.max(d[1],a,c);dirty.set(b,d)}
 function add(i){const b=banks[rowBank[i]],j=offset[i];if(!b||j<b.count)throw Error('Duplicate/missing native packed far tree');swap(b,j,b.count);b.count++;b.mesh.count=b.count;b.mesh.visible=true;active++}
 function remove(i){const b=banks[rowBank[i]],j=offset[i];if(!b||j>=b.count||j<0)throw Error('Missing native packed far tree');swap(b,j,b.count-1);b.count--;b.mesh.count=b.count;b.mesh.visible=b.count>0;active--}
 function flush(){for(const [b,[lo,hi]] of dirty){for(const a of [b.mesh.instanceMatrix,b.mesh.instanceColor,b.mesh.geometry.attributes.impostorTile]){a.clearUpdateRanges();a.addUpdateRange(lo*a.itemSize,(hi-lo+1)*a.itemSize);a.needsUpdate=true}}dirty.clear()}
 return {add,remove,flush,banks,stats(){return {sectors:banks.length,activeBanks:banks.filter(b=>b.count).length,trees:active,trianglesPerTree:6,packedExact:true,globalHorizonFallback:true}},dispose(){for(const b of banks){b.mesh.removeFromParent();b.mesh.dispose?.();b.mesh.geometry.dispose()}banks.length=0;dirty.clear()}};
}
