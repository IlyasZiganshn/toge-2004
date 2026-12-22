import * as T from 'three';
const maps=new Map<string,T.Texture>();export const rockTex=(suffix:string,color=false)=>{const url='./textures/tanigawa-schist-'+suffix+'.webp',p=(globalThis as typeof globalThis&{togePortableTextures?:Record<string,string>}).togePortableTextures;const cached=maps.get(url);if(cached)return cached;const t=new T.TextureLoader().load(p?.[url]??url);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;maps.set(url,t);return t;};
export function mountainMaterial(base:T.MeshStandardMaterial){
 const slope=rockTex('albedo',true),n=rockTex('normal'),rough=rockTex('rough'),relief=rockTex('height');const prior=base.onBeforeCompile;const key=base.customProgramCacheKey();
 base.onBeforeCompile=function(sh,r){prior.call(base,sh,r);Object.assign(sh.uniforms,{uBedRock:{value:slope},uBedNormal:{value:n},uBedRough:{value:rough},uBedRelief:{value:relief}});
 sh.vertexShader='attribute vec2 localGround; varying vec2 vGeomorph; varying vec3 vHillPos; varying vec3 vHillNormal;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGeomorph=localGround;vHillPos=position; vHillNormal=normal;');
 sh.fragmentShader='uniform sampler2D uBedRock,uBedNormal,uBedRough,uBedRelief;varying vec2 vGeomorph;varying vec3 vHillPos;varying vec3 vHillNormal;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
 vec3 hp=vHillPos;vec3 hv=abs(normalize(vHillNormal)); vec3 tw=pow(max(hv,vec3(.0001)),vec3(3.));tw/=max(.001,tw.x+tw.y+tw.z);
 vec2 bx=vec2(hp.z,.83*hp.y+.11*hp.z)*.45,by=hp.xz*.43,bz=vec2(hp.x,hp.y-.12*hp.x)*.45;
 float macro= .51+.24*sin(hp.x*.091+hp.z*.046)+.18*cos(hp.z*.143-hp.y*.092)+.07*cos(hp.x*.58+hp.z*.34);
 float relief=texture2D(uBedRelief,bx*.30+by*.16).r;
 float stoniness=smoothstep(.18,.74,vGeomorph.x+(1.-hv.y)*.50+(macro-.5)*.25+(relief-.5)*.15);
 vec3 bed=texture2D(uBedRock,bx).rgb*tw.x+texture2D(uBedRock,by).rgb*tw.y+texture2D(uBedRock,bz).rgb*tw.z;
 diffuseColor.rgb=mix(diffuseColor.rgb*(.80+.24*macro),bed*(.56+.28*macro)*(1.-.19*vGeomorph.y),stoniness);
 `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec3 outcropNormal=texture2D(uBedNormal,bx*tw.x+by*tw.y+bz*tw.z).rgb*2.-1.;
 normal=normalize(normal+stoniness*.30*(normalize(dFdx(vViewPosition))*(outcropNormal.x*.72)+normalize(dFdy(vViewPosition))*(outcropNormal.y*.72)));
 `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,mix(.70,.97,texture2D(uBedRough,bx*tw.x+by*tw.y+bz*tw.z).g),stoniness);
 `);
 };base.customProgramCacheKey=()=>key+'|tanigawa-outcrop-2';base.userData.ridge=true;return base;
}
