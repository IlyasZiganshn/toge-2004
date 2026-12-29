// Exact source grass roots/color/UV. Distant source blades reduced in count
// and longitudinal sampling, never move a plant or modify a nearby clump.
export function simplifyGrass(b){
 const p=b.position,c=b.color,uv=b.uv,n=b.bladeCount;if(p.length!==n*19*3)throw Error('Unknown native grass topology');
 const keep=new Set();for(let i=0;i<n;i+=3)keep.add(i);
 // Preserve silhouette extrema and tallest native blade.
 for(const axis of [0,1,2])for(const sign of [-1,1]){let best=-Infinity,k=0;for(let i=0;i<n;i++)for(let j=0;j<19;j++){const v=sign*p[(i*19+j)*3+axis];if(v>best){best=v;k=i}}keep.add(k)}
 const position=[],color=[],tex=[],indices=[];
 function vertex(i){const k=position.length/3;position.push(...p.slice(i*3,i*3+3));color.push(...c.slice(i*3,i*3+3));tex.push(...uv.slice(i*2,i*2+2));return k}
 for(const i of [...keep].sort((a,b)=>a-b)){
  let prior=null;for(const ring of [0,2,4,5]){const row=[0,1,2].map(j=>vertex(i*19+ring*3+j));if(prior)for(let k=0;k<2;k++)indices.push(prior[k],row[k],prior[k+1],prior[k+1],row[k],row[k+1]);prior=row}
  const tip=vertex(i*19+18);indices.push(prior[0],tip,prior[1],prior[1],tip,prior[2]);
 }
 return {position,color,uv:tex,indices,selected:keep.size,sourceBlades:n};
}
const scenes=new WeakMap();
export function installRootGrassLOD(T,scene,high,data){
 const lowData=simplifyGrass(data),g=new T.Geometry();
 g.setAttribute('position',new T.Attr(lowData.position,3));g.setAttribute('color',new T.Attr(lowData.color,3));g.setAttribute('uv',new T.Attr(lowData.uv,2));g.setIndex(lowData.indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.boundingBox.expandByScalar(.065);g.boundingSphere.radius+=.065;
 const cap=high.instanceMatrix.count,low=new T.Instanced(g,high.material,cap);
 low.name=high.name+' distant native blade LOD';low.count=0;low.visible=false;low.frustumCulled=false;low.castShadow=high.castShadow;low.receiveShadow=high.receiveShadow;low.customDepthMaterial=high.customDepthMaterial;
 low.instanceColor=new high.instanceMatrix.constructor(new Float32Array(cap*3),3);low.layers.mask=high.layers.mask;scene.add(low);
 const nearM=new high.instanceMatrix.constructor(new Float32Array(cap*16),16),nearC=new high.instanceMatrix.constructor(new Float32Array(cap*3),3);
 let list=scenes.get(scene);if(!list)scenes.set(scene,list=[]);list.push({high,low,nearM,nearC,lowData});return low
}
export function rootGrassLODScope(scene,camera,draw){
 const list=scenes.get(scene);if(!list?.length)return draw();
 const pos=camera.getWorldPosition(camera.position.clone()),restore=[],stats={near:0,far:0,oldTriangles:0,newTriangles:0};
 try{
  for(const b of list){const {high,low,nearM,nearC}=b,n=high.count,m=high.instanceMatrix,c=high.instanceColor;if(!high.visible||!n||!c)continue;
   let close=0,far=0;const world=high.matrixWorld.elements;
   for(let i=0;i<n;i++){const off=i*16,x=m.array[off+12],y=m.array[off+13],z=m.array[off+14],wx=world[0]*x+world[4]*y+world[8]*z+world[12],wz=world[2]*x+world[6]*y+world[10]*z+world[14];
    const hash=Math.imul(Math.round(wx*100),0x9e3779b1)^Math.imul(Math.round(wz*100),0x85ebca6b),radius=42+((hash>>>0)/4294967296-.5)*8,isFar=(wx-pos.x)**2+(wz-pos.z)**2>radius*radius;
    const k=isFar?far++:close++,dm=isFar?low.instanceMatrix:nearM,dc=isFar?low.instanceColor:nearC;
    dm.array.set(m.array.subarray(off,off+16),16*k);dc.array.set(c.array.subarray(i*3,i*3+3),3*k);
   }
   if(!far)continue;
   restore.push({high,low,m,c,n,visible:high.visible});
   high.instanceMatrix=nearM;high.instanceColor=nearC;high.count=close;
   const dirty=(a,n)=>{a.clearUpdateRanges();if(n)a.addUpdateRange(0,n);a.needsUpdate=true};
   dirty(nearM,close*16);dirty(nearC,close*3);dirty(low.instanceMatrix,far*16);dirty(low.instanceColor,far*3);
   low.count=far;low.visible=true;
   stats.near+=close;stats.far+=far;stats.oldTriangles+=n*high.geometry.index.count/3;stats.newTriangles+=close*high.geometry.index.count/3+far*low.geometry.index.count/3;
  }
  if(typeof window!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1')window.qaRootGrassLOD=stats;
  return draw()
 }finally{for(const b of restore){b.high.instanceMatrix=b.m;b.high.instanceColor=b.c;b.high.count=b.n;b.high.visible=b.visible;b.low.count=0;b.low.visible=false}}
}
