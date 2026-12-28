// Original, metre-scale 2004-period-compatible rental-lot props. +Y up, customer side +Z.
// Pure mesh generation: the runtime and the offline proof view consume these same triangles.
export const SURFACES = {
  timber:{colour:0x966b46,roughness:.83,metalness:0},
  painted:{colour:0xd4d0aa,roughness:.71,metalness:.05},
  zinc:{colour:0x888a84,roughness:.56,metalness:.63},
  mineral:{colour:0x9b9888,roughness:.96,metalness:0},
  hull:{colour:0x557f75,roughness:.48,metalness:.04},
  glazing:{colour:0x57716e,roughness:.27,metalness:.13}
};
const plus=(p,q)=>p.map((v,i)=>v+q[i]),sub=(p,q)=>p.map((v,i)=>v-q[i]),mul=(p,f)=>p.map(x=>x*f), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=p=>mul(p,1/Math.hypot(...p));
export class MeshDraft {
 constructor(){this.groups={};}
 tri(m,a,b,c,col){const g=this.groups[m]??={positions:[],colour:[]};g.positions.push(...a,...b,...c);g.colour.push(col??SURFACES[m].colour);}
 quad(m,a,b,c,d,col){this.tri(m,a,b,c,col);this.tri(m,c,d,a,col);}
 // Eight corners, counterclockwise seen from outside; one packed batch per surface.
 hexa(m,pt,col){for(const [a,b,c,d] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]])this.quad(m,pt[a],pt[b],pt[c],pt[d],col);}
 block(m,x,y,z,w,h,d,col){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z-d/2,f=z+d/2;
  this.hexa(m,[[l,b,n],[r,b,n],[r,t,n],[l,t,n],[l,b,f],[r,b,f],[r,t,f],[l,t,f]],col);}
 // A square beam with width in its horizontal transverse plane and depth perpendicular to it.
 beam(m,a,b,w,d,col){const dir=norm(sub(b,a)),u=norm(Math.abs(dir[1])>.995?[1,0,0]:cross([0,1,0],dir)),v=norm(cross(dir,u));
  const corners=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>plus(p,plus(mul(u,i*w/2),mul(v,j*d/2))));this.hexa(m,[...corners(a),...corners(b)],col);}
 tube(m,a,b,r,n,col){const dir=norm(sub(b,a)),u=norm(Math.abs(dir[1])>.995?[1,0,0]:cross([0,1,0],dir)),v=norm(cross(dir,u));
  const ring=p=>Array.from({length:n},(_,i)=>plus(p,plus(mul(u,r*Math.cos(i*2*Math.PI/n)),mul(v,r*Math.sin(i*2*Math.PI/n)))));
  const start=ring(a),end=ring(b);for(let j=0;j<n;j++){const k=(j+1)%n;this.quad(m,start[j],start[k],end[k],end[j],col);this.tri(m,a,start[k],start[j],col);this.tri(m,b,end[j],end[k],col);}}
}
const cream=0xe5ddbd,navy=0x304d55,red=0x9f5a47,trim=0x687269,larch=0xaa8057,dark=0x4e4236,teal=0x4c817a,shutter=0x89978a;
// Hand-drawn glyph strokes only, not a licensed font, texture, trademark or photograph.
const glyphs=[
 [[.12,.36,.87,.36],[.50,.1,.50,.89],[.5,.89,.37,.78],[.26,.48,.10,.72],[.67,.47,.88,.7],[.72,.09,.79,.21],[.87,.08,.94,.19]], // ボ
 [[.08,.47,.91,.47]], // ー
 [[.31,.09,.31,.92],[.32,.37,.77,.59]], // ト
 [[.10,.23,.76,.10],[.17,.28,.22,.41],[.39,.25,.43,.38],[.72,.22,.62,.39],[.10,.44,.84,.44],[.10,.44,.09,.58],[.84,.44,.78,.56],[.25,.59,.68,.59],[.68,.59,.53,.74],[.53,.74,.24,.9],[.32,.64,.56,.8],[.56,.8,.84,.90]], // 受
 [[.34,.09,.21,.34],[.21,.34,.08,.49],[.22,.31,.22,.92],[.37,.36,.89,.36],[.72,.09,.72,.88],[.72,.88,.56,.86],[.42,.49,.53,.65]] // 付
];
function label(g,x,y,z,s){
 glyphs.forEach((glyph,i)=>{let shift=i<3?0:.10;for(const [u,v,U,V] of glyph){const ax=x+i*s+u*s+shift,ay=y-v*s,bx=x+i*s+U*s+shift,by=y-V*s;
 const dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy),ox=-dy/l*s*.043,oy=dx/l*s*.043;
 g.quad('painted',[ax+ox,ay+oy,z],[ax-ox,ay-oy,z],[bx-ox,by-oy,z],[bx+ox,by+oy,z],cream);}});}
function kiosk(g,level){
 const B=(...a)=>g.block(...a),beam=(...a)=>g.beam(...a),T=(...a)=>g.tube(...a); // finished slab top y=0.18
 B('mineral',0,-.14,.03,5.42,.64,3.42,0xa29a87);
 B('mineral',-.46,.065,1.95,3.58,.20,.78,0xb1a792);
 B('painted',0,1.37,-1.50,5.15,2.38,.15,0xb4ada0);
 for(const x of [-2.49,2.49])B('painted',x,1.38,0,.15,2.4,3.04,0xbeb9a4);
 // Real cut-out: rear recess + service counter, not a window texture on a closed solid box.
 B('painted',-.48,.60,1.48,3.63,.84,.13,0xa4aa92);B('timber',-.48,1.035,1.59,3.82,.105,.45,larch);
 B('painted',1.9,1.36,1.48,1.15,2.37,.15,0x869887);B('painted',-2.42,1.36,1.48,.23,2.37,.15,cream);
 B('painted',-.49,2.385,1.48,3.9,.31,.15,cream);B('timber',-.48,1.30,-.86,4,.11,.82,0x6d5540);
 for(const x of [-2.32,1.34,2.45])B('timber',x,1.37,1.56,.095,2.38,.105,trim);
 // Two folded sheet roof planes, visible gable ends, ridge cap, fascia; no texture dependency.
 const e=1.92,h=2.66,peak=3.44,L=2.86;
 for(const s of [-1,1]){const zs=s*e,a=[-L,h,zs],b=[L,h,zs],c=[L,peak,0],d=[-L,peak,0];g.hexa('painted',[a,b,c,d,...[a,b,c,d].map(p=>plus(p,[0,.077,0]))],0x536860);
   B('painted',0,h,zs,2*L,.116,.085,0x65726a);
   if(level===0)for(let x=-2.65;x<2.8;x+=.37)beam('zinc',[x,peak+.1,0],[x,h+.1,zs],.032,.037,0x748178);}
 for(const x of [-2.565,2.565]){const a=[x,2.52,-1.64],b=[x,2.52,1.64],c=[x,3.25,0];if(x>0)g.tri('painted',a,c,b,cream);else g.tri('painted',a,b,c,cream);}
 B('zinc',0,peak+.104,0,5.83,.07,.16,0x707d74);
 // Road-facing enamel fascia and a separate sloped, faded cloth awning with alternating gores.
 B('painted',-.46,2.56,1.97,3.97,.49,.075,navy);
 if(level<2)label(g,-1.46,2.753,2.009,.35);
 const count=level===2?1:9,aw=4.18;for(let i=0;i<count;i++){
   let x=-.46-aw/2+(i+.5)*aw/count;let mat=i%2===0?red:0xd5c8a1,w=aw/count;
   g.quad('painted',[x-w/2,2.29,1.56],[x+w/2,2.29,1.56],[x+w/2,2.01,2.44],[x-w/2,2.01,2.44],mat);
   g.quad('painted',[x-w/2,1.885,2.44],[x+w/2,1.885,2.44],[x+w/2,2.01,2.44],[x-w/2,2.01,2.44],mat);}
 for(const x of [-2.45,1.5])beam('zinc',[x,1.72,1.56],[x,2.015,2.43],.042,.042,trim);
 if(level===2)return;
 // Sliders stored to left of service aperture; exposed bar beyond; small side window and rear storeroom door.
 for(let i=0;i<2;i++){const x=-2.30+i*.74,z=1.51+i*.055;B('glazing',x+.35,1.665,z,.68,1.18,.035,0x637b75);
  for(const xx of [x,x+.70])B('zinc',xx,1.65,z+.025,.037,1.21,.042,trim);
  for(const yy of [1.08,1.61,2.25])B('zinc',x+.35,yy,z+.025,.72,.04,.042,trim);}
 B('glazing',2.574,1.73,-.27,.028,.83,1.55,0x6d827b);
 for(const zz of [-1.05,-.28,.51])B('zinc',2.596,1.73,zz,.05,.94,.055);
 for(const yy of [1.27,2.19])B('zinc',2.596,yy,-.27,.05,.052,1.63);
 B('painted',1.91,1.33,1.58,.87,2.13,.055,0xa6afa0);B('glazing',1.91,1.68,1.615,.65,.83,.027,0x6e8279);
 B('zinc',2.19,1.18,1.65,.095,.035,.058);
 if(level===0){
  for(let i=0;i<17;i++){const x=-2.2+.209*i;B('painted',x,.60,1.561,.024,.78,.018,i%3===0?0x959f8d:0xadb29b);}
  for(const x of [-2.58,2.58])for(let i=0;i<11;i++)B('painted',x,1.35,-1.38+i*.275,.026,2.25,.024,0xa8a998);
  for(let i=0;i<8;i++)B('painted',1.91,.57+i*.047,1.614,.52,.022,.021,shutter);
  for(let i=0;i<3;i++)B('timber',.75,1.50+i*.27,-1.30,.86,.04,.22,0x9c865e);
  B('timber',-.35,1.85,-1.38,1.19,.55,.12,0x8e7558);
  for(let i=0;i<5;i++){B('zinc',-.79+i*.22,1.91,-1.29,.026,.105,.045);B('painted',-.79+i*.22,1.83,-1.29,.066,.095,.023,0xc5bb83);}
  T('zinc',[-2.63,.13,-1.62],[-2.63,2.65,-1.62],.047,8,0x7d8880);T('zinc',[-2.63,2.64,-1.62],[-2.63,2.64,-1.91],.051,8,0x7d8880);
  for(const y of [.45,1.61,2.44])B('zinc',-2.615,y,-1.63,.14,.04,.13,0x515e59);
 }
}
// Original loft sections: lengthwise station, half beam at sheer, keel rise, sheer elevation.
const stations=[[-1.93,.028,.88,1.17],[-1.76,.26,.75,1.12],[-1.44,.48,.66,1.055],[-1.03,.625,.606,1.025],[-.53,.70,.565,1.015],[0,.715,.55,1.015],[.48,.695,.562,1.02],[.96,.63,.584,1.03],[1.37,.55,.61,1.042],[1.72,.47,.657,1.06],[1.88,.445,.689,1.069]];
function boat(g,l){
 const B=(...a)=>g.block(...a),beam=(...a)=>g.beam(...a);
 // Two timber sawhorses support the keel; braces meet beneath bilges.
 for(const x of [-.89,.93]){B('timber',x,.425,0,.18,.17,1.38,dark);
  for(const s of [-1,1]){
   beam('timber',[x,.012,s*.71],[x,.44,s*.48],.13,.11,larch);
   beam('timber',[x,.45,s*.10],[x,.68,s*.47],.13,.11,larch);}
  B('timber',x,.552,0,.18,.117,.21,0x706351);}
 const st=l===0?stations:l===1?stations.filter((_,i)=>i%2===0||i===9):stations.filter((_,i)=>[0,2,5,8,10].includes(i));
 const ring=([x,w,k,h])=>[[-1,1],[-.93,.64],[-.72,.29],[-.34,.055],[0,0],[.34,.055],[.72,.29],[.93,.64],[1,1]].map(([q,v])=>[x,k+(h-k)*v,w*q]);
 const outer=st.map(ring);const inner=outer.map((r,j)=>r.map(([x,y,z],i)=>[x*.983, (i===0||i===8)?y+.006:y+.038,z*.945]));
 for(let j=1;j<st.length;j++){
   const a=outer[j-1],b=outer[j],ai=inner[j-1],bi=inner[j];
   for(let i=0;i<a.length-1;i++){g.quad('hull',a[i],b[i],b[i+1],a[i+1],teal);g.quad('painted',ai[i+1],bi[i+1],bi[i],ai[i],0xd3ceb1);}
   for(const i of [0,8]){g.quad('painted',a[i],b[i],bi[i],ai[i],cream);
    const k=i===0?1:7,mix=(p,q,t)=>plus(p,mul(sub(q,p),t)),aside=i===0?-.002:.002;
    const mark=(r,t)=>plus(mix(r[i],r[k],t),[0,0,aside]);g.quad('hull',mark(a,.24),mark(b,.24),mark(b,.55),mark(a,.55),0xd3c59b);
    if(l===0)g.tube('timber',a[i],b[i],.018,6,dark);}
 }
 for(const j of [0,st.length-1]){const r=outer[j],ri=inner[j],mid=[r[4][0],r[0][1],0],midi=[ri[4][0],ri[0][1]+.006,0];for(let i=0;i<8;i++){g.tri('hull',mid,r[i],r[i+1],teal);g.tri('painted',midi,ri[i+1],ri[i],0xc1bea4);}
   g.quad('painted',r[0],r[8],ri[8],ri[0],cream);}
 for(const [x,w] of [[-.82,.97],[.31,1.24],[1.28,.98]]){B('timber',x,.924,0,.258,.045,w,0xae8c63);
  if(l===0)for(const s of [-1,1]){B('timber',x,.873,s*(w/2-.028),.28,.059,.058,0x887254);
   B('zinc',x,.948,s*(w/2-.08),.022,.007,.022,0x99998b);}}
 if(l===0){for(let i=-2;i<=2;i++)B('timber',.08,.743,i*.116,2.24,.035,.094,0x9d805c);
  for(const s of [-1,1]){B('zinc',.05,1.045,s*.70,.16,.03,.045);
   for(const xx of [.015,.084])g.tube('zinc',[xx,1.058,s*.70],[xx,1.101,s*.70],.009,6);}
 }
}
function oarRack(g,l){
 const B=(...a)=>g.block(...a),beam=(...a)=>g.beam(...a);
 for(const x of [-.83,.83]){B('timber',x,.07,0,.20,.14,.98,dark);
  for(const s of [-1,1])beam('timber',[x,.12,s*.36],[x,1.62,s*.044],.085,.075,0x917553);}
 for(const [y,z] of [[1.49,.096],[.48,.32]])B('timber',0,y,z,2.06,.11,.075,0x8a6d4f);
 beam('timber',[-.80,.19,-.36],[.80,1.51,-.12],.06,.045,0x82694e);
 for(let i=0;i<(l===2?3:5);i++){const x=-.61+i*(l===2?.61:.305),sk=i%2===0?-.064:.049;
  const top=[x+sk,1.99,.085],neck=[x,.67,.324],tip=[x-sk*.66,.119,.426],col=i%3===0?0xb99769:0xa3845c;
  if(l===0){g.tube('timber',neck,top,.026,8,col);g.tube('painted',plus(neck,[0,.68,-.126]),plus(neck,[0,.84,-.155]),.03,8,navy);}
  else beam('timber',neck,top,.05,.05,col);
  const pts=[[x-.027,.70,.32],[x-.090,.53,.351],[tip[0]-.082,.16,.423],[tip[0]-.053,tip[1],tip[2]],[tip[0]+.068,tip[1]+.008,tip[2]],[tip[0]+.087,.19,.415],[x+.09,.53,.351],[x+.027,.70,.32]];
  const ridge=[x,.42,.407];for(let j=0;j<pts.length;j++){const k=(j+1)%pts.length;g.tri('timber',pts[j],ridge,pts[k],col);g.tri('timber',plus(pts[k],[0,0,-.018]),plus(ridge,[0,0,-.055]),plus(pts[j],[0,0,-.018]),col);g.quad('timber',pts[k],pts[j],plus(pts[j],[0,0,-.018]),plus(pts[k],[0,0,-.018]),col);}
 }
}
export const MODELS={kiosk,boat,oarRack};
export function geometry(key,lod=0){if(!Object.hasOwn(MODELS,key)||![0,1,2].includes(lod))throw Error('Unknown asset or level');const g=new MeshDraft();MODELS[key](g,lod);return g.groups;}
