import {installAlpineSourceRadio} from "./alpine-source-radio-native-d1ee28ed78204a29.mjs";
import {registerStockCabinLocalShadowSources} from "./source-cabin-local-sun-shadow-trafas-proxy-19496e94651c614a.mjs";
// Exact source-only Nix_Dektara Toyota Corolla Levin AE92 GT APEX Kouki
// original cockpit (CC BY 4.0), fitted to previously licensed AE86 shell.
// Original source radio from Ricy 1990 Mazda Miata NA CC BY 4.0 when configured.
// Original source needles and chart UVs, no generated decorative artwork.
import {bindDownloadedStockClock} from './stock-source-clock-functional-910e1ac908a8f187.mjs';
import {batchStockStatic,instanceStockRadioButtons} from './stock-static-exact-lazy-fallback-9375973021af06ac.mjs';
const CONFIG={"stock":{"url":"/toge-2004/models/cabins/downloaded-cabin-levin-ae92-92a53544e39aab55.glb","sha":"92a53544e39aab55d66caab097d9182260e2e9fae14597c0692657813ee2c1bb","meshes":73,"triangles":75260,"maps":11,"materials":12,"groups":{"DownloadedCabinStatic":61,"DownloadedCabinWheel":3,"DownloadedCabinSelector":3,"DownloadedCabinRPM":2,"DownloadedCabinSpeed":2,"DownloadedCabinTemp":1,"DownloadedCabinFuel":1},"provenance":{"author":"Nix_Dektara (https://sketchfab.com/Nix_Dektara)","license":"CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)","source":"https://sketchfab.com/3d-models/toyota-corolla-levin-ae92-gt-apex-kouki-66dcbaf822ae47468655a604a83af703","title":"Toyota Corolla Levin AE92 GT APEX Kouki"},"packedURL":"/toge-2004/models/cabins/downloaded-cabin-levin-ae92-92a53544e39aab55.glb.gz","packedSHA":"e83c4c497e4b10013963993cb672648b442e2589bfe39877675ebc5c666e4e6d","packedBytes":8843151,"rawBytes":13425632},"radio":{"url":"/toge-2004/models/cabins/downloaded-radio-ricy-5a412b4fae305f5d.glb","sha":"5a412b4fae305f5dff57ec22f51d40764c08b063d85cbddc0bcddea9374fb379","meshes":16,"triangles":2812,"provenance":{"author":"Ricy (https://sketchfab.com/ngon_3d)","license":"CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)","source":"https://sketchfab.com/3d-models/1990-mazda-miata-na-7acee5044310499f85df631b203227b5","title":"1990 Mazda Miata NA"},"screenSourceNode":387,"screenFaces":6,"screenVertexCount":18,"screenFlipY":true,"uvTransform":[2.779014692378861,0,-1.0477776657852569,0,3.7224169284032484,-2.406855575543878,0,0,1],"sourceUV":[[0.377032071352005,0.6465840935707092],[0.7368718385696411,0.9152267575263977]]},"material":{"dielectric":{"int1":0.7177164730406796,"int2":0.8274310931233314,"int1.002":0.7055259596981628},"radioPlastic":["Material_139","Material_159","Material_156"]},"wheel":{"rimProfile":{"r0":0.151945,"rSin":0.00212,"z0":0.028784,"zSin":-0.001043,"minorRadius":0.0114,"radialBias":0.00105},"sourceRigidFitPreserved":true,"nativePivotUnchanged":true},"selectorGripCabin":[-0.322364237152738,-0.5030782198066999,-0.3504968088224883],"gauges":{"Speed":{"values":[0,20,40,60,80,100,120,140,160,180],"angles":[-0.22,13.09,40.88,68.95,97.91,127.12,155.11,181.48,206.79,232.48]},"RPM":{"values":[0,1000,2000,3000,4000,5000,6000,7000,8000,9000],"angles":[-0.16,24.74,49.78,75.12,102.2,129.65,156.26,181.53,206.14,231.052]},"Fuel":{"values":[0,1],"angles":[-0.14,90.59]},"Temp":{"values":[0,1],"angles":[5.59,96.22]}}};
const ensure=(x,msg)=>{if(!x)throw Error('Downloaded stock cabin source guard: '+msg)};
const sat=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo));
let sourcePromise=null,live=null;
function meshRows(root){let meshes=0,triangles=0;root.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3}});return {meshes,triangles}}
// Exact retained source transport; full original fallback URL/hash unchanged.
const COMPACT_STOCK={"url":"/toge-2004/models/cabins/nix-retained-functional-exact-766c8355d2a36c64.glb.gz","packedBytes":1359304,"rawBytes":1569472,"packedSHA":"55cbd143b0f89aad4a8a6e2860bb0f241bf41aef3da809ca0d5c6fb8062da187","sha":"766c8355d2a36c64ffdf542ff07bf81cb1ba272237bea78004c6e35d5724f3b4"};
async function verifiedCompactStock(parseStock){
 const H=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),v=>v.toString(16).padStart(2,"0")).join("");
 const res=await fetch(COMPACT_STOCK.url);if(!res.ok)throw Error("Compact source HTTP "+res.status);
 const packed=await res.arrayBuffer();
 ensure(packed.byteLength===COMPACT_STOCK.packedBytes&&await H(packed)===COMPACT_STOCK.packedSHA,"compact exact gzip");
 const raw=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
 ensure(raw.byteLength===COMPACT_STOCK.rawBytes&&await H(raw)===COMPACT_STOCK.sha,"compact exact GLB");
 const root=await parseStock(raw,new URL(".",new URL(CONFIG.stock.url,document.baseURI)).href);
 const census=meshRows(root),st=root.getObjectByName("DownloadedCabinStatic");
 ensure(census.meshes===23&&census.triangles===7478&&st?.children.length===11,"compact exact source census");
 ensure(st.children.map(o=>o.userData.sourceNode).sort((a,b)=>a-b).join(",")==="287,313,345,347,349,351,353,357,359,391,393","compact exact static source IDs");
 for(const key of ["Wheel","Selector","RPM","Speed","Temp","Fuel"]){const name="DownloadedCabin"+key;ensure(root.getObjectByName(name)?.children.length===CONFIG.stock.groups[name],"compact exact "+key);}
 return {root,compact:true,receipt:{delivery:"verified compact exact Nix source",packedSHA:COMPACT_STOCK.packedSHA,rawSHA:COMPACT_STOCK.sha,packedBytes:packed.byteLength,rawBytes:raw.byteLength,fullSourceSHA:CONFIG.stock.sha}};
}
async function verifiedStock(parseStock){
 ensure(typeof parseStock==='function','actual native shared GLTFLoader parser');
 ensure(globalThis.crypto?.subtle,'secure local source integrity support');
 const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 const fetchExact=async url=>{const r=await fetch(url);if(!r.ok)throw Error('source HTTP '+r.status+' '+url);return r.arrayBuffer()};
 const verifyRaw=async bytes=>{
  ensure(bytes.byteLength===CONFIG.stock.rawBytes&&await hex(bytes)===CONFIG.stock.sha,'exact decompressed source SHA');
  const h=new DataView(bytes);ensure(h.getUint32(0,true)===0x46546c67&&h.getUint32(4,true)===2&&h.getUint32(8,true)===bytes.byteLength,'source GLB header');
  return bytes;
 };
 let rawBytes,receipt;
 try{
  const packed=await fetchExact(CONFIG.stock.packedURL),u=new Uint8Array(packed);
  if(u[0]===31&&u[1]===139){
   ensure(packed.byteLength===CONFIG.stock.packedBytes&&await hex(packed)===CONFIG.stock.packedSHA,'source gzip SHA');
   ensure(typeof DecompressionStream==='function','native gzip support');
   rawBytes=await verifyRaw(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
   receipt={delivery:'verified gzip',packedBytes:packed.byteLength,rawBytes:rawBytes.byteLength,packedSHA:CONFIG.stock.packedSHA,rawSHA:CONFIG.stock.sha};
  }else{
   rawBytes=await verifyRaw(packed);
   receipt={delivery:'HTTP transparently decoded exact GLB',rawBytes:rawBytes.byteLength,rawSHA:CONFIG.stock.sha,packedSHA:CONFIG.stock.packedSHA};
  }
 }catch(packedError){
  // Standard native raw fallback if a legacy authorized origin has it.
  // Release candidate normal same-site path never requires the raw copy.
  try{rawBytes=await verifyRaw(await fetchExact(CONFIG.stock.url));receipt={delivery:'verified raw fallback',rawBytes:rawBytes.byteLength,rawSHA:CONFIG.stock.sha};}
  catch(rawError){throw Error('Exact stock source unavailable: '+String(packedError)+'; '+String(rawError))}
 }
 const base=new URL('.',new URL(CONFIG.stock.url,document.baseURI)).href;
 const root=await parseStock(rawBytes,base);return {root,receipt};
}
async function source(load,parseStock){if(!sourcePromise)sourcePromise=(async()=>{
 const [packed,radio]=await Promise.all([verifiedCompactStock(parseStock).catch(error=>{console.warn("Compact stock transport unavailable; using full exact donor",error.message);return verifiedStock(parseStock)}),load(CONFIG.radio.url)]);
 const root=packed.root;
 const get=key=>{const g=root.getObjectByName('DownloadedCabin'+key);ensure(g&&g.children.length===(packed.compact&&key==='Static'?11:CONFIG.stock.groups['DownloadedCabin'+key]),key+' original source group count');return g};
 const st=get('Static'),wh=get('Wheel'),ge=get('Selector'),needles={RPM:get('RPM'),Speed:get('Speed'),Temp:get('Temp'),Fuel:get('Fuel')};
 const census=meshRows(root);ensure(census.meshes===(packed.compact?23:CONFIG.stock.meshes)&&census.triangles===(packed.compact?7478:CONFIG.stock.triangles),'source original mesh/corner counts '+JSON.stringify(census));
 const radioCensus=meshRows(radio);ensure(radioCensus.meshes===CONFIG.radio.meshes&&radioCensus.triangles===CONFIG.radio.triangles,'radio original source mesh/corner counts');
 const mats=new Set;for(const group of [st,wh,ge,...Object.values(needles),radio])group.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)});
 return {root,radio,st,wh,ge,needles,census,radioCensus,mats,packReceipt:packed.receipt,compact:!!packed.compact}
 })();return sourcePromise}
const roofMasks=[
 ['Interior_Interior_0',41233,199896,3319025591,385074335,[]],
 ['Interior_InteriorPlastic2_0',10768,58776,1481086491,2366362548,[[0,560]]],
 ['Interior_InteriorPlastic_0',60305,304506,96216922,2240227441,[[270,277],[647,649],[698,724],[739,740],[5887,6459],[13109,13118],[13119,13126],[13144,13145],[13148,13167],[13170,13194],[13501,13514],[13515,13519],[16092,16093],[16096,16102],[46294,48310],[48350,50962],[51002,51886],[101085,101469]]],
 ['Interior_Seatbelt_0',7526,25416,631079656,2502117292,null]
];
function retainRoof(cabin,Attr){
 const hash=(h,v)=>Math.imul(h^(v|0),16777619)>>>0,pre=[];
 for(const [name,n,ni,fp,fi,ranges] of roofMasks){const mesh=cabin.getObjectByName(name),g=mesh?.geometry,p=g?.getAttribute('position'),idx=g?.index;ensure(mesh?.isMesh&&p?.count===n&&idx?.count===ni,name+' counts');let hp=2166136261,hi=2166136261;
  for(let i=0;i<n;i++)hp=hash(hash(hash(hp,Math.round(p.getX(i)*32767)),Math.round(p.getY(i)*32767)),Math.round(p.getZ(i)*32767));
  for(let i=0;i<ni;i++)hi=hash(hi,idx.getX(i));
  ensure(hp===fp&&hi===fi,name+' original geometry FNV '+hp+','+hi);
  pre.push({name,mesh,g,idx,ranges});
 }
 // Transaction: never change an original node before all strict guards pass.
 const out=[];
 for(const {name,mesh,g,idx,ranges} of pre){
  if(ranges===null){out.push({name,triangles:idx.count/3,unchanged:true});continue}
  if(!ranges.length){mesh.visible=false;out.push({name,triangles:0});continue}
  const keep=[];
  for(const [a,b] of ranges){ensure(a>=0&&b<=idx.count/3&&b>a,name+' original face range');for(let k=a*3;k<b*3;k++)keep.push(idx.getX(k))}
  ensure(keep.every(i=>i<65536),name+' Uint16 exact index');g.setIndex(new Attr(new Uint16Array(keep),1));out.push({name,triangles:keep.length/3});
 }
 return out;
}

function findSource(root,id){const a=[];root.traverse(o=>{if(o.userData?.sourceNode===id&&o.isMesh)a.push(o)});ensure(a.length===1,'exact source node '+id+' count '+a.length);return a[0]}

const sourceUpperPillarCut=[[730,786],[798,814],[846,862],[864,868],[870,878],[902,904],[908,910],[950,966],[974,994],[1002,1010],[1018,1026],[1042,1044],[1048,1058],[1066,1090],[1098,1142],[1166,1174],[1182,1296],[1300,1318],[1328,1336],[1352,1360],[1368,1456],[1472,1478],[1502,1510],[1518,1574],[1582,1624],[1628,1658],[1786,1878],[1912,2018],[2022,2040],[2128,2136],[2144,2150],[2158,2166],[2174,2182],[2190,2198],[2206,2214],[2279,2281],[2282,2354],[4970,4971],[6374,6430],[6442,6458],[6490,6506],[6510,6522],[6546,6550],[6594,6610],[6618,6638],[6646,6654],[6662,6670],[6686,6690],[6694,6702],[6710,6734],[6742,6786],[6810,6818],[6826,6942],[6946,6962],[6972,6980],[6996,7004],[7012,7100],[7116,7122],[7146,7154],[7162,7218],[7226,7270],[7274,7302],[7430,7522],[7556,7664],[7668,7684],[7772,7780],[7788,7794],[7802,7810],[7818,7826],[7834,7842],[7850,7858],[7923,7926],[7927,7998],[10609,10610]];
function retainSourceDoorTrim(d,Attr){
 const mesh=findSource(d.st,534),g=mesh.geometry,p=g.getAttribute('position'),idx=g.index;
 ensure(p?.count===10837&&idx?.count===33861&&idx.array.constructor===Uint32Array,'original source donor door/pillar counts');
 const hash=(h,v)=>Math.imul(h^(v|0),16777619)>>>0;let hp=2166136261,hi=2166136261;
 for(let i=0;i<p.count;i++)hp=hash(hash(hash(hp,Math.round(p.getX(i)*32767)),Math.round(p.getY(i)*32767)),Math.round(p.getZ(i)*32767));
 for(let i=0;i<idx.count;i++)hi=hash(hi,idx.getX(i));
 ensure(hp===1239306925&&hi===1039829994,'source door/pillar original exact geometry');
 const omit=new Uint8Array(idx.count/3);let removed=0;
 for(const [a,b] of sourceUpperPillarCut){ensure(a>=0&&b<=omit.length&&a<b,'source exact upper face range');for(let i=a;i<b;i++){ensure(!omit[i],'duplicate upper trim face');omit[i]=1;removed++}}
 ensure(removed===1918,'source upper trim exact face count');
 const keep=new Uint32Array(idx.count-removed*3);let k=0;
 for(let i=0;i<omit.length;i++)if(!omit[i])for(let j=0;j<3;j++)keep[k++]=idx.getX(i*3+j);
 ensure(k===keep.length,'source exact remaining faces');g.setIndex(new Attr(keep,1));
 return {sourceNode:534,originalTriangles:idx.count/3,hiddenRedundantPillarTriangles:removed,retainedOriginalTriangles:keep.length/3,originalPositionFNV:hp,originalIndexFNV:hi,originalAttributesAndMaterials:true};
}

function markSourceMaterials(d){
 const report=[];for(const m of d.mats){m.userData.downloadedCabinSource=true;if(CONFIG.material.dielectric[m.name]!==undefined){
  const v=CONFIG.material.dielectric[m.name];ensure(Math.abs(m.metalness-v)<1e-6,'source material conversion '+m.name+' '+m.metalness);
  // Source original surface semantics: stock vinyl, cloth and leather
  // are electrical insulators, not metal. Keep original albedo/normal
  // maps/roughness and all source chrome/metal hardware unchanged.
  const oldFactor=m.color.toArray();m.metalness=0;ensure(m.map,"stock exact original dark atlas");m.color.setRGB(1,1,1);report.push({name:m.name,sourceMetalness:v,physicalMetalness:0,originalColorFactor:oldFactor,mapOnlyOriginalAlbedo:true});
 }}
 const radioMats=new Set;d.radio.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])radioMats.add(m)});
 // Source Ricy exporter has all-zero COLOR_0 placeholders on all 16 meshes.
 // Do not multiply by uncoloured placeholder; legitimate material binding.
 for(const m of radioMats)m.vertexColors=false;
 for(const m of radioMats){if(CONFIG.material.radioPlastic.includes(m.name)){
  // Actual downloaded source radio has placeholder uncoloured plastic.
  // Use period black polymer PBR, not manufactured labels/texture.
  m.color.setRGB(.028,.028,.028);m.metalness=0;
 }}
 return report;
}
function bindGauges(d,cabin){
 const chart=findSource(d.st,313),old=chart.material;ensure(old.name==='INT_details_SW_metal'&&old.map?.image?.width===2048&&old.map.image.height===1024&&old.alphaTest>.6,'actual source 2048x1024 alpha dial atlas');
 const cm=chart.material=old.clone();cm.emissiveMap=cm.map;cm.emissive.setRGB(1,.54,.22);cm.emissiveIntensity=0;cm.alphaTest=.28;cm.alphaToCoverage=true;cm.needsUpdate=true;
 const rows=[],pointers=[];
 for(const [key,group]of Object.entries(d.needles)){
  const spec=CONFIG.gauges[key];ensure(spec&&spec.values.length===spec.angles.length&&spec.values.length>1&&spec.values[0]===0&&spec.values.at(-1)>0&&spec.values.every((n,i)=>i===0||n>spec.values[i-1])&&spec.angles.every((n,i)=>Number.isFinite(n)&&(i===0||n>spec.angles[i-1])),'measured source gauge tick range '+key);
  cabin.add(group);const base=group.quaternion.clone(),position=group.position.toArray();
  group.traverse(o=>{if(o.isMesh&&o.material?.name==='INT_details_PLASTIC'){
   const m=o.material=o.material.clone();m.emissive.setRGB(1,.66,.32);m.emissiveIntensity=0;m.needsUpdate=true;pointers.push(m)
  }});
  rows.push({key,group,base,position,spec});
 }
 ensure(pointers.length===4,'four actual original needle pointer meshes');
 let latest=null,updates=0;
 const update=v=>{
  const values={RPM:sat(v.rpm,0,rows.find(t=>t.key==='RPM').spec.values.at(-1)),Speed:sat(Math.abs(v.speed||0),0,rows.find(t=>t.key==='Speed').spec.values.at(-1)),Temp:sat(v.temp),Fuel:sat(v.fuel)};
  const angles={};for(const row of rows){
   const {values:vv,angles:aa}=row.spec,x=values[row.key];let j=0;while(j<vv.length-2&&vv[j+1]<x)j++;const t=sat((x-vv[j])/(vv[j+1]-vv[j]));const a=aa[j]+(aa[j+1]-aa[j])*t;
   row.group.quaternion.copy(row.base);row.group.rotateZ(a*Math.PI/180);
   angles[row.key]=a;
  }
  const power=sat(v.power,0,1.5),panelPower=sat(v.panelPower??v.power,0,1.5),gain=sat(v.gain),night=sat(v.night),lamp=!!v.lights;
  // Original alpha atlas prints the stock markings; physical warm tungsten
  // backlight illuminates only those existing marks. No authored dial image.
  const warm=lamp?night:0;
  // Preserve authentic original source printed glyphs. Small neutral daytime
  // ignition fill, warm original panel backlight when headlamps are on.
  cm.emissive.setRGB(1,1-.46*warm,1-.78*warm);
  cm.emissiveIntensity=panelPower*gain*(.085+(lamp?.8925*night+.055*(1-night):0));
  for(const m of pointers){m.emissive.setRGB(1,1-.34*warm,1-.68*warm);m.emissiveIntensity=panelPower*gain*(.035+(lamp?.5005*night+.025*(1-night):0));}
  latest={values,angles,power,panelPower,gain,night,lighting:cm.emissiveIntensity,pinTranslations:rows.map(o=>o.position)};updates++;
 };
 update({speed:0,rpm:0,fuel:0,temp:0,power:0,gain:1,night:0,lights:false});
 return {update,info:()=>({...latest,updates,source:'four actual stock source gauge pivots and original alpha chart atlas'})}
}
function bindOriginalAuxPanel(d){
 const mesh=findSource(d.st,359),old=mesh.material,g=mesh.geometry;ensure(old.name==='int4'&&old.map?.image?.width===2048&&old.map.image.height===1024&&g.index?.count===6&&g.getAttribute('position')?.count===4,'actual original source auxiliary panel');
 const m=mesh.material=old.clone();m.emissiveMap=m.map;m.emissive.setRGB(1,1,1);m.emissiveIntensity=0;m.needsUpdate=true;
 return {update:v=>{m.emissiveIntensity=sat(v.power,0,1.5)*sat(v.gain)*(.045+(v.lights?.16*sat(v.night):0));},info:()=>({sourceNode:359,originalPhoto:true,originalStaticNeedles:true,emission:m.emissiveIntensity})};
}
// Original stock Nix_Dektara AE92 heater-control atlas legends only.
// Toyota AE90/AE92 wiring diagram, TAIL-LIGHTS AND ILLUMINATION,
// includes the heater-control switch and A/C circuit. Use existing source
// glyphs and source headlamp/dimmer wiring; no authored texture/mesh,
// false status lamps, cabin ambient boost, or radio state change.
function bindSourceHeaterLegends(d){
 const rows=[[345,32,48,3507484906,964952062,887500109],[347,22,54,3890211574,1756009553,3756835361],[349,12,30,3532564083,1524321093,1492132327]];
 const H=(h,x)=>Math.imul(h^(x|0),16777619)>>>0;
 const src=rows.map(([id,n,k,hUV,hPos,hIdx])=>{
  const o=findSource(d.st,id),g=o.geometry,uv=g.getAttribute('uv'),p=g.getAttribute('position'),ix=g.index;
  ensure(o.material?.name==='INT_details_AT'&&o.material.map?.image?.width===2048&&o.material.map.image.height===1024&&o.material.alphaTest>.48&&o.material.alphaTest<.481,'actual original stock heater legend material '+id);
  ensure(uv?.count===n&&p?.count===n&&ix?.count===k,'original heater source geometry count '+id);
  let u=2166136261,z=2166136261,i=2166136261;
  for(let j=0;j<n;j++){u=H(H(u,Math.round(uv.getX(j)*32767)),Math.round(uv.getY(j)*32767));z=H(H(H(z,Math.round(p.getX(j)*32767)),Math.round(p.getY(j)*32767)),Math.round(p.getZ(j)*32767));}
  for(let j=0;j<k;j++)i=H(i,ix.getX(j));
  ensure(u===hUV&&z===hPos&&i===hIdx,'exact original HVAC source positions, UV, and faces '+id);
  return o;
 });
 const old=src[0].material,atlas=old.map;
 ensure(src.every(o=>o.material===old&&o.material.map===atlas),'shared source HVAC atlas');
 const m=old.clone();m.name='INT_details_AT / stock heater illumination';m.emissive.setRGB(1,.54,.22);m.emissiveIntensity=0;
 // Reuse the actual existing decoded base-color sample in the same PBR
 // shader. One texture lookup/sampler remains: never bind a second emissive
 // texture for these source marks. Original source MASK and depth unchanged.
 m.emissiveMap=null;
 const base=m.onBeforeCompile,key=m.customProgramCacheKey();
 m.onBeforeCompile=function(shader,renderer){
  base.call(this,shader,renderer);
  const token='#include <emissivemap_fragment>';
  ensure(shader.fragmentShader.split(token).length===2&&shader.fragmentShader.includes('#include <map_fragment>'),'native single source atlas sample for heater legends');
  shader.fragmentShader=shader.fragmentShader.replace(token,token+'\n#ifdef USE_MAP\n totalEmissiveRadiance *= sampledDiffuseColor.rgb;\n#endif\n');
 };
 m.customProgramCacheKey=()=>key+'|stock-source-heater-legend-backlight-v1';
 m.needsUpdate=true;for(const o of src)o.material=m;
 let latest={power:0,gain:1,night:0,lights:false,emission:0};
 return {update:v=>{
  const power=sat(v.panelPower??v.power,0,1.5),gain=sat(v.gain),night=sat(v.night),lights=!!v.lights;
  // Lower brightness than the main combination meter; source legends
  // follow the existing panel dimmer and headlight circuit, not radio.
  m.emissiveIntensity=lights?power*gain*(.06+.17*night):0;
  latest={power,gain,night,lights,emission:m.emissiveIntensity};
 },info:()=>({...latest,sourceNodes:rows.map(r=>r[0]),originalAtlas:true,originalUV:true,newSamplers:0,newDraws:0,sourceLegendOnly:true})};
}
function bindRadio(T,d,cabin){
 cabin.add(d.radio);const rows=[];d.radio.traverse(o=>{if(o.isMesh&&(o.userData?.sourceNode===CONFIG.radio.screenSourceNode||o.name==='DownloadedStockRadioScreen'))rows.push(o)});
 ensure(rows.length===1,'actual original separate radio screen');const screen=rows[0],g=screen.geometry,p=g.getAttribute('position'),uv=g.getAttribute('uv');
 ensure(g.index?.count===CONFIG.radio.screenFaces*3&&p?.count===CONFIG.radio.screenVertexCount,'actual source radio screen faces');
 const m=screen.material=screen.material.clone();let tex=null,key=null,updates=0,dim=0,alpine=null;
 let latestPower={power:0,gain:1,night:0,lights:false};
 // No new decorative image. Native physical 512x128 telemetry canvas is the
 // only functional content placed on the genuine original screen.
 function updateRadio(image,nextKey){
  ensure(image?.width===512&&image.height===128,'native radio signal canvas');
  if(!tex){
   tex=new T.CanvasTexture(image);tex.colorSpace=T.SRGB;tex.flipY=CONFIG.radio.screenFlipY;
   if(CONFIG.radio.uvTransform){
    const f=CONFIG.radio.uvTransform;ensure(uv?.count===p.count,'source original screen UV');
    tex.matrixAutoUpdate=false;tex.matrix.set(...f);
   }
   m.map=tex;m.emissiveMap=tex;m.vertexColors=false;m.color.setRGB(1,1,1);m.emissive.setRGB(1,1,1);m.emissiveIntensity=dim;m.needsUpdate=true;
  }
  if(key!==nextKey){key=nextKey;tex.needsUpdate=true;updates++}
  alpine?.updateRadio(image,nextKey);
 }
 function power(v){latestPower=v;dim=sat(v.power,0,1.5)*sat(v.gain)*(.72-.25*sat(v.night));if(tex)m.emissiveIntensity=dim;alpine?.power(v,dim,1)}
 return {updateRadio,power,attachAlpine:x=>{alpine=x;alpine?.power(latestPower,dim,1);},info:()=>({alpine:alpine?.info()??null,source:'Ricy original stock-era independent source radio screen',updates,key,dim,sourceScreenFaces:g.index.count/3})}
}
export async function installDownloadedStockCabin(T,load,nativeCabin,cabin,wheelPivot,nativeWheel,skipHiddenNativeWheel=false){
 ensure(!live&&nativeCabin&&cabin&&wheelPivot&&(nativeWheel||skipHiddenNativeWheel===true),'native stock attach roots');
 ensure(!skipHiddenNativeWheel||nativeWheel===null,'explicit hidden native wheel omission only');
 const d=await source(load,T.parseStock);let doorTrim=d.compact?{sourceNode:534,hiddenRedundantPillarTriangles:0,notTransportedWithTrafas:true}:retainSourceDoorTrim(d,T.Attr);
 const roof=retainRoof(nativeCabin,T.Attr),material=markSourceMaterials(d);
 const wheelPos=wheelPivot.position.toArray(),wheelQuat=wheelPivot.quaternion.toArray();
 cabin.add(d.st);cabin.updateWorldMatrix(true,true);wheelPivot.updateWorldMatrix(true,true);
 // Actual source geometry alignment inside unchanged native actuator.
 // Exact original rigid source stock rim and column stay mechanically
 // coherent. Native hand target samples the measured local rim centerline
 // profile instead of distorting or moving the downloaded steering model.
 wheelPivot.userData.downloadedStockRim=Object.freeze({...CONFIG.wheel.rimProfile});
 if(nativeWheel)nativeWheel.visible=false;wheelPivot.add(d.wh);const gauges=bindGauges(d,cabin),radio=bindRadio(T,d,cabin),clock=bindDownloadedStockClock(T,findSource(d.st,357)),auxPanel=bindOriginalAuxPanel(d),heater=bindSourceHeaterLegends(d);
 // Preserve immutable original source opaque geometry and actual repeated radio buttons.
 const sourceStaticBatch=batchStockStatic(T,d),sourceRadioBatch=instanceStockRadioButtons(T,d);
 const alpine=await installAlpineSourceRadio(T,d);if(alpine)radio.attachAlpine(alpine);
 const compactRollback=d.compact?{children:cabin.children.slice(),needles:Object.values(d.needles).map(o=>[o,o.position.clone(),o.quaternion.clone()]),oldName:d.st.name,oldVisible:d.st.visible}:null;
 registerStockCabinLocalShadowSources(cabin.parent,[d.st,d.radio],[d.wh,d.ge,...Object.values(d.needles)]);
 ensure(wheelPivot.position.toArray().every((x,i)=>x===wheelPos[i])&&wheelPivot.quaternion.toArray().every((x,i)=>x===wheelQuat[i]),'native wheel pose untouched');
 const metrics={provenance:CONFIG.stock.provenance,sourceSHA:CONFIG.stock.sha,sourcePackReceipt:d.packReceipt,sourceTriangles:d.census.triangles,sourceMeshes:d.census.meshes,sourceMaps:CONFIG.stock.maps,sourceMaterials:CONFIG.stock.materials,excludedBrochure:true,sourceRadio:CONFIG.radio.provenance,radioSHA:CONFIG.radio.sha,radioTriangles:d.radioCensus.triangles,sourceRoof:roof,nativeFrontSealSourceTriangles:120,sourceDoorPillarMask:doorTrim,sourceChartAlphaCutoff:.28,sourceChartOriginalCoverageOnly:true,sourceFunctionalClock:true,sourceRadioNativeProjectedHeightPx540:8.45,sourceAuxiliaryPanelOriginalPhoto:true,sourceMaterialDielectric:material,sourceWheel:meshRows(d.wh),skippedHiddenLegacyWheel:skipHiddenNativeWheel,sourceWheelFit:CONFIG.wheel,nativeWheelPivot:wheelPos,nativeWheelQuaternion:wheelQuat,sourceGaugeCalibration:CONFIG.gauges,sourceArtOnly:true,newDecorativeTextures:0,newDecorativeMeshes:0,sourceStaticBatch,sourceRadioBatch,sourceCompactTransport:!!d.compact,activeNixMaps:d.compact?5:11,activeNixMaterials:d.compact?8:12,fullDonorFallbackFetched:false};
 let nightProof=null;
 live={metrics,d,cabin,update:v=>{
  // Native legacy vA flag s can be 0 at 23:47; the actual shared
  // physically solved cabin daylight is the source of truth for this
  // donor's original printed chart and existing functional radio dimmer.
  const day=cabin.parent?.userData?.cabinDaylight?.value,t=sat((day-.02)/.58),night=Number.isFinite(day)?1-t*t*(3-2*t):sat(v.night);
  const x={...v,night};gauges.update(x);radio.power(x);clock.update(x);auxPanel.update(x);heater.update(x);nightProof={nativeLegacyFlag:v.night,nativeDaylight:day,physicalNight:night};
 },updateRadio:radio.updateRadio,info:()=>({gauges:gauges.info(),radio:radio.info(),clock:clock.info(),auxiliaryPanel:auxPanel.info(),heaterPanel:heater.info(),nightProof,selectorAttached:d.ge.parent?.name==='Selector',selectorGrip:d.ge.parent?.userData?.downloadedGripTarget??null,sourceTriangles:d.census.triangles,sourceVisibleDonorTriangles:d.census.triangles-doorTrim.hiddenRedundantPillarTriangles})};
 // Any failed Trafas mount recovers the original full exact source static
 // group while retaining the already bound, unchanged native controls.
 live.restoreFullStaticFallback=async function(){
  if(!d.compact)return false;
  const full=await verifiedStock(T.parseStock),st=full.root.getObjectByName("DownloadedCabinStatic"),census=meshRows(full.root);
  ensure(st?.children.length===61&&census.meshes===73&&census.triangles===75260,"exact original fallback census");
  const mats=new Set();st.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)});
  const fd={st,mats,radio:d.radio,compact:false};
  const trim=retainSourceDoorTrim(fd,T.Attr),fallbackMaterial=markSourceMaterials(fd);
  const telemetry=[313,357,359,345,347,349],replacements=telemetry.map(id=>[findSource(st,id),findSource(d.st,id)]);
  // These six meshes are not included in static batching. Reuse the
  // already bound source charts, original clock texture and heater control.
  for(const [fresh,old] of replacements){
   ensure(fresh.parent===st&&old.parent===d.st,"exact static fallback control parent");
   ensure(fresh.geometry.index.count===old.geometry.index.count&&fresh.geometry.getAttribute("position").count===old.geometry.getAttribute("position").count,"exact static fallback control geometry");
  }
  // Reuse only original proven control meshes; before mutating cabin,
  // complete the full-source guard and static batching on detached donor.
  const fullBatch=batchStockStatic(T,fd);
  ensure(fullBatch&&fullBatch.groups.length===10,"original full fallback static batch");
  for(const [fresh,old] of replacements){st.remove(fresh);st.add(old);}
  // Restore the legacy root if Trafas installation failed after adding a
  // mounted group. No renderer has run while awaiting this transaction.
  for(const child of cabin.children.slice())if(!compactRollback.children.includes(child))cabin.remove(child);
  for(const [o,pos,quat] of compactRollback.needles){o.position.copy(pos);o.quaternion.copy(quat);o.updateMatrix();}
  const rig=cabin.parent;delete rig.userData.sourceAnalogFitOffset;delete rig.userData.sourceAnalogFitUniform;delete rig.userData.qaSourceAnalogFit;
  const lamp=rig.userData.sourceAnalogLamp;if(lamp)lamp.position.set(0,-.308,-.615);
  delete metrics.sourceAnalogFit;delete metrics.trafas;
  d.st.removeFromParent();st.name=compactRollback.oldName;st.visible=compactRollback.oldVisible;cabin.add(st);d.st=st;
  d.compact=false;d.census=census;d.packReceipt=full.receipt;doorTrim=trim;
  Object.assign(metrics,{sourcePackReceipt:full.receipt,sourceTriangles:census.triangles,sourceMeshes:census.meshes,sourceDoorPillarMask:trim,sourceMaterialDielectric:fallbackMaterial,sourceStaticBatch:fullBatch,activeNixMaps:11,activeNixMaterials:12,fullDonorFallbackFetched:true});
  registerStockCabinLocalShadowSources(rig,[d.st,d.radio],[d.wh,d.ge,...Object.values(d.needles)]);
  cabin.updateWorldMatrix(true,true);return true;
 };
 return live;
}
export async function attachDownloadedStockSelector(load,selector){
 const d=await source(load);ensure(live&&selector?.name==='Selector','native original selector actuator');
 const names=selector.children.filter(o=>o.isMesh).map(o=>o.name.replace(/_/g,' '));ensure(['Gaiter seam','H gate','Pleated gaiter','Shaft'].every(n=>names.includes(n)),'native original selector meshes');
 const cabin=live.cabin;cabin.add(d.ge);cabin.updateWorldMatrix(true,true);selector.updateWorldMatrix(true,true);
 const sourceGrip=selector.position.clone().fromArray(CONFIG.selectorGripCabin);cabin.localToWorld(sourceGrip);
 const original=d.ge.getWorldPosition(selector.position.clone()),pos=selector.position.toArray(),quat=selector.quaternion.toArray();
 selector.attach(d.ge);selector.updateWorldMatrix(true,true);ensure(d.ge.getWorldPosition(selector.position.clone()).distanceTo(original)<1e-7,'exact stock selector preserved world pose');
 selector.worldToLocal(sourceGrip);selector.userData.downloadedGripTarget=sourceGrip.toArray();
 for(const o of selector.children)if(o.isMesh)o.visible=false;
 ensure(selector.position.toArray().every((x,i)=>x===pos[i])&&selector.quaternion.toArray().every((x,i)=>x===quat[i]),'native selector actuator unmodified');
}
