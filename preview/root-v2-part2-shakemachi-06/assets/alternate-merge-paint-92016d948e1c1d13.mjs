export const PAINT_PROOF=Object.freeze({"sourceSHA":"774682579c8ac7536185611c2c10cb47b2634372cff268b77fd5db7c2a4565b7","sourceIndexSHA":"61d710c1ea90ab111be795ddc1a9e3b69561f256ebd7abb0336bbffb82c12657","sourcePositionSHA":"673e868a720e20ea568e317d9f24d6dc6a3903995b744f0e763b7f914145b3be","newIndexSHA":"97942f3234f310f77983bcd2bd18add1b5306df4314ca968649d2754caf9304a","sourceFaces":1443,"newFaces":1429,"faces":[1345,1346,1349,1350,1355,1356,1361,1362,1367,1368,1371,1372,1375,1376],"sourceVertices":4329,"sourceName":"Modelled lane markings / widths estimated / render sector -1,1","record":"lane-markings-27"});
// Existing source role is validated by native loadCriticalRoleVisual before
// this one local art edit. Exact original IDs/source arrays stay available;
// only selected positive-side edge strip triangles no longer render.
const sha=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(a.buffer,a.byteOffset,a.byteLength))),x=>x.toString(16).padStart(2,'0')).join('');
export async function cutAlternateMergePaint(baseCritical){
 const proof=PAINT_PROOF,r=baseCritical?.byKey?.get(proof.record),g=r?.geometry;
 if(!r||r.shaChecked!==true||r.sha256!==proof.sourceSHA||r.source?.role!=='lane-markings'||r.source?.name!==proof.sourceName||r.source?.materials?.length!==1||r.source.materials[0]!==1||r.faces!==proof.sourceFaces||r.mesh?.geometry!==g||g?.index!==r.index||g.groups?.length!==0||r.index?.array?.constructor!==Uint16Array||r.index.count!==proof.sourceFaces*3||g.attributes?.position?.count!==proof.sourceVertices||await sha(r.index.array)!==proof.sourceIndexSHA||await sha(g.attributes.position.array)!==proof.sourcePositionSHA)throw Error('Exact alternate merge paint source changed');
 const old=r.index,a=old.array,next=new Uint16Array(proof.newFaces*3),remove=new Set(proof.faces);let at=0;
 for(let i=0;i<proof.sourceFaces;i++)if(!remove.has(i)){next.set(a.subarray(i*3,i*3+3),at);at+=3;}
 if(at!==next.length||await sha(next)!==proof.newIndexSHA)throw Error('Alternate merge paint exact strip cut failed');
 const b=new old.constructor(next,1,old.normalized);if(b.array!==next||b.itemSize!==1||b.count!==next.length)throw Error('Alternate merge paint requires native generic integer BufferAttribute');
 g.setIndex(b);if(g.index!==b)throw Error('Alternate merge paint index bind failed');
 // Receipts keep the *source* pinned record and original index separately.
 // Existing assertAttached() can still check live geometry ownership/count.
 r.alternatePaint=Object.freeze({proof,originalIndex:old});r.index=b;r.faces=proof.newFaces;
 return proof;
}
