// One shared-material six-triangle cross-card draw per 320m forest sector,
// independent of species/variant. The atlas cell is a single per-instance float.
export function configureImpostorMaterial(material){
 material.customProgramCacheKey=()=> 'toge-native-far-impostor-atlas-v1';
 material.onBeforeCompile=sh=>{
  const a='#include <uv_vertex>';if(!sh.vertexShader.includes(a))throw Error('Native impostor uv shader missing');
  sh.vertexShader='attribute float impostorTile; attribute float impostorFace;\n'+sh.vertexShader.replace(a,a+'\n#ifdef USE_MAP\n float tile = impostorTile + impostorFace;\n float col = mod(tile, 8.0), row = floor(tile/8.0);\n vMapUv = vec2((col*128.0 + 4.0 + uv.x*120.0)/1024.0, 1.0-(row*196.0 + 4.0 + (1.0-uv.y)*184.0)/2048.0);\n#endif\n');
 };return material;
}
function baseGeometry(T){const p=[],n=[],uv=[],faces=[],color=[],idx=[];
 for(let i=0;i<3;i++){const th=i*Math.PI/3,c=Math.cos(th),s=Math.sin(th),k=p.length/3;
  for(const [x,y,u,v] of [[-1,0,0,0],[1,0,1,0],[1,1,1,1],[-1,1,0,1]]){p.push(c*x,y,s*x);n.push(-s*.55,.835,c*.55);uv.push(u,v);faces.push(i);color.push(1,1,1)}
  idx.push(k,k+1,k+2,k,k+2,k+3)
 }
 const g=new T.Geometry();g.setAttribute('position',new T.Attr(p,3));g.setAttribute('normal',new T.Attr(n,3));g.setAttribute('uv',new T.Attr(uv,2));g.setAttribute('color',new T.Attr(color,3));g.setAttribute('impostorFace',new T.Attr(faces,1));g.setIndex(idx);g.computeBoundingBox();g.computeBoundingSphere();return g
}
export function createFarImpostorBanks(T,rows,group,material,atlas,{sector=320}={}){
 if(atlas.width!==1024||atlas.height!==2048||atlas.viewsPerTree!==3)throw Error('Unexpected vegetation impostor atlas');
 const bases=baseGeometry(T),metadata=atlas.models,info=new Map(),banks=new Map(),offsets=new Int32Array(rows.length).fill(-1),M=new T.Matrix(),C=new T.Color(),tileIndex=new Map();
 const key=p=>Math.floor(p.x/sector)+','+Math.floor(p.z/sector),form=p=>p.kind+':'+p.variant;
 for(const [k,m] of Object.entries(metadata)){const v=m.views[0],tile=(v.x-4)/128+8*(v.y-4)/196;if(!Number.isInteger(tile)||m.views.some((v,i)=>(v.x-4)/128+8*(v.y-4)/196!==tile+i))throw Error('Invalid atlas view layout '+k);tileIndex.set(k,tile)}
 for(const p of rows){if(p.kind>=3)continue;const m=metadata[form(p)];if(!m)throw Error('No native tree impostor '+form(p));const k=key(p),radius=Math.abs(p.r)*m.radius,lo=p.y+m.lo*p.h,hi=p.y+m.hi*p.h;
  let a=info.get(k);if(!a)info.set(k,a={n:0,bounds:[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]});a.n++;const b=a.bounds;
  b[0]=Math.min(b[0],p.x-radius);b[1]=Math.min(b[1],lo);b[2]=Math.min(b[2],p.z-radius);b[3]=Math.max(b[3],p.x+radius);b[4]=Math.max(b[4],hi);b[5]=Math.max(b[5],p.z+radius);
 }
 function bank(p){const k=key(p);let b=banks.get(k);if(b)return b;const a=info.get(k),g=new T.Geometry();
  for(const [id,attr] of Object.entries(bases.attributes))g.setAttribute(id,attr);g.setIndex(bases.index);g.boundingBox=bases.boundingBox.clone();g.boundingSphere=bases.boundingSphere.clone();
  const m=new T.Instanced(g,material,a.n);m.name='Haruna distant forest impostor '+k;m.count=0;m.frustumCulled=true;m.castShadow=false;m.receiveShadow=true;m.visible=false;
  const tile=new m.instanceMatrix.constructor(new Float32Array(a.n),1);g.setAttribute('impostorTile',tile);const box=a.bounds.map((v,i)=>v+(i<3?-.02:.02));m.userData.harunaStaticCullBox=box;
  const ball=g.boundingSphere.clone();ball.center.set((box[0]+box[3])/2,(box[1]+box[4])/2,(box[2]+box[5])/2);ball.radius=Math.hypot((box[3]-box[0])/2,(box[4]-box[1])/2,(box[5]-box[2])/2);m.boundingSphere=ball;
  group.add(m);b={m,tile,members:[]};banks.set(k,b);return b
 }
 function add(i){const p=rows[i],m=metadata[form(p)],b=bank(p),k=b.members.length;if(offsets[i]!==-1||k>=b.m.instanceMatrix.count)throw Error('Impostor bank overflow/duplicate');
  const c=Math.cos(p.rot)*p.r*m.radius,s=Math.sin(p.rot)*p.r*m.radius;M.set(c,0,s,p.x,0,p.h*(m.hi-m.lo),0,p.y+m.lo*p.h,-s,0,c,p.z,0,0,0,1);
  C.setRGB(p.tone,p.tone*(p.kind===2?1.015:1),p.tone*(.97+.01*p.stage));
  b.m.setMatrixAt(k,M);b.m.setColorAt(k,C);b.tile.setX(k,tileIndex.get(form(p)));b.members.push(i);offsets[i]=k;b.m.count=k+1;b.m.visible=true;b.m.instanceMatrix.needsUpdate=b.m.instanceColor.needsUpdate=b.tile.needsUpdate=true
 }
 function remove(i){const b=bank(rows[i]),k=offsets[i],last=b.members.length-1;if(k<0||last<k)throw Error('Missing impostor member');
  if(k!==last){const other=b.members[last];b.members[k]=other;offsets[other]=k;b.m.instanceMatrix.array.copyWithin(k*16,last*16,last*16+16);b.m.instanceColor.array.copyWithin(k*3,last*3,last*3+3);b.tile.array[k]=b.tile.array[last]}
  b.members.pop();offsets[i]=-1;b.m.count=last;b.m.visible=last>0;b.m.instanceMatrix.needsUpdate=b.m.instanceColor.needsUpdate=b.tile.needsUpdate=true
 }
 return {add,remove,banks,dispose(){for(const b of banks.values()){b.m.removeFromParent();b.m.dispose?.();b.m.geometry.dispose()}bases.dispose();banks.clear()},stats(){return {sectors:info.size,activeBanks:[...banks.values()].filter(b=>b.m.count).length,trees:[...banks.values()].reduce((n,b)=>n+b.m.count,0),trianglesPerTree:6}}}
}
