// Forested slopes beyond the original 25 m wide strip. Stable under translation
// and route streaming. Cross sections extend into the valley in fixed world X
// (not Frenet normals, which would fold/penetrate tight hairpins).
import * as T from "three";
import cedarURL from "../models/botany/mikage-cedar.webp?url&inline";
import mixedURL from "../models/botany/mikage-mixed.webp?url&inline";
import { loadPBR } from "./pbr";
const sin=Math.sin,cos=Math.cos;
export function passProfile(s:number,side:number,k:number){
 const swell=.62*sin(s*.016+side)+.38*cos(s*.031+side*2);
 const folds=.65*sin(s*.009+.3)+.27*cos(s*.037+.2)+.08*sin(s*.081);
 const d=[0,15,34,62,105,164,219][k];
 const y=side<0?[-11.45,-18+3*swell,-21+6*swell,-9+13*folds,8+12*folds,24+22*folds+7*swell,20+16*folds][k]:[10.75,16+3*swell,22+5*swell,30+9*folds,40+13*folds,50+21*folds,42+12*folds][k];
 return {d,y};
}
function field(i:number){let x=i|0; return ()=>{x=(Math.imul(x,1664525)+1013904223)|0;return (x>>>0)/4294967296;};}
// Interleaved folded projections of each metrically modelled Blender grove. Three
// axes avoid camera alignment/swivelling; the near forest continues to use full meshes.
function standVolume(){
 const pos:number[]=[],uv:number[]=[],ix:number[]=[],norm:number[]=[];
 for(let card=0;card<3;card++){const a=card*Math.PI/3,ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux;const start=pos.length/3;
   for(let y=0;y<3;y++)for(let x=0;x<5;x++){const u=x/4,v=y/2,side=u-.5,fold=(.5-Math.abs(side))*.12+.016*Math.sin(card+u*5+v);
     pos.push(ux*side+vx*fold,v,vz*fold+uz*side);uv.push(u,v);norm.push(ux*side*.65+vx*.4,.64+v*.2,uz*side*.65+vz*.4);
     if(y&&x){const i=start+y*5+x;ix.push(i-6,i-5,i,i-6,i,i-1);}}
 }
 const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setAttribute("normal",new T.Float32BufferAttribute(norm,3));g.setIndex(ix);return g;
}
export function ridgeline(scene:T.Scene,point:(s:number,x:number)=>T.Vector3){
 const texLoader=new T.TextureLoader();
 const atlas=(url:string)=>{const map=texLoader.load(url);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;const m=new T.MeshLambertMaterial({color:0xe4e7dc,map,alphaTest:.33,side:T.DoubleSide});m.userData.ridge=true;return m;};
 const cedar=atlas(cedarURL),mixed=atlas(mixedURL), scan=loadPBR("ground"),groundMat=new T.MeshStandardMaterial({map:scan.map,normalMap:scan.normalMap,roughnessMap:scan.roughnessMap,normalScale:new T.Vector2(.76,.76),color:0xc8c4b2,vertexColors:true,roughness:.96,side:T.DoubleSide});
 groundMat.userData.ridge=true;
 const groups=[0,1,2].map(i=>{const g=new T.InstancedMesh(standVolume(),i===2?mixed:cedar,480);g.name='Ridgeline crowns '+i;g.frustumCulled=false;scene.add(g);return g;});
 const poleG=new T.CylinderGeometry(.013,.025,.84,5);poleG.translate(0,.42,0);const poles=new T.InstancedMesh(poleG,new T.MeshLambertMaterial({color:0x55524b}),1080);poles.material.userData.ridge=true;poles.name='Ridgeline trunks';poles.visible=false;poles.frustumCulled=false;scene.add(poles);
 const geometry=new T.BufferGeometry();const slots=2*24*7;const vp=new Float32Array(slots*3),vc=new Float32Array(slots*3),index:number[]=[];
 for(let n=0;n<2;n++)for(let i=1;i<24;i++)for(let k=1;k<7;k++){let v=n*168+i*7+k;index.push(v-8,v-7,v,v-8,v,v-1);}
 const groundUV=new T.BufferAttribute(new Float32Array(slots*2),2);geometry.setAttribute('uv',groundUV);geometry.setAttribute('position',new T.BufferAttribute(vp,3));geometry.setAttribute('color',new T.BufferAttribute(vc,3));geometry.setIndex(index);const ground=new T.Mesh(geometry,groundMat);ground.frustumCulled=false;ground.name='Mikage folded ravine sides';scene.add(ground);
 // Continuous upper canopy in the middle / far woods. Individual crown groups
 // have asymmetric 3-D silhouettes and receive actual daylight; not an opaque
 // wall or a noisy painted horizon. Batches are stable across tile replacement.
 const hull=new T.InstancedMesh(standVolume(),mixed,2100);hull.name='Ridgeline interlocking crown groups';hull.frustumCulled=false;scene.add(hull);
 const homeMat=new T.MeshLambertMaterial({color:0xffffff});homeMat.userData.ridge=true;
 const homes=new T.InstancedMesh(new T.BoxGeometry(1,1,1),homeMat,90);homes.name='Valley timber homes';homes.frustumCulled=false;scene.add(homes);
 const paneMat=new T.MeshBasicMaterial({color:0xffffff});paneMat.userData.ridge=true;
 const panes=new T.InstancedMesh(new T.BoxGeometry(1,1,1),paneMat,130);panes.name='Valley occupied windows';panes.frustumCulled=false;scene.add(panes);
 const m=new T.Object3D(),color=new T.Color(),white=new T.Color(0xffffff);const shades=[0x545f50,0x697463,0x58675a,0x767c6b,0x606e5f];
 return (s:number,night:boolean)=>{
  for(const g of groups)g.count=0;poles.count=hull.count=homes.count=panes.count=0;const base=Math.floor(s/24)-5;
  for(let n=0;n<2;n++){const side=n*2-1;
   function at(t:number,d:number,y:number){const edge=point(t,side<0?-27:26);edge.x+=side*d;edge.y+=y;return edge;}
   const contour:T.Vector3[][]=[];
   for(let i=0;i<24;i++){const knot=(base+i)*24;contour[i]=[];
    for(let k=0;k<7;k++){const h=passProfile(knot,side,k),pt=at(knot,h.d,h.y);contour[i].push(pt);const v=(n*168+i*7+k)*3;vp.set([pt.x,pt.y-.15,pt.z],v);groundUV.setXY(v/3,pt.x*.17,pt.z*.17);const f=.79+.11*sin(knot*.04+k)+.1*cos(knot*.078+k*.61);color.setHex(0xb6c3a4).multiplyScalar(f);vc.set([color.r,color.g,color.b],v);}
   }
   function bench(knot:number,along:number,k:number,cross:number){
     const row=knot/24-base,a=contour[row][k],b=contour[row+1][k],c=contour[row][k+1],d=contour[row+1][k+1];
     const result=new T.Vector3();
     return along>=cross?result.copy(a).multiplyScalar(1-along).addScaledVector(b,along-cross).addScaledVector(d,cross):result.copy(a).multiplyScalar(1-cross).addScaledVector(c,cross-along).addScaledVector(d,along);
   }
   for(let i=0;i<23;i++){
     const knot=(base+i)*24,r=field(Math.imul(base+i+113,65423)+side*773);
     const hamlet=side<0&&sin(knot*.011-.37)+.28*cos(knot*.025)>.74;
     for(let j=0;j<39;j++){
       const k=1+Math.floor(r()*5),t=r(),x=r(),pt=bench(knot,t,k,x),grove=sin(pt.x*.038+pt.z*.019)+.61*cos(pt.z*.051-pt.x*.031);
       if(grove<-.68||(hamlet&&k<3)||hull.count>=hull.instanceMatrix.count)continue;
       const yr=r(),radius=(k>2?6.1:4.4)+r()*3.9;pt.y-=.20;
       m.position.copy(pt);m.rotation.set(.07*r(),r()*6.283,.13*(r()-.5));m.scale.set(radius*1.78,8.2+yr*4.2,radius*(1.46+r()*.51));m.updateMatrix();hull.setMatrixAt(hull.count,m.matrix);
       color.setHex(shades[Math.floor(r()*shades.length)]).lerp(white,.42+.28*yr);hull.setColorAt(hull.count++,color);
     }
     if(hamlet&&((base+i)%3+3)%3!==0){const t=.24+r()*.55,k=1+Math.floor(r()*2),x=.2+.52*r(),pt=bench(knot,t,k,x),az=.11+.46*r(),wid=4.8+r()*3,dep=3.8+r()*2.2,hei=2.6+r()*.7;
       function box(target:T.InstancedMesh,w:number,h:number,depth:number,dx:number,y:number,dz:number,ang:number,tone:number,pitch=0){
         if(target.count>=target.instanceMatrix.count)return;
         m.position.copy(pt);m.position.x+=dx*cos(az)+dz*sin(az);m.position.z+=dz*cos(az)-dx*sin(az);m.position.y+=y;
         m.rotation.set(pitch,ang,0,'YXZ');m.scale.set(w,h,depth);m.updateMatrix();target.setMatrixAt(target.count,m.matrix);target.setColorAt(target.count++,color.setHex(tone));}
       box(homes,wid,hei,dep,0,hei/2,0,az,0xb09c88);
       for(const sideR of [-1,1])box(homes,wid+.66,.19,dep*.60,0,hei+.3,sideR*dep*.24,az,0x53575a,sideR*.32);
       if(night&&r()>.26){const tint=r()<.68?0xffca88:0xc6c5ac;for(const dx of [-.54,.54])box(panes,.86,.92,.08,dx,hei*.58,dep*.505,az,tint);
         box(panes,.08,.65,.61,wid*.505,hei*.61,.17,az,tint);}
     }
   }
   // Tree bases barycentrically follow the same triangles as the ground ribbon.
   for(let i=0;i<23;i++){const knot=(base+i)*24,r=field(Math.imul(base+i+137,54367731)+side*87487);
    for(let j=0;j<20;j++){
     const k=j<7?0:j<15?1+Math.floor(r()*3):4+Math.floor(r()*2);
     const along=r(),cross=r(),t=knot+24*along;
     const root=bench(knot,along,k,cross);
     const stand=.5+.5*sin(t*.047+cross*1.8+k*.9+side);
     if((k<2&&stand<.18&&j%4!==0)||(k>=3&&stand<.23))continue;
     const style=r()<.30&&k<4?2:(r()<.48?0:1),g=groups[style];if(g.count>=g.instanceMatrix.count||poles.count>=poles.instanceMatrix.count)continue;
     const height=(k<3?8:9)+r()*8+(style===2?-1.1:0)+3*stand, width=height*(style===2?.94+.2*r():.89+.17*r());
     m.position.copy(root);m.rotation.set(0,r()*6.283,0);m.scale.set(width,height,width);m.updateMatrix();g.setMatrixAt(g.count,m.matrix);color.setHex(shades[Math.floor(r()*shades.length)]).lerp(white,.40);g.setColorAt(g.count++,color);poles.setMatrixAt(poles.count++,m.matrix);
    }
   }
  }
  for(const g of [...groups,poles,hull,homes,panes]){g.instanceMatrix.needsUpdate=true;if(g.instanceColor)g.instanceColor.needsUpdate=true;}
  groundUV.needsUpdate=geometry.attributes.position.needsUpdate=geometry.attributes.color.needsUpdate=true;geometry.computeVertexNormals();
 };
}
