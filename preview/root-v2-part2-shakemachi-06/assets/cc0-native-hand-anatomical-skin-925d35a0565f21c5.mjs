// Actual source CC0 Blender Studio hand scan (Dan Ulrich), fitted to the
// original DavidFischer CC BY 4.0 native skeleton and original nail geometry.
// Actual anatomical source color, roughness and tangent normal adapted from Elena FF (CC BY-SA 4.0); no handmade skin map. 
// Absolute same-site URLs are required by the existing preview base href.
const URLS={rig:'/toge-2004/models/cabins/cc0-hand-native-rig-01459cfb.bin',color:'/toge-2004/models/cabins/elenaff-native-skin-albedo-797cdf8a04548320.png',normal:'/toge-2004/models/cabins/elenaff-native-skin-normal-c9b94bbea7705e1a.png',roughness:'/toge-2004/models/cabins/elenaff-native-skin-roughness-1bdeba4198ffacc6.png',clothColor:'/toge-2004/models/cabins/denim_fabric_06_diff_1k.jpg',clothNormal:'/toge-2004/models/cabins/denim_fabric_06_nor_gl_1k.jpg',clothARM:'/toge-2004/models/cabins/denim_fabric_06_arm_1k.jpg'};
const EXPECTED='01459cfbfd5a68541d90f29c5f906271ac6c72da2054b764437f0328df11e177';let cache=null;
export async function loadSourceHandRig(T){
 if(!cache)cache=(async()=>{
  const [buf,color,normal,roughness,clothColor,clothNormal,clothARM]=await Promise.all([fetch(URLS.rig).then(r=>{if(!r.ok)throw Error('CC0 hand source '+r.status);return r.arrayBuffer()}),new T.TextureLoader().loadAsync(URLS.color),new T.TextureLoader().loadAsync(URLS.normal),new T.TextureLoader().loadAsync(URLS.roughness),new T.TextureLoader().loadAsync(URLS.clothColor),new T.TextureLoader().loadAsync(URLS.clothNormal),new T.TextureLoader().loadAsync(URLS.clothARM)]);
  const guard=(v,msg)=>{if(!v)throw Error('CC0 source hand guard '+msg)};
  guard(buf.byteLength===286528,'bytes');
  if(globalThis.crypto?.subtle){const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),x=>x.toString(16).padStart(2,'0')).join('');guard(sha===EXPECTED,'SHA')}
  const header=new DataView(buf);guard(String.fromCharCode(...new Uint8Array(buf,0,8))==='TOGEHND2','magic');const counts=[8,12,16,20].map(x=>header.getUint32(x,true));guard(counts.join(',')==='4424,16752,84,276','counts');
  let off=24;const read=(Ctor,n)=>{off=(off+3)&~3;const a=new Ctor(buf,off,n);off+=Ctor.BYTES_PER_ELEMENT*n;return a};
  function geo(n,k){
   const g=new T.Geometry;
   g.setAttribute('position',new T.Attr(read(Float32Array,n*3),3));
   g.setAttribute('normal',new T.Attr(read(Float32Array,n*3),3));
   g.setAttribute('uv',new T.Attr(read(Float32Array,n*2),2));
   const joints=read(Uint16Array,n*4),weights=read(Float32Array,n*4);
   guard(joints.every(x=>x<63),'native skeleton joint63');
   for(let i=0;i<n;i++)guard(Math.abs(weights[i*4]+weights[i*4+1]+weights[i*4+2]+weights[i*4+3]-1)<.00001,'weight normalization');
   g.setAttribute('skinIndex',new T.Attr(joints,4));g.setAttribute('skinWeight',new T.Attr(weights,4));const idx=read(Uint16Array,k);guard(idx.every(x=>x<n),'indices');g.setIndex(new T.Attr(idx,1));g.computeBoundingSphere();return g;
  }
  const skin=geo(counts[0],counts[1]),nail=geo(counts[2],counts[3]);guard(off===buf.byteLength,'aligned length');
  guard(color.image?.width===1024&&color.image?.height===1024&&normal.image?.width===1024&&normal.image?.height===1024,'exact downloaded native source texture resolution');
  color.colorSpace=T.SRGB;normal.colorSpace='';color.wrapS=color.wrapT=1001;color.repeat.set(1,1);color.anisotropy=4;color.needsUpdate=true;normal.wrapS=normal.wrapT=1001;normal.repeat.set(1,1);normal.anisotropy=4;normal.needsUpdate=true;
  guard(roughness.image?.width===1024&&roughness.image?.height===1024,'source roughness resolution');roughness.colorSpace='';roughness.wrapS=roughness.wrapT=1001;roughness.repeat.set(1,1);roughness.anisotropy=4;roughness.needsUpdate=true;guard([clothColor,clothNormal,clothARM].every(t=>t.image?.width===1024&&t.image?.height===1024),'exact downloaded cloth texture resolution');
  clothColor.colorSpace=T.SRGB;clothNormal.colorSpace=clothARM.colorSpace='';
  for(const t of [clothColor,clothNormal,clothARM]){t.wrapS=t.wrapT=1000;t.repeat.set(1.25,1);t.anisotropy=4;t.needsUpdate=true}
  const cuffClone=t=>{const c=t.clone();c.repeat.set(.7,.2);c.needsUpdate=true;return c};
  const cloth={map:clothColor,normalMap:clothNormal,roughnessMap:clothARM},cuff={map:cuffClone(clothColor),normalMap:cuffClone(clothNormal),roughnessMap:cuffClone(clothARM)};
  return{skin,nail,color,normal,roughness,cloth,cuff,sha:EXPECTED,info:{source:'Dan Ulrich / Blender Studio CC0 anatomical mesh; DavidFischer CC BY 4.0 native rig and nails; Elena FF CC BY-SA 4.0 anatomical source texture adaptation',skinVertices:4424,skinTriangles:5584,nailVertices:84,nailTriangles:92,joints:63,sourceMaps:[1024,1024,1024,1024,1024,1024],sourceArt:'Elena FF, native-UV anatomical texture adaptation, CC BY-SA 4.0',sourceArtURL:'https://sketchfab.com/3d-models/rigged-hand-eae97cc2a742413cb5338ab942b12c1e',sourceCloth:'Poly Haven Denim Fabric 06, Greg Zaal / Rico Cilliers, CC0',sourceSHA:EXPECTED,extraDraws:0,generatedSkinMaps:0}};
 })();return cache;
}
