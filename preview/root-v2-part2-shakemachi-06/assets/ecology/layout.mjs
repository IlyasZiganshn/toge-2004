// Local metric x=east, z=south. This is a designed summer stand, NOT a land-cover survey.
export const SPECIES=['sugi','pine','maple','fern','sedge'];
const TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function hash(x,z,s){let n=Math.imul(x,0x9e3779b1)^Math.imul(z,0x85ebca77)^s;n=Math.imul(n^(n>>>16),0x21f0aaad);n=Math.imul(n^(n>>>15),0x735a2d97);return ((n^(n>>>15))>>>0)/4294967296}
export function rng(seed){let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
function field(x,z,k,scale){x/=scale;z/=scale;let i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return (1-v)*(hash(i,j,k)*(1-u)+hash(i+1,j,k)*u)+v*(hash(i,j+1,k)*(1-u)+hash(i+1,j+1,k)*u)}
const seg2=(x,z,ax,az,bx,bz)=>{let dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);return (x-ax-t*dx)**2+(z-az-t*dz)**2};
const oldArea=(x,z)=>x>=-600&&x<=350&&z>=-700&&z<=1175;
const newer=a=>a.id==='r28east'||a.id==='r28north';
const is06=a=>a.id==='shore-circuit';
const area05=(x,z)=>x>=-600&&x<=2600&&z>=-3450&&z<=1175;
const rim05=(x,z,r)=>x-r< -600||x+r>2600||z-r< -3450||z+r>1175;
const area04=(x,z)=>x>=-600&&x<=1600&&z>=-2075&&z<=1175;
const rim04=(x,z,r)=>x-r< -600||x+r>1600||z-r< -2075||z+r>1175;
const oldRim=(x,z,r)=>x-r< -600||x+r>350||z-r< -700||z+r>1175;
const tag=(i,j)=>i+','+j;
// The four inherited road vintages have different extents. Index each separately:
// a World06 segment must never change an earlier stand's seeded placement.
// A node stores the bounds of its full segments and their maximum half-width.
// Point-to-box distance minus that width lower-bounds the exact verge distance.
function roadDistanceIndex(lines){
 function build(items){
  if(!items.length)return null;
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity,w=0;
  for(const [a,b,c,d,r] of items){x0=Math.min(x0,a,c);z0=Math.min(z0,b,d);x1=Math.max(x1,a,c);z1=Math.max(z1,b,d);w=Math.max(w,r)}
  const box={x0,z0,x1,z1,w};
  if(items.length<=8){box.lines=items;return box}
  const k=x1-x0>=z1-z0?0:1;items.sort((a,b)=>(a[k]+a[k+2])-(b[k]+b[k+2]));
  const n=items.length>>1;box.a=build(items.slice(0,n));box.b=build(items.slice(n));return box
 }
 const root=build(lines.slice());
 const bound=(b,x,z)=>{const dx=Math.max(0,b.x0-x,x-b.x1),dz=Math.max(0,b.z0-z,z-b.z1);return Math.sqrt(dx*dx+dz*dz)-b.w};
 return (x,z)=>{let nearest=1e9;
  function visit(node){
   if(node.lines){for(const s of node.lines){const d=Math.sqrt(seg2(x,z,s[0],s[1],s[2],s[3]))-s[4];if(d<nearest)nearest=d}return}
   const a=bound(node.a,x,z),b=bound(node.b,x,z);
   if(a<=b){if(a<=nearest+1e-9)visit(node.a);if(b<=nearest+1e-9)visit(node.b)}
   else{if(b<=nearest+1e-9)visit(node.b);if(a<=nearest+1e-9)visit(node.a)}
  }
  if(root)visit(root);return nearest
 }
}
export function makeMask(net,grid,house,exclude=()=>false){
 const bins=new Map(),width=18,segments=[],original=[],prior=[],prior05=[];
 for(const a of net.arms)for(let i=1;i<a.p.length;i++){const seg=[a.p[i-1][0],a.p[i-1][2],a.p[i][0],a.p[i][2],a.half+.85];segments.push(seg);if(!is06(a))prior05.push(seg);if(!is06(a)&&!newer(a)){prior.push(seg);if(a.seam==null||a.d[i]<=a.seam)original.push(seg)}}
 for(const tri of net.triangles){
  const p=[tri.A,tri.B,tri.C],xs=p.map(v=>v[0]),zs=p.map(v=>v[2]);
  for(let i=Math.floor(Math.min(...xs)/width);i<=Math.floor(Math.max(...xs)/width);i++)for(let j=Math.floor(Math.min(...zs)/width);j<=Math.floor(Math.max(...zs)/width);j++){let k=tag(i,j);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(p)}
 }
 const [d03,d04,d05,d06]=[original,prior,prior05,segments].map(roadDistanceIndex);
 const dist=(x,z)=>(oldArea(x,z)?d03:area04(x,z)?d04:area05(x,z)?d05:d06)(x,z);
 const limits=[grid.x0,grid.x0+(grid.cols-1)*grid.step,-grid.n0-(grid.rows-1)*grid.step,-grid.n0];
 function blocked(x,z,r){
  if(x-r<limits[0]||x+r>limits[1]||z-r<limits[2]||z+r>limits[3]||exclude?.(x,z,r))return true;
  if(house){let dx=x-house.x,dz=z-house.z,c=Math.cos(house.yaw),s=Math.sin(house.yaw),hx=dx*c-dz*s,hz=dx*s+dz*c;let u=Math.max(0,Math.abs(hx)-6.1),v=Math.max(0,-5.4-hz,hz-8.2);if(u*u+v*v<=r*r)return true}
  const rr=r+.45;if(net.hit(x,z))return true;
  for(let i=Math.floor((x-rr)/width);i<=Math.floor((x+rr)/width);i++)for(let j=Math.floor((z-rr)/width);j<=Math.floor((z+rr)/width);j++)for(const p of bins.get(tag(i,j))||[])for(let k=0;k<3;k++){let a=p[k],b=p[(k+1)%3];if(seg2(x,z,a[0],a[2],b[0],b[2])<=rr*rr)return true}
  return false;
 }
 return {blocked,dist,limits};
}
export function planEcology({net,ground,grid,house,exclude,seed=0x20040813}){
 const mask=makeMask(net,grid,house,exclude),[xl,xh,zl,zh]=mask.limits,layout=[],trees=new Map();
 const remember=o=>{const k=tag(Math.floor(o.x/8),Math.floor(o.z/8));if(!trees.has(k))trees.set(k,[]);trees.get(k).push(o)};
 function nearWood(x,z,r){const a=Math.floor(x/8),b=Math.floor(z/8);for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(const t of trees.get(tag(i,j))||[]){if(Math.hypot(x-t.x,z-t.z)<r+.24*t.r)return true}return false}
 const slope=(x,z)=>Math.hypot((ground.at(x+1,z)-ground.at(x-1,z))*.5,(ground.at(x,z+1)-ground.at(x,z-1))*.5);
 const plant=(x,z,rnd,id,kind,h,r,stage,variant,road,legacyBank=false)=>{if(((kind<3&&oldArea(x,z))||legacyBank)&&oldRim(x,z,r))return;
  if(kind<3&&area05(x,z)&&rim05(x,z,r))return;
  if(kind<3&&area04(x,z)&&rim04(x,z,r))return;
  if(mask.blocked(x,z,r)||nearWood(x,z,kind<3?.8:.18))return;
  const o={id,x,z,y:ground.at(x,z),kind,h,r,stage,variant,rot:rnd()*TAU,tone:.84+.24*rnd(),road};layout.push(o);if(kind<3)remember(o)};
 // Openings, contiguous stand types, nurse pockets and different age cohorts.
 const spacing=10.25;
 for(let i=Math.floor(xl/spacing);i<=Math.floor(xh/spacing);i++)for(let j=Math.floor(zl/spacing);j<=Math.floor(zh/spacing);j++){
  const rnd=rng(Math.floor(hash(i,j,seed)*4294967296)),x=(i+.1+.8*rnd())*spacing,z=(j+.1+.8*rnd())*spacing;
  let glade=field(x,z,seed^173,86),stand=field(x,z,seed^733,107),road=mask.dist(x,z),g=slope(x,z);
  if(g>1.1||rnd()>(glade<.26?.09:.53+.44*glade)||(road>160&&rnd()<.17))continue;
  const kind=stand+rnd()*.28<.64?0:stand+rnd()*.19>.80?1:2,cohort=field(x,z,seed^799,36)+rnd()*.46;
  const stage=cohort<.46?0:cohort<.79?1:2,base=[[3.4,8.8,15.5],[3.2,6.8,11.8],[2.3,4.3,7.2]][kind][stage];
  let h=base*(.86+.43*rnd()),r=h*([.205,.31,.43][kind])*(.89+.22*rnd());
  plant(x,z,rnd,'t:'+tag(i,j),kind,h,r,stage,Math.floor(rnd()*3),road);
 }
 // Discrete banks along both sides; station/side/seed preserve them across reloads.
 for(const a of net.arms)for(let s=net.cut+.5;s<a.length-1;s+=3.1)for(let side of [-1,1]){
  const n=Math.round(s*19),k=a.id==='lake'?5:a.id==='inbound'?11:17,rnd=rng(Math.floor(hash(n,k*side,seed^6036)*4294967296));
  if(rnd()>.80)continue;
  const away=a.half+1.45+.45*rnd()+13*rnd()**2,bank=net.sample(a,s,side*away),local=field(bank[0],bank[2],seed^303,23);
  for(let v=0,count=2+Math.floor(rnd()*6);v<count;v++){
   let x=bank[0]+(rnd()-.5)*6,z=bank[2]+(rnd()-.5)*5,sl=slope(x,z);if(sl>.82)continue;
   let kind=local+.32*rnd()>.60?3:4,stage=Math.floor(rnd()*3),h=(kind===3?.30:.36)*(.65+stage*.31+.55*rnd()),r=h*(kind===3?1.25:.62);
   plant(x,z,rnd,'u:'+a.id+':'+s.toFixed(2)+':'+side+':'+v,kind,h,r,stage,Math.floor(rnd()*(kind===3?4:3)),away-a.half,!is06(a)&&!newer(a)&&(a.seam==null||s<a.seam-1));
  }
 }
 return layout;
}
