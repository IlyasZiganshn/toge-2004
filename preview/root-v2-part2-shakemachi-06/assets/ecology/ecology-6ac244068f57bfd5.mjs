import {makeMask,rng} from './layout.mjs';
// Designed succession along the lake approach, independent of the surveyed
// tree records. Placement is in metres in the same local ground frame.
// Existing ecological placements use a historical mask. For new shadows only,
// index all actual network centerline segments in 16-segment bounding groups.
// Same metric as the base grove: centreline distance less its 0.85m shoulder
// and the measured arm's half width. No query is run per displayed frame.
function lakeShadowDistance(net){
 const groups=[];
 for(const arm of net.arms){const {p,half}=arm,w=half+.85;
  for(let a=1;a<p.length;a+=16){const rows=[];let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
   for(let j=a;j<Math.min(a+16,p.length);j++){
    const [x,,z]=p[j-1],[X,,Z]=p[j],dx=X-x,dz=Z-z;
    x0=Math.min(x0,x,X);z0=Math.min(z0,z,Z);x1=Math.max(x1,x,X);z1=Math.max(z1,z,Z);
    rows.push([x,z,dx,dz,1/(dx*dx+dz*dz||1)]);
   }
   groups.push({rows,w,x0,z0,x1,z1});
  }
 }
 return (x,z)=>{let best=Infinity;
  for(const g of groups){const dx=Math.max(g.x0-x,0,x-g.x1),dz=Math.max(g.z0-z,0,z-g.z1),r=best+g.w;
   if(r<=0||dx*dx+dz*dz>r*r)continue;
   let min2=Infinity;
   for(const [X,Z,vx,vz,inv] of g.rows){const ax=x-X,az=z-Z,t=Math.min(1,Math.max(0,(ax*vx+az*vz)*inv)),qx=ax-t*vx,qz=az-t*vz;
    min2=Math.min(min2,qx*qx+qz*qz);
   }
   best=Math.min(best,Math.sqrt(min2)-g.w);
  }
  return best;
 };
}
export function lakeBanks(args,existing,mask,random){
 const {net}=args,ground=args.reanchorGround??args.ground;
 const road=net.byId.lake,out=[],occupied=new Map(),vergeDistance=lakeShadowDistance(net);
 const key=(x,z)=>Math.floor(x/3)+','+Math.floor(z/3);
 const remember=p=>{
   const k=key(p.x,p.z);
   if(!occupied.has(k))occupied.set(k,[]);
   occupied.get(k).push(p);
 };
 const open=(x,z,r)=>{
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    for(const p of occupied.get(key(x+3*i,z+3*j))??[])
      if((p.x-x)**2+(p.z-z)**2<(.32*(r+Math.min(3,p.r)))**2)return false;
   return true;
 };
 for(const p of existing)if(p.road<45)remember(p);
 for(let s=32;s<Math.min(1350,road.length-40);s+=3.5+random()*5.5){
   for(const side of [-1,1]){
     if(random()<.17)continue;
     const off=road.half+2.4+random()**2*12;
     const center=net.sample(road,s,side*off);
     const wet=random()>.42,woody=off>8&&random()<.77;
     const total=6+Math.floor(8*random());
     for(let i=0;i<total;i++){
       const angle=2.4*i+random()*.8,dist=Math.sqrt(i)*(.64+.54*random());
       const x=center[0]+Math.cos(angle)*dist,z=center[2]+Math.sin(angle)*dist;
       const kind=woody&&i===0?2:random()<(wet?.78:.22)?3:4;
       const h=(kind===2?2.9:kind===3?.64:.78)*(.58+random()*.76);
       const r=h*(kind===2?.58:kind===3?1.12:.64);
       if(Math.hypot(x-81.08,z+81.57)<16+r||Math.hypot(x+25.72,z-24.26)<16+r)continue;
       if(mask.blocked(x,z,r)||!open(x,z,r))continue;
       const y=ground.at(x,z),dx=ground.at(x+.5,z)-ground.at(x-.5,z),dz=ground.at(x,z+.5)-ground.at(x,z-.5);
       if(!Number.isFinite(y+dx+dz)||Math.hypot(dx,dz)>(kind===2?.78:.91))continue;
       const p={x,z,y:y-.025,kind,h,r,road:vergeDistance(x,z),stage:0,variant:Math.floor(random()*(kind===3?4:3)),rot:random()*6.283185,tone:.72+.31*random()};
       remember(p);out.push(p);
     }
   }
 }
 // Small uneven stands beyond the seeded verge. Leave gaps between stands.
 for(let s=38;s<Math.min(1340,road.length-55);s+=5+random()*8){
   for(const side of [-1,1]){
     if(random()<.24)continue;
     const off=17+random()*33, size=4+Math.floor(random()*7);
     for(let i=0;i<size;i++){
       const station=s+random()*17-8;
       const bank=net.sample(road,station,side*(off+random()*19-9));
       const x=bank[0],z=bank[2];
       const kind=random()<.56?0:2;
       const h=(kind===0?10:5)*(.48+.72*random()),r=h*(kind===0?.235:.43);
       if(Math.hypot(x-81.08,z+81.57)<20+r||Math.hypot(x+25.72,z-24.26)<20+r)continue;
       if(!open(x,z,r+2.4)||mask.blocked(x,z,r)||mask.dist(x,z)<5.5)continue;
       const y=ground.at(x,z);
       const slope=Math.hypot(ground.at(x+.5,z)-ground.at(x-.5,z),ground.at(x,z+.5)-ground.at(x,z-.5));
       if(!Number.isFinite(y+slope)||slope>1.02)continue;
       const p={x,z,y:y-.06,kind,h,r,road:vergeDistance(x,z),stage:1,variant:Math.floor(random()*3),rot:random()*6.283185,tone:.69+.24*random()};
       out.push(p);remember(p);
     }
   }
 }
 return out;
}
// The new lake succession originally chose only the historical 0..2 assets.
// In particular that made a real crown of triangles/opaque lumps instead of
// the already-authored maple foliage, even next to the player. Keep the seeded
// botanical layout, apply its homologous original Sugi/Acer model only to the
// extra lake rows, after the terrain root fits. No impact on guarded source
// layout hashes, species, geometry bounds scale, bank generation or distances.
export function assignLakeBankForms(rows,first,assets){
 let sugi=0,acer=0;
 for(let i=first;i<rows.length;i++){
  const p=rows[i];
  if(p.variant<0||p.variant>2)continue;
  if(p.kind===0&&assets.standData&&assets.standModels)sugi++;
  else if(p.kind===2&&assets.acerData&&assets.acerModels)acer++;
  else continue;
  // The mapped copy is used by both visual LODs AND fixed sun-casters.
  // Original seeded row variant remains recorded, and roots are untouched.
  rows[i]={...p,baseVariant:p.variant,variant:p.variant+3};
 }
 return {sugi,acer};
}
export function growBanks(args,layout,stats){
 const mask=makeMask(args.net,args.grid,args.house,args.exclude);
 const bank=lakeBanks(args,layout,mask,rng(20040829));
 stats.bankCount=bank.length;
 return layout.concat(bank);
}

export function canopyWindow(cells,move,stats){
  // Initialize every distant tree once. Keep distant crowns visible.
  const nearby=[],side=28;
  let ix=Infinity,iz=Infinity;
  let initial=true;
  const order=new Map();
  for(const c of cells.values())order.set(c,order.size);
  const sequence={cells:cells.size,visited:0,rebuilds:0,lead:0};
  stats.streaming=sequence;
  function classify(c,x,z){
    const dx=Math.max(0,Math.abs(x-c.x)-14),dz=Math.max(0,Math.abs(z-c.z)-14);
    const d=dx*dx+dz*dz;
    const near=c.tree===0?70:61,mid=c.tree===1?196:178,under=c.low===0?52:44;
    const tree=d<near*near?0:d<mid*mid?1:2,low=d<under*under?0:-1;
    if(c.tree!==tree){c.tree=tree;for(const i of c.ts)move(i,tree)}
    if(c.low!==low){c.low=low;for(const i of c.us)move(i,low)}
  }
  return function stream(x,z,heading=0,v=0){
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    const lead=Number.isFinite(v)&&Number.isFinite(heading)?Math.max(-18,Math.min(18,v*.65)):0;
    const fx=lead?x+Math.sin(heading)*lead:x,fz=lead?z-Math.cos(heading)*lead:z;
    const a=Math.floor(fx/side),b=Math.floor(fz/side);
    // A cell nine indices away starts at least 224 m away, beyond 196+18.
    if(a!==ix||b!==iz){
      for(const c of nearby)if(Math.abs(Math.floor(c.x/side)-a)>8||Math.abs(Math.floor(c.z/side)-b)>8)classify(c,x,z);
      nearby.length=0;
      for(let i=a-8;i<=a+8;i++)for(let j=b-8;j<=b+8;j++){
        const cell=cells.get(i+','+j);
        if(cell)nearby.push(cell);
      }
      nearby.sort((u,v)=>order.get(u)-order.get(v));
      ix=a;iz=b;sequence.rebuilds++;
    }
    sequence.visited=nearby.length;sequence.lead=lead;
    for(const c of initial?cells.values():nearby)classify(c,x,z);
    initial=false;
  };
}


// Standalone native Three adapter. World 02 and the control course never import into their scenes.
import {planEcology,SPECIES} from './layout.mjs';
import {decodeGlb,form} from './forms.mjs';
import {applyApproachStand} from './stand-apply.mjs';
import {applyApproachAcer} from './acer-apply.mjs';
import {applyMatureGroves} from './grove-apply.mjs';
import {installWillowShrubs} from './willow-layer.mjs';
import {installRightWoodland} from './right-woodland.mjs';
const file=n=>new URL('./'+n,import.meta.url).href;
async function loadPinusAtlas(read,name,width=1024,height=width){
 const raw=await read(file(name));
 // CPU/native regression harnesses intentionally have no browser image API.
 if(typeof Image!=='function')return null;
 const href=URL.createObjectURL(new Blob([raw],{type:'image/webp'})),image=new Image();
 try{
  image.src=href;
  if(typeof image.decode==='function')await image.decode();else await new Promise((ok,no)=>{if(image.complete&&image.naturalWidth)return ok();image.onload=ok;image.onerror=no});
  if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error('Unexpected ecology texture dimensions: '+name);
  return {image,release:()=>URL.revokeObjectURL(href)}
 }catch(e){URL.revokeObjectURL(href);throw e}
}
export async function loadEcologyAssets(read=async href=>{const r=await fetch(href);if(!r.ok)throw Error(href+' HTTP '+r.status);return r.arrayBuffer()},approach=typeof location==='undefined'||new URLSearchParams(location.search).get('sugi')!=='0',acer=typeof location==='undefined'||new URLSearchParams(location.search).get('acer')!=='0',mature=approach&&acer&&(typeof location==='undefined'||new URLSearchParams(location.search).get('groves')!=='0')){
 const willows=mature&&(typeof location==='undefined'||new URLSearchParams(location.search).get('willow')!=='0');
 const rightWoodland=mature&&(typeof location==='undefined'||new URLSearchParams(location.search).get('rightwood')!=='0');
 const [cedar,fern,pine,pineAtlas,pineDetailAtlas,standModels,standAtlas,standData,acerModels,acerAtlas,acerBark,acerNormal,acerRough,acerData,matureConifer,matureBroad,matureNeedleAtlas,matureBroadAtlas,matureData,willowModels,willowAtlas,willowData,larchModels,larchAtlas,rightWoodlandData]=await Promise.all([...['SugiGrove.glb','FernBank.glb','PinusGrove.glb'].map(async n=>decodeGlb(await read(file(n)))),loadPinusAtlas(read,'pinus-branchlets.webp'),loadPinusAtlas(read,'pinus-terminal.webp'),...(approach?[read(file('SugiApproach.glb')).then(decodeGlb),loadPinusAtlas(read,'sugi-stand.webp'),read(file('haruna-approach-stand.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null]),...(acer?[read(file('AcerApproach.glb')).then(decodeGlb),loadPinusAtlas(read,'acer-branchlets.webp'),...['acer-bark.webp','acer-bark-normal.webp','acer-bark-rough.webp'].map(n=>loadPinusAtlas(read,n,512,256)),read(file('haruna-acer-models.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null,null,null,null]),...(mature?[read(file('MatureConifer.glb')).then(decodeGlb),read(file('MatureBroad.glb')).then(decodeGlb),loadPinusAtlas(read,'mature-needle-clusters.webp'),loadPinusAtlas(read,'mature-broadleaf.webp'),read(file('haruna-mature-groves.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null,null,null]),...(willows?[read(file('WillowShrubBank.glb')).then(decodeGlb),loadPinusAtlas(read,'willow-branchlets.webp'),read(file('haruna-willow-shrubland.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null]),...(rightWoodland?[read(file('JapaneseLarchBank.glb')).then(decodeGlb),loadPinusAtlas(read,'larch-spur-shoots.webp'),read(file('haruna-right-woodland.json')).then(b=>JSON.parse(new TextDecoder().decode(b)))]:[null,null,null])]);return {cedar,fern,pine,pineAtlas,pineDetailAtlas,standModels,standAtlas,standData,acerModels,acerAtlas,acerBark,acerNormal,acerRough,acerData,matureConifer,matureBroad,matureNeedleAtlas,matureBroadAtlas,matureData,willowModels,willowAtlas,willowData,larchModels,larchAtlas,rightWoodlandData};
}
function metrics(layout){
 const counts=Object.fromEntries(SPECIES.map(k=>[k,0])),stages=[0,0,0];for(const p of layout){counts[SPECIES[p.kind]]++;if(p.kind<3)stages[p.stage]++}
 return {total:layout.length,trees:counts.sugi+counts.pine+counts.maple,understory:counts.fern+counts.sedge,species:counts,canopyStages:stages,placement:'designed / native road-adjusted terrain',active:[0,0,0]};
}
export function buildEcology(T,args){
 const {assets,net}=args;if(!(assets?.cedar?.Trunk0&&assets?.fern?.FernA&&assets?.pine?.PineNeedles0L0))throw Error('Ecology GLBs not ready');
 if(!T.Instanced||!T.Matrix||!T.ecologyTexture)throw Error('Incomplete native ecology adapter');
 const layout=applyMatureGroves(applyApproachAcer(applyApproachStand(planEcology(args),args,assets.standData),assets.acerData),args,assets.matureData);const rooted=args.reanchorRoots?.(layout),stats=metrics(layout),group=new T.Group();if(rooted)stats.terrainReanchor=rooted;group.name='Shakemachi / summer forest and graded verge';
 const pins={sugi:T.ecologyTexture(file('sugi-droop.webp')),fern:T.ecologyTexture(file('fern-scan.webp'))};
 function readyPin(atlas,name,linear=false){
  if(!atlas)return T.ecologyTexture(file(name)); // no DOM in numerical fixture
  const source=pins.sugi;if(!source?.isTexture)throw Error('Missing native Three texture sampler');
  const pin=new source.constructor(atlas.image);for(const k of ['colorSpace','wrapS','wrapT','anisotropy','minFilter','magFilter','flipY','generateMipmaps'])pin[k]=source[k];pin.repeat.copy(source.repeat);if(linear)pin.colorSpace='';pin.needsUpdate=true;return pin
 }
 pins.pine=readyPin(assets.pineAtlas,'pinus-branchlets.webp');
 pins.pineMicro=readyPin(assets.pineDetailAtlas,'pinus-terminal.webp');
 if(assets.standData)pins.stand=readyPin(assets.standAtlas,'sugi-stand.webp');
 if(assets.acerData){
  pins.acer=readyPin(assets.acerAtlas,'acer-branchlets.webp');pins.acerBark=readyPin(assets.acerBark,'acer-bark.webp');pins.acerNormal=readyPin(assets.acerNormal,'acer-bark-normal.webp',true);pins.acerRough=readyPin(assets.acerRough,'acer-bark-rough.webp',true);
 }
 if(assets.matureData){pins.matureNeedle=readyPin(assets.matureNeedleAtlas,'mature-needle-clusters.webp');pins.matureBroad=readyPin(assets.matureBroadAtlas,'mature-broadleaf.webp')}
 if(assets.willowData)pins.willow=readyPin(assets.willowAtlas,'willow-branchlets.webp');
 if(assets.rightWoodlandData)pins.larch=readyPin(assets.larchAtlas,'larch-spur-shoots.webp');
 // Hard coverage-preserving cutout remains valid even without MSAA.
 // On the game's existing direct multisampled color framebuffer, the
 // native Three shader enables sample alpha-to-coverage antialiasing.
 let multisampled=false;
 try{const canvas=globalThis.document?.getElementById?.('game'),gl=canvas?.getContext?.('webgl2');multisampled=!!gl?.getContextAttributes()?.antialias&&gl.getParameter(gl.SAMPLES)>1}catch{}
 const materials={
  opaque:new T.Material({vertexColors:true,roughness:.91,side:2}),
  bark:new T.Material({...T.pbr('bark',1,1),vertexColors:true,roughness:.93,side:2}),
  sugi:new T.Material({map:pins.sugi,vertexColors:true,side:2,alphaTest:.25,roughness:.94}),
  pine:new T.Material({map:pins.pine,vertexColors:true,side:2,alphaTest:.34,alphaToCoverage:false,roughness:.92,metalness:0}),
  pineMicro:new T.Material({map:pins.pineMicro,vertexColors:true,side:2,alphaTest:.37,alphaToCoverage:multisampled,roughness:.96,metalness:0}),
  fern:new T.Material({map:pins.fern,vertexColors:true,side:2,alphaTest:.34,roughness:.85})
 };
 // The authored normals represent a local 3D envelope of thin needles,
 // not the front/back plane of the support card. Keep the same outward
 // field when seeing a support triangle from the reverse side.
 const micro=materials.pineMicro;
 // Native Three's alpha-to-coverage implementation uses smoothstep with
 // one full fwidth of alpha. That is appropriate for a large, magnified
 // individual needle edge, but in a minified 4-30px foliage card it erases
 // a second large fraction of already filtered coverage. Keep the exact
 // authored .37 threshold and fully cover samples that survive it at those
 // scales. The common PBR color/roughness, UVs, depth, and envelope normals
 // are unchanged. No blending or global opacity increase.
 micro.onBeforeCompile=shader=>{
  const marker='#include <normal_fragment_begin>',cut='#include <alphatest_fragment>';
  if(!shader.fragmentShader.includes(marker)||!shader.fragmentShader.includes(cut))throw Error('Native foliage shader chunk absent');
  shader.fragmentShader=shader.fragmentShader.replace(marker,marker+'\n#ifdef DOUBLE_SIDED\n normal *= faceDirection; nonPerturbedNormal=normal;\n#endif');
  shader.fragmentShader=shader.fragmentShader.replace(cut,`
#ifdef USE_ALPHATEST
 #ifdef ALPHA_TO_COVERAGE
   float needleAlpha = diffuseColor.a;
   float alphaWidth = max(fwidth(needleAlpha),0.00001);
   float texelFootprint = max(length(dFdx(vMapUv*1024.0)),length(dFdy(vMapUv*1024.0)));
   // Fade the native edge smoothing over the 48-84-pixel sprite range.
   float softenEdge = 1.0-smoothstep(6.0,10.5,texelFootprint);
   if(needleAlpha < alphaTest)discard;
   float antialiasedCoverage = smoothstep(alphaTest,alphaTest+alphaWidth,needleAlpha);
   diffuseColor.a = mix(1.0,antialiasedCoverage,softenEdge);
   if(diffuseColor.a <= 0.0)discard;
 #else
   if(diffuseColor.a < alphaTest)discard;
 #endif
#endif
`);
 };
 micro.customProgramCacheKey=()=> 'pinus-terminal-envelope-r3-footprint-alpha';
 if(assets.standData){
  for(const [name,near] of [['sugiStandNear',true],['sugiStand',false]]){
   const material=new T.Material({map:pins.stand,vertexColors:true,side:2,alphaTest:.40,alphaToCoverage:near&&multisampled,roughness:.94,metalness:0});
   material.onBeforeCompile=micro.onBeforeCompile;
   material.customProgramCacheKey=()=> near?'sugi-approach-volume-near-r1':'sugi-approach-volume-far-r1';
   materials[name]=material
  }
 }
 if(assets.acerData){
  materials.acerBark=new T.Material({map:pins.acerBark,normalMap:pins.acerNormal,roughnessMap:pins.acerRough,roughness:1,metalness:0,vertexColors:true,side:2});
  for(const [name,near] of [['acerNear',true],['acerFar',false]]){
   const material=new T.Material({map:pins.acer,vertexColors:true,side:2,alphaTest:.34,alphaToCoverage:near&&multisampled,roughness:.86,metalness:0});
   material.onBeforeCompile=micro.onBeforeCompile;
   material.customProgramCacheKey=()=>near?'acer-summer-volume-near-v1':'acer-summer-volume-far-v1';materials[name]=material;
  }
 }
 if(assets.matureData){for(const [name,atlas,threshold,near] of [['matureNeedleNear',pins.matureNeedle,.40,true],['matureNeedle',pins.matureNeedle,.40,false],['matureBroadNear',pins.matureBroad,.34,true],['matureBroad',pins.matureBroad,.34,false]]){
  const material=new T.Material({map:atlas,vertexColors:true,side:2,alphaTest:threshold,alphaToCoverage:near&&multisampled,roughness:threshold===.40?.94:.89,metalness:0});material.onBeforeCompile=micro.onBeforeCompile;material.customProgramCacheKey=()=>name+'-rooted-volume-r1';materials[name]=material
 }}
 if(assets.willowData){const m=new T.Material({map:pins.willow,vertexColors:true,side:2,alphaTest:.34,alphaToCoverage:multisampled,roughness:.83,metalness:0});m.onBeforeCompile=micro.onBeforeCompile;m.customProgramCacheKey=()=> 'willow-low-upright-terminal-v2';materials.willow=m}
 if(assets.rightWoodlandData)for(const [k,near] of [['larchNear',true],['larchFar',false]]){const m=new T.Material({map:pins.larch,vertexColors:true,side:2,alphaTest:.34,alphaToCoverage:near&&multisampled,roughness:.93,metalness:0});m.onBeforeCompile=micro.onBeforeCompile;m.customProgramCacheKey=()=>k+'-woodland-spur-volume-r1';materials[k]=m}
 // Each L2 grove owns a bounded instance buffer. All groves of the same botanical
 // form still share the exact geometry/material. No extra distance cutoff or fog.
 const renderLayout=growBanks(args,layout,stats);
 // Fit Y only after ALL deterministic native ecological selections and before
 // creating LOD bounds, visual instance matrices and sunlight caster records.
 if(args.fitLakeBendRoots)stats.lakeBendRoots=args.fitLakeBendRoots(renderLayout);
 stats.lakeBankForms=assignLakeBankForms(renderLayout,layout.length,assets);
 const SECTOR=320,farCells=new Map(),forms=new Map(),count=new Map(),cells=new Map(),batches=new Map(),levels=new Int8Array(renderLayout.length).fill(-1),offset=new Int32Array(renderLayout.length).fill(-1);
 const loc=(kind,variant)=>kind+':'+variant;
 const sectorKey=(p,model)=>model+'@'+Math.floor(p.x/SECTOR)+','+Math.floor(p.z/SECTOR);
 renderLayout.forEach((p,i)=>{const key=loc(p.kind,p.variant);count.set(key,(count.get(key)||0)+1);
  if(p.kind<3){
   const k=sectorKey(p,key);let a=farCells.get(k);
   if(!a){a={n:0,lx:Infinity,ly:Infinity,lz:Infinity,hx:-Infinity,hy:-Infinity,hz:-Infinity,mr:0,mh:0};farCells.set(k,a)}
   a.n++;a.lx=Math.min(a.lx,p.x);a.hx=Math.max(a.hx,p.x);a.ly=Math.min(a.ly,p.y);a.hy=Math.max(a.hy,p.y);a.lz=Math.min(a.lz,p.z);a.hz=Math.max(a.hz,p.z);
   a.mr=Math.max(a.mr,Math.abs(p.r));a.mh=Math.max(a.mh,Math.abs(p.h));
  }
  const x=Math.floor(p.x/28),z=Math.floor(p.z/28),ck=x+','+z;if(!cells.has(ck))cells.set(ck,{x:x*28+14,z:z*28+14,tree:99,low:99,ts:[],us:[]});cells.get(ck)[p.kind<3?'ts':'us'].push(i)});
 let disposed=false;const geometries=[],M=new T.Matrix(),C=new T.Color();
 function sourceFormData(p,lod){
  const formKey=loc(p.kind,p.variant)+':'+lod;
  if(!forms.has(formKey))forms.set(formKey,form(p.kind,p.variant,lod,assets).map(f=>{
   const g=new T.Geometry();g.setAttribute('position',new T.Attr(f.p,3));g.setAttribute('uv',new T.Attr(f.uv,2));g.setAttribute('color',new T.Attr(f.c,3));g.setIndex(f.idx);if(f.n)g.setAttribute('normal',new T.Attr(f.n,3));else g.computeVertexNormals();g.computeBoundingSphere();geometries.push(g);
   // Bounds from the actual float vertex data (including roots below y=0).
   let radial=0,below=0,above=0;
   if(lod===2){const xyz=g.attributes.position.array;for(let j=0;j<xyz.length;j+=3){radial=Math.max(radial,Math.hypot(xyz[j],xyz[j+2]));below=Math.max(below,-xyz[j+1]);above=Math.max(above,xyz[j+1])}}
   return {g,mat:f.mat,radial,below,above}
  }));
  return forms.get(formKey);
 }
 function batch(p,lod){
  const model=loc(p.kind,p.variant),formKey=model+':'+lod,key=lod===2?sectorKey(p,model):formKey;
  if(batches.has(key))return batches.get(key);
  sourceFormData(p,lod);
  const a=lod===2?farCells.get(key):null;
  const meshes=forms.get(formKey).map(({g,mat,radial,below,above})=>{
   const mesh=new T.Instanced(g,materials[mat],a?a.n:count.get(model));mesh.name=SPECIES[p.kind]+' '+p.variant+' L'+lod+' '+mat;
   mesh.count=0;mesh.frustumCulled=!!a;mesh.receiveShadow=true;mesh.castShadow=p.kind<3&&lod===0;
   // Native visual ecology forms have no vertex displacement. Do not tag a new species or later wind-deformed form without its proven bound.
   mesh.userData.harunaStaticViewCull=lod<2&&p.kind>=0&&p.kind<=4;
   if(a){
    // T's stock material has no wind displacement on L2. Horizontal radial
    // bound is invariant under every yaw. Static bounds cover EVERY member
    // ever assigned here, including one cycling back into this LOD later.
    const pad=a.mr*radial,lo=a.ly-a.mh*below,hi=a.hy+a.mh*above;
    const ball=g.boundingSphere.clone();ball.center.set((a.lx+a.hx)*.5,(lo+hi)*.5,(a.lz+a.hz)*.5);
    // Outward 1cm also covers position/matrix quantisation across this 4km map.
    ball.radius=Math.hypot(.5*(a.hx-a.lx)+pad,.5*(hi-lo),.5*(a.hz-a.lz)+pad)+.01;
    mesh.boundingSphere=ball;
    // Exact conservative world AABB for EVERY possible member. No cull
    // buffer mutation or camera callback; same geometry and LOD transitions
    // as the existing 384m batches. L2 has no vertex displacement.
    mesh.userData.harunaStaticCullBox=[a.lx-pad-.01,lo-.01,a.lz-pad-.01,a.hx+pad+.01,hi+.01,a.hz+pad+.01];
   }
   group.add(mesh);return mesh
  });
  const b={meshes,members:[]};batches.set(key,b);return b
 }
 function move(i,lod){const prev=levels[i],p=renderLayout[i];if(prev===lod)return;
  if(prev>=0){const b=batch(p,prev),last=b.members.length-1,k=offset[i],other=b.members[last];if(k!==last){b.members[k]=other;offset[other]=k}
   b.members.pop();for(const m of b.meshes){if(k!==last){m.instanceMatrix.array.copyWithin(16*k,16*last,16*last+16);if(m.instanceColor)m.instanceColor.array.copyWithin(3*k,3*last,3*last+3)}m.count=last;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.visible=last>0}stats.active[prev]--;
  }
  levels[i]=lod;if(lod<0){offset[i]=-1;return}
  const b=batch(p,lod),k=b.members.length;b.members.push(i);offset[i]=k;
  const c=Math.cos(p.rot)*p.r,s=Math.sin(p.rot)*p.r;M.set(c,0,s,p.x,0,p.h,0,p.y,-s,0,c,p.z,0,0,0,1);
  C.setRGB(p.tone,p.tone*(p.kind===2?1.015:1),p.tone*(.97+.01*p.stage));
  for(const m of b.meshes){m.setMatrixAt(k,M);m.setColorAt(k,C);m.count=k+1;m.visible=true;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}stats.active[lod]++;
 }
 const stream=canopyWindow(cells,move,stats);
 function update(x,z,h,v){if(!disposed)stream(x,z,h,v)}
  update(net.origin[0],net.origin[2]);
 const willow=assets.willowData?installWillowShrubs(T,{...args,ground:args.reanchorGround||args.ground,layout,models:assets.willowModels,data:assets.willowData,material:materials.willow,group}):null;if(willow)stats.willow=willow.stats;
 const rightWoodland=assets.rightWoodlandData&&args.reanchorRoots&&args.reanchorGround?installRightWoodland(T,{...args,ground:args.reanchorGround,layout,models:assets.larchModels,data:assets.rightWoodlandData,group,sharedForms:(kind,variant,lod)=>sourceFormData({kind,variant},lod).map(f=>({geometry:f.g,material:materials[f.mat]})),larchNear:materials.larchNear,larchFar:materials.larchFar}):null;if(rightWoodland)stats.rightWoodland=rightWoodland.stats;
 // The existing source layout, native precompute and habitat guard stay
 // exactly unchanged; only the authored daylight caster input adds rows.
 const shadowLayout=rightWoodland?renderLayout.concat(rightWoodland.proxy):renderLayout;
 function dispose(){if(disposed)return;disposed=true;rightWoodland?.dispose();willow?.dispose();for(const b of batches.values())for(const m of b.meshes)m.dispose?.();for(const g of geometries)g.dispose();for(const m of Object.values(materials))m.dispose();for(const t of Object.values(pins))t?.dispose?.();assets.pineAtlas?.release();assets.pineDetailAtlas?.release();assets.standAtlas?.release();assets.acerAtlas?.release();assets.acerBark?.release();assets.acerNormal?.release();assets.acerRough?.release();assets.matureNeedleAtlas?.release();assets.matureBroadAtlas?.release();assets.willowAtlas?.release();assets.larchAtlas?.release();group.clear()}
 return {group,layout,shadowLayout,stats,rightWoodland,update,dispose,shadowForms:(kind,variant,lod)=>rightWoodland?.shadowForms(kind,variant)||sourceFormData({kind,variant},lod).map(x=>({geometry:x.g,material:materials[x.mat]}))};
}
