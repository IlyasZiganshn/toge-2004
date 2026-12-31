import {applyAlternateTerrainPart} from './alternate-world-integration-earliest-871c5588c8c88074.mjs';
import {makeGroupCache,extractGroupPart} from './terrain-range-loader.mjs';
import {readPackedSector} from './pack-sector-geometry.mjs';
import {mergeSectorParts} from './merge-sector-parts.mjs';
import {appendMultiBatter} from './multi-batter-runtime-public-af540ecc144e8fcd.mjs';
const cache=makeGroupCache(),jobs=new Map();
self.onmessage=async({data})=>{const {id,op,url,rec,materialMap}=data??{};
 if(op==='cancel'){jobs.delete(id);return}
 if(op==='clearCache'){if(jobs.size===0)cache.clear();return}
 if(op!=='loadGroup'||!Number.isSafeInteger(id)||jobs.has(id)||!materialMap)return;
 const token={};jobs.set(id,token);
 try{const group=await cache.load(url,rec);if(jobs.get(id)!==token)return;
  const parts=await Promise.all(group.header.parts.map(async p=>({source:p.source,decoded:await applyAlternateTerrainPart(p.filename,readPackedSector(await extractGroupPart(group,p.filename)),p.sha256)})));if(jobs.get(id)!==token)return;
  const merged=await appendMultiBatter(rec,mergeSectorParts(parts,id=>materialMap[id]));if(jobs.get(id)!==token)return;const transfers=[];
  for(const d of merged){transfers.push(d.index.buffer);for(const a of Object.values(d.attributes))transfers.push(a.array.buffer)}
  self.postMessage({id,merged,cache:cache.snapshot()},transfers)
 }catch(e){if(jobs.get(id)===token)self.postMessage({id,error:String(e?.message??e)})}
 finally{if(jobs.get(id)===token)jobs.delete(id)}
};
