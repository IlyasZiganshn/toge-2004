import{cover,verge}from './district-plan';
import * as T from 'three';
const textureURL=(file:string)=>{const url="./textures/"+file,embedded=(globalThis as typeof globalThis & {togePortableTextures?:Record<string,string>}).togePortableTextures;return embedded?.[url]??url;};
const [col,nor,arm,ch]=["ishi-albedo.webp","ishi-normal.webp","ishi-arm.webp","ishi-height.png"].map(textureURL);
export const cellIndex=(s:number)=>((s%20)+20)%20;
export const stoneCut=(i:number)=>cover(i*32+8)==="sky"&&verge(i*32+16,1)<.06&&[0,1,2,5,6,8,18,19].includes(cellIndex(i));
export function cutTop(s:number){return 3.7+.64*Math.sin(s*.062)+.47*Math.sin(s*.094)}
// Survey coordinates follow road distance, not world axes or per-chunk bounding boxes.
export function stoneUV(s:number,h:number){return [s*.5+.105*Math.sin(s*.24)+.056*Math.sin(s*.077),h*.5+.051*Math.sin(s*.19)]}
export function wallGrid(distanceCells:number){return distanceCells<=1?[128,24]:distanceCells<=3?[64,12]:[24,6]}
export async function retainingMasonry(scene:T.Scene,point:(s:number,x:number)=>T.Vector3){
 const ld=new T.TextureLoader();const [rgb,n,orm,disp]=await Promise.all([col,nor,arm,ch].map(x=>ld.loadAsync(x)));
 for(const tx of [rgb,n,orm]){tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=4}
 rgb.colorSpace=T.SRGBColorSpace;const pic=disp.image as HTMLImageElement,canvas=document.createElement('canvas');canvas.width=pic.width;canvas.height=pic.height;
 const gc=canvas.getContext('2d',{willReadFrequently:true})!;gc.drawImage(pic,0,0);const data=gc.getImageData(0,0,pic.width,pic.height).data;disp.dispose();
 const width=pic.width,height=pic.height,fract=(a:number)=>a-Math.floor(a);
 function sample(u:number,v:number){const x=fract(u)*width-.5,y=fract(1-v)*height-.5,ix=Math.floor(x),iy=Math.floor(y),rx=fract(x),ry=fract(y);let a=0;for(let j=0;j<2;j++)for(let i=0;i<2;i++)a+=data[4*((((iy+j+height)%height)*width)+(ix+i+width)%width)]/255*(i?rx:1-rx)*(j?ry:1-ry);return a;}
 const damp={value:0};const mat=new T.MeshStandardMaterial({name:'Ishi retaining masonry: scanned granite, recessed joints and wet foot',map:rgb,normalMap:n,normalScale:new T.Vector2(.69,.69),roughnessMap:orm,aoMap:orm,aoMapIntensity:.72,roughness:1,metalness:0,side:T.FrontSide,vertexColors:true});
 mat.onBeforeCompile=sh=>{sh.uniforms.cutWet=damp;sh.vertexShader='attribute float runoff; varying float vCutRun;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCutRun=runoff;');sh.fragmentShader='uniform float cutWet; varying float vCutRun;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\nfloat luma=dot(diffuseColor.rgb,vec3(.299,.587,.114));diffuseColor.rgb=mix(vec3(luma*.95,luma*.98,luma*1.02),diffuseColor.rgb,.26);\nfloat film=clamp(vCutRun*(.28+.72*cutWet)+cutWet*.14,0.,1.);diffuseColor.rgb*=1.-.28*film;\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.78,.92,.70),clamp(vCutRun*.55,0.,0.6));`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,max(.26,roughnessFactor*.48),film*.80);`);};
 const root=new T.Group();root.name='Ishi old masonry cut';scene.add(root);
 const chunks=new Map<number,{level:number,mesh:T.Mesh}>();
 function meshFor(i:number,nu:number,nv:number){
  const pos:number[]=[],uv:number[]=[],color:number[]=[],run:number[]=[],idx:number[]=[];
  for(let u=0;u<=nu;u++){const s=i*32+32*u/nu,h=cutTop(s),b=point(s,0),side=point(s,1).sub(b).normalize();const seam=(s%8+8)%8-4;
   const age=.95+.06*Math.sin(s*.136+.8*Math.sin(s*.045))+.045*Math.sin(s*.31);const spring=.5+.5*Math.cos(s*.47+Math.sin(s*.117)*2.);
   for(let v=0;v<=nv;v++){const f=v/nv,y=-.22+(h+.22)*f,U=stoneUV(s,y+.22),relief=(sample(U[0],U[1])-.5)*.133;
    const seamBlend=Math.min(1,Math.min(u,nu-u)*(32/nu)/.45);const edge=seamBlend*Math.min(1,Math.min(f,1-f)*21),x=5.42+1.24*f-edge*relief;const z=b.clone().addScaledVector(side,x);pos.push(z.x,z.y+y,z.z);uv.push(...U);
    const drain=Math.exp(-seam*seam/.09)*T.MathUtils.smoothstep(.68-y,0,.57);const toe=(1-T.MathUtils.smoothstep(y+.22,.10,1.34))*(.24+.6*spring);
    const shade=age*(.88+.12*T.MathUtils.smoothstep(f,0,.28));color.push(shade*.94,shade*.985,shade*.945);run.push(Math.min(1,toe+drain*.8+.1*spring));
    if(u&&v){const a=u*(nv+1)+v,j=a-(nv+1);idx.push(j-1,j,a-1,j,a,a-1)}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setAttribute('runoff',new T.Float32BufferAttribute(run,1));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();const mesh=new T.Mesh(g,mat);mesh.name='Ishi wall '+i;mesh.receiveShadow=mesh.castShadow=true;return mesh;
 }
 return (start:number,water:number,reset:boolean)=>{damp.value=Math.min(1,Math.max(0,water));for(const [i,c] of chunks)if(reset||i<start-2||i>start+8||!stoneCut(i)){root.remove(c.mesh);c.mesh.geometry.dispose();chunks.delete(i)}
  for(let i=start-2;i<=start+8;i++){if(!stoneCut(i))continue;const [nu,nv]=wallGrid(Math.abs(i-start)),old=chunks.get(i);if(old?.level===nu)continue;if(old){root.remove(old.mesh);old.mesh.geometry.dispose()}const mesh=meshFor(i,nu,nv);root.add(mesh);chunks.set(i,{level:nu,mesh});}
 };
}
