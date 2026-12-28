// Existing geometry-variant selection only. It never creates, removes or
// repositions a stem. Pinned exact R7/R2 base; fails closed on mismatched rows.
export function applyApproachAcer(layout,asset){
 if(!asset)return layout;
 if(asset.schema!==1||asset.source!=='Shakemachi-R7+R2-MapleArt-pinned-v1'||asset.layoutSourceSHA256!=='bda02983535d2417ff92a56269a388c63cb24e9a68eab7a08857dc2b00ec469b'||asset.standSourceSHA256!=='cc2e477bb04efed879229b1f333ef86deac5566b9c115394cc52f7c76deb1c3e'||!asset.bases?.includes(layout.length)||!asset.replace?.length||asset.replace.length>2200||![280,320,360].includes(asset.maxRoadDistanceM)||asset.mapleCount!==27432)throw Error('Local Acer model table incompatible with R7 vegetation');
 const wanted=new Map(asset.replace.map(r=>[r[0],r]));if(wanted.size!==asset.replace.length)throw Error('Duplicate local Acer model ID');
 let installed=0,count=0;
 for(const p of layout){
  if(p.kind===2)count++;
  const row=wanted.get(p.id);if(!row)continue;
  if(p.kind!==2||p.variant!==row[1]||![0,1,2].includes(p.variant)||[p.x,p.y,p.z,p.h,p.r,p.rot,p.tone,p.stage,p.road].some((v,i)=>!Number.isFinite(v)||!Number.isFinite(row[i+2])||Math.abs(v-row[i+2])>1e-6))throw Error('Local Acer source instance differs from pinned R7 layout');
  p.variant+=3;installed++
 }
 if(count!==asset.mapleCount||installed!==wanted.size)throw Error('Missing pinned local Acer model instance');
 return layout;
}
