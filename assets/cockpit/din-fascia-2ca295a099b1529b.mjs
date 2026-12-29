// Original period-informed single-DIN CD receiver fascia, designed for TŌGE 2004.
// No replica brand, third-party likeness, audio, controls, or radio playback.
// Uses the existing console mount and the existing separately driven LCD plane.
export const DIN_FASCIA=Object.freeze({width:.192,height:.062,cx:0,cy:-.021,back:.0795,screen:{x:-.006,y:-.031,z:.0867,w:.109,h:.025},face:{z:.0837},maxDepth:.0976});
const tau=Math.PI*2;
function rounded(cx,cy,w,h,r,n=5){
 r=Math.min(r,w*.49,h*.49);const q=[];
 for(let j=0;j<4;j++){const a=j*Math.PI/2-Math.PI/2,x=cx+(j===0||j===1?w*.5-r:-w*.5+r),y=cy+(j===1||j===2?h*.5-r:-h*.5+r);for(let k=0;k<=n;k++){const d=a+(Math.PI/2)*k/n;q.push([x+r*Math.cos(d),y+r*Math.sin(d)])}}
 return q;
}
function batch(name,material){return{name,material,p:[],i:[],uv:[]}}
function push(b,x,y,z,u=0,v=0){const i=b.p.length/3;b.p.push(x,y,z);b.uv.push(u,v);return i}
function loop(b,q,z){return q.map(([x,y])=>push(b,x,y,z))}
function bridge(b,a,c){for(let i=0;i<a.length;i++){const j=(i+1)%a.length;b.i.push(a[i],a[j],c[j],a[i],c[j],c[i])}}
function cap(b,a,x,y,z,front){const c=push(b,x,y,z);for(let i=0;i<a.length;i++){const j=(i+1)%a.length;if(front)b.i.push(c,a[i],a[j]);else b.i.push(c,a[j],a[i])}}
function rect(b,x,y,w,h,z0,z1,r=.001,bv=.0006){
 bv=Math.min(bv,(z1-z0)*.45,w*.12,h*.12,r*.8);const a=rounded(x,y,w-2*bv,h-2*bv,Math.max(.00008,r-bv)),q=rounded(x,y,w,h,r),l=[loop(b,a,z0),loop(b,q,z0+bv),loop(b,q,z1-bv),loop(b,a,z1)];
 cap(b,l[0],x,y,z0,false);for(let i=1;i<l.length;i++)bridge(b,l[i-1],l[i]);cap(b,l.at(-1),x,y,z1,true);
}
function frame(b,x,y,w,h,r,wi,hi,ri,z0,z1){
 const ro=rounded(x,y,w,h,r),rt=rounded(x,y,w-.0007,h-.0007,Math.max(.0001,r-.00035)),inn=rounded(x,y,wi,hi,ri),ib=rounded(x,y,wi+.001,hi+.001,ri+.0005),loops=[loop(b,ro,z0),loop(b,ro,z1-.00045),loop(b,rt,z1),loop(b,ib,z1),loop(b,inn,z1-.0007),loop(b,inn,z0)];
 for(let i=1;i<loops.length;i++)bridge(b,loops[i-1],loops[i]);bridge(b,loops.at(-1),loops[0]);
}
function knob(b,x,y,rings,n=96){
 const loops=[];for(const [radius,z,knurl=0] of rings){const q=[];for(let i=0;i<n;i++){const a=i*tau/n,rr=radius+(i%2?-.00022:.00022)*knurl;q.push([x+rr*Math.cos(a),y+rr*Math.sin(a)])}loops.push(loop(b,q,z))}cap(b,loops[0],x,y,rings[0][1],false);for(let i=1;i<loops.length;i++)bridge(b,loops[i-1],loops[i]);cap(b,loops.at(-1),x,y,rings.at(-1)[1],true);
}
function label(b,l,u0,v0,u1,v1){const {x,y,w,h,z}=l,q=b.p.length/3;push(b,x-w/2,y-h/2,z,u0,v0);push(b,x+w/2,y-h/2,z,u1,v0);push(b,x+w/2,y+h/2,z,u1,v1);push(b,x-w/2,y+h/2,z,u0,v1);b.i.push(q,q+1,q+2,q,q+2,q+3)}
// Produce original flat opaque solid geometry in the measured console-local frame.
// The existing LCD .109x.025 plane at z=.0867 is NOT generated or displaced here.
export function designDINFascia(){
 const B={
  mount:batch('Recessed DIN mounting sleeve',{color:0x323538,roughness:.72,metalness:.38}),
  polymer:batch('Satin charcoal moulded face',{color:0x242729,roughness:.68,metalness:.04}),
  bevel:batch('Soft satin perimeter and slot lips',{color:0x47484a,roughness:.52,metalness:.26}),
  pocket:batch('Light-absorbing wells and seam',{color:0x0d1011,roughness:.91,metalness:0}),
  keys:batch('Raised tactile keytops',{color:0x343739,roughness:.62,metalness:.09}),
  knob:batch('Fine knurled volume control',{color:0x343739,roughness:.56,metalness:.23}),
  knobFace:batch('Inset volume cap',{color:0x202426,roughness:.64,metalness:.07}),
  reticle:batch('Volume pointer and power dot',{color:0x9d947e,roughness:.7,metalness:.06,emissive:0x302013,emissiveIntensity:.13}),
  label:batch('Screenprinted button legends',{color:0xffffff,roughness:.84,metalness:0})
 };
 const labels=[];const mark=(text,x,y,w,h,z,tone='ink')=>labels.push({text,x,y,w,h,z,tone});
 // 192 mm mounting surround within the retained existing 227 mm console panel.
 rect(B.mount,0,-.021,.192,.062,.0795,.08225,.0032,.00075);
 rect(B.pocket,0,-.021,.187,.0607,.0814,.08245,.0022,.0004);
 rect(B.polymer,0,-.021,.184,.060,.08215,.08405,.0027,.00065);
 // A narrow satin rim is a real ring, not a luminous flat screen surround.
 frame(B.bevel,0,-.021,.186,.061,.003,.1827,.0577,.00225,.0831,.08445);
 // Deepened smoked LCD well, exact physical aperture slightly larger than original display.
 rect(B.pocket,-.006,-.031,.121,.0298,.0836,.08465,.0021,.00045);
 frame(B.polymer,-.006,-.031,.121,.0298,.0022,.111,.027,.00085,.08425,.08745);
 frame(B.bevel,-.006,-.031,.114,.0293,.0012,.1108,.0268,.00065,.0857,.08765);
 // CD entry slot with a genuinely inset dark floor and shallow front lip.
 rect(B.pocket,-.005,-.0017,.121,.0062,.0836,.0845,.0024,.00035);
 frame(B.bevel,-.005,-.0017,.123,.0076,.0027,.1195,.0040,.00165,.0841,.0858);
 function key(x,y,w,h,text,{tone='ink',z=.0888,well=.0016}={}){
  rect(B.pocket,x,y,w+well,h+well,.0837,.0849,Math.min(.00135,h*.43),.00035);
  rect(B.keys,x,y,w,h,.08465,z,Math.min(.0011,h*.39),.00065);
  if(text)mark(text,x,y,w*.72,h*.78,z+.00004,tone);
 }
 // Power/source, slot eject, tuner rocker, display key and six preset keys.
 key(-.080,-.0035,.0195,.0074,'SRC',{tone:'warm'});key(.075,-.0017,.0185,.0074,'▲',{tone:'warm'});
 key(.071,-.0209,.023,.0096,'‹‹',{tone:'warm'});key(.071,-.0337,.023,.0096,'››',{tone:'warm'});
 for(let k=0;k<6;k++)key(-.062+k*.023,-.0490,.0202,.0046,String(k+1),{z:.0876,well:.0012});
 key(.077,-.0490,.017,.0046,'DISP',{z:.0876,well:.0012});
 // 25.4 mm volume knob: case shadow, satin metal ridge, engraved black cap.
 const kx=-.0805,ky=-.0252;
 knob(B.pocket,kx,ky,[[.0134,.0839],[.0134,.0847],[.0129,.0860]]);
 knob(B.bevel,kx,ky,[[.0128,.08525],[.0128,.08715],[.0121,.08805]]);
 knob(B.knob,kx,ky,[[.0118,.0877],[.0122,.0892,1],[.0122,.0947,1],[.0116,.0962],[.0106,.09665]]);
 knob(B.knobFace,kx,ky,[[.01065,.0961],[.01065,.09695],[.00925,.09725]],72);
 rect(B.reticle,kx,ky+.0075,.0010,.0027,.09720,.0976,.0002,.00010);
 // Printed legends are separated from the luminous live LCD, not baked into it.
 mark('VOL',-.080,-.0414,.014,.0035,.0841,'ink');mark('PWR',-.080,.00335,.015,.0025,.0841,'ink');
 mark('FM / CD',-.006,.0045,.024,.0029,.0841,'ink');mark('EJECT',.075,.0045,.020,.0025,.0841,'ink');
 mark('TUNE / SEEK',.071,-.0122,.024,.0026,.0841,'ink');
 // Original neutral maker/era mark, deliberately not a commercial trademark.
 mark('TŌGE  04',-.044,.0047,.029,.0030,.0841,'ink');
 // Texture atlas cells are generated locally and applied to exact control tops.
 const cols=4,rows=Math.ceil(labels.length/cols);
 for(let i=0;i<labels.length;i++){const l=labels[i],u=(i%cols)/cols,v=1-Math.floor(i/cols)/rows;label(B.label,l,u,v-1/rows,u+1/cols,v)}
 return {batches:Object.values(B),labels,atlas:{cols,rows,w:1024,h:rows*80},screen:DIN_FASCIA.screen};
}
function makeAtlas(T,d){
 const c=document.createElement('canvas');c.width=d.atlas.w;c.height=d.atlas.h;const g=c.getContext('2d');if(!g)throw Error('DIN label canvas unavailable');
 const cw=c.width/d.atlas.cols,ch=c.height/d.atlas.rows;g.clearRect(0,0,c.width,c.height);g.textBaseline='middle';g.textAlign='center';
 for(let i=0;i<d.labels.length;i++){const l=d.labels[i],x=(i%d.atlas.cols+.5)*cw,y=(Math.floor(i/d.atlas.cols)+.5)*ch;g.font='700 58px Arial, sans-serif';g.fillStyle=l.tone==='warm'?'#c9b99a':'#deded3';g.fillText(l.text,x,y,cw*.9)}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGB;tex.anisotropy=4;return tex;
}
// Native constructors are supplied by the existing game, never a second Three.
export function installDINFascia(T,parent){
 const d=designDINFascia(),group=new T.Group();group.name='Vintage 1-DIN stereo';group.userData.togeOriginalDIN=true;
 const tex=makeAtlas(T,d);
 for(const b of d.batches){const g=new T.Geometry();g.setAttribute('position',new T.Attr(new Float32Array(b.p),3));g.setAttribute('uv',new T.Attr(new Float32Array(b.uv),2));g.setIndex(b.i);g.computeVertexNormals();g.computeBoundingSphere();
  const opt={...b.material};if(b.name==='Screenprinted button legends')Object.assign(opt,{map:tex,emissiveMap:tex,emissive:0xaa7042,emissiveIntensity:.16,alphaTest:.12,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const material=new T.Material(opt),mesh=new T.Mesh(g,material);mesh.name='TŌGE original DIN / '+b.name;mesh.receiveShadow=true;group.add(mesh)
 }
 parent.add(group);return group;
}
