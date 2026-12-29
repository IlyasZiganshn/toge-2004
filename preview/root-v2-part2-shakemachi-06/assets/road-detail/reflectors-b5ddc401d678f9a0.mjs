// Original small guardrail-attached delineator visual geometry. Period basis:
// MLIT / former Ministry of Construction notice 1984-04-16 §§2.2–2.4,3.1.2.
// No roads, posts, contact triangles, ecological masks, sunlight, exposure or
// lamp output change. Two directional faces: white on driver's left, amber
// on opposite approach. Not a surveyed installation or certified photometry.
import {REFLECTOR_LAYOUT as PLAN} from './reflector-layout-817b632ff7f957b5.mjs';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const sm=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;
const logmix=(a,b,t)=>Math.exp(lerp(Math.log(a),Math.log(b),t));
export const LENS_DIAMETER_M=.08;
export const REFERENCE_AREA_M2=Math.PI*.035*.035;
// Factual 70mm effective aperture minimum intensities in cd per 10.76lx.
// Interpolation and conservative falloff outside measured angles are original
// illustrative material modeling, not a claim about the actual 2004 product.
export const MLIT_1984=Object.freeze({white:[[35,28,21],[17,14,10],[.55,.44,.33]],amber:[[22,18,13],[11,9,6],[.34,.28,.20]]});
export function tableReturnCdPer1076lx(kind,obsDeg,incDeg){
 if(!Number.isFinite(obsDeg+incDeg)||obsDeg<0||incDeg<0||obsDeg>=3.6||incDeg>=43)return 0;
 const t=MLIT_1984[kind];if(!t)throw Error('Unknown period lens');
 const entry=r=>incDeg<=10?lerp(r[0],r[1],incDeg/10):incDeg<=20?lerp(r[1],r[2],(incDeg-10)/10):r[2]*(1-sm(20,43,incDeg));
 const q=t.map(entry);if(q[0]<=0)return 0;
 if(obsDeg<=.2)return q[0];if(obsDeg<=.5)return logmix(q[0],q[1],(obsDeg-.2)/.3);if(obsDeg<=1.5)return logmix(q[1],q[2],obsDeg-.5);
 return q[2]*Math.exp(-2.8*(obsDeg-1.5))*(1-sm(2.6,3.6,obsDeg));
}
const vadd=(a,b)=>a.map((x,i)=>x+b[i]),vsub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((q,x,i)=>q+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const r=Math.hypot(...v);if(r<1e-10)throw Error('degenerate reflector geometry');return mul(v,1/r)},dist=(a,b)=>Math.hypot(...vsub(a,b));
const U=[0,1,0],RIM=.044,N=28;
const point=(p,F,R,x,y,z)=>vadd(vadd(vadd(p,mul(F,x)),[0,y,0]),mul(R,z));
const batch=()=>({p:[],n:[],uv:[]});
function tri(g,a,b,c,normal,uv=[[0,0],[1,0],[0,1]]){
 let norm=unit(cross(vsub(b,a),vsub(c,a)));
 if(normal&&dot(norm,normal)<0){[b,c]=[c,b];[uv]=[[uv[0],uv[2],uv[1]]];norm=mul(norm,-1)}
 const n=normal||norm;g.p.push(...a,...b,...c);g.n.push(...n,...n,...n);g.uv.push(...uv.flat());
}
function quad(g,a,b,c,d,n){tri(g,a,b,c,n);tri(g,a,c,d,n)}
function box(g,center,F,R,l,h,w){
 const all=[];for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1])all.push(point(center,F,R,i*l/2,j*h/2,k*w/2));
 const q=(a,b,c,d,n)=>quad(g,all[a],all[b],all[c],all[d],n);
 q(0,1,3,2,mul(F,-1));q(4,6,7,5,F);q(0,4,5,1,mul(U,-1));q(2,3,7,6,U);q(0,2,6,4,mul(R,-1));q(1,5,7,3,R);
}
function disk(g,lens,center,normal){
 // Sealed molded lens effective aperture Ø80mm, separate small metallic rim
 // and backing. True area and 28-gon silhouette; no sprite or distance scale.
 const H=cross(U,normal),ring=(r,depth)=>Array.from({length:N},(_,j)=>{const t=j*2*Math.PI/N;return vadd(vadd(vadd(center,mul(normal,depth)),mul(H,r*Math.cos(t))),mul(U,r*Math.sin(t)))});
 const front=ring(.04,0),rim=ring(.0415,-.0015),outer=ring(RIM,-.004),back=ring(RIM,-.017);
 const bcenter=vadd(center,mul(normal,-.017));
 for(let j=0;j<N;j++){
  const k=(j+1)%N,t=j*2*Math.PI/N,u=k*2*Math.PI/N;
  tri(lens,center,front[j],front[k],normal,[[.5,.5],[.5+.5*Math.cos(t),.5+.5*Math.sin(t)],[.5+.5*Math.cos(u),.5+.5*Math.sin(u)]]);
  quad(g,front[j],rim[j],rim[k],front[k]);quad(g,rim[j],outer[j],outer[k],rim[k]);quad(g,outer[j],back[j],back[k],outer[k]);tri(g,bcenter,back[k],back[j],mul(normal,-1));
 }
}
export function reflectorGeometry(runs=PLAN.runs){
 const housing=batch(),white=batch(),amber=batch(),faces=[];
 for(const run of runs)for(const row of run.posts){
  const {railAnchor:anchor,heading:h,lat}=row,side=Math.sign(lat),F=[Math.sin(h),0,-Math.cos(h)],R=[Math.cos(h),0,Math.sin(h)],base=anchor.lensCenter;
  // A compact rail-crest folded saddle at the original existing post
  // station: 52mm rise to lens centre, not a stand-alone or lengthened pole.
  // Bracket bridges exactly from the verified top edge to the sealed case.
  box(housing,point(anchor.world,F,R,0,-.006,side*.012),F,R,.050,.026,.060);
  box(housing,point(base,F,R,0,-.034,0),F,R,.028,.050,.031);
  for(const travel of [-1,1]){
   const kind=side*travel<0?'white':'amber',n=unit(vadd(mul(F,-travel),mul(R,-side*Math.tan(4*Math.PI/180)))),center=vadd(base,mul(n,.018));
   disk(housing,kind==='white'?white:amber,center,n);faces.push({stationM:row.s,travel,kind,center,normal:n,lensDiameterM:LENS_DIAMETER_M,heightM:row.heightAboveRoadM,existingPostRun:run.name});
  }
 }
 return {housing,white,amber,faces};
}
function matrixWorld(o){const e=o.matrixWorld?.elements;if(!e||e.length!==16||![...e].every(Number.isFinite))throw Error('Native post world matrix unavailable');return e}
function world(o,v){const e=matrixWorld(o);return [e[0]*v[0]+e[4]*v[1]+e[8]*v[2]+e[12],e[1]*v[0]+e[5]*v[1]+e[9]*v[2]+e[13],e[2]*v[0]+e[6]*v[1]+e[10]*v[2]+e[14]]}
function vertex(o,i){const p=o.geometry.attributes.position;if(i<0||i>=p.count)throw Error('Native anchor vertex range');return [p.getX(i),p.getY(i),p.getZ(i)]}
function originalVertex(o,evidence){const [i,...p]=evidence,q=vertex(o,i);if(dist(p,q)>1e-5)throw Error('Native guardrail vertex changed');return world(o,q)}
function locate(model,name,translation,positions,triangles){const hits=[];model.traverse(o=>{if(!o.isMesh||o.material?.name!==name||o.geometry?.attributes?.position?.count!==positions||o.geometry?.index?.count!==triangles*3)return;const matrix=matrixWorld(o);if(dist(translation,[matrix[12],matrix[13],matrix[14]])<.001&&[0,5,10].every(k=>Math.abs(matrix[k]-1)<1e-7)&&[1,2,3,4,6,7,8,9,11].every(k=>Math.abs(matrix[k])<1e-7))hits.push(o)});if(hits.length!==1)throw Error('Native rail/post mesh changed: '+name);return hits[0]}
export function verifyMounts(net,roadEdgeModel,plan=PLAN){
 if(!net?.byId?.inbound||!roadEdgeModel?.isObject3D)throw Error('Native rail layout unavailable');roadEdgeModel.updateMatrixWorld(true);
 const a=net.byId.inbound,checked=[];
 for(const run of plan.runs){
  const post=locate(roadEdgeModel,'post',run.translation,run.positions,run.triangles),rail=locate(roadEdgeModel,'galvanized',run.railTranslation,run.railPositions,run.railTriangles),ix=rail.geometry.index.array;
  const edges=new Set();for(let j=0;j<ix.length;j+=3)for(let k=0;k<3;k++){const A=ix[j+k],B=ix[j+(k+1)%3];edges.add(Math.min(A,B)+':'+Math.max(A,B));}
  for(const row of run.posts){
   if(!row.eligible||!row.railAnchor)throw Error('Unverified authored post');for(const e of row.vertexEvidence)originalVertex(post,e);
   const {edge,t,sourceVertices,world:anchor}=row.railAnchor;if(!edges.has(Math.min(...edge)+':'+Math.max(...edge))||!(t>=0&&t<=1)||sourceVertices[0][0]!==edge[0]||sourceVertices[1][0]!==edge[1])throw Error('Rail crest no longer an original edge');
   const x=originalVertex(rail,sourceVertices[0]),y=originalVertex(rail,sourceVertices[1]),seen=x.map((v,i)=>lerp(v,y[i],t));if(dist(seen,anchor)>.001)throw Error('Native rail anchor moved');
   const f=a.frame(row.s),lat=(row.bodyCenter[0]-f.p[0])*Math.cos(f.h)+(row.bodyCenter[2]-f.p[2])*Math.sin(f.h),yroad=net.sample(a,row.s,Math.sign(lat)*a.half)[1];
   if(Math.abs(lat-row.lat)>.012||Math.abs(Math.atan2(Math.sin(f.h-row.heading),Math.cos(f.h-row.heading)))>.005||Math.abs(yroad-row.roadY)>.012||Math.abs(row.railAnchor.lensCenter[1]-yroad-row.heightAboveRoadM)>.012||row.heightAboveRoadM<.5||row.heightAboveRoadM>1)throw Error('Native road/post source relation changed');
   checked.push(row.s);
  }
 }
 const geometry=reflectorGeometry(plan.runs);let vertexChecks=0;for(const b of [geometry.housing,geometry.white,geometry.amber])for(let i=0;i<b.p.length;i+=9){for(let j=0;j<9;j+=3){if(net.hit(b.p[i+j],b.p[i+j+2]))throw Error('Reflector would overlap native contact');vertexChecks++}if(net.hit((b.p[i]+b.p[i+3]+b.p[i+6])/3,(b.p[i+2]+b.p[i+5]+b.p[i+8])/3))throw Error('Reflector face would overlap native contact');vertexChecks++}
 if(checked.length!==12||geometry.faces.length!==24)throw Error('Expected original curve posts');return {geometry,postStations:checked,nativeContactProbes:vertexChecks};
}
// Native retro-paint helper owns actual halogen positions, active state and
// exact spotlight shader loop / existing car directional-shadow marker. Only
// our NEW passive lens material's bead term is replaced. Existing road paint,
// headlights, lamp maps/camera/mirror/shadows remain byte-identical.
const STOCK_RETURN=`float returnAngle=clamp(dot(directLight.direction,geometryViewDir),0.,1.);
  // Finite return cone from embedded bead scatter; finite energy, softened
  // grazing response. A distant painted line remains coloured, never emissive.
  float scatter=pow(returnAngle,680.)*.65+pow(returnAngle,94.)*.35;
  float incidence=max(0.,dot(geometryNormal,directLight.direction));
  reflectedLight.directDiffuse+=hrPaintReturn*bodyMatch*scatter*sqrt(incidence)*directLight.color*diffuseColor.rgb*.31;`;
const GLSL=`
varying vec2 vDl1984Uv;
float dl84Entry(vec3 q,float a){return a<=10.?mix(q.x,q.y,a/10.):a<=20.?mix(q.y,q.z,(a-10.)/10.):q.z*(1.-smoothstep(20.,43.,a));}
float dl84Measured(float obs,float inc,vec3 dlLow,vec3 dlMid,vec3 dlFar){
 if(obs>=3.6||inc>=43.)return 0.;
 float x=dl84Entry(dlLow,inc),y=dl84Entry(dlMid,inc),z=dl84Entry(dlFar,inc);
 if(x<=0.)return 0.;if(obs<=.2)return x;
 if(obs<=.5)return exp(mix(log(x),log(y),(obs-.2)/.3));
 if(obs<=1.5)return exp(mix(log(y),log(z),obs-.5));
 return z*exp(-2.8*(obs-1.5))*(1.-smoothstep(2.6,3.6,obs));
}
`;
function lensBase(T,kind){return new T.Material({color:kind==='white'?0xd4d4cb:0xb86e10,roughness:.39,metalness:0,emissive:0x000000,emissiveIntensity:0,side:0})}
export function reflectorMaterial(T,kind,returnEnabled=true){
 if(kind!=='white'&&kind!=='amber')throw Error('Unknown lens');const m=lensBase(T,kind);m.name='Haruna 1984-informed passive '+kind+' delineator';
 if(!T.regionalRetroPaint)throw Error('Native halogen retroreflection adapter unavailable');T.regionalRetroPaint(m);const before=m.onBeforeCompile,cache=m.customProgramCacheKey(),tab=MLIT_1984[kind],v=q=>'vec3('+q.map(x=>Number(x).toFixed(4)).join(',')+')',tint=kind==='white'?'vec3(1.)':'vec3(2.75,.585,.012)';
 m.onBeforeCompile=function(sh,r){before.call(this,sh,r);const once=(stage,old,add)=>{if(sh[stage].split(old).length!==2)throw Error('Pinned native reflector shader marker changed');sh[stage]=sh[stage].replace(old,add)};
  once('vertexShader','#include <common>','#include <common>\nvarying vec2 vDl1984Uv;');once('vertexShader','#include <begin_vertex>','#include <begin_vertex>\nvDl1984Uv=uv;');once('fragmentShader','#include <common>','#include <common>\n'+GLSL);
  once('fragmentShader','#include <color_fragment>',`#include <color_fragment>
   // Subtle 1.6mm molded prismatic cell pattern fading below one pixel.
   vec2 dlCell=vDl1984Uv*50.;float dlDetail=1.-smoothstep(.25,1.0,max(fwidth(dlCell.x),fwidth(dlCell.y)));
   vec2 dlPattern=abs(fract(dlCell)-.5);float dlFacet=smoothstep(.28,.48,max(dlPattern.x,dlPattern.y));
   diffuseColor.rgb*=1.+dlDetail*(.028-.065*dlFacet);`);
  once('fragmentShader',STOCK_RETURN,`float dlObs=degrees(acos(clamp(dot(directLight.direction,geometryViewDir),-1.,1.)));
   float dlNdotL=max(0.,dot(geometryNormal,directLight.direction));
   float dlNdotV=max(0.,dot(geometryNormal,geometryViewDir));
   float dlInc=degrees(acos(clamp(dlNdotL,0.,1.)));
   float dlCd=dl84Measured(dlObs,dlInc,${v(tab[0])},${v(tab[1])},${v(tab[2])});
   // cd per 10.76lux / 70mm reference area / projected exit aperture.
   // Actual native spotlight color is already attenuated and occluded;
   // multiply by incident cosine and conservative visibility at grazing.
   // No body emission or illumination contribution to other surfaces.
   reflectedLight.directDiffuse+=${returnEnabled?'1.':'0.'}*hrPaintReturn*bodyMatch*(dlCd/(10.76*0.003848451))*dlNdotL*directLight.color*${tint}*smoothstep(0.,.12,dlNdotV)/max(.4,dlNdotV);`);
 };
 // The old marker/flag are intentionally untouched so the exact installed
 // regional directional car shadow callback remains valid.
 m.customProgramCacheKey=()=>cache+'|mlit-1984-passive-delineator-'+kind+'-'+(returnEnabled?'on':'control');m.needsUpdate=true;return m;
}
function geometry(T,b){const g=new T.Geometry();g.setAttribute('position',new T.Attr(b.p,3));g.setAttribute('normal',new T.Attr(b.n,3));g.setAttribute('uv',new T.Attr(b.uv,2));g.computeBoundingSphere();return g}
export function attachReflectorGeometry(T,scene,data,returnEnabled=true){const group=new T.Group();group.name='Haruna / modeled 1984-style guardrail-attached passive delineators';const mats=[new T.Material({color:0x818585,roughness:.63,metalness:.57,side:2}),reflectorMaterial(T,'white',returnEnabled),reflectorMaterial(T,'amber',returnEnabled)],batches=[data.housing,data.white,data.amber];
 for(let i=0;i<3;i++){const m=new T.Mesh(geometry(T,batches[i]),mats[i]);m.name=['Existing rail crest / compact galvanized saddle and sealed bezel','Directional white left reflector aperture','Directional amber right reflector aperture'][i];m.castShadow=false;m.receiveShadow=true;group.add(m)}scene.add(group);return {group,materials:mats,triangles:batches.reduce((s,b)=>s+b.p.length/9,0)}}
export function installReflectors(T,scene,net,roadEdgeModel){
 if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('qa')==='1'&&new URLSearchParams(location.search).get('reflectors')==='off')return {enabled:false,reason:'QA original rail'};
 try{const proof=verifyMounts(net,roadEdgeModel),attached=attachReflectorGeometry(T,scene,proof.geometry);return {enabled:true,existingPostStations:proof.postStations.length,stationsM:proof.postStations,whiteFaces:12,amberFaces:12,diameterM:LENS_DIAMETER_M,heightRangeM:[Math.min(...proof.geometry.faces.map(v=>v.heightM)),Math.max(...proof.geometry.faces.map(v=>v.heightM))],nativeContactProbes:proof.nativeContactProbes,newPoles:0,materialTriangles:attached.triangles,source:'1984 MLIT standard-informed guardrail-attached round passive lens; not historical individual installation survey'};
 }catch(e){console.warn('Retaining original guardrail without delineators:',e.message);return {enabled:false,reason:e.message}}
}
