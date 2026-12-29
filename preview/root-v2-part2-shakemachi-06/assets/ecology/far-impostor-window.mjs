// Keep existing exact native near/mid classification. Logical native L2 is
// displayed as true L2 inside a wide band; only distant trees use impostors.
export function makeFarImpostorWindow(nativeWindow,cells,move,stats,rows,actual,{enter=300,exit=360,side=28}={}){
 if(!(enter>230&&exit>enter))throw Error('Unsafe far impostor bounds');
 const logical=new Int8Array(rows.length).fill(-1),phase=Float32Array.from(rows,p=>{let k=Math.imul(Math.round(p.x*100),0x9e3779b1)^Math.imul(Math.round(p.z*100),0x85ebca6b);k^=k>>>16;return (((k>>>0)/4294967296)-.5)*22});
 let playerX=0,playerZ=0,leadX=0,leadZ=0,lastX=Infinity,lastZ=Infinity,lastFX=Infinity,lastFZ=Infinity,previous=new Set();
 const choice=i=>{const p=rows[i],d=Math.min(Math.hypot(p.x-playerX,p.z-playerZ),Math.hypot(p.x-leadX,p.z-leadZ));return d<(actual[i]===2?exit:enter)+phase[i]?2:3};
 const assign=i=>{if(logical[i]===2&&rows[i].kind<3){const lod=choice(i);if(actual[i]!==lod)move(i,lod)}};
 const native=nativeWindow(cells,(i,lod)=>{const actualLod=lod===2&&rows[i].kind<3?choice(i):lod;if(actual[i]!==actualLod)move(i,actualLod)},stats,rows,logical);
 return (x,z,heading=0,v=0)=>{
  playerX=x;playerZ=z;const lead=Math.max(-18,Math.min(18,v*.65));leadX=x+Math.sin(heading)*lead;leadZ=z-Math.cos(heading)*lead;
  native(x,z,heading,v);
  if(Math.hypot(x-lastX,z-lastZ)<10&&Math.hypot(leadX-lastFX,leadZ-lastFZ)<10)return;
  lastX=x;lastZ=z;lastFX=leadX;lastFZ=leadZ;const r=exit+40,cur=new Set(),a=Math.floor(leadX/side),b=Math.floor(leadZ/side),q=Math.ceil(r/side)+1;
  for(let i=a-q;i<=a+q;i++)for(let j=b-q;j<=b+q;j++){const c=cells.get(i+','+j);if(c)cur.add(c)}
  for(const c of previous)if(!cur.has(c))for(const i of c.ts)assign(i);
  for(const c of cur)for(const i of c.ts)assign(i);
  stats.impostorWindow={cells:cur.size,enter,exit};previous=cur;
 }
}
