// Sya-ka-machi / shrine visitor turnaround. OSM 2017 snapshot parking v1 and
// access aisle v1 (both 2016). Engineered grade on modern measured platform;
// neither the parking surfacing, signs, islands nor 2004 legality are surveyed.
// Old route contacts, sectors, vegetation records and saves are immutable.
const PIN={"file":"shrine-parking-aa1e99cab766c34b.json","bytes":1016395,"sha":"aa1e99cab766c34bc28639e0be3863fa9788b6da747cbd72cb6165aa644c7855","road":"e59cb12232eea490b0b35475ac5c10300236aba91831f0f982b70936c80a4d8a","faces":2746,"vertices":1638,"owners":74,"residual":1176,"baseP":"d35f0643cf86d612255886d2b68587cb0f9494b8cb6e3a65476089ebf3a8993f","baseI":"81c5019311fd146bc9f41f73214423397961d289296390d9ac5257aeb7887749","area":837.307,"track":[[191.80476148875644,-117.22598358254287],[214.68220359525836,-115.33953742495385]],"arrows":[[148.30676310876387,-107.1050799628916,-0.5040711419881113],[144.11876200578854,-121.49276101917614,-0.7475160115741216],[135.7696609375321,-111.41523343084916,2.235126717678985],[144.1717967331391,-104.53586268135997,2.2149883049914774]],"oldVertices":45238},DSM='Shakemachi survey DSM / road-adjusted cut and fill',ID='shrine-parking';
const sha=async a=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(x=>x.toString(16).padStart(2,'0')).join('');
// The source algorithm uses JS trigonometric functions. Different supported
// V8 builds can round a few final Float64 bits differently (measured max
// 2.274e-13 m across 119 coords). Native identity is therefore pinned by
// 1-micrometre canonical positions, *also* exact Float32 render coordinates,
// exact integer indices, material slots and triangle ownership. Every
// appended continuation must retain the pristine same-session arrays AND
// original triangle records exactly. No tolerance is used in that comparison.
const ROAD_PIN=Object.freeze({canonical:'0dd873f60f413c0f4bc6cb216bffc82faf184bf5640e4d3c04d9d6b996a7427a',render:'e12657a592e194f31a27e4f4531635ee3c45ee60eb1cc78e67637398f5a3f083',indices:'f61fe0b1614ba177e4f696ce655491ca9df19750246a1465897617fe6048232e',slots:'1c496fba1d5f5f9db5a2c960ebe8d5429e6173586c7be883a984354919580d91',owners:'4d5a8a740638bceac1c025e921002703613be256d2c3a4e0dfcc232ef5c95897'});
export async function verifyNativeRoadPrefix(net,nativePrefix){
 const base=nativePrefix??net,n=PIN.oldVertices,f=72376,sizes={positions:3*n,indices:3*f,slots:f,uv:2*n,colors:3*n,triangles:f};
 // Only the original network can be used as a pristine source. If other
 // turns already exist the original buildJunction object is mandatory.
 for(const [k,len] of Object.entries(sizes)){
  const a=base?.[k],b=net?.[k];
  if(!a||a.length!==len||!b||b.length<len)throw Error('Missing exact original road prefix '+k);
  for(let i=0;i<len;i++)if(!Object.is(a[i],b[i]))throw Error('Original road same-session prefix changed: '+k);
 }
 const p=Array.from(base.positions),i=Array.from(base.indices),s=Array.from(base.slots),ids=[];
 if(p.some(v=>!Number.isFinite(v)||Math.abs(v)>10000)||i.some(v=>!Number.isInteger(v)||v<0||v>=n)||s.some(v=>v!==0&&v!==1))throw Error('Invalid original road prefix values');
 for(let t=0;t<f;t++){
  const q=base.triangles[t];if(typeof q?.id!=='string'||q.slot!==s[t]||!Number.isFinite(q.det)||q.det>=0)throw Error('Original road triangle contract');
  const vv=[q.A,q.B,q.C];
  for(let k=0;k<3;k++){const j=3*i[3*t+k],u=vv[k];if(!u||u.length!==3||u.some((v,l)=>!Object.is(v,p[j+l])))throw Error('Original native contact vertices changed')}
  const [A,B,C]=vv,det=(B[0]-A[0])*(C[2]-A[2])-(C[0]-A[0])*(B[2]-A[2]);if(!Number.isFinite(det)||Math.abs(q.det-det)>1e-10)throw Error('Original native contact determinant changed');ids.push(q.id);
 }
 const txt=v=>new TextEncoder().encode(JSON.stringify(v));
 const [canonical,render,indices,slots,owners]=await Promise.all([sha(txt([p.map(v=>Math.round(v*1e6)),i])),sha(new Float32Array(p)),sha(new Uint32Array(i)),sha(new Uint8Array(s)),sha(txt(ids))]);
 for(const [key,value] of Object.entries({canonical,render,indices,slots,owners}))if(value!==ROAD_PIN[key])throw Error('Original road canonical '+key+' SHA mismatch');
 return {nativePrefixExact:true,nativeCanonicalRoadSHA:canonical,nativeRenderRoadSHA:render,nativeIndexSHA:indices,nativeSlotSHA:slots,nativeOwnersSHA:owners};
}


export async function loadShrineParking(read=async file=>{const r=await fetch(new URL(file,import.meta.url),{credentials:'same-origin'});if(!r.ok)throw Error(file+' HTTP '+r.status);return r.arrayBuffer()}){
 if(!globalThis.crypto?.subtle)throw Error('No secure parking verification');let b;
 try{const z=await read(PIN.file+'.gz');b=await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(b.byteLength!==PIN.bytes||await sha(b)!==PIN.sha)throw Error('parking gzip SHA mismatch')}
 catch(e){b=await read(PIN.file);if(b.byteLength!==PIN.bytes||await sha(b)!==PIN.sha)throw Error('parking raw SHA mismatch')}
 const d=JSON.parse(new TextDecoder().decode(b));if(d.schema!==1||d.oldFaces!==72376||d.oldRoadHash!==PIN.road||d.i.length/3!==PIN.faces||d.p.length/3!==PIN.vertices||d.soil.owners.length!==PIN.owners||d.soil.i.length/3!==PIN.residual||d.soil.sourcePositionSHA!==PIN.baseP||d.soil.sourceIndexSHA!==PIN.baseI)throw Error('parking data contract');
 for(const q of [d,d.soil]){if(q.p.length%3||q.c.length!==q.p.length||q.uv.length*3!==q.p.length*2||q.i.length%3||!q.p.every(Number.isFinite)||!q.i.every(x=>Number.isInteger(x)&&x>=0&&x<q.p.length/3))throw Error('malformed parking mesh');for(let i=0;i<q.p.length;i+=3)if(q.p[i]<111||q.p[i]>164||q.p[i+2]< -145||q.p[i+2]>-85)throw Error('parking extent mismatch')}
 if(!d.soil.owners.every((o,i)=>Number.isInteger(o)&&o>=0&&o<124104&&(!i||d.soil.owners[i-1]<o)))throw Error('parking soil face IDs');
 return d;
}
export function composeShrineParking(net,d){
 if(net.triangles.length<72376||net.indices.length<72376*3)throw Error('Missing native road prefix');const H=2,bins=new Map(),key=(x,z)=>Math.floor(x/H)+','+Math.floor(z/H),tri=[];
 for(let n=0;n<d.i.length;n+=3){const [A,B,C]=[0,1,2].map(j=>d.p.slice(d.i[n+j]*3,d.i[n+j]*3+3)),det=(B[0]-A[0])*(C[2]-A[2])-(B[2]-A[2])*(C[0]-A[0]);if(det>=-1e-9)throw Error('Invalid parking contact winding');const t={A,B,C,det,id:ID,slot:0};tri.push(t);
  for(let x=Math.floor(Math.min(A[0],B[0],C[0])/H);x<=Math.floor(Math.max(A[0],B[0],C[0])/H);x++)for(let z=Math.floor(Math.min(A[2],B[2],C[2])/H);z<=Math.floor(Math.max(A[2],B[2],C[2])/H);z++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(t)}
 }
 const parkingHit=(x,z)=>{
  let best=null;for(const {A,B,C,det} of bins.get(key(x,z))||[]){const v=((x-A[0])*(C[2]-A[2])-(C[0]-A[0])*(z-A[2]))/det,w=((B[0]-A[0])*(z-A[2])-(x-A[0])*(B[2]-A[2]))/det,u=1-v-w;if(Math.min(u,v,w)<-1e-6)continue;const y=u*A[1]+v*B[1]+w*C[1];if(!best||y>best.y)best={y,arm:ID,surface:'asphalt',normalX:((B[1]-A[1])*(C[2]-A[2])-(C[1]-A[1])*(B[2]-A[2]))/det,normalZ:((B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]))/det}}
  return best;
 };
 // Pure additive road surface; old contact priority, no route snapping or
 // relocation. Preserve saved XYZ/heading/fuel and original 6 road arms.
 const offset=net.positions.length/3,merged={...net,triangles:net.triangles.concat(tri),positions:net.positions.concat(d.p),indices:net.indices.concat(d.i.map(i=>i+offset)),slots:net.slots.concat(new Array(tri.length).fill(0)),uv:net.uv.concat(d.uv),colors:net.colors.concat(d.c),hit:(x,z)=>net.hit(x,z)||parkingHit(x,z),facilities:(net.facilities||[]).concat([{id:ID,host:'shrine',kind:'visitor turnaround / branch of existing 126',source:d.sourceWay,drivableAreaM2:PIN.area}])};
 return {net:merged,parkingHit,triangles:tri.length};
}
function meshGeo(T,q){const g=new T.Geometry();g.setAttribute('position',new T.Attr(q.p,3));if(q.uv){g.setAttribute('uv',new T.Attr(q.uv,2));g.setAttribute('uv1',new T.Attr(q.uv,2))}if(q.c)g.setAttribute('color',new T.Attr(q.c,3));g.setIndex(q.i);if(q.n)g.setAttribute('normal',new T.Attr(q.n,3));else g.computeVertexNormals();g.computeBoundingSphere();return g}
function cuboid(T,group,x,y,z,w,h,d,mat,yaw=0){
 const X=w*.5,Y=h*.5,Z=d*.5,p=[-X,-Y,-Z,X,-Y,-Z,X,Y,-Z,-X,Y,-Z,-X,-Y,Z,X,-Y,Z,X,Y,Z,-X,Y,Z],i=[0,2,1,0,3,2,4,5,6,4,6,7,0,4,7,0,7,3,1,2,6,1,6,5,3,7,6,3,6,2,0,1,5,0,5,4];
 const g=meshGeo(T,{p,i}),m=new T.Mesh(g,mat);m.position.set(x,y,z);m.rotation.y=yaw;m.receiveShadow=true;group.add(m);return m;
}
function parkingSigns(T,group,net,ground,parkingHit,ecology){
 const a=net.byId.shrine,grey=new T.Material({color:0x676b65,roughness:.9}),blue=new T.Material({color:0x204b78,roughness:.85}),white=new T.Material({color:0xeee8d8,roughness:.91}),dark=new T.Material({color:0x3d4039,roughness:.95}),rows=ecology.shadowLayout||ecology.layout||[];
 const spots=[];for(let s=162;s<176;s+=1.25){const f=a.frame(s),p=net.sample(a,s,-a.half-2.0);if(!net.hit(p[0],p[2])&&!parkingHit(p[0],p[2])&&!rows.some(q=>q.kind<3&&Math.hypot(q.x-p[0],q.z-p[2])<1.2))spots.push({p,h:f.h})}
 // Modelled circulation arrows follow the physically tested forward route.
// They are static painted guidance only, not a scripted path or autopilot.
 const arrowMesh=[],arrowIdx=[];let marked=0;
 for(const [x,z,h] of PIN.arrows){
  const local=[[-.16,-.65],[.16,-.65],[.16,.05],[.43,.05],[0,.76],[-.43,.05],[-.16,.05]],points=local.map(([u,s])=>{const X=x+Math.cos(h)*u+Math.sin(h)*s,Z=z+Math.sin(h)*u-Math.cos(h)*s;return [X,parkingHit(X,Z)?.y,Z]});
  if(points.some(p=>!Number.isFinite(p[1])))continue;const off=arrowMesh.length/3;for(const p of points)arrowMesh.push(p[0],p[1]+.012,p[2]);arrowIdx.push(off,off+1,off+2,off,off+2,off+6,off+6,off+3,off+4,off+6,off+4,off+5);marked++;
 }
 if(arrowIdx.length){const m=new T.Mesh(meshGeo(T,{p:arrowMesh,i:arrowIdx}),new T.Material({color:0xc7c5b8,roughness:.93,side:2}));m.name='Shrine parking / modelled circulation arrows';m.receiveShadow=true;group.add(m)}
 const spot=spots[0];if(spot){const [x,,z]=spot.p,y=ground.at(x,z),yaw=-spot.h;
  cuboid(T,group,x,y+1.15,z,.085,2.30,.085,grey);cuboid(T,group,x,y+2.02,z,.58,.56,.055,blue,yaw);
  // Original generic P glyph and arrow, in geometry, not a copied sign image.
  const pane=(u,v,w,h)=>cuboid(T,group,x+Math.cos(yaw)*u+Math.sin(yaw)*.037,y+2.02+v,z-Math.sin(yaw)*u+Math.cos(yaw)*.037,w,h,.012,white,yaw);
  pane(-.08,-.015,.046,.34);pane(.025,.142,.19,.046);pane(.12,.055,.046,.18);pane(.025,-.026,.19,.046);pane(-.01,-.20,.23,.04);
  pane(-.13,-.20,.055,.12);
 }
 // Narrow actual historic approach (197029085, 1.5m-under track), not a new
 // motorable contact route. The visible path and two generic bollards explain
 // the real change of access, instead of an unexplained black road edge.
 const f=a.frame(a.length),e=f.p;
 for(const sign of [-1,1]){const x=e[0]+Math.cos(f.h)*.76*sign,z=e[2]+Math.sin(f.h)*.76*sign,y=e[1];cuboid(T,group,x,y+.40,z,.14,.80,.14,dark,f.h);cuboid(T,group,x,y+.65,z,.15,.12,.15,white,f.h)}
 const points=[e.slice(),...PIN.track.map(p=>[p[0],ground.at(p[0],p[1])+.03,p[1]])],p=[],i=[],uv=[],c=[];
 for(let j=0;j<points.length-1;j++){const A=points[j],B=points[j+1],L=Math.hypot(B[0]-A[0],B[2]-A[2]),nx=-(B[2]-A[2])/L,nz=(B[0]-A[0])/L,ns=Math.ceil(L/.65);
  for(let k=0;k<=ns;k++){if(j&&k===0)continue;const t=k/ns,x=A[0]+(B[0]-A[0])*t,z=A[2]+(B[2]-A[2])*t,old=ground.at(x,z)+.055,q=Math.min(1,Math.hypot(x-e[0],z-e[2])/4),y=e[1]*(1-q)+old*q,off=p.length/3;for(const side of [-1,1]){p.push(x+nx*.62*side,y,z+nz*.62*side);uv.push(x/2,z/2);c.push(.64,.57,.44)}if(off){i.push(off-2,off,off-1,off-1,off,off+1)}}
 }
 const mat=new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.98,side:2});const m=new T.Mesh(meshGeo(T,{p,i,uv,c}),mat);m.name='Shrine narrow approach / visual-only historical track';m.receiveShadow=true;group.add(m);
}
// The verified 512m sector plan puts every one of the 74 parking soil
// owners in one local chunk. The earlier GSI and terminal cut/fill work is
// geographically disjoint. Never require a distant visible sector to share
// the hidden DSM material: the authorized forest binding deliberately clones
// visible materials while preserving geometry and every native vertex.
const SOIL_PIN=Object.freeze({key:'0,-1',faces:28945,localIndexSHA:'e42c0c5b79f91b6dfe6e16b09738aa045635db5e84e1cda7773d7857079e75e1',ownerRows:'e7b4a8eefe47ebe9498005ae07e154c6a3ec272c2ae36dd6acba817d7551d58c',keys:['-2,-2','-2,-1','-2,0','-2,1','-2,2','-1,-2','-1,-1','-1,0','-1,1','-1,2','0,-2','0,-1','0,0','0,1','0,2']});
const preBindings=new WeakMap(),postBindings=new WeakMap();
function localSoil(scene){
 const src=scene.getObjectByName(DSM),wrapper=scene.getObjectByName(DSM+' / visible sectors'),g=src?.geometry;
 if(!src?.isMesh||src.visible||!g?.index||!wrapper||wrapper.children.length!==SOIL_PIN.keys.length||Array.isArray(src.material))throw Error('Native parking soil sector coverage');
 const names=SOIL_PIN.keys.map(k=>DSM+' / render sector '+k),byName=new Map(wrapper.children.map(m=>[m.name,m]));
 if(byName.size!==names.length||names.some(k=>!byName.get(k)?.isMesh))throw Error('Native parking soil sector names changed');
 const m=byName.get(DSM+' / render sector '+SOIL_PIN.key),og=m.geometry,old=og?.index;
 if(!m.visible||!old?.array||old.array.constructor!==g.index.array.constructor||old.array.length!==SOIL_PIN.faces*3||old.itemSize!==1||Object.entries(g.attributes).some(([k,v])=>og.attributes[k]!==v)||Array.isArray(m.material)||!m.material)throw Error('Local parking terrain sector geometry changed');
 return {scene,src,wrapper,g,m,og,old,stock:src.material,local:m.material};
}
const sameSoil=(a,b)=>['scene','src','wrapper','g','m','og','old','stock'].every(k=>a[k]===b[k]);
const forestName='Haruna / native mixed forest floor and mineral cutting',forestSuffix='|haruna-local-forest-material-v1';
function recognizedForestClone(stock,local,report){
 if(!report?.enabled||!(report.bindings>0)||!(report.materialVariants>0)||!stock.isMeshStandardMaterial||!local.isMeshStandardMaterial||local.name!==forestName||stock.vertexColors!==true||local.vertexColors!==true||!stock.map||!stock.normalMap||!stock.roughnessMap||!stock.aoMap)return false;
 const inherited=['map','normalMap','roughnessMap','aoMap','metalnessMap','displacementMap','alphaMap','lightMap','emissiveMap','envMap','roughness','metalness','side','transparent','opacity','depthTest','depthWrite','flatShading','normalMapType','aoMapIntensity','alphaTest'];
 return inherited.every(k=>Object.is(stock[k],local[k]))&&stock.color?.equals(local.color)&&stock.emissive?.equals(local.emissive)&&stock.normalScale?.equals(local.normalScale)&&typeof stock.customProgramCacheKey==='function'&&typeof local.customProgramCacheKey==='function'&&local.customProgramCacheKey()===stock.customProgramCacheKey()+forestSuffix&&local.onBeforeCompile!==stock.onBeforeCompile;
}
// Called immediately before/after the active, existing installForestSurface.
// WeakMap tokens are same-session attestations, not serialized flags and not
// arbitrary names. Authorized variant identity survives intervening edits.
export function captureShrineSoilBinding(scene){
 try{const a=localSoil(scene);if(a.local!==a.stock)throw Error('Local parking soil material is not native before forest binding');const token=Object.freeze({});preBindings.set(token,a);return token}
 catch(e){return Object.freeze({reason:e.message})}
}
export function authorizeShrineSoilBinding(scene,before,forestSurface){
 try{const a=preBindings.get(before),b=localSoil(scene);if(!a||!sameSoil(a,b))throw Error(before?.reason||'Local parking terrain changed during forest binding');
  const variant=b.local!==b.stock;if(variant&&!recognizedForestClone(b.stock,b.local,forestSurface))throw Error('Unrecognized local forest material binding');
  const token=Object.freeze({});postBindings.set(token,{...b,variant,forestSurface});return token;
 }catch(e){return Object.freeze({reason:e.message})}
}
export async function verifyShrineSoil(scene,d,soilBinding){
 const current=localSoil(scene),{src,wrapper,g,m,og,old,local,stock}=current;
 const authorized=soilBinding===undefined?null:postBindings.get(soilBinding);
 if(soilBinding!==undefined&&(!authorized||!sameSoil(current,authorized)||local!==authorized.local))throw Error(soilBinding?.reason||'Local parking soil material authorization changed');
 if(local!==stock&&(!authorized?.variant||!recognizedForestClone(stock,local,authorized.forestSurface)))throw Error('Local parking soil material not authorized');
 const P=g.attributes.position.array,ii=g.index.array,raw=old.array;
 const [p,i,localIndex]=await Promise.all([sha(P),sha(ii),sha(raw)]);
 if(ii.length!==124104*3||p!==PIN.baseP||i!==PIN.baseI)throw Error('Native parking soil source SHA mismatch');
 if(localIndex!==SOIL_PIN.localIndexSHA)throw Error('Local parking soil sector index SHA mismatch');
 const trip=(a,b,c)=>a+'|'+b+'|'+c,want=new Set(d.soil.owners.map(j=>trip(ii[j*3],ii[j*3+1],ii[j*3+2]))),seen=new Set(),ownerRows=[],out=[];
 const box=[Infinity,Infinity,-Infinity,-Infinity];for(const j of d.soil.owners)for(let k=0;k<3;k++){const t=ii[j*3+k]*3,x=P[t],z=P[t+2];box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],z);box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],z)}
 for(let j=0;j<raw.length;j+=3){const k=trip(raw[j],raw[j+1],raw[j+2]);if(want.has(k)){if(seen.has(k))throw Error('Duplicate parking soil owner');seen.add(k);ownerRows.push(j/3)}else out.push(raw[j],raw[j+1],raw[j+2])}
 if(want.size!==PIN.owners||seen.size!==want.size||await sha(new Uint32Array(ownerRows))!==SOIL_PIN.ownerRows)throw Error('Original parking soil ownership changed');
 // Other sectors may already contain legitimate material or local mesh edits.
 // Require their actual indexed triangles to be spatially disjoint from all
 // 74 owners, not an arbitrary material or whole-source equality.
 for(const child of wrapper.children){if(child===m)continue;const a=child.geometry?.attributes?.position?.array,b=child.geometry?.index?.array;
  if(!a||!b||b.length%3)throw Error('Missing distant DSM sector geometry');
  for(let j=0;j<b.length;j+=3){const u=b[j]*3,v=b[j+1]*3,w=b[j+2]*3,x0=Math.min(a[u],a[v],a[w]),x1=Math.max(a[u],a[v],a[w]),z0=Math.min(a[u+2],a[v+2],a[w+2]),z1=Math.max(a[u+2],a[v+2],a[w+2]);
   if(![x0,x1,z0,z1].every(Number.isFinite)||!(x1<box[0]||x0>box[2]||z1<box[1]||z0>box[3]))throw Error('Distant DSM sector overlaps parking soil owners');
  }
 }
 // Retain all original local attributes/material binding, exact order of
 // untouched faces and the native integer index constructor.
 const next=new old.constructor(new raw.constructor(out),1,old.normalized),same=localSoil(scene);
 if(!sameSoil(current,same)||same.local!==local)throw Error('Parking soil binding changed during verification');
 return {m,og,old,next,visible:m.visible,material:local,owners:seen.size,metadata:{originalSoilSector:SOIL_PIN.key,originalSoilSectorFaces:SOIL_PIN.faces,originalSoilSectorIndexSHA:localIndex,originalSoilOwnerRowsSHA:SOIL_PIN.ownerRows,nativeSoilMaterialBinding:authorized?.variant?'authorized forest clone':'native stock',distantSoilSectorsDisjoint:SOIL_PIN.keys.length-1}};
}
export async function attachShrineParking(T,scene,net,ground,ecology,sectorReport,read,nativePrefix,soilBinding){
 const priorGround=ground.at,inactive=(reason)=>({net,state:{active:false,reason}}),owned=[],roll=[];let group;
 if(!sectorReport?.enabled)return inactive('Verified terrain sectors required');
 try{
  const d=await loadShrineParking(read),nativeRoad=await verifyNativeRoadPrefix(net,nativePrefix);
  const merged=composeShrineParking(net,d),rows=ecology.shadowLayout||ecology.layout||[];
  // Original deterministic layout stays byte-identical. Existing tree and
  // pole islands are physical holes, no hidden relocation of vegetation.
  for(const p of rows)if(p.kind<3&&merged.parkingHit(p.x,p.z))throw Error('An existing tree is inside new parking pavement');
  const soil=await verifyShrineSoil(scene,d,soilBinding),staged=[soil];
  group=new T.Group();group.name='Shrine 126 / historical visitor parking and turnaround';
  const pavementMat=new T.Material({...T.pbr('asphalt',1,1),vertexColors:true,roughness:.93,metalness:0});
  const add=(q,mat,name)=>{const geo=meshGeo(T,q),m=new T.Mesh(geo,mat);owned.push(geo);m.name=name;m.receiveShadow=true;group.add(m)};
  add(d,pavementMat,'Shrine visitor parking / physically drivable');
  add(d.soil,soil.material,'Shrine parking / exact native terrain residual');
  if(d.skirt.length){const si=[],uv=[],c=[];for(let j=0;j<d.skirt.length/12;j++){const k=j*4;si.push(k,k+1,k+2,k,k+2,k+3);for(let i=0;i<4;i++){const p=d.skirt.slice((k+i)*3,(k+i)*3+3),s=.80+.11*Math.sin(p[1]*1.5+p[0]*.16);c.push(.55*s,.53*s,.49*s);uv.push((p[0]+p[2])/2,p[1]/2)}}add({p:d.skirt,i:si,uv,c},new T.Material({...T.pbr('ground',1,1),vertexColors:true,roughness:.95,side:2}),'Shrine parking / retaining edges and preserved soil islands')}
  parkingSigns(T,group,net,ground,merged.parkingHit,ecology);
  for(const q of staged){q.og.setIndex(q.next);if(!q.next.count)q.m.visible=false;roll.push(()=>{q.og.setIndex(q.old);q.m.visible=q.visible})}
  scene.add(group);ground.at=(x,z)=>merged.parkingHit(x,z)?.y??priorGround(x,z);
  return {net:merged.net,state:{active:true,...nativeRoad,id:ID,source2016:true,sourceLot:'389224705v1',sourceAisle:'389224706v1',contactFaces:merged.triangles,originalContactFaces:72376,originalSoilOwners:soil.owners,...soil.metadata,areaM2:PIN.area,treeAndPoleIslands:d.islands.length,physicalReturn:true,footTrackVisualOnly:true}};
 }catch(e){for(const f of roll.reverse())f();ground.at=priorGround;group?.removeFromParent?.();for(const g of owned)g.dispose?.();console.warn('Shrine parking omitted; intact old course',e.message);return inactive(e.message)}
}

