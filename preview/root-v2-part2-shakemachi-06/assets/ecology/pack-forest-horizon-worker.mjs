// Compile the original authored rows to exact native distant tree instance
// matrices off main thread. Same six-triangle forms, atlas and tint as native.
export function packForestHorizon(rows,atlas){
 if(!Array.isArray(rows)||rows.length!==118946||atlas.width!==1024||atlas.height!==2048||atlas.viewsPerTree!==3)throw Error('Invalid native forest horizon source');const groups=new Map();
 for(let i=0;i<rows.length;i++){const p=rows[i];if(p.kind>=3)continue;const key=Math.floor(p.x/320)+','+Math.floor(p.z/320);let a=groups.get(key);if(!a)groups.set(key,a=[]);a.push(i)}
 const sectors=[];let trees=0;for(const [key,indices] of groups){const index=Uint32Array.from(indices),matrix=new Float32Array(index.length*16),color=new Float32Array(index.length*3),tile=new Float32Array(index.length),bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];for(let j=0;j<index.length;j++){
  const p=rows[index[j]],m=atlas.models[p.kind+':'+p.variant];if(!m||!Number.isFinite(p.x+p.y+p.z+p.r+p.h+p.rot+p.tone))throw Error('Native forest source form missing');const c=Math.cos(p.rot)*p.r*m.radius,s=Math.sin(p.rot)*p.r*m.radius,h=p.h*(m.hi-m.lo),y=p.y+m.lo*p.h,rad=Math.abs(p.r)*m.radius;
  matrix.set([c,0,-s,0,0,h,0,0,s,0,c,0,p.x,y,p.z,1],j*16);color.set([p.tone,p.tone*(p.kind===2?1.015:1),p.tone*(.97+.01*p.stage)],j*3);const v=m.views[0];tile[j]=(v.x-4)/128+8*(v.y-4)/196;
  bounds[0]=Math.min(bounds[0],p.x-rad);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.min(bounds[2],p.z-rad);bounds[3]=Math.max(bounds[3],p.x+rad);bounds[4]=Math.max(bounds[4],p.y+m.hi*p.h);bounds[5]=Math.max(bounds[5],p.z+rad)
 }trees+=index.length;sectors.push({header:{key,trees:index.length,bounds},index,matrix,color,tile})}if(trees!==95082)throw Error('Native horizon tree census changed');return {sectors,trees}
}
