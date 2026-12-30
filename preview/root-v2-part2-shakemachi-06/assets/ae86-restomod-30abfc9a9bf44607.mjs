// TŌGE 2004 — original right-hand-drive AE86 Levin restomod, v1.
// Period-informed 1999–2004 driver-oriented premium JDM interior; original geometry and graphics.
// Inspired by general E46 driver focus and JDM analog equipment, no copied BMW/Lexus/Nissan design/assets.
// Authorized existing Trafas cabin source: CC BY 4.0; geometry shell, glazing, actual mirrors and seatbelts retained.
// Donor trim raw SHA256 36bb109cd214c04d342739de88d36acecd0a2d7c1138c0382b12fb3bc4568cfe.
// Exact source registration and removal by complete connected triangle components, never body/engine.
const PLAN=[{"name":"Interior_Interior_0","vertices":41233,"indexCount":199896,"positionHash":3319025591,"indexHash":385074335,"remove":[[0,897],[2060,2531],[3772,4243],[4244,12729],[23273,24233],[25533,29327],[29423,29432],[29451,29460],[31524,34684],[35804,38964],[47122,55946]],"roof":[],"categories":{"front":14145,"door":3247,"seats":12848,"roof":0}},{"name":"Interior_InteriorPlastic2_0","vertices":10768,"indexCount":58776,"positionHash":1481086491,"indexHash":2366362548,"remove":[],"roof":[],"categories":{"front":0,"door":0,"seats":0,"roof":0}},{"name":"Interior_InteriorPlastic_0","vertices":60305,"indexCount":304506,"positionHash":96216922,"indexHash":2240227441,"remove":[[0,4271],[4543,5887],[6459,31480],[31496,31528],[31544,31592],[31608,31640],[31662,33506],[33508,33510],[33513,34538],[34548,34892],[34894,35231],[35232,35245],[35246,35250],[44024,45088],[45230,48094],[50474,50746],[51886,56270],[56938,57210],[58794,59066],[60086,60742],[62054,62422],[63082,63738],[65050,65418],[66078,78762],[78986,79242],[79722,81205],[82517,82885],[83545,84201],[85513,85881],[86541,86733],[87298,89666],[90061,99225],[99449,99705],[100185,100461],[101469,101502]],"roof":[[46294,48094],[50474,50746]],"contact":[[270,277],[647,649],[698,724],[739,740],[13109,13118],[13119,13126],[13144,13145],[13148,13167],[13170,13194],[13501,13514],[13515,13519],[16092,16093],[16096,16102],[44024,44229],[44230,44277],[44290,44338],[44350,44399],[44442,44443],[44445,44453],[44615,44638],[44639,44829],[44939,44949],[44953,44955],[45230,45278],[45281,45320],[45635,46096],[46107,46110],[46124,46132],[46140,46156],[46157,46165]],"categories":{"front":33078,"door":6951,"seats":31496,"roof":2072}}];
const PI=Math.PI,TAU=2*PI,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const hash=(h,v)=>Math.imul(h^(v|0),16777619)>>>0;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/Math.max(1e-10,Math.hypot(...a)));
function batch(name){return{name,p:[],uv:[],i:[]}}
function v(b,p,uv=null){const i=b.p.length/3;b.p.push(...p);b.uv.push(...(uv||[p[0]*11+p[2]*3,p[1]*13+p[2]*9]));return i}
function ring(b,pts){return pts.map(p=>v(b,p))}
function bridge(b,a,c){if(a.length!==c.length)throw Error('Restomod loft shape mismatch');for(let k=0;k<a.length;k++){const j=(k+1)%a.length;b.i.push(a[k],a[j],c[j],a[k],c[j],c[k])}}
function cap(b,a,center,front){const q=v(b,center);for(let k=0;k<a.length;k++){const j=(k+1)%a.length;b.i.push(...(front?[q,a[k],a[j]]:[q,a[j],a[k]]))}}
function rounded(x,y,w,h,r,n=5){r=Math.min(r,w*.49,h*.49);const a=[];for(let j=0;j<4;j++){const cx=x+(j<2?w/2-r:-w/2+r),cy=y+(j===1||j===2?h/2-r:-h/2+r);for(let k=0;k<=n;k++){const t=-PI/2+j*PI/2+k*PI/(2*n);a.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}}return a}
function rect(b,x,y,w,h,z0,z1,r=.006,bv=.002,tr=p=>p){bv=Math.min(bv,(z1-z0)*.45,w*.14,h*.14,r*.8);const q=rounded(x,y,w,h,r),p=rounded(x,y,w-2*bv,h-2*bv,Math.max(.0001,r-bv)),a=ring(b,p.map(([x,y])=>tr([x,y,z0]))),c=ring(b,q.map(([x,y])=>tr([x,y,z0+bv]))),d=ring(b,q.map(([x,y])=>tr([x,y,z1-bv]))),e=ring(b,p.map(([x,y])=>tr([x,y,z1])));cap(b,a,tr([x,y,z0]),false);bridge(b,a,c);bridge(b,c,d);bridge(b,d,e);cap(b,e,tr([x,y,z1]),true)}
function roundedFrame(b,x,y,w,h,r,wi,hi,ri,z0,z1,tr=p=>p){const a=rounded(x,y,w,h,r),c=rounded(x,y,wi,hi,ri);const rings=[ring(b,a.map(([x,y])=>tr([x,y,z0]))),ring(b,a.map(([x,y])=>tr([x,y,z1]))),ring(b,c.map(([x,y])=>tr([x,y,z1]))),ring(b,c.map(([x,y])=>tr([x,y,z0])))];for(let k=0;k<4;k++)bridge(b,rings[k],rings[(k+1)%4])}
function disk(b,x,y,z,r,n=64,uv=null){const a=[];for(let k=0;k<n;k++){const t=k*TAU/n,u=Math.cos(t),w=Math.sin(t);a.push(v(b,[x+r*u,y+r*w,z],uv?[uv[0]+uv[2]*(u*.5+.5),uv[1]+uv[3]*(w*.5+.5)]:null))}const c=v(b,[x,y,z],uv?[uv[0]+uv[2]*.5,uv[1]+uv[3]*.5]:null);for(let k=0;k<n;k++)b.i.push(c,a[k],a[(k+1)%n])}
function lathe(b,x,y,sections,n=64){let last=null;for(const [r,z,knurl=0] of sections){const a=[];for(let k=0;k<n;k++){const t=k*TAU/n,rr=r+knurl*(k%2?-.0002:.0002);a.push([x+rr*Math.cos(t),y+rr*Math.sin(t),z])}const q=ring(b,a);if(last)bridge(b,last,q);else cap(b,q,[x,y,z],false);last=q}cap(b,last,[x,y,sections.at(-1)[1]],true)}
function annulus(b,x,y,ro,ri,z0,z1,n=64){const q=(r,z)=>ring(b,Array.from({length:n},(_,k)=>{const t=TAU*k/n;return[x+r*Math.cos(t),y+r*Math.sin(t),z]})),a=q(ro,z0),c=q(ro,z1),d=q(ri,z1),e=q(ri,z0);bridge(b,a,c);bridge(b,c,d);bridge(b,d,e);bridge(b,e,a)}
function torus(b,x,y,z,R,r,n=96,m=12){const a=[];for(let k=0;k<n;k++){const t=k*TAU/n,c=Math.cos(t),s=Math.sin(t),p=[];for(let j=0;j<m;j++){const u=j*TAU/m,rt=R+r*Math.cos(u);p.push([x+rt*c,y+rt*s,z+r*Math.sin(u)])}a.push(ring(b,p))}for(let k=0;k<n;k++)bridge(b,a[(k+1)%n],a[k])}
function tube(b,pts,r,n=8){const rows=[];for(let k=0;k<pts.length;k++){const d=unit(sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(0,k-1)]));let a=unit(cross(d,Math.abs(d[1])>.85?[1,0,0]:[0,1,0])),z=unit(cross(d,a)),q=[];for(let j=0;j<n;j++){const t=j*TAU/n;q.push(add(pts[k],add(mul(a,r*Math.cos(t)),mul(z,r*Math.sin(t)))))}rows.push(ring(b,q))}for(let k=1;k<rows.length;k++)bridge(b,rows[k-1],rows[k]);cap(b,rows[0],pts[0],false);cap(b,rows.at(-1),pts.at(-1),true)}
function poly(b,points,z0,z1){if(points.reduce((s,p,i)=>s+p[0]*points[(i+1)%points.length][1]-p[1]*points[(i+1)%points.length][0],0)<0)points=[...points].reverse();const a=ring(b,points.map(([x,y])=>[x,y,z0])),c=ring(b,points.map(([x,y])=>[x,y,z1])),p=points.reduce((s,q)=>[s[0]+q[0]/points.length,s[1]+q[1]/points.length],[0,0]);cap(b,a,[...p,z0],false);bridge(b,a,c);cap(b,c,[...p,z1],true)}
function quad(b,pts,uv=[[0,0],[1,0],[1,1],[0,1]]){const a=pts.map((p,k)=>v(b,p,uv[k]));b.i.push(a[0],a[1],a[2],a[0],a[2],a[3])}
function boxLoft(b,sections){let last=null;for(const p of sections){const a=ring(b,p);if(last)bridge(b,last,a);else cap(b,a,p.reduce((s,q)=>add(s,mul(q,1/p.length)),[0,0,0]),false);last=a}const p=sections.at(-1);cap(b,last,p.reduce((s,q)=>add(s,mul(q,1/p.length)),[0,0,0]),true)}
function createBatches(names){return Object.fromEntries(names.map(k=>[k,batch(k)]))}
function material(T,opt){return new T.Material(opt)}
function nativeMesh(T,b,m,parent,name){if(!b.i.length)return null;const g=new T.Geometry();g.setAttribute('position',new T.Attr(new Float32Array(b.p),3));g.setAttribute('uv',new T.Attr(new Float32Array(b.uv),2));g.setIndex(new T.Attr(b.p.length/3<65536?new Uint16Array(b.i):new Uint32Array(b.i),1));g.computeVertexNormals();g.computeBoundingSphere();const o=new T.Mesh(g,m);o.name='TŌGE Restomod / '+name;o.receiveShadow=true;o.castShadow=false;parent.add(o);return o}
function addBatches(T,parent,B,M){let tris=0,draws=0;for(const k of Object.keys(B)){const b=B[k];if(nativeMesh(T,b,M[k],parent,k)){tris+=b.i.length/3;draws++}}return{triangles:tris,draws}}
function canvas(T,w,h,draw,sRGB=true){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');if(!ctx)throw Error('Restomod original texture unavailable');draw(ctx,c);const t=new T.CanvasTexture(c);if(sRGB)t.colorSpace=T.SRGB;t.anisotropy=4;t.needsUpdate=true;return t}
let restomodGrain=null;
function grain(T){if(restomodGrain)return restomodGrain;const t=canvas(T,128,128,g=>{const a=g.createImageData(128,128);let s=113;for(let i=0;i<a.data.length;i+=4){s=Math.imul(s,1664525)+1013904223>>>0;const x=(i/4)%128,y=Math.floor(i/512),p=124+(s>>>24)*.065+7*Math.sin((x*.97+y*.39))*Math.sin(y*.83);a.data[i]=a.data[i+1]=a.data[i+2]=clamp(p,0,255);a.data[i+3]=255}g.putImageData(a,0,0)},false);t.wrapS=t.wrapT=1000;t.repeat.set(1,1);restomodGrain=t;return t}
function materials(T,grainMap){return{
 upper:material(T,{color:0x414447,roughness:.85,metalness:0,bumpMap:grainMap,bumpScale:.00042,envMapIntensity:.60}),
 lower:material(T,{color:0x363634,roughness:.76,metalness:.02,bumpMap:grainMap,bumpScale:.00024,envMapIntensity:.60}),
 satin:material(T,{color:0x777878,roughness:.47,metalness:.56,envMapIntensity:.68}),
 dark:material(T,{color:0x111416,roughness:.85,metalness:0,envMapIntensity:.45}),
 leather:material(T,{color:0x383a3b,roughness:.68,metalness:0,bumpMap:grainMap,bumpScale:.00048,envMapIntensity:.58}),
 cloth:material(T,{color:0x464749,roughness:.96,metalness:0,bumpMap:grainMap,bumpScale:.00035,envMapIntensity:.45}),
 seam:material(T,{color:0x5e5c59,roughness:.83,metalness:0,envMapIntensity:.45}),
 red:material(T,{color:0x8d3831,roughness:.64,metalness:.03,envMapIntensity:.55}),
}}
function sameNormalSource(g,P){const p=g.getAttribute('position'),a=g.index;if(!p||p.count!==P.vertices||!a||a.count!==P.indexCount)throw Error('Restomod native trim dimensions mismatch '+P.name);let hp=2166136261,hi=2166136261;for(let i=0;i<p.count;i++)hp=hash(hash(hash(hp,Math.round(p.getX(i)*32767)),Math.round(p.getY(i)*32767)),Math.round(p.getZ(i)*32767));for(let i=0;i<a.count;i++)hi=hash(hi,a.getX(i));if(hp!==P.positionHash||hi!==P.indexHash)throw Error('Restomod native trim source hash mismatch '+P.name)}
function maskNative(T,cabin,roofMaterial,contactMaterial){
 const report=[];for(const P of PLAN){const o=cabin.getObjectByName(P.name),g=o?.geometry;if(!g)throw Error('Restomod native cabin absent '+P.name);sameNormalSource(g,P);
 const old=g.index,removed=new Uint8Array(old.count/3),roof=new Uint8Array(old.count/3),contact=new Uint8Array(old.count/3);
 for(const [a,b]of P.remove)removed.fill(1,a,b);for(const [a,b]of P.roof)roof.fill(1,a,b);for(const [a,b]of P.contact||[])contact.fill(1,a,b);
 const keep=[],head=[],sill=[];for(let k=0;k<removed.length;k++){const a=old.getX(k*3),b=old.getX(k*3+1),c=old.getX(k*3+2);if(!removed[k])keep.push(a,b,c);if(roof[k]){if(!removed[k])throw Error('Restomod roof mask alias mismatch');head.push(a,b,c)}if(contact[k]){if(!removed[k]||roof[k])throw Error('Restomod contact mask alias mismatch');sill.push(a,b,c)}}
 const count=old.count/3-keep.length/3;if(count!==Object.values(P.categories).reduce((a,b)=>a+b,0))throw Error('Restomod source triangle mask mismatch');if(count)g.setIndex(new T.Attr(new Uint16Array(keep),1));
 const recover=(ix,material,name)=>{if(!ix.length)return;const clone=new T.Geometry();for(const [name,attr]of Object.entries(g.attributes))clone.setAttribute(name,attr);clone.setIndex(new T.Attr(new Uint16Array(ix),1));clone.computeBoundingSphere();const h=new T.Mesh(clone,material);h.name=name;h.position.copy(o.position);h.quaternion.copy(o.quaternion);h.scale.copy(o.scale);h.receiveShadow=true;o.parent.add(h)};
 recover(head,roofMaterial,'TŌGE Restomod / native roof and A-pillar woven covering');recover(sill,contactMaterial,'TŌGE Restomod / native windshield and door contact seals');
 if(P.contact&&sill.length!==3858)throw Error('Restomod source contact seal revision mismatch');report.push({mesh:P.name,kept:keep.length/3,removed:count,recoveredRoof:head.length/3,recoveredContact:sill.length/3,categories:P.categories})
 }return report
}
let padprint=null,padprintMaterials=[];const LABELS=['TEMP','FAN','VENT','VOL','SRC','TUNE','1','2','3','4','5','6','FM / CD','HAZARD','EJECT','DISP'];
function labelTexture(T){if(padprint)return padprint;padprint=canvas(T,512,256,(g,c)=>{g.clearRect(0,0,c.width,c.height);g.textAlign='center';g.textBaseline='middle';for(let i=0;i<LABELS.length;i++){const x=(i%4+.5)*128,y=(Math.floor(i/4)+.5)*64;g.fillStyle='#d3d0c3';g.font='600 29px Arial,sans-serif';if(i===13){g.strokeStyle='#f3ddd0';g.lineWidth=5;g.beginPath();g.moveTo(x,y-19);g.lineTo(x-22,y+17);g.lineTo(x+22,y+17);g.closePath();g.stroke()}else g.fillText(LABELS[i],x,y,122)}});return padprint;}
function printLabel(b,i,x,y,w,h,z){const u=(i%4)/4,v=1-(Math.floor(i/4)+1)/4;quad(b,[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]],[[u,v],[u+.25,v],[u+.25,v+.25],[u,v+.25]])}
function labelMat(T){const m=material(T,{map:labelTexture(T),color:0xffffff,roughness:.82,metalness:0,alphaTest:.1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,emissive:0xaa7042,emissiveMap:labelTexture(T),emissiveIntensity:0});padprintMaterials.push(m);return m}
function shellDashboard(B){
 // One continuous original padded dash; driver pod is recessed in the
 // steering-side upper edge; actual windshield and pillar bounds retained.
 const sections=[],lower=[],N=22;for(let j=0;j<=N;j++){const t=j/N,x=lerp(-1.018,.291,t),driver=Math.exp(-(((x-.004)/.235)**2)),stack=Math.exp(-(((x+.37)/.21)**2)),edge=.017*Math.cos(PI*t),Z=-.615-.065*driver+.016*stack,Y=-.238+.012*driver-edge;
  sections.push([[x,-.33,-.908],[x,-.236,-.893],[x,Math.min(-.234,Y-.003),-.82],[x,Y,-.736],[x,Y-.018,Z-.031],[x,Y-.052,Z],[x,Y-.113,Z-.012],[x,-.39,-.78],[x,-.39,-.91]]);
  lower.push([[x,-.365,-.88],[x,-.35,Z-.012],[x,-.43,Z-.015],[x,-.505,Z-.072],[x,-.54,-.83],[x,-.54,-.90]]);
 }boxLoft(B.upper,sections);boxLoft(B.lower,lower);
 // Original thin brushed line, floating above the lower two-tone fascia.
 const path=[];for(let i=0;i<=32;i++){const x=lerp(-.98,.28,i/32);if(x>-.53&&x<.235)continue;const driver=Math.exp(-(((x-.004)/.235)**2));path.push([x,-.375,-.606-.065*driver])}
 const gl=[];for(let i=0;i<=18;i++){const x=lerp(-.976,-.548,i/18);gl.push([x,-.371,-.595]);}tube(B.satin,gl,.0040,8);
 // sculpted passenger-side glovebox, satin latch and ventilation; no false HUD.
 rect(B.lower,-.766,-.444,.385,.108,-.674,-.605,.017,.006);roundedFrame(B.dark,-.766,-.444,.388,.111,.018,.379,.102,.014,-.607,-.602);
 rect(B.satin,-.766,-.421,.066,.012,-.601,-.593,.0025,.0014);
 for(const x of [-.934,.248]){rect(B.dark,x,-.303,.093,.067,-.688,-.615,.009,.004);roundedFrame(B.satin,x,-.303,.095,.069,.010,.082,.056,.006,-.616,-.608);for(let k=-2;k<=2;k++)rect(B.lower,x,-.303+k*.009,.071,.004,-.613,-.605,.0014,.0008);rect(B.satin,x,-.303,.016,.012,-.604,-.598,.002,.001);}
 // low driver-oriented tunnel rails; shifter, handbrake and pedals remain native.
 for(const x of [-.512,-.225]){const pts=[[x,-.55,-.61],[x,-.61,-.51],[x,-.69,-.34],[x,-.718,-.04],[x,-.727,.13]];tube(B.leather,pts,.021,12);tube(B.seam,pts.map(([x,y,z])=>[x,y+.015,z+.007]),.00125,6);}
}
function doors(B){for(const side of [-1,1]){const inner=side===1?.275:-1.008,tf=p=>[inner-side*p[2],p[1],side*p[0]-.205];
 // broad upholstered panel on inside of original AE86 door structure.
 rect(B.lower,0,-.468,1.10,.382,-.008,.027,.040,.016,tf);rect(B.leather,0,-.425,.92,.222,.020,.037,.043,.007,tf);
 // soft padded beltline and long door armrest with fine contrasting seam.
 const upper=[[-.70,-.268],[-.48,-.257],[-.10,-.253],[.18,-.26],[.38,-.277]].map(([z,y])=>[inner-side*.018,y,z]);tube(B.upper,upper,.025,12);
 const rail=[[-.65,-.356],[-.38,-.35],[-.06,-.355],[.23,-.382],[.36,-.403]].map(([z,y])=>[inner-side*.038,y,z]);tube(B.satin,rail,.0052,8);
 const arm=[[-.40,-.449],[-.22,-.423],[.05,-.436],[.235,-.472]].map(([z,y])=>[inner-side*.075,y,z]);tube(B.leather,arm,.032,12);tube(B.seam,arm.map(v=>[v[0]-side*.019,v[1]+.021,v[2]]),.0014,6);
 // recessed handle and restrained bright insert, speaker grille integrated below.
 rect(B.dark,side*(-.135+.205),-.366,.160,.067,.033,.041,.014,.004,tf);
 rect(B.satin,side*(-.145+.205),-.365,.115,.015,.040,.055,.005,.002,tf);
 rect(B.lower,side*(-.54+.205),-.568,.166,.132,.025,.044,.018,.005,tf);
 for(let a=-5;a<=5;a++)for(let k=-4;k<=4;k++)if(a*a/25+k*k/16<=1){const x=side*(-.54+.205)+a*.011,y=-.568+k*.011,center=v(B.dark,tf([x,y,.0443])),rim=[];for(let i=0;i<8;i++){const t=i*TAU/8;rim.push(v(B.dark,tf([x+.0028*Math.cos(t),y+.0028*Math.sin(t),.0443])))}for(let i=0;i<8;i++)B.dark.i.push(center,rim[i],rim[(i+1)%8]);}
 }}
function seats(B){for(const cx of [0,-.713]){
 // Original period sport-seat volumes, based on retained front-seat shell bounds.
 // Headrest remains safely behind the native eye; exact seatbelt/rail hardware retained.
 const seat=(x,y,w,h,z0,z1,r,m)=>rect(B[m],cx+x,y,w,h,z0,z1,r,.015);
 seat(0,-.79,.445,.115,-.365,.091,.049,'leather');
 // Backrest and sculpted bolsters: upper skin is behind the eye, not in the camera.
 seat(0,-.49,.436,.564,.185,.314,.067,'leather');
 seat(0,-.479,.278,.495,.164,.188,.041,'cloth');
 for(const side of [-1,1]){
 const b=[[-.15,-.754,-.31],[-.18,-.727,-.14],[-.164,-.765,.065]].map(([x,y,z])=>[cx+side*x,y,z]);tube(B.leather,b,.054,12);
 const pts=[[cx+side*.168,-.716,.173],[cx+side*.192,-.56,.16],[cx+side*.174,-.393,.178],[cx+side*.152,-.257,.222]];tube(B.leather,pts,.051,12);
 tube(B.seam,pts.map(([x,y,z])=>[x-side*.025,y,z-.034]),.0018,6);
 }
 seat(0,-.169,.239,.145,.242,.346,.033,'leather');
 for(const x of [-.072,.072])rect(B.satin,cx+x,-.245,.013,.096,.268,.281,.006,.002);
 for(let i=0;i<5;i++){const z=lerp(-.255,.055,i/4);tube(B.seam,[[cx-.117,-.729,z],[cx,-.726,z],[cx+.117,-.729,z]],.0015,6);}
 for(let i=0;i<5;i++){const y=lerp(-.65,-.31,i/4);tube(B.seam,[[cx-.106,y,.160],[cx,y,.161],[cx+.106,y,.160]],.0015,6);}
 }}
function wheel(T,pivot,old,M){old.visible=false;const B=createBatches(['leather','satin','dark','seam']);torus(B.leather,0,0,-.0005,.159,.0131);torus(B.seam,0,0,-.008,.151,.0011,96,6);for(const a of [-PI/2,PI/2,PI]){
 const pts=[[ -.031,.027],[-.020,.137],[.021,.137],[.035,.027]].map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]);poly(B.satin,pts,-.071,-.026);}
 lathe(B.dark,0,0,[[.041,-.111],[.059,-.072],[.060,-.036],[.056,-.016],[.045,-.009]],72);
 roundedFrame(B.satin,0,-.006,.086,.065,.016,.079,.058,.012,-.011,-.005);rect(B.dark,0,-.006,.077,.056,-.013,-.002,.015,.003);
 // neutral original maker mark inset, not a real copied trademark.
 rect(B.satin,0,-.009,.023,.0025,-.001,.0008,.001,.0004);
 const g=new T.Group();g.name='Restomod steering / native animated pivot';pivot.add(g);return addBatches(T,g,B,M)
}
function gaugeTextures(T){
 const cells=[{x:0,y:0,w:384,h:384,kind:'speed',max:220,step:20,label:'km/h',r:.065},{x:384,y:0,w:384,h:384,kind:'rpm',max:9,step:1,label:'x1000 r/min',r:.065},{x:768,y:0,w:256,h:256,kind:'fuel',max:1,step:.25,label:'FUEL',r:.033},{x:768,y:256,w:256,h:256,kind:'temp',max:1,step:.25,label:'TEMP',r:.033}];
 const paint=(g,glow)=>{g.fillStyle='#000';g.fillRect(0,0,1024,512);for(const c of cells){const X=c.x+c.w/2,Y=c.y+c.h/2,R=c.w*.48;g.save();g.beginPath();g.arc(X,Y,R,0,TAU);g.clip();if(!glow){const gr=g.createRadialGradient(X,Y,0,X,Y,R);gr.addColorStop(0,'#171b1e');gr.addColorStop(1,'#101314');g.fillStyle=gr;g.fillRect(c.x,c.y,c.w,c.h);}const large=c.kind==='speed'||c.kind==='rpm',sub=large?4:2,N=Math.round(c.max/c.step)*sub;
  for(let j=0;j<=N;j++){const f=j/N,a=(140-280*f)*PI/180,major=j%sub===0,inner=R*(major?.79:.86);const px=X-Math.sin(a)*R*.93,py=Y-Math.cos(a)*R*.93;g.strokeStyle=glow?'#f5dfae':c.kind==='rpm'&&f>.82?'#e45b47':'#dddcd1';g.lineWidth=R*(major?.023:.010);g.beginPath();g.moveTo(px,py);g.lineTo(X-Math.sin(a)*inner,Y-Math.cos(a)*inner);g.stroke();if(major&&(large||j===0||j===N||j===N/2)){g.fillStyle=glow?'#e4d6bc':'#f0efea';g.textAlign='center';g.textBaseline='middle';g.font='600 '+Math.floor(R*(large?.18:.23))+'px Arial,sans-serif';const label=large?String(Math.round(f*c.max)):c.kind==='fuel'?(j===0?'E':j===N?'F':'½'):(j===0?'C':j===N?'H':'');g.fillText(label,X-Math.sin(a)*R*.61,Y-Math.cos(a)*R*.61);}}
  if(large||!glow){g.font='600 '+Math.floor(R*.13)+'px Arial,sans-serif';g.fillStyle=glow?'#ded2b5':'#a9afad';g.textAlign='center';g.fillText(c.label,X,Y+R*.44);}
  if(c.kind==='rpm'){g.strokeStyle=glow?'#e7b9a1':'#a84033';g.lineWidth=R*.027;g.beginPath();g.arc(X,Y,R*.95,(-230+280*.84)*PI/180,50*PI/180);g.stroke();}
  g.restore();}};
 return{cells,face:canvas(T,1024,512,g=>paint(g,false)),ink:canvas(T,1024,512,g=>paint(g,true))}
}
function sculptBinnacle(b,face){
 // Continuous moulded brow, with gently swept corners and a shallow central status visor.
 const outline=[[-.196,-.092],[.196,-.092],[.207,-.072],[.211,-.026],[.210,.039],[.204,.072],[.192,.101],[.180,.115],[.155,.123],[.126,.126],[.091,.128],[.048,.134],[0,.136],[-.048,.134],[-.091,.128],[-.126,.126],[-.155,.123],[-.180,.115],[-.192,.101],[-.204,.072],[-.210,.039],[-.211,-.026],[-.207,-.072]];
 const rr=[[-.118,.93,.89],[-.071,.985,.97],[-.023,1,1],[.004,1,1],[.016,.975,.971]].map(([z,xs,ys])=>ring(b,outline.map(([x,y])=>[x*xs,y*ys,z])));cap(b,rr[0],[0,.015,-.118],false);for(let k=1;k<rr.length;k++)bridge(b,rr[k-1],rr[k]);cap(b,rr.at(-1),[0,.015,.016],true);
 poly(face,outline.map(([x,y])=>[x*.958,y*.955]),.014,.020);
}
function gauges(T,parent,B,M){
 const pod=new T.Group();pod.name='Restomod analog combined meter';pod.position.set(0,-.314,-.634);pod.rotation.x=-.14;parent.add(pod);
 const P=createBatches(['upper','dark','satin']);sculptBinnacle(P.upper,P.dark);
 const tx=gaugeTextures(T),faceM=material(T,{map:tx.face,emissiveMap:tx.ink,emissive:0xffbb73,emissiveIntensity:0,metalness:0,roughness:.81,envMapIntensity:.5}),F=batch('analog dial faces'),needles=[],loc=[[-.078,-.015],[.078,-.015],[-.162,.071],[.162,.071]];
 for(let k=0;k<4;k++){const [x,y]=loc[k],c=tx.cells[k],r=c.r;annulus(P.satin,x,y,r+.005,r-.001,.017,.028,64);const uv=[c.x/1024,1-(c.y+c.h)/512,c.w/1024,c.h/512];disk(F,x,y,.026,r,64,uv);}
 const dials=nativeMesh(T,F,faceM,pod,'analog original scale atlas');const needleM=material(T,{color:0xb74736,emissive:0xff6b3b,emissiveIntensity:0,roughness:.47,metalness:.07});let needleTris=0;
 for(let k=0;k<4;k++){const c=tx.cells[k],g=new T.Group();g.position.set(...loc[k],.033);pod.add(g);const b=batch('needle');poly(b,[[-.0035,-.013],[.0035,-.013],[.002,c.r*.22],[.0009,c.r*.84],[-.0009,c.r*.84],[-.002,c.r*.22]],0,.002);lathe(b,0,0,[[.007,-.001],[.007,.003],[.005,.004]],24);nativeMesh(T,b,needleM,g,'analog needle '+c.kind);needleTris+=b.i.length/3;needles.push(g);}
 const infoCanvas=document.createElement('canvas');infoCanvas.width=512;infoCanvas.height=96;const ictx=infoCanvas.getContext('2d'),infoTex=new T.CanvasTexture(infoCanvas);infoTex.colorSpace=T.SRGB;infoTex.anisotropy=4;
 const infoM=new T.Basic({map:infoTex,color:0xffffff,toneMapped:true});const infoB=batch('meter status');roundedFrame(P.dark,0,.111,.094,.024,.004,.085,.018,.003,.022,.031);quad(infoB,[[-.042,.102,.032],[.042,.102,.032],[.042,.120,.032],[-.042,.120,.032]]);nativeMesh(T,infoB,infoM,pod,'existing gear/indicator state');
 const I=addBatches(T,pod,P,M);let last='';
 function set(v){const q=[clamp(Math.abs(v.speed)/220),clamp(v.rpm/9000),clamp(v.fuel),clamp(v.temp)];for(let k=0;k<4;k++)needles[k].rotation.z=(140-280*q[k])*PI/180;
 const power=clamp(v.power,0,1.5),gain=clamp(v.gain,0,1),d=clamp(v.night,0,1);faceM.emissiveIntensity=power*gain*(v.lights?lerp(.08,.26,d):lerp(.018,.19,d));needleM.emissiveIntensity=power*gain*(v.lights?lerp(.036,.10,d):lerp(.008,.065,d));
 const gear=v.gear<0?'N':v.gear===0?'R':String(v.gear),key=[gear,v.indicator,v.high,v.fog,power>0?1:0].join(':');if(key!==last){last=key;ictx.fillStyle='#0d1316';ictx.fillRect(0,0,512,96);if(power>0){ictx.fillStyle='#e7bf8a';ictx.font='600 70px monospace';ictx.textAlign='center';ictx.textBaseline='middle';ictx.fillText(gear,256,48);ictx.font='700 32px sans-serif';if(v.indicator===-1||v.indicator===2){ictx.fillStyle='#6ecd8b';ictx.fillText('◀',48,30)}if(v.indicator>0){ictx.fillStyle='#6ecd8b';ictx.fillText('▶',466,30)}if(v.high){ictx.fillStyle='#7faaff';ictx.fillText('HI',105,71)}if(v.fog){ictx.fillStyle='#8cbe85';ictx.fillText('FOG',400,72)}}infoTex.needsUpdate=true;}infoM.color.setScalar(power>0?.32*power*gain:.04);}
 return{set,triangles:I.triangles+F.i.length/3+needleTris+2,draws:I.draws+1+4+1,info:()=>({needles:needles.map(a=>a.rotation.z),last,chartEmission:faceM.emissiveIntensity,needleEmission:needleM.emissiveIntensity})}
}
export function installRestomodCabin(T,cabin,parent,wheelPivot,oldWheel){if(!cabin||!parent||!wheelPivot||!oldWheel)throw Error('Restomod original fit context');const gr=grain(T),M=materials(T,gr),g=new T.Group();g.name='TŌGE 2004 / driver-oriented original restomod';parent.add(g);const native=maskNative(T,cabin,M.cloth,M.upper);const B=createBatches(['upper','lower','satin','dark','leather','cloth','seam']);shellDashboard(B);doors(B);seats(B);const art=addBatches(T,g,B,M),meter=gauges(T,g,B,M),w=wheel(T,wheelPivot,oldWheel,M);const metrics={native,static:art,meter:{triangles:meter.triangles,draws:meter.draws},wheel:w,addedTriangles:art.triangles+meter.triangles+w.triangles,addedDraws:art.draws+meter.draws+w.draws+2,removedTriangles:native.reduce((a,r)=>a+r.removed,0)+14844-native.reduce((a,r)=>a+r.recoveredRoof+r.recoveredContact,0),shellPreserved:true,originalSteeringPivot:true,newTextures:4};return{update(v){meter.set(v);for(const m of padprintMaterials)m.emissiveIntensity=clamp(v.power,0,1.5)*clamp(v.gain,0,1)*(v.lights?lerp(.018,.065,clamp(v.night)): .013*clamp(v.night));},metrics,info:meter.info}}
export function installRestomodConsole(T,vt){
 const gr=grain(T),M=materials(T,gr),B=createBatches(['upper','lower','satin','dark','leather','seam','red']);rect(B.upper,0,-.025,.286,.287,.004,.059,.024,.012);roundedFrame(B.satin,0,-.026,.272,.274,.019,.253,.255,.015,.057,.065);rect(B.lower,0,-.028,.253,.255,.059,.071,.013,.004);
 // twin adjustable vents and real tactile hazard button form, no new mechanics.
 for(const x of [-.063,.063]){rect(B.dark,x,.075,.105,.037,.069,.076,.004,.001);roundedFrame(B.satin,x,.075,.107,.039,.005,.097,.029,.003,.074,.080);for(let k=-1;k<=1;k++)rect(B.lower,x,.075+k*.007,.089,.003,.076,.082,.001,.0006)}
 rect(B.red,0,.078,.018,.023,.077,.087,.002,.0008);
 // original compact period DIN aperture, not a tablet; physical factory-like surround.
 rect(B.dark,0,-.021,.198,.067,.071,.076,.004,.001);roundedFrame(B.satin,0,-.021,.207,.075,.006,.193,.061,.003,.074,.081);
 // new HVAC three tactile dials, no game mechanics added.
 rect(B.dark,0,-.111,.235,.085,.071,.079,.010,.003);
 for(let j=-1;j<=1;j++){const x=j*.073;lathe(B.satin,x,-.111,[[.022,.076],[.022,.084],[.020,.086]],64);lathe(B.lower,x,-.111,[[.0185,.084],[.020,.087,.001],[.020,.096,.001],[.018,.099],[.016,.100]],64);rect(B.seam,x,-.098,.0026,.006,.100,.102,.001,.0004)}
 const out=addBatches(T,vt,B,M),L=batch('original console legends');for(let j=-1;j<=1;j++)printLabel(L,j+1,j*.073,-.143,.050,.010,.081);printLabel(L,13,0,.078,.014,.019,.088);nativeMesh(T,L,labelMat(T),vt,'period console legends');out.triangles+=L.i.length/3;out.draws++;return out;
}
export function installRestomodDIN(T,parent){
 const group=new T.Group();group.name='TŌGE Original 2004 compact CD / FM receiver';parent.add(group);const M=materials(T,null),B=createBatches(['lower','dark','satin','seam']);rect(B.lower,0,-.021,.188,.061,.076,.084,.004,.0016);
 // A slender brushed satin face band; exact existing LCD plane preserved.
 roundedFrame(B.satin,0,-.021,.188,.061,.003,.182,.055,.002,.083,.085);
 rect(B.dark,-.006,-.031,.120,.030,.084,.085,.002,.001);roundedFrame(B.dark,-.006,-.031,.120,.030,.002,.111,.027,.001,.085,.088);
 rect(B.dark,-.006,-.0017,.124,.0048,.083,.085,.002,.0007);roundedFrame(B.satin,-.006,-.0017,.126,.0068,.0025,.121,.0035,.0013,.084,.086);
 lathe(B.satin,-.079,-.024,[[.0128,.084],[.0128,.087],[.0118,.090]],64);lathe(B.lower,-.079,-.024,[[.0118,.090],[.0122,.091,.001],[.0122,.096,.001],[.0108,.098]],64);rect(B.seam,-.079,-.016,.0015,.003,.097,.099,.0005,.0003);
 for(let k=0;k<6;k++)rect(B.lower,-.063+k*.022,-.050,.019,.0048,.085,.089,.001,.0008);rect(B.lower,.077,-.002,.020,.007,.085,.089,.0015,.0008);
 for(const y of [-.021,-.034])rect(B.lower,.070,y,.022,.009,.085,.089,.002,.001);
 const st=addBatches(T,group,B,M),L=batch('original radio legends');printLabel(L,3,-.079,-.041,.020,.007,.086);printLabel(L,12,-.006,.004,.031,.005,.086);printLabel(L,4,.077,-.002,.013,.005,.090);printLabel(L,5,.070,-.021,.016,.006,.090);printLabel(L,15,.070,-.034,.017,.006,.090);for(let k=0;k<6;k++)printLabel(L,k+6,-.063+k*.022,-.05,.010,.0035,.090);nativeMesh(T,L,labelMat(T),group,'period receiver legends');st.triangles+=L.i.length/3;st.draws++;group.userData.restomodBudget=st;return group;
}
