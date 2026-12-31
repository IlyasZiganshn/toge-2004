// Actual source CC0 Blender Studio hand scan (Dan Ulrich), fitted to the
// original DavidFischer CC BY 4.0 native skeleton and original nail geometry.
// Actual CC0 3DTextures Katsukagi Skin Human 002 maps, no handmade skin map.
// Absolute same-site URLs are required by the existing preview base href.
const URLS={rig:'/toge-2004/models/cabins/cc0-hand-native-rig-01459cfb.bin',color:'/toge-2004/models/cabins/Skin_Human_002_COLOR.png',normal:'/toge-2004/models/cabins/Skin_Human_002_NRM.png',clothColor:'/toge-2004/models/cabins/denim_fabric_06_diff_1k.jpg',clothNormal:'/toge-2004/models/cabins/denim_fabric_06_nor_gl_1k.jpg',clothARM:'/toge-2004/models/cabins/denim_fabric_06_arm_1k.jpg'};
const EXPECTED='01459cfbfd5a68541d90f29c5f906271ac6c72da2054b764437f0328df11e177';let cache=null;
export async function loadSourceHandRig(T){
 if(!cache)cache=(async()=>{
  const [buf,color,normal,clothColor,clothNormal,clothARM]=await Promise.all([fetch(URLS.rig).then(r=>{if(!r.ok)throw Error('CC0 hand source '+r.status);return r.arrayBuffer()}),new T.TextureLoader().loadAsync(URLS.color),new T.TextureLoader().loadAsync(URLS.normal),new T.TextureLoader().loadAsync(URLS.clothColor),new T.TextureLoader().loadAsync(URLS.clothNormal),new T.TextureLoader().loadAsync(URLS.clothARM)]);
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
  guard(color.image?.width===2048&&color.image?.height===2048&&normal.image?.width===2048&&normal.image?.height===2048,'exact downloaded texture resolution');
  color.colorSpace=T.SRGB;normal.colorSpace='';for(const t of [color,normal]){t.wrapS=t.wrapT=1000;t.repeat.set(2,2);t.anisotropy=4;t.needsUpdate=true}
  guard([clothColor,clothNormal,clothARM].every(t=>t.image?.width===1024&&t.image?.height===1024),'exact downloaded cloth texture resolution');
  clothColor.colorSpace=T.SRGB;clothNormal.colorSpace=clothARM.colorSpace='';
  for(const t of [clothColor,clothNormal,clothARM]){t.wrapS=t.wrapT=1000;t.repeat.set(1.25,1);t.anisotropy=4;t.needsUpdate=true}
  const cuffClone=t=>{const c=t.clone();c.repeat.set(.7,.2);c.needsUpdate=true;return c};
  const cloth={map:clothColor,normalMap:clothNormal,roughnessMap:clothARM},cuff={map:cuffClone(clothColor),normalMap:cuffClone(clothNormal),roughnessMap:cuffClone(clothARM)};
  return{skin,nail,color,normal,cloth,cuff,sha:EXPECTED,info:{source:'Dan Ulrich / Blender Studio CC0 anatomical mesh; DavidFischer CC BY 4.0 native rig and nails; Katsukagi 3DTextures CC0 source maps',skinVertices:4424,skinTriangles:5584,nailVertices:84,nailTriangles:92,joints:63,sourceMaps:[2048,2048,1024,1024,1024],sourceCloth:'Poly Haven Denim Fabric 06, Greg Zaal / Rico Cilliers, CC0',sourceSHA:EXPECTED,extraDraws:0,generatedSkinMaps:0}};
 })();return cache;
}
