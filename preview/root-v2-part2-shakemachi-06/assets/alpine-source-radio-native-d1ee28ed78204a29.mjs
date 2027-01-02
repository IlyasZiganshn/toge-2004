// UolterUait, Alpine 7385R Cassette Car Radio, CC BY 4.0.
// Source: https://sketchfab.com/3d-models/alpine-7385r-cassette-car-radio-177e8636391047b19669eb0d5f25a675
// Exact authorized source GLB minus uncertain edited photo display and
// zero-scale/skipped normal image. Every original geometry accessor and
// retained source authored label/emission texture is byte-exact.
// Separate R16 source-radio candidate; R15 and canonical routes unchanged.
const asset={path:"/toge-2004/models/cabins/alpine-7385r-source-native-screen-8c026ffa8f45ee43.glb",sha:"8c026ffa8f45ee43a32318b4af59c2744f56441dee85b94afbbd0b0caaceeee6",bytes:1239324};
const fit={scale:.1339781188922137,rotationX:.01389734806920518,translation:[-.3245926860364303,-.565610118669515,-.5304141739790406],upperMin:[-.4201203349265439,-.5566293630181739,-.5291302132227885],upperMax:[-.22847684907345608,-.49975965250530363,-.524234615220184],lowerMin:[-.4201203349265439,-.6134992574946967,-.5350044661615246],lowerMax:[-.22847685313755758,-.5566292132641695,-.527706755838221]};
const rows=[
 ["radio_base_radio_plastic_0",9469,6520,"radio_plastic"],
 ["radio_emissives_radio_emissive_0",176,181,"radio_emissive"],
 ["radio_glass_radio_glass_0",68,49,"radio_glass"],
 ["radio_display_radio_display_0",48,48,"radio_display"],
 ["radio_emissive_buttons_radio_emissive_transparent_0",684,480,"radio_emissive_transparent"],
 ["radio_decals_radio_decals_at_0",56,112,"radio_decals_at"]
];
const ensure=(x,m)=>{if(!x)throw Error("Alpine source radio: "+m)};
const sat=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(x)?x:lo));
const exact=async()=>{const r=await fetch(asset.path);ensure(r.ok,"HTTP "+r.status);const b=await r.arrayBuffer();ensure(b.byteLength===asset.bytes,"bytes");const h=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");ensure(h===asset.sha,"SHA256");return b};
const settings=new URLSearchParams(location.search),qa=settings.get("qa")==="1";
const wanted=settings.get("cockpit")!=="original";
const pending=wanted?exact().then(bytes=>({bytes}),error=>({error})):null;
function bounds(mesh,root){
 root.updateWorldMatrix(true,true);
 const m=root.matrixWorld.clone().invert().multiply(mesh.matrixWorld).elements,p=mesh.geometry.getAttribute("position");
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);for(let k=0;k<3;k++){const q=m[k]*x+m[4+k]*y+m[8+k]*z+m[12+k];min[k]=Math.min(min[k],q);max[k]=Math.max(max[k],q);}}
 return {min,max};
}
const close=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-5);
function bindNativeScreen(T,m,mesh){
 const uv=mesh.geometry.getAttribute("uv");ensure(uv?.count===48,"actual native display geometry UV");
 const U=[Infinity,Infinity],V=[-Infinity,-Infinity];for(let i=0;i<uv.count;i++){const p=[uv.getX(i),uv.getY(i)];for(let k=0;k<2;k++){U[k]=Math.min(U[k],p[k]);V[k]=Math.max(V[k],p[k]);}}
 ensure(Math.abs(U[0]-.11576)<.00021&&Math.abs(V[0]-.92388)<.00021&&Math.abs(U[1]-.37991)<.00021&&Math.abs(V[1]-.72390)<.00021,"exact source chart UV extents");
 let tex=null,key=null,dim=0,updates=0;
 const screenAspect=.0855828060233493/.0171487460951837,canvasAspect=4;
 // Preserve native readout aspect ratio on the measured 1-DIN pane.
 // Original mesh + UV remain unchanged; clamp source-canvas dark edges.
 const sx=screenAspect/canvasAspect/(V[0]-U[0]),sy=1/(V[1]-U[1]);
 const ox=.5-.5*(U[0]+V[0])*sx,oy=-U[1]*sy;
 m.emissive.setRGB(1,1,1);m.emissiveIntensity=0;
 function update(image,nextKey){
  ensure(image?.width===512&&image?.height===128,"native unchanged 512x128 signal");
  if(!tex){tex=new T.CanvasTexture(image);tex.colorSpace=T.SRGB;tex.flipY=true;tex.matrixAutoUpdate=false;tex.matrix.set(sx,0,ox,0,sy,oy,0,0,1);m.map=tex;m.emissiveMap=tex;m.vertexColors=false;m.color.setRGB(1,1,1);m.emissiveIntensity=dim;m.needsUpdate=true;}
  if(key!==nextKey){key=nextKey;tex.needsUpdate=true;updates++;}
 }
 return {update,power(v){dim=v;if(tex)m.emissiveIntensity=dim;},info:()=>({dim,updates,key,uvTransform:[sx,0,ox,0,sy,oy,0,0,1],sourceScreenFaces:48,realScreenGeometry:true,nativeCanvas:true})};
}
export async function installAlpineSourceRadio(T,d){
 if(!pending)return null;
 // Fail-open before touching existing native source geometry/state.
 let mount=null,oldRows=[],oldState=[];
 try{
  const raw=await pending;if(raw.error)throw raw.error;
  const source=await T.parseStock(raw.bytes,new URL(asset.path,location.href).href);
  const sourceMeshes=[];source.traverse(o=>{if(o.isMesh)sourceMeshes.push(o);});
  ensure(sourceMeshes.length===6,"six original authored source meshes");
  const meshes=rows.map(([n,t,v,mat])=>{const m=sourceMeshes.find(o=>o.name===n);ensure(m&&m.geometry.index?.count===t*3&&m.geometry.getAttribute("position")?.count===v&&m.material?.name===mat,"exact source mesh/geometry "+n);return m;});
  d.radio.traverse(o=>{if(o.isMesh)oldRows.push(o);});
  const lower=oldRows.find(o=>o.userData?.sourceNode===261),upper=oldRows.find(o=>o.userData?.sourceNode===348);
  ensure(lower&&upper&&oldRows.length>=6&&oldRows.length<=16,"known original upper and lower DIN panels");
  const lb=bounds(lower,d.radio),ub=bounds(upper,d.radio);
  ensure(close(lb.min,fit.lowerMin)&&close(lb.max,fit.lowerMax)&&close(ub.min,fit.upperMin)&&close(ub.max,fit.upperMax),"actual native physical mounting geometry");
  oldRows=oldRows.filter(o=>o!==lower);oldState=oldRows.map(o=>o.visible);
  for(const o of meshes){o.castShadow=false;o.receiveShadow=true;o.material.userData.downloadedCabinSource=true;}
  const [plastic,emitter,glass,display,buttons,decals]=meshes.map(o=>o.material);
  ensure(!display.map&&!display.emissiveMap,"unverified photo display physically absent");
  ensure(emitter.map&&emitter.emissiveMap&&buttons.map&&buttons.emissiveMap&&decals.map&&plastic.roughnessMap,"retained original source atlas maps");
  ensure(!plastic.normalMap,"original zero-amplitude normal not transported");
  const screen=bindNativeScreen(T,display,meshes[3]),lit=[emitter,buttons].map(m=>({m,strength:m.emissiveIntensity}));
  ensure(Math.abs(lit[0].strength-2.9104850605258985)<1e-5&&Math.abs(lit[1].strength-3.459058160939157)<1e-5,"source original emitter strength");
  // Printed original source text isn't self-luminous. Optional modest
  // local orange bounce on source decal only, no extra texture sample,
  // no fabricated symbols, no blanket cabin exposure or new lights.
  const localFill={value:0},base=decals.onBeforeCompile,key=decals.customProgramCacheKey();
  if(qa){
  decals.onBeforeCompile=function(sh,r){base.call(this,sh,r);sh.uniforms.uAlpinePrintedLocalFill=localFill;const tok="#include <lights_fragment_end>";ensure(sh.fragmentShader.split(tok).length===2,"source decal lighting hook");sh.fragmentShader="uniform float uAlpinePrintedLocalFill;\n"+sh.fragmentShader.replace(tok,tok+"\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.66,.30)*uAlpinePrintedLocalFill;\n");};
  decals.customProgramCacheKey=()=>key+"|alpine-source-printed-local-bounce-qa-v1";decals.needsUpdate=true;
  }
  let labelGain=.55,printGain=0,panel=0,shown=false,glassDim=0,screenDim=0;
  function apply(){for(const {m,strength} of lit)m.emissiveIntensity=strength*panel*labelGain;glass.emissiveIntensity=glassDim;localFill.value=panel*printGain;screen.power(screenDim);}
  function power(v,dim,displayGain){panel=v.lights?sat(v.panelPower??v.power,0,1.5)*sat(v.gain)*sat(v.night):0;screenDim=dim*displayGain;glassDim=dim;apply();}
  mount=new T.Group();mount.name="Alpine 7385R exact licensed source fitted DIN";mount.position.set(...fit.translation);mount.rotation.x=fit.rotationX;mount.scale.setScalar(fit.scale);mount.add(source);mount.visible=false;d.radio.add(mount);
  function show(v){ensure(v===0||v===1,"QA alternative visibility");shown=!!v;for(let i=0;i<oldRows.length;i++)oldRows[i].visible=shown?false:oldState[i];mount.visible=shown;return shown;}
  function info(){return {shown,labelGain,printGain,panel,sourceSHA:asset.sha,originalSourceSHA:"27d21535a04b22690b7d8b07c4aaf1a5601c8fce10ab8dbd47198689f33bf869",sourceMount:{scale:fit.scale,rotationX:fit.rotationX,translation:fit.translation.slice()},sourceTriangles:10501,retainedRicyLowerTriangles:82,originalPhysicalScreen:true,originalAuthoredLabels:true,photoDisplayExcluded:true,oldUpperHidden:shown?oldRows.length:0,sourceMeshes:6,screen:screen.info(),printedLocalFill:localFill.value,emitterStrength:lit.map(x=>x.m.emissiveIntensity)};}
  apply();
  // Commit only after exact source/physical guards succeeded.
  // QA may explicitly opt into the old display for controlled A/B.
  show(qa&&settings.get("qaAlpineBaseline")==="1"?0:1);
  if(qa){
  window.qaTogeAlpineRadio=show;
  window.qaTogeAlpineLabelGain=v=>{ensure([.35,.55,.75,1].includes(v),"QA source emitter gain");labelGain=v;apply();return info();};
  window.qaTogeAlpinePrintedFill=v=>{ensure([0,.035,.07].includes(v),"QA original ink local fill");printGain=v;apply();return info();};
  Object.defineProperty(window,"qaTogeAlpineState",{configurable:true,get:info});
  }
  return {updateRadio:screen.update,power,info};
 }catch(error){if(mount)mount.removeFromParent();for(let i=0;i<oldState.length;i++)oldRows[i].visible=oldState[i];console.warn("Original Ricy source retained: Alpine optional candidate unavailable",error.message);return null;}
}
