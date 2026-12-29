import {readForestSector} from './forest-sector-decoder.mjs';
// No per-tree procedural generation, rotation math, or matrix packing on
// the driving thread. Worker supplied native Float32 matrices and atlas ids.
export function createBakedFarForestBank(T,decoded,material){
 const {header,index,detail,matrix,color,tile}=decoded;if(matrix.length!==header.trees*16)throw Error('Baked forest matrix mismatch');
 const p=[],n=[],uv=[],f=[],c=[],idx=[];
 for(let i=0;i<3;i++){const a=i*Math.PI/3,x=Math.cos(a),z=Math.sin(a),k=p.length/3;
  for(const [u,y] of [[-1,0],[1,0],[1,1],[-1,1]]){p.push(x*u,y,z*u);n.push(-z*.55,.835,x*.55);uv.push((u+1)/2,y);f.push(i);c.push(1,1,1)}idx.push(k,k+1,k+2,k,k+2,k+3)}
 const g=new T.Geometry();g.setAttribute('position',new T.Attr(p,3));g.setAttribute('normal',new T.Attr(n,3));g.setAttribute('uv',new T.Attr(uv,2));g.setAttribute('color',new T.Attr(c,3));g.setAttribute('impostorFace',new T.Attr(f,1));g.setIndex(idx);g.computeBoundingSphere();
 const m=new T.Instanced(g,material,header.trees);m.count=header.trees;m.instanceMatrix=new m.instanceMatrix.constructor(matrix,16);m.instanceColor=new m.instanceMatrix.constructor(color,3);g.setAttribute('impostorTile',new m.instanceMatrix.constructor(tile,1));
 m.name='Toge / baked forest far sector '+header.key;m.frustumCulled=true;m.castShadow=false;m.receiveShadow=true;
 const b=header.bounds.map((x,i)=>x+(i<3?-.03:.03)),ball=g.boundingSphere.clone();ball.center.set((b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2);ball.radius=Math.hypot((b[3]-b[0])/2,(b[4]-b[1])/2,(b[5]-b[2])/2);m.boundingSphere=ball;m.userData.harunaStaticCullBox=b;
 return m
}
export function decodeNearForestRows(decoded){
 const out=[];for(let i=0;i<decoded.header.rows;i++){const j=i*7,k=i*3,d=decoded.detail,t=decoded.type;out.push({sourceIndex:decoded.index[i],x:d[j],y:d[j+1],z:d[j+2],r:d[j+3],h:d[j+4],rot:d[j+5],tone:d[j+6],kind:t[k],variant:t[k+1],stage:t[k+2]})}return out
}
