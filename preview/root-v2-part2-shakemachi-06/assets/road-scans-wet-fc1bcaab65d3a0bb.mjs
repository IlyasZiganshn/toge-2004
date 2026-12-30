// TŌGE / World 06 – metric scanned pavement, regional render layer only.
// Provenance: published credits/haruna-road-palette.json and haruna-road-history.json.
// X,Z and arm stations are metres. Nothing in this module affects wear or tyre friction in physics.
const OFFSETS={inbound:71,lake:487,shrine:919,r28east:1259,r28north:1607,'shore-circuit':1921};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export function roadStations(net){
 const n=net.positions.length/3,out=new Float32Array(n*4),which=new Int8Array(n).fill(-1),bins=new Map(),cell=20;
 const key=(i,j)=>(i+8192)*16384+j+8192;
 net.arms.forEach((a,arm)=>{for(let i=1;i<a.p.length;i++){
  const p=a.p[i-1],q=a.p[i],x=p[0],z=p[2],dx=q[0]-x,dz=q[2]-z,L=Math.hypot(dx,dz);
  const line={x,z,dx,dz,iL:1/L,i2:1/(L*L),s:a.d[i-1],arm,half:a.half,offset:OFFSETS[a.id]||0};
  for(let iz=Math.floor((Math.min(z,q[2])-12)/cell);iz<=Math.floor((Math.max(z,q[2])+12)/cell);iz++)
  for(let ix=Math.floor((Math.min(x,q[0])-12)/cell);ix<=Math.floor((Math.max(x,q[0])+12)/cell);ix++){
   const k=key(ix,iz);let b=bins.get(k);if(!b){b=[];bins.set(k,b)}b.push(line)
  }
 }});
 for(let v=0;v<n;v++){
  const x=net.positions[3*v],z=net.positions[3*v+2],ls=bins.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[];
  let best=Infinity,line,at,lat;
  for(const l of ls){const ax=x-l.x,az=z-l.z,t=clamp((ax*l.dx+az*l.dz)*l.i2,0,1);
   const X=ax-t*l.dx,Z=az-t*l.dz,d=X*X+Z*Z;
   if(d<best){best=d;line=l;at=t;lat=(-ax*l.dz+az*l.dx)*l.iL}
  }
  if(!line){out[4*v+2]=3;continue}
  const o=4*v;which[v]=line.arm;out[o]=line.s+at/line.iL+line.offset;out[o+1]=lat;out[o+2]=line.half;
  let away=Infinity;for(const j of net.junctions)away=Math.min(away,Math.hypot(x-j.origin[0],z-j.origin[2]));
  out[o+3]=smooth(8,22,away);
 }
 // Don't interpolate unconnected chart coordinates across a physically welded junction/acute-turn fan.
 for(let q=0;q<net.indices.length;q+=3){
  const a=net.indices[q],b=net.indices[q+1],c=net.indices[q+2],s=[out[4*a],out[4*b],out[4*c]];
  if(which[a]!==which[b]||which[a]!==which[c]||Math.max(...s)-Math.min(...s)>18){
   out[4*a+3]=0;out[4*b+3]=0;out[4*c+3]=0
  }
 }
 return out;
}
const base=()=>document.baseURI||new URL('../',import.meta.url).href;
export async function loadRoadScans(T){
 const atlas=(k,linear)=>{const t=T.ecologyTexture(new URL('./textures/haruna-road-history-'+k+'.webp',base()).href);
  if(linear)t.colorSpace='';return t};
 const palette={bc:atlas('bc',false),pack:atlas('pbr',true),chart:atlas('chart',true)};
 // The native loader attaches its image only after decoding. Enter the region
 // with all three scans ready, not with a black texture that pops in mid-drive.
 if(typeof HTMLImageElement!=='undefined'){
  const t0=performance.now();while(!Object.values(palette).every(t=>t.image?.width>0&&t.image?.height>0)){
   if(performance.now()-t0>45000){for(const t of Object.values(palette))t.dispose();throw Error('Не загрузились сканы дорожного покрытия')}
   await new Promise(r=>setTimeout(r,32));
  }
 }
 return palette;
}
const header=`
varying vec2 roadXZ;
varying vec4 roadChart;
uniform sampler2D shRoadBC,shRoadPacked,shRoadChart;
uniform float shRoadWet;
struct RoadSample{vec3 bc;vec3 slope;float rough;float ao;};
vec2 atlasUV(vec2 grid,int slot,float cell){
 return vec2(float(slot%2),1.-float(slot/2))*.5+(vec2(16.)+fract(grid)*(cell-32.))/(2.*cell);
}
vec2 boundGrad(vec2 delta){return delta*min(1.,.0075/max(1.e-8,length(delta)));}
RoadSample readRoad(int slot,vec2 p,vec2 dx,vec2 dy){
 float span=slot==0?2.10:slot==1?4.60:1.85;
 // Orthonormal rotations preserve the measured physical size and separate scan directions.
 vec2 cs=slot==0?vec2(.8,.6):slot==1?vec2(.38461538,-.92307692):vec2(.96,.28);
 mat2 rot=mat2(cs.x,cs.y,-cs.y,cs.x);
 vec2 g=(rot*p)/span,X=(rot*dx)/span,Y=(rot*dy)/span;
 float fade=smoothstep(.14,.39,max(length(X),length(Y)));
 RoadSample r;
 r.bc=slot==0?vec3(.05870921,.06223526,.06172095):slot==1?vec3(.15547222,.15913499,.14500345):vec3(.11892787,.11997979,.10890629);
 r.slope=vec3(0.,0.,1.);r.rough=slot==0?.66019086:slot==1?.63052128:.68913244;r.ao=slot==0?.89118139:slot==1?.62253749:.87753587;
 if(fade<.999){
  const float B=896.,N=576.;vec3 rgb=textureGrad(shRoadBC,atlasUV(g,slot,B),boundGrad(X*((B-32.)/(2.*B))),boundGrad(Y*((B-32.)/(2.*B)))).rgb;
  vec4 pk=textureGrad(shRoadPacked,atlasUV(g,slot,N),boundGrad(X*((N-32.)/(2.*N))),boundGrad(Y*((N-32.)/(2.*N))));
  vec2 xy=transpose(rot)*(pk.rg*2.-1.);
  r.slope=normalize(mix(vec3(xy,sqrt(max(.00001,1.-dot(xy,xy)))),r.slope,fade));
  r.rough=mix(pk.b,r.rough,fade);r.ao=mix(pk.a,r.ao,fade);r.bc=mix(rgb,r.bc,fade);
 }
 return r;
}
RoadSample mixRoad(RoadSample a,RoadSample b,float f){
 RoadSample r;r.bc=mix(a.bc,b.bc,f);r.slope=normalize(mix(a.slope,b.slope,f));r.rough=mix(a.rough,b.rough,f);r.ao=mix(a.ao,b.ao,f);return r;
}
// Integer hash: the same fixed maintenance footprint on WebGL drivers.
float laneHash(float a){
 uint h=uint(a)+0x9e3779b9u;h=(h^(h>>16u))*0x85ebca6bu;h=(h^(h>>13u))*0xc2b2ae35u;h^=h>>16u;
 return float(h&0x00ffffffu)*(1./16777216.);
}
mat3 roadFrame(vec3 eye,vec3 N,vec2 uv){
 vec3 q0=dFdx(eye),q1=dFdy(eye),A=cross(q1,N),B=cross(N,q0);vec2 u=dFdx(uv),v=dFdy(uv);
 vec3 T=A*u.x+B*v.x,C=A*u.y+B*v.y;float s=inversesqrt(max(1.e-20,max(dot(T,T),dot(C,C))));
 return mat3(T*s,C*s,N);
}
`;
const sample=`
// Sub-centimetre grain is low-passed with derivatives, not sharpened at distance.
// Smooth sub-metre phase drift across tens of metres decorrelates the independent metric scans without UV seams.
vec2 shXY=roadXZ+.17*vec2(sin(dot(roadXZ,vec2(.051,.079))),sin(dot(roadXZ,vec2(-.069,.042))));
vec2 shDX=dFdx(shXY),shDY=dFdy(shXY);
float st=roadChart.x,lat=roadChart.y,halfW=roadChart.z,section=roadChart.w;
vec2 hUV=vec2(clamp((lat+9.)/18.,.01,.99),-st/2048.);
vec4 hist=texture2D(shRoadChart,hUV);
float age=mix(.48,clamp(hist.r+.09*smoothstep(1.8,3.1,abs(lat)),0.,1.),section);
float cracks=smoothstep(.16,.57,hist.g)*section;
float wheel=section*(1.-smoothstep(.10,.32,abs(abs(abs(lat)-halfW*.5)-.70)));
float tile=floor(st/53.);
float H=laneHash(tile),side=laneHash(tile+13.)<.5?-1.:1.;
float lengthM=mix(3.2,11.5,laneHash(tile+5.)),center=mix(9.,43.,laneHash(tile+3.));
float padW=mix(.60,1.25,laneHash(tile+7.));
float margin=clamp((hist.a-.8)*.16,-.025,.025);
vec2 d=vec2(abs(mod(st,53.)-center)-.5*lengthM,abs(lat-side*(halfW-.34-.5*padW))-.5*padW);
float sdf=min(max(d.x,d.y),0.)+length(max(d,0.))+margin;
float aa=clamp(fwidth(sdf),.016,.24);
float repair=(1.-smoothstep(-aa,aa,sdf))*step(.54,H)*section;
float joint=(1.-smoothstep(.014,.034+aa,abs(sdf)))*step(.54,H)*section;
float tunedAge=age*(1.-repair),fractured=cracks*(1.-repair);
RoadSample surface=readRoad(0,shXY,shDX,shDY);
if(tunedAge>.001)surface=mixRoad(surface,readRoad(1,shXY,shDX,shDY),tunedAge);
if(fractured>.001)surface=mixRoad(surface,readRoad(2,shXY,shDX,shDY),fractured);
diffuseColor.rgb=surface.bc*(1.-.19*joint)*(1.-.032*wheel);
// Same physical wetness as the connected Mikage road. AO is a bounded
// micro-cavity proxy, not measured standing water. Keep dry scans exact.
float shRetention=smoothstep(.20,.75,1.-surface.ao+.32*(.55-surface.rough));
float shMacroA=sin(roadXZ.x*.17+roadXZ.y*.09)*.5+.5;
float shMacroB=sin(roadXZ.y*.037-roadXZ.x*.11)*.5+.5;
float shFilm=clamp(shRoadWet*(.63+.24*shMacroA+.13*shMacroB),0.,1.);
float shRetained=clamp(shFilm+shRetention*shFilm*(1.-shFilm)*2.1,0.,1.);
diffuseColor.rgb*=1.-shRetained*(.38+.26*(1.-surface.ao));
// Material layers operate inside the asphalt strip only. Gravel/marking meshes remain independent.
`;
export function scannedRoadMaterial(T,palette){
 const mat=new T.Material({roughness:1.,metalness:0});mat.name='Shakemachi 06 / metric scanned asphalt and edge repairs';
 mat.customProgramCacheKey=()=> 'shaka06-metric-asphalt-v1-unified-wet';
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{shRoadBC:{value:palette.bc},shRoadPacked:{value:palette.pack},shRoadChart:{value:palette.chart},shRoadWet:T.regionalRoadWet??{value:0}});
  sh.vertexShader='attribute vec4 roadStation;varying vec4 roadChart;varying vec2 roadXZ;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroadXZ=position.xz;roadChart=roadStation;');
  sh.fragmentShader=header+sh.fragmentShader
   .replace('#include <map_fragment>',sample)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(mix(clamp(surface.rough-.045*wheel-.022*repair,.32,.95),mix(.18+.35*surface.rough,.085,shRetention),shRetained),.073,.95);')
   .replace('#include <normal_fragment_maps>','if(shRetained>0.)surface.slope=normalize(vec3(surface.slope.xy*mix(1.,.48-.30*shRetention,shRetained),surface.slope.z));normal=normalize(roadFrame(-vViewPosition,normal,shXY)*surface.slope);')
   .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mix(1.,surface.ao,.65);');
 };
 return mat;
}
