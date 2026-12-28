// Actual R15 true right-contour forest substrate, two CC0 measured scan
// analogs. No new geometry, photos, route, flora, lights or global tint.
// Local smooth field authored from actual slope, dated habitat, real crown
// footprints and relative depression. Packed map data validated before use.
const PIN={"fieldSHA":"447001849bd2dbac7a46c023883625e12c22eadfcdf05ebbb5c0e0d8bfc74a12","fieldBytes":42056,"treeCount":93651,"treeQ100SHA":"ba12fc00a92795d88502e809f00acb5ca7a252264158dc3ba6626e9d953b6ba7","batches":[{"key":"-4,6","vertices":973,"positionSHA":"e9e4ff2009d79d98607e1749e81d6bff562b3f27759cdbebd48c6e1d67c1ba87","indexSHA":"0b7c7783ef6f695b83f29189cd078b7b41330b77a5400099d331f9b521968fc4","weightsSHA":"e56dcaba0c31238124468cfe882944e4a8346222f4b3a446d443feb257984d9e","triangles":1796,"positive":409},{"key":"-4,7","vertices":1147,"positionSHA":"38a07ef11951adb4dca7a726950d4c5b524015d9aa485983f4a69a043b4d6810","indexSHA":"b43bdb0df78d962c75690d94c5ed6bd3c56c58cb30e93f346499f874a0ab740d","weightsSHA":"93fcf78629ca7d89ebdb3079b4a73d18f115c5af6ae649056b2fa713666b892d","triangles":2120,"positive":443},{"key":"-3,4","vertices":487,"positionSHA":"d5748763a72404cf30546c9bcdd8fc1e43a2d4c80914908aedd96d6553fabe01","indexSHA":"186501d8b481bc3c63cb1cf4a2bcc7d8e863c3976d5480289ae6a89d455982c7","weightsSHA":"1fe7bcaaebbb6716f687a279db4ea342c49ebe6b334a44738a24905917561903","triangles":865,"positive":26},{"key":"-3,5","vertices":4372,"positionSHA":"04ebba0e7b12043bffbb6591da0fcdf2ec34e362e66a02b583ba26d7ca92bc75","indexSHA":"6399b49c984af30cbcd6de3cd1b3fef125dd8f546678f1cbebbf916ca8ad6123","weightsSHA":"82d5bbfdefe01150c9585de01b568eef0c314d2340a617c9bea0ae9ea6e23ea4","triangles":8390,"positive":3393},{"key":"-3,6","vertices":6189,"positionSHA":"394a0dafd130ef0a3261bdbc0c8b038aa5dd397a9089a5e689cf6b1c28774e11","indexSHA":"b061e37f2d03ab2753a4a250d8934c56be866d2de7cfbcac1747bffa9eee6c17","weightsSHA":"ad785b336e910f81241f1328bc749afbed3aa9ee2ea7647da5b92f9a38633982","triangles":12037,"positive":5240},{"key":"-3,7","vertices":4360,"positionSHA":"1a84354ea385f44caa29e31bdd9a99b9f671a434e7864f663b14db465e481f15","indexSHA":"5c54d451a9cca8399090353208a52ed7c0118363f1c173dd31779e1e32f25060","weightsSHA":"ac8fbd0608387b916dc5266656040dc7df3f7fc24c1381592d987b6ce5840385","triangles":8455,"positive":2337},{"key":"-2,4","vertices":29,"positionSHA":"8ae797c76339201c3362e0015d1fa8abcf2672096082b0afec23b8bce3a17814","indexSHA":"e9b097f4aee62fa93cc26e82878d9e71baff7aa222fae9dfa9725968408da45c","weightsSHA":"66b4a8b2a17f0463f7427c0239106eaf710ea7129f42d184a58c50cdff614ba4","triangles":35,"positive":0},{"key":"-2,5","vertices":2734,"positionSHA":"987c6f106b8dac994517f8aa40e84d3217242fe3af6a4208e76490ad822fafce","indexSHA":"29988613477ee2adda5eae4a6392bc6ea81619afc2b54821f02905d37a279bda","weightsSHA":"ab87abf44501655b240b76f2e357b38cf998d37d7a4e8971d741ee3579298bcd","triangles":5160,"positive":1440},{"key":"-2,6","vertices":673,"positionSHA":"b3ee45a002550435c249dde062a58fd5ab73451e95d0b80ff08756a310f379a6","indexSHA":"a9e79fb38ad87aa616dd38f26ba3401fef063bf21af641cb497bd2bbdb082feb","weightsSHA":"5239795c0daed91c7543ec212d11d81e97d084916874727fb39bae28e37969ea","triangles":1192,"positive":194}],"batchVertices":20964,"geometrySHA":"6bf7a7d253eb32c2ee5258c1c151c12fa52ddd8beb7e0ae6947b58d516b36b9b","activeBatches":8,"maps":{"leafBC":{"name":"ForestLeaves03-bc.webp","width":768,"bytes":247006,"sha256":"6b779a20b5f5264456289ef3eb1df966aa2c23c722e8b079578d8b642454fc28"},"leafPack":{"name":"ForestLeaves03-nrao.webp","width":512,"bytes":861638,"sha256":"8f250c0c176277f054a02ba273dad9435ad4accc6151fab045d3fff95d6b1f68"},"mudBC":{"name":"BrownMudLeaves01-bc.webp","width":768,"bytes":297708,"sha256":"8426a6bd5b5053dbb7c8b474e71c69dc9a24d13745dd998385daf0b299e9b31e"},"mudPack":{"name":"BrownMudLeaves01-nrao.webp","width":512,"bytes":847624,"sha256":"f6882bb7c7e739eed0be1b30be2d667d1e4e30b0021b20b4c58fde248c173882"}},"mapBytes":2253976},SOURCE='Haruna / actual GSI-informed right terrain contours';
const asset=k=>new URL('./gsi-habitat/'+k,import.meta.url).href;
const sha=async a=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(x=>x.toString(16).padStart(2,'0')).join('');
const fetchBytes=async h=>{const r=await fetch(h,{credentials:'same-origin'});if(!r.ok)throw Error('GSI forest substrate HTTP '+r.status);return r.arrayBuffer()};
export function decodeHabitat(b){
 if(b.byteLength!==PIN.fieldBytes)throw Error('Right habitat length');
 const v=new DataView(b);if(new TextDecoder().decode(new Uint8Array(b,0,7))!=='TGHAB01'||v.getUint8(7)!==0||v.getUint32(8,true)!==1||v.getUint32(12,true)!==PIN.batches.length||v.getUint32(16,true)!==PIN.batchVertices)throw Error('Right habitat header');
 let off=20;const batches=[],seen=new Set();
 for(let j=0;j<PIN.batches.length;j++){
  const key=v.getInt32(off,true)+','+v.getInt32(off+4,true),num=v.getUint32(off+8,true);off+=12;
  const spec=PIN.batches.find(p=>p.key===key);if(!spec||seen.has(key)||num!==spec.vertices||off+num*2>b.byteLength)throw Error('Right habitat batch contract');seen.add(key);
  const data=new Uint8Array(b.slice(off,off+num*2));off+=num*2;
  let positive=0;for(let i=0;i<num;i++){if(data[i*2]+data[i*2+1]>255)throw Error('Right habitat weight sum');if(data[i*2]+data[i*2+1]>0)positive++}
  if(positive!==spec.positive)throw Error('Right habitat positive count');batches.push({key,num,data,spec});
 }
 if(off!==b.byteLength||seen.size!==PIN.batches.length)throw Error('Incomplete right habitat');
 return batches;
}
export async function loadGsiHabitat(T,reader=fetchBytes){
 if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1'&&new URLSearchParams(location.search).get('gsiHabitat')==='off')return {error:'QA native stock ground control'};
 const t=performance.now(),textures={},urls=[];
 try{
  if(!globalThis.crypto?.subtle)throw Error('Secure material verification unavailable');
  const files=[['field','right-habitat.bin',PIN.fieldSHA,PIN.fieldBytes],...Object.entries(PIN.maps).map(([k,s])=>[k,s.name,s.sha256,s.bytes])];
  const verified=await Promise.all(files.map(async ([k,n,h,size])=>{const b=await reader(asset(n));if(b.byteLength!==size||await sha(b)!==h)throw Error('Right habitat bytes changed: '+n);return [k,b]}));
  const b=Object.fromEntries(verified),batches=decodeHabitat(b.field);
  for(const [k,s]of Object.entries(PIN.maps)){
   // SHA-check the actual transfer bytes once, then native ImageLoader
   // decodes the verified Blob without fetching the resource again.
   const u=URL.createObjectURL(new Blob([b[k]],{type:'image/webp'}));urls.push(u);
   const pin=T.ecologyTexture(u);if(k.endsWith('Pack'))pin.colorSpace='';
   pin.anisotropy=8;pin.premultiplyAlpha=false;textures[k]=pin;
  }
  for(;;){
   if(Object.values(textures).every(m=>m.image?.width>0&&m.image?.height>0))break;
   if(performance.now()-t>35000)throw Error('Right habitat texture decoding timeout');
   await new Promise(ok=>setTimeout(ok,30));
  }
  for(const [k,s]of Object.entries(PIN.maps)){
   const m=textures[k];if(m.image.width!==s.width||m.image.height!==s.width||m.wrapS!==1000||m.wrapT!==1000||m.minFilter!==1008||m.magFilter!==1006||m.generateMipmaps!==true||m.colorSpace!==(k.endsWith('Pack')?'':'srgb'))throw Error('Right habitat texture sampler/storage changed: '+k);
  }
  return {batches,textures,sourceURLs:urls,loadMs:performance.now()-t};
 }catch(e){for(const m of Object.values(textures))m.dispose?.();for(const u of urls)URL.revokeObjectURL(u);console.warn('GSI forest substrate omitted; stock material retained:',e.message);return {error:e.message||String(e)}}
}
const AO="#ifdef USE_AOMAP\n\tfloat ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;\n\t#if defined( STANDARD )\n\t\treflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );\n\t#else\n\t\treflectedLight.indirectDiffuse *= ambientOcclusion;\n\t#endif\n\t#if defined( USE_CLEARCOAT ) \n\t\tclearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );\n\t#endif\n\t#if defined( USE_SHEEN ) \n\t\tsheenSpecularIndirect *= ambientOcclusion;\n\t#endif\n\t#if defined( STANDARD )\n\t\tfloat dotNV = saturate( dot( geometryNormal, geometryViewDir ) );\n\t\tfloat specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );\n\t\treflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );\n\t#endif\n#endif";
const HEAD=`
uniform sampler2D gsLeafBC,gsLeafPack,gsMudBC,gsMudPack;
varying vec3 vGSWorld,vGSNormal;
varying vec2 vGSWeights;
// Planar coordinates along real world axes, physical surveyed metres per
// original scan tile. Rotations are orthonormal, not arbitrary stretching.
// Keep exact orthogonal metrics on every projection including steep faces.
vec2 gsUV(vec3 p,int axis,bool mud){
 vec2 u;
 if(axis==0)u=p.zy;
 else if(axis==1)u=vec2(p.x,-p.z);
 else u=p.xy;
 mat2 turn;
 if(mud){if(axis==0)turn=mat2(.81915204,.57357644,-.57357644,.81915204);else if(axis==1)turn=mat2(.96592583,-.25881905,.25881905,.96592583);else turn=mat2(.39073113,.92050485,-.92050485,.39073113);return turn*u/1.3;}
 if(axis==0)turn=mat2(.93969262,-.34202014,.34202014,.93969262);else if(axis==1)turn=mat2(.90630779,.42261826,-.42261826,.90630779);else turn=mat2(.64278761,-.76604444,.76604444,.64278761);return turn*u/2.3;
}
struct GSResult{vec3 col;vec2 nx;vec2 ny;vec2 nz;float r2;float ao;};
GSResult gsSample(sampler2D bc,sampler2D pbrPacked,vec3 p,vec3 dx,vec3 dy,vec3 w,bool mud){
 GSResult r=GSResult(vec3(0.),vec2(.5),vec2(.5),vec2(.5),0.,0.);
 for(int axis=0;axis<3;axis++){
  float a=w[axis];if(a>0.){
   vec2 uv=gsUV(p,axis,mud),u=gsUV(dx,axis,mud),v=gsUV(dy,axis,mud);
   vec4 q=textureGrad(pbrPacked,uv,u,v);
   r.col+=textureGrad(bc,uv,u,v).rgb*a;
   if(axis==0)r.nx=q.rg;else if(axis==1)r.ny=q.rg;else r.nz=q.rg;
   r.r2+=q.b*q.b*a;r.ao+=q.a*a;
  }
 }return r;
}
mat3 gsFrame(vec3 dx,vec3 dy,vec3 n,vec2 u,vec2 v){
 vec3 a=cross(dy,n),b=cross(n,dx),t=a*u.x+b*v.x,k=a*u.y+b*v.y;
 float inv=inversesqrt(max(1.e-20,max(dot(t,t),dot(k,k))));return mat3(t*inv,k*inv,n);
}
vec3 gsNormal(vec2 n){vec2 u=n*2.-1.;return normalize(vec3(u,sqrt(max(.00001,1.-dot(u,u)))));}
vec3 gsLayerNormal(GSResult a,vec3 dx,vec3 dy,vec3 vdX,vec3 vdY,vec3 n,vec3 w,bool mud){
 vec3 outN=vec3(0.);
 for(int axis=0;axis<3;axis++){
  float b=w[axis];if(b>0.){
   vec2 enc;if(axis==0)enc=a.nx;else if(axis==1)enc=a.ny;else enc=a.nz;
   mat3 frame=gsFrame(vdX,vdY,n,gsUV(dx,axis,mud),gsUV(dy,axis,mud));
   outN+=normalize(frame*gsNormal(enc))*b;
  }
 }return normalize(outN);
}
`;
const SAMPLE=`
 // Gradients evaluated before dynamic branches. Native anisotropic mip
 // resolves actual texel footprint on the rotated physical plane.
 vec3 gsDX=dFdx(vGSWorld),gsDY=dFdy(vGSWorld);
 vec2 gsW=max(vec2(0.),vGSWeights);
 // Sub-1% fades are negligible but a texture fetch in every halo fragment
 // isn't free. Smoothly vanish the smallest layers rather than hard stripes.
 gsW*=smoothstep(vec2(.006),vec2(.018),gsW);
 float gsSum=min(1.,gsW.x+gsW.y);
 vec3 gsAxes=vec3(0.,1.,0.);
 GSResult gsLeaf=GSResult(vec3(0.),vec2(.5),vec2(.5),vec2(.5),0.,0.);
 GSResult gsMud=gsLeaf;
 if(gsSum>.0001){
  vec3 a=pow(abs(normalize(vGSNormal)),vec3(6.));a/=max(1.e-9,dot(a,vec3(1.)));
  a=max(vec3(0.),a-vec3(.045));gsAxes=a/max(1.e-9,dot(a,vec3(1.)));
  if(gsW.x>.0001)gsLeaf=gsSample(gsLeafBC,gsLeafPack,vGSWorld,gsDX,gsDY,gsAxes,false);
  if(gsW.y>.0001)gsMud=gsSample(gsMudBC,gsMudPack,vGSWorld,gsDX,gsDY,gsAxes,true);
  // Native stock material already included its old vertex tint. The two
  // calibrated scans keep their actual linear albedo; no new hue/tint.
  diffuseColor.rgb=diffuseColor.rgb*(1.-gsSum)+gsLeaf.col*gsW.x+gsMud.col*gsW.y;
 }
`;
export function makeHabitatMaterial(stock,tex){
 if(!stock?.isMeshStandardMaterial||!stock.map||!stock.normalMap||!stock.roughnessMap||!stock.aoMap||!stock.vertexColors)throw Error('Native GSI PBR material changed');
 const m=stock.clone(),old=stock.onBeforeCompile,key=stock.customProgramCacheKey();m.name='Haruna / CC0 mixed woodland floor substrate';m.userData.gsiHabitat=true;
 m.onBeforeCompile=function(shader,renderer){
  old.call(this,shader,renderer);
  const one=(f,k,c)=>{if(shader[f].split(k).length!==2)throw Error('Native right forest PBR marker changed: '+k);shader[f]=shader[f].replace(k,c)};
  Object.assign(shader.uniforms,{gsLeafBC:{value:tex.leafBC},gsLeafPack:{value:tex.leafPack},gsMudBC:{value:tex.mudBC},gsMudPack:{value:tex.mudPack}});
  shader.vertexShader='attribute vec2 gsiHabitatClass; varying vec3 vGSWorld,vGSNormal; varying vec2 vGSWeights;\n'+shader.vertexShader;
  one('vertexShader','#include <begin_vertex>','#include <begin_vertex>\nvGSWorld=(modelMatrix*vec4(position,1.)).xyz;vGSNormal=normalize(mat3(modelMatrix)*normal);vGSWeights=gsiHabitatClass;');
  shader.fragmentShader=HEAD+shader.fragmentShader;
  one('fragmentShader','#include <color_fragment>','#include <color_fragment>\n'+SAMPLE);
  one('fragmentShader','#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif(gsSum>.0001)roughnessFactor=sqrt(max(.0001,roughnessFactor*roughnessFactor*(1.-gsSum)+gsLeaf.r2*gsW.x+gsMud.r2*gsW.y));');
  one('fragmentShader','#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec3 gsVX=dFdx(-vViewPosition),gsVY=dFdy(-vViewPosition);
 if(gsSum>.0001){
  vec3 ln=normal,mn=normal;
  if(gsW.x>.0001)ln=gsLayerNormal(gsLeaf,gsDX,gsDY,gsVX,gsVY,nonPerturbedNormal,gsAxes,false);
  if(gsW.y>.0001)mn=gsLayerNormal(gsMud,gsDX,gsDY,gsVX,gsVY,nonPerturbedNormal,gsAxes,true);
  normal=normalize(normal*(1.-gsSum)+ln*gsW.x+mn*gsW.y);
 }`);
  const a='float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;';
  if(!AO.includes(a))throw Error('Native AO chunk changed');
  one('fragmentShader','#include <aomap_fragment>',AO.replace(a,a+'\nif(gsSum>.0001)ambientOcclusion=ambientOcclusion*(1.-gsSum)+gsLeaf.ao*gsW.x+gsMud.ao*gsW.y;'));
 };
 m.customProgramCacheKey=()=>key+'|haruna-gsi-woodland-physical-v1';m.needsUpdate=true;return m;
}
export async function installGsiHabitat(T,scene,gsi,ecology,source){
 const t=performance.now(),empty={enabled:false};
 if(!source?.batches)return {stats:{...empty,reason:source?.error||'No verified substrate'}};
 const cleanup=()=>{for(const m of Object.values(source.textures||{}))m.dispose?.();for(const u of source.sourceURLs||[])URL.revokeObjectURL(u)};
 let material=null;const applied=[];
 try{
  if(!gsi?.enabled||gsi.authoredTriangles!==40050||gsi.replacedNativeTriangles!==1602)throw Error('R15 physical geometry required');
  const group=scene.getObjectByName(SOURCE);if(!group||group.children.length!==PIN.batches.length)throw Error('Native GSI patch group not found');
  const layout=ecology.layout,tree=layout.filter(p=>p.kind<3),treeQ=new Int32Array(tree.length*5);
  if(tree.length!==PIN.treeCount)throw Error('Current crown field count changed');
  let k=0;for(const p of tree){for(const v of [p.x,p.z,p.r,p.h])treeQ[k++]=Math.round(v*100);treeQ[k++]=p.kind}
  if(await sha(treeQ)!==PIN.treeQ100SHA)throw Error('Current metric crown field changed');
  const staged=[];let sharedStock=null,activeVertices=0,tris=0;
  for(const b of source.batches){
   const mesh=group.children.find(m=>m.name==='Haruna right terrain / fixed sector '+b.key),g=mesh?.geometry,p=g?.attributes?.position?.array,i=g?.index?.array;
   if(!p||!i||p.length!==b.num*3||i.length!==b.spec.triangles*3||!mesh.visible||!mesh.frustumCulled||!g.attributes.normal||!g.attributes.color||!g.attributes.uv||g.attributes.gsiHabitatClass)throw Error('R15 native habitat batch contract '+b.key);
   if(!sharedStock)sharedStock=mesh.material;if(mesh.material!==sharedStock)throw Error('Unexpected stock material variation');
   const hashes=await Promise.all([sha(p),sha(i),sha(b.data)]);
   if(hashes[0]!==b.spec.positionSHA||hashes[1]!==b.spec.indexSHA||hashes[2]!==b.spec.weightsSHA)throw Error('Physical GSI surface geometry/field SHA mismatch: '+b.key);
   if(!b.spec.positive)continue;
   const a=new Float32Array(b.data.length);for(let k=0;k<a.length;k++)a[k]=b.data[k]/255.;
   staged.push({mesh,g,old:mesh.material,attr:new T.Attr(a,2),nt:b.spec.triangles});activeVertices+=b.spec.positive;tris+=b.spec.triangles;
  }
  if(activeVertices<10000||staged.length!==PIN.activeBatches)throw Error('Missing right forest material support');
  material=makeHabitatMaterial(sharedStock,source.textures);
  for(const st of staged){st.g.setAttribute('gsiHabitatClass',st.attr);st.mesh.material=material;applied.push(st)}
  // One exact existing representative. Temporarily uncull only under a
  // covered initial/recovery native render so all actual material variants
  // bound in the first native frame are compiled before player control.
  // At normal gameplay all nine sector culling bounds remain unchanged.
  const representative=staged.reduce((a,b)=>a.nt<=b.nt?a:b).mesh;
  const stats={enabled:true,source:'GSI-supported woodland / CC0 real Forest Leaves 03 and Brown Mud Leaves 01',activeBatches:staged.length,activeVertices,affectedDrawTriangles:tris,reusedGeometry:true,newMaterialInstances:1,physicalTileM:[2.3,1.3],extraTextureBytes:PIN.mapBytes,loadMs:source.loadMs,installMs:performance.now()-t,warmMesh:representative.name,warmMeshTriangles:representative.geometry.index.count/3,warmCoveredFrames:0,warmRestored:true};
  let remaining=0;
  const resetWarm=()=>{remaining=3};
  const aroundRender=(covered,fn)=>{
   if(!covered){remaining=0;return fn()}
   if(!remaining)return fn();remaining--;
   const prior=representative.frustumCulled;representative.frustumCulled=false;stats.warmRestored=false;
   try{return fn()}finally{representative.frustumCulled=prior;stats.warmCoveredFrames++;stats.warmRestored=representative.frustumCulled===prior}
  };
  return {stats,resetWarm,aroundRender};
 }catch(e){for(const s of applied.reverse()){s.g.deleteAttribute('gsiHabitatClass');s.mesh.material=s.old}
  material?.dispose?.();cleanup();console.warn('GSI forest substrate retained old stock:',e.message);return {stats:{...empty,reason:e.message||String(e)}}
 }
}
