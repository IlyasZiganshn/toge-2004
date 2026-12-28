// Original asset cluster. Only the existing game's adapter is used (not another copy of Three).
import {MeshDraft,geometry,SURFACES} from './boathouse-geometry.mjs';
export const SITE={arm:'r28north',stationM:252,setbackM:10,flat:[-5.02,5.98,-2.62,2.64],outer:[-5.78,6.74,-3.42,3.44]};
export const OBJECTS=Object.freeze([
 {key:'kiosk',x:-1.70,z:-.20,yaw:0},
 {key:'boat',x:3.65,z:.91,yaw:.115},
 {key:'oarRack',x:3.61,z:-1.22,yaw:-.12}
]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function sitePose(net){
 const arm=net.byId[SITE.arm];if(!arm||arm.length<SITE.stationM+10)throw Error('Lake lot station not present on R28');
 const s=SITE.stationM,c=net.sample(arm,s,0),p=net.sample(arm,s,SITE.setbackM);
 const yaw=Math.atan2(c[0]-p[0],c[2]-p[2]),cs=Math.cos(yaw),sn=Math.sin(yaw);
 const world=(x,z)=>[p[0]+cs*x+sn*z,p[2]-sn*x+cs*z];
 const local=(x,z)=>[(x-p[0])*cs-(z-p[2])*sn,(x-p[0])*sn+(z-p[2])*cs];
 const blocked=(x,z,r=0)=>{const [u,v]=local(x,z),[a,b,c,d]=SITE.outer; // +1.45 m free from branches around the group.
  return Math.hypot(u-clamp(u,a,b),v-clamp(v,c,d))<=r+1.45;};
 return {x:p[0],z:p[2],yaw,world,local,blocked};
}
// Survey anchors stop at the public road: these 3 fictional assets do not assert
// the existence/position/name/appearance of a specific real concession.
export function planLakeLot(net,ground,lake){
 const p=sitePose(net),at=(x,z)=>ground.at(...p.world(x,z)),[a,b,c,d]=SITE.flat,[A,B,C,D]=SITE.outer;
 let high=-Infinity,low=Infinity,minDry=Infinity;
 for(let i=0;i<=44;i++)for(let j=0;j<=24;j++){
  const xx=a+(b-a)*i/44,zz=c+(d-c)*j/24,h=at(xx,zz);high=Math.max(high,h);low=Math.min(low,h);
  const q=p.world(A+(B-A)*i/44,C+(D-C)*j/24);if(net.hit(...q))throw Error('Lake lot would occupy pavement');
  minDry=Math.min(minDry,lake.signed(...q));}
 if(!Number.isFinite(high)||high-low>1.60||minDry<5)throw Error('No stable, dry boat-concession terrace');
 const y=high+.045,base=new MeshDraft(),colour=0xb3a482,perim=[],out=[];
 const sides=[[a,c,b,c,A,C,B,C,22],[b,c,b,d,B,C,B,D,12],[b,d,a,d,B,D,A,D,22],[a,d,a,c,A,D,A,C,12]];
 for(const [x1,z1,x2,z2,X1,Z1,X2,Z2,n] of sides)for(let i=0;i<n;i++){const t=i/n,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t,X=X1+(X2-X1)*t,Z=Z1+(Z2-Z1)*t;
  perim.push([x,0,z]);out.push([X,at(X,Z)-y-.04,Z]);}
 for(let i=0;i<perim.length;i++){const j=(i+1)%perim.length;
  // A graded 0.8 m perimeter falls into the tested ground; no sky gap below the apron.
  base.tri('mineral',[0,0,0],perim[j],perim[i],colour);
  base.quad('mineral',perim[i],perim[j],out[j],out[i],0xa69a80);}
 return {...p,y,minDry,relief:high-low,perim,out,apron:base.groups};
}
function renderMesh(T,groups,mats){
 const group=new T.Group();for(const [key,{positions,colour}] of Object.entries(groups)){
  const g=new T.Geometry(),rgb=[],known=new Map();
  for(const hex of colour){if(!known.has(hex)){const c=new T.Color(hex);known.set(hex,[c.r,c.g,c.b]);}const c=known.get(hex);rgb.push(...c,...c,...c);}
  g.setAttribute('position',new T.Attr(positions,3));g.setAttribute('color',new T.Attr(rgb,3));g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mats[key]);mesh.name='2004 rental concession / '+key;mesh.receiveShadow=true;group.add(mesh);}
 return group;
}
export function installLakeLot(T,scene,net,ground,lake){
 const p=planLakeLot(net,ground,lake),root=new T.Group(),mats=Object.fromEntries(Object.entries(SURFACES).map(([key,v])=>[key,new T.Material({color:0xffffff,vertexColors:true,roughness:v.roughness,metalness:v.metalness,side:2})]));
 root.name='Haruna lakeshore | fictional 2004 boat concession';root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw;
 const apron=renderMesh(T,p.apron,mats);apron.name='Dry packed maintenance terrace';root.add(apron);
 const lods=OBJECTS.map(o=>{const pivot=new T.Group();pivot.position.set(o.x,0,o.z);pivot.rotation.y=o.yaw;pivot.name=o.key;root.add(pivot);
  const levels=[0,1,2].map(l=>{const m=renderMesh(T,geometry(o.key,l),mats);m.name=o.key+' / LOD '+l;m.visible=l===2;pivot.add(m);return m;});
  return {levels,pos:p.world(o.x,o.z),level:2};});
 scene.add(root);
 function update(x,z){for(const o of lods){const d=Math.hypot(x-o.pos[0],z-o.pos[1]);
  // Modest hysteresis prevents flutter while stopped at the crossover.
  const l=d<(o.level===0?56:50)?0:d<(o.level===1?130:120)?1:2;
  if(l!==o.level){for(let i=0;i<3;i++)o.levels[i].visible=l===i;o.level=l;}}}
 return {blocked:p.blocked,update,summary:{road:SITE.arm,stationM:SITE.stationM,x:p.x,y:p.y,z:p.z,yaw:p.yaw,dryShoreClearanceM:p.minDry,lotReliefM:p.relief,objects:OBJECTS.map(o=>o.key)}};
}
