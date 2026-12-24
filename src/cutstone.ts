import{cover,verge}from './district-plan';
import * as T from 'three';
const textureURL=(file:string)=>{const url="./textures/"+file,embedded=(globalThis as typeof globalThis & {togePortableTextures?:Record<string,string>}).togePortableTextures;return embedded?.[url]??url;};
const [col,nor,arm,ch]=["concrete_diff.jpg","concrete_nor.jpg","concrete_rough.jpg","concrete_ao.jpg"].map(textureURL);
export const cellIndex=(s:number)=>((s%20)+20)%20;
export const stoneCut=(i:number)=>cover(i*32+8)==="sky"&&verge(i*32+16,1)<.06&&[0,1,2,5,6,8,18,19].includes(cellIndex(i));
export function cutTop(s:number){return 3.7+.64*Math.sin(s*.062)+.47*Math.sin(s*.094)}
// Survey coordinates follow road distance, not world axes or per-chunk bounding boxes.
export function stoneUV(s:number,h:number){return [s*.22,h*.28]}
export function wallGrid(distanceCells:number){return distanceCells<=1?[64,12]:distanceCells<=3?[32,8]:[16,4]}
export async function retainingMasonry(scene:T.Scene,point:(s:number,x:number)=>T.Vector3){
 const ld=new T.TextureLoader();const [rgb,n,orm]=await Promise.all([col,nor,arm].map(x=>ld.loadAsync(x)));
 for(const tx of [rgb,n,orm]){tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.anisotropy=8}
 rgb.colorSpace=T.SRGBColorSpace;
 const damp={value:0};
 const mat=new T.MeshStandardMaterial({name:'Japanese battered concrete & stacked block retaining wall',map:rgb,normalMap:n,normalScale:new T.Vector2(.88,.88),roughnessMap:orm,roughness:.92,metalness:0,side:T.FrontSide,vertexColors:true});
 mat.onBeforeCompile=sh=>{
  sh.uniforms.cutWet=damp;
  sh.vertexShader='attribute float runoff; varying float vCutRun; varying vec2 vWallUv;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCutRun=runoff;vWallUv=uv;');
  sh.fragmentShader='uniform float cutWet; varying float vCutRun; varying vec2 vWallUv;\n'+sh.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
    // Authentic cool weathered Japanese concrete & flat stacked retaining blocks (07_cedar_forest.jpg)
    float luma=dot(diffuseColor.rgb,vec3(.299,.587,.114));
    diffuseColor.rgb=mix(vec3(luma*.95,luma*.98,luma*1.02),diffuseColor.rgb,.22)*0.94;
    // Vertical panel expansion joints every ~4.5m
    float panelJ=1.-smoothstep(.008,.024,min(fract(vWallUv.x),1.-fract(vWallUv.x)));
    // Flat rectangular concrete block courses in mid-upper wall alternating with smooth shotcrete bays
    float blockBay=step(.48,sin(vWallUv.x*0.95));
    float rowF=fract(vWallUv.y*3.2);
    float colF=fract(vWallUv.x*2.4+floor(vWallUv.y*3.2)*0.5);
    float mortar=(1.-smoothstep(.03,.07,min(rowF,1.-rowF)))+(1.-smoothstep(.02,.05,min(colF,1.-colF)));
    mortar=clamp(mortar,0.,1.)*blockBay*0.38;
    float film=clamp(vCutRun*(.28+.72*cutWet)+cutWet*.14,0.,1.);
    diffuseColor.rgb*=(1.-panelJ*.48)*(1.-mortar)*(1.-.26*film);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.76,.92,.68),clamp(vCutRun*.52,0.,0.55));`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,max(.26,roughnessFactor*.48),film*.80);`);
 };
 const root=new T.Group();root.name='Ishi old masonry cut';scene.add(root);
 const chunks=new Map<number,{level:number,mesh:T.Mesh}>();
 function meshFor(i:number,nu:number,nv:number){
  const pos:number[]=[],uv:number[]=[],color:number[]=[],run:number[]=[],idx:number[]=[];
  for(let u=0;u<=nu;u++){const s=i*32+32*u/nu,h=cutTop(s),b=point(s,0),side=point(s,1).sub(b).normalize();const seam=(s%8+8)%8-4;
   const age=.95+.06*Math.sin(s*.136+.8*Math.sin(s*.045))+.045*Math.sin(s*.31);const spring=.5+.5*Math.cos(s*.47+Math.sin(s*.117)*2.);
   for(let v=0;v<=nv;v++){const f=v/nv,y=-.22+(h+.22)*f,U=stoneUV(s,y+.22),x=5.42+1.24*f;const z=b.clone().addScaledVector(side,x);pos.push(z.x,z.y+y,z.z);uv.push(...U);
    const drain=Math.exp(-seam*seam/.09)*T.MathUtils.smoothstep(.68-y,0,.57);const toe=(1-T.MathUtils.smoothstep(y+.22,.10,1.34))*(.24+.6*spring);
    const shade=age*(.88+.12*T.MathUtils.smoothstep(f,0,.28));color.push(shade*.94,shade*.985,shade*.96);run.push(Math.min(1,toe+drain*.8+.1*spring));
    if(u&&v){const a=u*(nv+1)+v,j=a-(nv+1);idx.push(j-1,j,a-1,j,a,a-1)}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setAttribute('runoff',new T.Float32BufferAttribute(run,1));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();const mesh=new T.Mesh(g,mat);mesh.name='Ishi wall '+i;mesh.receiveShadow=mesh.castShadow=true;return mesh;
 }
 return (start:number,water:number,reset:boolean)=>{damp.value=Math.min(1,Math.max(0,water));for(const [i,c] of chunks)if(reset||i<start-2||i>start+8||!stoneCut(i)){root.remove(c.mesh);c.mesh.geometry.dispose();chunks.delete(i)}
  for(let i=start-2;i<=start+8;i++){if(!stoneCut(i))continue;const [nu,nv]=wallGrid(Math.abs(i-start)),old=chunks.get(i);if(old?.level===nu)continue;if(old){root.remove(old.mesh);old.mesh.geometry.dispose()}const mesh=meshFor(i,nu,nv);root.add(mesh);chunks.set(i,{level:nu,mesh});}
 };
}
