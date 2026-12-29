// TŌGE 2004 original 1983-style Levin fixed front conversion.
// Existing licensed Martin Trafas CC BY 4.0 shell/optics retained and adapted.
// Source reference: Toyota lineage 60003763, Toyota Automobile Museum 1983 Levin,
// Toyota original EWD and early EPC. No downloaded reference image/model is embedded.
export const LEVIN_LENS=Object.freeze({cx:.5175,cy:.6345,cz:-1.887,sx:.285/.198761,sy:.150/.151734,sz:1});
const PIVOT=[0,.7285268508300782,-1.6738562587890624];
const oldCenter=[.5146635,.700237-PIVOT[1],-1.852308-PIVOT[2]];
const oldBulbs=[[-.5082056,-.02923161,-.09746136],[.50817336,-.02928051,-.09738316]];
const CUT=-1.58;
const GUARDS={
 CarBody_Primary_0:[9371,49146,1061197919,3781032232],
 CarBody_Trim1_0:[21038,106980,633772013,1888189113],
 CarBody_Trim2_0:[8066,39657,3905073309,1138881805],
 CarBody_LampCovers_0:[5672,30576,3449651877,1095586988],
 CarBody_Reflector_0:[6031,15960,2957496943,3379037946],
 CarBody_Trueno_0:[324,501,2055143861,686840482],
 Headlights_LampCovers_0:[3183,18498,3517056495,2752746474],
 Headlights_Reflector_0:[852,4728,2564225909,1741736593]
};
const hash=(h,v)=>Math.imul(h^(v|0),16777619)>>>0,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const f32=new Float32Array(1),bits=new Uint32Array(f32.buffer);
function vecPos(a,i){return [a.getX(i),a.getY(i),a.getZ(i)]}
function guard(mesh,name=mesh.name){
 const q=GUARDS[name],g=mesh.geometry,p=g.getAttribute('position'),idx=g.index;
 if(!q||p.count!==q[0]||idx.count!==q[1])throw Error('Levin native source count '+name);
 let hp=2166136261,hi=2166136261;for(let i=0;i<p.count;i++)for(const v of vecPos(p,i)){f32[0]=v;hp=hash(hp,bits[0]);}for(let i=0;i<idx.count;i++)hi=hash(hi,idx.getX(i));
 if(hp!==q[2]||hi!==q[3])throw Error('Levin native source hash '+name);return g;
}
function components(g){
 const p=g.getAttribute('position'),idx=g.index,n=p.count,parent=new Int32Array(n),rank=new Uint8Array(n),weld=new Map();for(let i=0;i<n;i++)parent[i]=i;
 const root=k=>{while(parent[k]!==k){parent[k]=parent[parent[k]];k=parent[k]}return k},join=(a,b)=>{a=root(a);b=root(b);if(a===b)return;if(rank[a]<rank[b])[a,b]=[b,a];parent[b]=a;if(rank[a]===rank[b])rank[a]++};
 for(let i=0;i<n;i++){const key=vecPos(p,i).map(v=>Math.round(v*1e6)).join(','),k=weld.get(key);if(k===undefined)weld.set(key,i);else join(i,k)}
 for(let i=0;i<idx.count;i+=3){join(idx.getX(i),idx.getX(i+1));join(idx.getX(i),idx.getX(i+2))}return root;
}
function filter(T,mesh,seeds,removed){
 const g=guard(mesh),root=components(g),r=new Set(seeds.map(root)),I=g.index,keep=[];let cut=0;
 for(let i=0;i<I.count;i+=3){const a=I.getX(i),b=I.getX(i+1),c=I.getX(i+2);if(r.has(root(a))){cut++;continue}keep.push(a,b,c)}
 if(cut!==removed)throw Error('Levin source component count '+mesh.name+' '+cut);
 g.setIndex(new T.Attr(Uint16Array.from(keep),1));g.computeBoundingSphere();return {removed:cut,retained:keep.length/3};
}
function attrRaw(a,k,j){const data=a.isInterleavedBufferAttribute?a.data.array:a.array,stride=a.isInterleavedBufferAttribute?a.data.stride:a.itemSize,offset=a.isInterleavedBufferAttribute?a.offset:0;return data[k*stride+offset+j]}
function unit(x){const d=Math.hypot(...x)||1;return x.map(v=>v/d)}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function sub(a,b){return a.map((v,i)=>v-b[i])}function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function makeGeometry(T,p,i,uv=null,vis=null){
 const g=new T.Geometry();g.setAttribute('position',new T.Attr(Float32Array.from(p),3));g.setAttribute('uv',new T.Attr(Float32Array.from(uv||Array(p.length/3*2).fill(0)),2));
 g.setAttribute('aeSelfVis',new T.Attr(Uint8Array.from(vis||Array(p.length/3).fill(255)),1,true));g.setIndex(new T.Attr((p.length/3>65535?Uint32Array:Uint16Array).from(i),1));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function mkm(T,group,name,p,i,mat,uv=null,vis=null){
 const o=new T.Mesh(makeGeometry(T,p,i,uv,vis),mat);o.name=name;o.castShadow=true;o.receiveShadow=true;group.add(o);return o;
}
const hoodTop=x=>.731-.013*(Math.abs(x)/.666)**2-.003*(Math.abs(x)/.666)**6;
function extendPrimary(T,mesh,group){
 const g=guard(mesh),root=components(g),sourceRoots=new Map([[root(8),0],[root(11),-1],[root(17),1]]),p=g.getAttribute('position'),I=g.index;
 const names=Object.keys(g.attributes),buffers={},constructors={};
 for(const name of names){const a=g.getAttribute(name),v=a.isInterleavedBufferAttribute?a.data.array:a.array;constructors[name]=v.constructor;const dst=[];for(let k=0;k<a.count;k++)for(let j=0;j<a.itemSize;j++)dst.push(attrRaw(a,k,j));buffers[name]=dst}
 const PP=buffers.position,NN=buffers.normal,UV=buffers.uv,VV=buffers.aeSelfVis,idx=[],edges=new Map(),segments=[];
 let full=0,crossed=0,untouched=0;
 const point=i=>PP.slice(3*i,3*i+3),normal=i=>NN.slice(3*i,3*i+3);
 function cutVertex(a,b){
  const key=a<b?a+':'+b:b+':'+a;if(edges.has(key))return edges.get(key);
  const ps=point(a),qs=point(b),t=(CUT-ps[2])/(qs[2]-ps[2]),i=PP.length/3;
  for(const name of names){const a0=g.getAttribute(name),size=a0.itemSize,arr=buffers[name],v=[];for(let j=0;j<size;j++){const x=arr[a*size+j],y=arr[b*size+j];v.push(x+(y-x)*t)}if(name==='position')v[2]=CUT;if(name==='normal'){const n=unit(v);v.splice(0,3,...n)}for(const x of v)arr.push(constructors[name]===Float32Array||constructors[name]===Float64Array?x:Math.round(x))}
  edges.set(key,i);return i;
 }
 for(let j=0;j<I.count;j+=3){
  const ids=[I.getX(j),I.getX(j+1),I.getX(j+2)],kind=sourceRoots.get(root(ids[0]));
  if(kind===undefined){idx.push(...ids);untouched++;continue}
  const inside=ids.map(i=>PP[3*i+2]>=CUT);
  if(inside.every(v=>v)){idx.push(...ids);untouched++;continue}
  if(inside.every(v=>!v)){full++;continue}
  crossed++;const poly=[],hit=[];
  for(let k=0;k<3;k++){const a=ids[k],b=ids[(k+1)%3];if(inside[k])poly.push(a);if(inside[k]!==inside[(k+1)%3]){const v=cutVertex(a,b);poly.push(v);hit.push(v)}}
  for(let k=1;k+1<poly.length;k++)idx.push(poly[0],poly[k],poly[k+1]);
  if(hit.length!==2)throw Error('Levin bonnet seam');segments.push({kind,a:hit[0],b:hit[1]});
 }
 if(crossed!==151||segments.length!==151)throw Error('Levin source hood/fender seam count '+crossed);
 const clipped=new T.Geometry();for(const name of names){const a=g.getAttribute(name);clipped.setAttribute(name,new T.Attr(new constructors[name](buffers[name]),a.itemSize,a.normalized))}
 clipped.setIndex(new T.Attr(Uint16Array.from(idx),1));clipped.computeBoundingSphere();mesh.geometry=clipped;
 const hood=segments.filter(s=>s.kind===0);
 function roofAt(x){let y=-Infinity;for(const s of hood){const a=point(s.a),b=point(s.b);if(x<Math.min(a[0],b[0])-1e-6||x>Math.max(a[0],b[0])+1e-6)continue;const d=b[0]-a[0];if(Math.abs(d)<1e-8)y=Math.max(y,a[1],b[1]);else y=Math.max(y,a[1]+(x-a[0])*(b[1]-a[1])/d)}return Number.isFinite(y)?y:.743;}
 function target(kind,v){
  const [x,y]=v,q=Math.abs(x)/.666;
  if(kind===0)return [x,hoodTop(x)+y-roofAt(x),-1.895+.010*Math.min(1,q)**6];
  const w=clamp((Math.abs(x)-.6658)/(.75017-.6658),0,1),drop=.028*clamp((y-.56)/(.743-.56),0,1);
  return [kind*(.6658+.0942*w),y-drop,-1.885+.075*w**1.8];
 }
 function herm(a,b,m0,m1,t){return (2*t**3-3*t*t+1)*a+(t**3-2*t*t+t)*m0+(-2*t**3+3*t*t)*b+(t**3-t*t)*m1;}
 const ext=[],extI=[],extUV=[],extVis=[],rearNormals=[],extIDs=new Map,rows=8;
 function vert(kind,id,row){
  const key=kind+':'+id+':'+row;if(extIDs.has(key))return extIDs.get(key);const t=row/rows,a=point(id),b=target(kind,a),n=normal(id),dz=b[2]-a[2],slope=Math.abs(n[1])>.56?clamp(-n[2]/n[1],-.15,.40):.09;
  const x=a[0]+(b[0]-a[0])*t,y=herm(a[1],b[1],dz*slope,dz*.05,t),z=a[2]+dz*t,k=ext.length/3;
  ext.push(x,y,z);extUV.push(UV[2*id],UV[2*id+1]);extVis.push(Math.round((VV?VV[id]:255)*(1-t)+255*t));if(row===0)rearNormals.push([k,n]);extIDs.set(key,k);return k
 }
 const at=i=>ext.slice(3*i,3*i+3);
 for(const s of segments)for(let r=0;r<rows;r++){
  const a=vert(s.kind,s.a,r),b=vert(s.kind,s.b,r),c=vert(s.kind,s.b,r+1),d=vert(s.kind,s.a,r+1),n=normal(s.a),out=cross(sub(at(b),at(a)),sub(at(d),at(a)));
  if(dot(out,n)>=0)extI.push(a,b,c,a,c,d);else extI.push(a,d,c,a,c,b);
 }
 const o=mkm(T,group,'Levin continuous original bonnet and fender nose',ext,extI,mesh.material,extUV,extVis),nn=o.geometry.getAttribute('normal');for(const [id,n]of rearNormals)nn.setXYZ(id,...n);nn.needsUpdate=true;
 let maxJoin=0;for(const [id,n]of rearNormals){const key=[...extIDs].find(([,v])=>v===id)?.[0],src=+key.split(':')[1];maxJoin=Math.max(maxJoin,Math.hypot(...sub(at(id),point(src))))}
 return {clippedForward:full,crossed,originalUnchangedTris:untouched,clippedTris:idx.length/3,cutVertices:edges.size,extensionTriangles:extI.length/3,exactSeam:maxJoin};
}
export function levinOpticPoint(x,y,z,bulb=false){
 const side=x<0?-1:1,c=oldBulbs[side<0?0:1],L=LEVIN_LENS;
 if(bulb){const b=levinOpticPoint(...c,false);return [b[0]+x-c[0],b[1]+y-c[1],b[2]+z-c[2]]}
 return [side*L.cx+(x-side*oldCenter[0])*L.sx,L.cy+(y-oldCenter[1])*L.sy,L.cz+(z-oldCenter[2])*L.sz];
}
export const LEVIN_BULB_CENTERS=Object.freeze(oldBulbs.map(c=>levinOpticPoint(...c)));
export const LEVIN_LENS_AREA=.0295255*LEVIN_LENS.sx*LEVIN_LENS.sy;
export const LEVIN_BEAM_CENTERS=Object.freeze([[-.88337205,-.40209061,-2.10706828],[.1496493,-.4021094,-2.1071057]].map(c=>{
 const old=[c[0]+.3668,c[1]+1.162254-.059643-PIVOT[1],c[2]+.2519465-PIVOT[2]],p=levinOpticPoint(...old);
 return [p[0]-.3668,p[1]+.059643-1.162254,p[2]-.2519465];
}));
function fixedOptics(T,pop,group){
 const names=['Headlights_LampCovers_0','Headlights_LampCovers_0__OpticalReflection','Headlights_Reflector_0'],o=names.map(n=>pop.getObjectByName(n));if(o.some(q=>!q))throw Error('Levin authentic donor optical meshes absent');
 guard(o[0]);guard(o[2]);const seen=new Map;
 for(let k=0;k<o.length;k++){
  const m=o[k],g=m.geometry;let geo=seen.get(g);
  if(!geo){
   const pos=g.getAttribute('position'),norm=g.getAttribute('normal'),a=g.getAttribute('aeLampBulb'),p=new Float32Array(pos.count*3),n=new Float32Array(pos.count*3);
   for(let i=0;i<pos.count;i++){const bulb=!!(a&&a.getX(i)>.5),v=levinOpticPoint(...vecPos(pos,i),bulb),no=vecPos(norm,i),nn=bulb?unit(no):unit([no[0]/LEVIN_LENS.sx,no[1]/LEVIN_LENS.sy,no[2]/LEVIN_LENS.sz]);p.set(v,3*i);n.set(nn,3*i)}
   geo=g.clone();geo.setAttribute('position',new T.Attr(p,3));geo.setAttribute('normal',new T.Attr(n,3));geo.computeBoundingSphere();seen.set(g,geo);
  }
  m.geometry=geo;m.name=['LevinFixedHeadlampGlass','LevinFixedHeadlampReflection','LevinFixedReflectorAndH4'][k];m.visible=true;m.position.set(0,0,0);m.quaternion.identity();m.scale.setScalar(1);group.add(m);
 }
 return o;
}
// Batch only newly authored opaque fascia sheets by their exact native material.
// No source body, reflector, lens, optical twin, wheel, or animated object is merged.
function batchLevinFascia(T,group,panels,materials){
 const batches=[],owner=new Map();
 for(const o of panels)if(o.isMesh&&materials.has(o.material)){
  const m=o.material,g=o.geometry,p=o.position,q=o.quaternion,s=o.scale;
  if(m.transparent||m.transmission>0||o.material!==m||!o.castShadow||!o.receiveShadow||!o.visible||o.renderOrder!==0||
   p.x!==0||p.y!==0||p.z!==0||q.x!==0||q.y!==0||q.z!==0||q.w!==1||s.x!==1||s.y!==1||s.z!==1||
   g.groups.length||g.drawRange.start!==0||g.drawRange.count!==Infinity||Object.keys(g.morphAttributes).length)
   throw Error('Levin fascia batch source invariant '+o.name);
  if(!owner.has(m))owner.set(m,[]);owner.get(m).push(o);
 }
 let oldDraws=0,newDraws=0,triangles=0,vertices=0;
 for(const [mat,items]of owner){
  oldDraws+=items.length;newDraws++;
  const first=items[0],attrs=Object.keys(first.geometry.attributes).sort(),components=[];
  if(attrs.join(',')!=='aeSelfVis,normal,position,uv')throw Error('Levin fascia attribute layout');
  let n=0,k=0;for(const o of items){
   const g=o.geometry,p=g.getAttribute('position');
   if(o.layers.mask!==first.layers.mask||o.frustumCulled!==first.frustumCulled||Object.keys(g.attributes).sort().join(',')!==attrs.join(',')||!g.index)
    throw Error('Levin fascia batch geometry invariant '+o.name);
   components.push({ordinal:panels.indexOf(o),name:o.name,vertexStart:n,vertexCount:p.count,indexStart:k,indexCount:g.index.count});
   n+=p.count;k+=g.index.count;
  }
  const dst=new T.Geometry();
  for(const name of attrs){
   const a=first.geometry.getAttribute(name),v=new a.array.constructor(n*a.itemSize);
   for(let j=0;j<items.length;j++){const b=items[j].geometry.getAttribute(name),part=components[j];
    if(b.isInterleavedBufferAttribute||b.array.constructor!==a.array.constructor||b.itemSize!==a.itemSize||b.normalized!==a.normalized||b.count!==part.vertexCount)throw Error('Levin fascia batch attribute '+name);
    v.set(b.array,part.vertexStart*a.itemSize);
   }
   dst.setAttribute(name,new T.Attr(v,a.itemSize,a.normalized));
  }
  const indices=new (n>65535?Uint32Array:Uint16Array)(k);
  for(let j=0;j<items.length;j++){const src=items[j].geometry.index,part=components[j];for(let i=0;i<src.count;i++)indices[part.indexStart+i]=src.getX(i)+part.vertexStart;}
  dst.setIndex(new T.Attr(indices,1));dst.computeBoundingSphere();
  const merged=new T.Mesh(dst,mat);merged.name='Levin static fascia batch: '+mat.name;merged.castShadow=first.castShadow;merged.receiveShadow=first.receiveShadow;merged.renderOrder=first.renderOrder;merged.layers.mask=first.layers.mask;merged.frustumCulled=first.frustumCulled;
  merged.userData.levinFasciaParts=components;
  for(const o of items){group.remove(o);o.geometry.dispose();}group.add(merged);
  triangles+=k/3;vertices+=n;batches.push({material:mat.name,sourceMeshes:items.length,triangles:k/3,vertices:n});
 }
 if(oldDraws!==35||newDraws!==5)throw Error('Levin authored fascia batch count '+oldDraws+' '+newDraws);
 return {before:oldDraws,after:newDraws,reduction:oldDraws-newDraws,triangles,vertices,batches};
}
function frontPanels(T,group,paint,ops){
 const firstAuthored=group.children.length;
 const charcoal=new T.Material({name:'Levin charcoal thermostatic grille',color:0x202426,roughness:.66,metalness:.02,side:2});
 const rubber=new T.Material({name:'Levin headlamp gasket',color:0x111417,roughness:.77,metalness:0,side:2});
 const brass=new T.Material({name:'Levin aged fine gold grille trim',color:0xb38842,roughness:.42,metalness:.7,side:2});
 const chrome=new T.Material({name:'Levin lamp surround satin metal',color:0xa8adb0,roughness:.31,metalness:.72,side:2});
 const bowl=new T.Material({name:'Levin clear marker faceted reflector',color:0xb7bfc2,roughness:.25,metalness:.8,side:2});
 const amberBowl=new T.Material({name:'Levin amber side reflector',color:0xcc711c,roughness:.31,metalness:.45,side:2});
 for(const m of [charcoal,rubber,brass,chrome,bowl,amberBowl])ops.radiance(m);
 function sheet(name,rows,mat){
  const p=rows.flat().flat(),i=[],n=rows[0].length;for(let y=0;y<rows.length-1;y++)for(let x=0;x<n-1;x++){const a=y*n+x,b=a+1,c=b+n,d=a+n;i.push(a,d,c,a,c,b)}return mkm(T,group,name,p,i,mat);
 }
 function rect(name,x0,x1,y0,y1,z,mat){return sheet(name,[[[x0,y0,z],[x1,y0,z]],[[x0,y1,z],[x1,y1,z]]],mat)}
 function frame(name,x0,x1,y0,y1,z,w,mat){rect(name+' top',x0,x1,y1-w,y1,z,mat);rect(name+' bottom',x0,x1,y0,y0+w,z,mat);rect(name+' inner',x0,x0+w,y0+w,y1-w,z,mat);rect(name+' outer',x1-w,x1,y0+w,y1-w,z,mat)}
 // Continuous front hood hem, using the exact newly shaped upper edge.
 const xs=Array.from({length:33},(_,i)=>-.666+i*1.332/32);
 sheet('Levin rolled painted bonnet hem',[xs.map(x=>[x,hoodTop(x),-1.895+.010*(Math.abs(x)/.666)**6]),xs.map(x=>[x,hoodTop(x)-.010,-1.898+.010*(Math.abs(x)/.666)**6])],paint);
 sheet('Levin upper fascia recessed hood shut shadow',[xs.map(x=>[x,Math.min(.711,hoodTop(x)-.012),-1.880+.004*(Math.abs(x)/.666)**4]),xs.map(x=>[x,hoodTop(x)-.004,-1.880+.004*(Math.abs(x)/.666)**4])],rubber);
 // Painted bumper top band above the existing authentic lower bumper/signal lamps.
 const bxs=[-.77,-.74,-.69,-.60,-.42,-.22,0,.22,.42,.60,.69,.74,.77];
 function bz(x){const t=Math.abs(x)/.77;return -1.965+.082*t**6}
 sheet('Levin body-colour bumper top strip',[bxs.map(x=>[x,.526,bz(x)]),bxs.map(x=>[x,.549,bz(x)-.001]),bxs.map(x=>[x,.557,bz(x)+.009])],paint);
 // Recessed original early GT-APEX thermostatic grille, closed fins with fine gold bars.
 rect('Levin grille recess',-.373,.373,.555,.713,-1.880,rubber);
 frame('Levin centre grille rubber surround',-.373,.373,.557,.716,-1.899,.009,rubber);
 for(const [a,b] of [[-.358,-.225],[-.222,.222],[.225,.358]]){
  sheet('Levin upper thermostatic grille panel',[[[a,.637,-1.891],[b,.637,-1.891]],[[a,.704,-1.894],[b,.704,-1.894]]],charcoal);
  sheet('Levin lower thermostatic grille panel',[[[a,.569,-1.895],[b,.569,-1.895]],[[a,.633,-1.891],[b,.633,-1.891]]],charcoal);
 }
 rect('Levin upper fine gold grille stripe',-.360,.360,.689,.6912,-1.901,brass);rect('Levin lower fine gold grille stripe',-.360,.360,.571,.5732,-1.901,brass);
 // Original geometric LEVIN lettering, not OEM logo bitmap or copied decal.
 const glyph={L:['1000','1000','1000','1000','1000','1000','1111'],E:['11111','10000','10000','11110','10000','10000','11111'],V:['10001','10001','10001','10001','01010','01010','00100'],I:['111','010','010','010','010','010','111'],N:['10001','11001','10101','10011','10001','10001','10001']};
 const gp=[],gi=[],cell=.0032,word='LEVIN',gw=[...word].reduce((s,k)=>s+glyph[k][0].length+1,0)-1;
 let off=-gw*cell*.5;
 for(const ch of word){const a=glyph[ch];for(let y=0;y<7;y++)for(let x=0;x<a[y].length;x++)if(a[y][x]==='1'){const X=off+x*cell,Y=.648-y*cell,k=gp.length/3;gp.push(X,Y,-1.902,X+cell,Y,-1.902,X+cell,Y-cell,-1.902,X,Y-cell,-1.902);gi.push(k,k+1,k+2,k,k+2,k+3)}off+=(a[0].length+1)*cell;}
 mkm(T,group,'Levin original raised geometric name badge',gp,gi,brass);
 for(const side of [-1,1]){
  const x0=side<0?-.669:.368,x1=side<0?-.368:.669;
  frame('Levin fixed rectangular black housing '+side,x0,x1,.551,.718,-1.894,.008,rubber);
  frame('Levin fixed rectangular satin glass rim '+side,x0+.006,x1-.006,.556,.714,-1.899,.0026,chrome);
  // Real depth backing for the original licensed wide fixed optical bowls.
  rect('Levin fixed headlamp recessed housing '+side,x0,x1,.553,.714,-1.787,rubber);
 }
 // Sculpted wraparound corner lenses: clear with a narrow amber side aperture.
 const clear=new T.Physical({name:'Levin clear corner lens',color:0xe3e7e9,metalness:0,roughness:.14,ior:1.49,transmission:1,side:2});
 const amber=new T.Physical({name:'Levin amber side marker lens',color:0xd88022,metalness:0,roughness:.16,ior:1.49,transmission:1,side:2});
 const cp=ops.splitLens(clear),ap=ops.splitLens(amber);for(const m of [...cp,...ap])ops.radiance(m);
 function wrapPoint(t,side){
  const a=[[.663,-1.895],[.691,-1.881],[.720,-1.856],[.746,-1.827],[.760,-1.802],[.764,-1.791]],u=clamp(t,0,1)*(a.length-1),j=Math.min(a.length-2,Math.floor(u)),v=u-j;
  return [side*(a[j][0]+(a[j+1][0]-a[j][0])*v),a[j][1]+(a[j+1][1]-a[j][1])*v];
 }
 function wrap(side,t0,t1,mat,back,name){
  const rows=[],N=24;for(let y=0;y<=8;y++){const row=[];for(let i=0;i<=N;i++){const t=t0+(t1-t0)*i/N,[x,z]=wrapPoint(t,side),rib=back?0:.0008*(i%2?1:0);row.push([x-side*(back?.009:0),.564+y/8*.140,z+(back?.012:-rib)])}rows.push(row)}
  return sheet(name,rows,mat);
 }
 for(const side of [-1,1])for(const [t0,t1,filters,back,name] of [[0,.82,cp,bowl,'clear'],[.83,1,ap,amberBowl,'amber']]){
  wrap(side,t0,t1,back,true,'Levin '+name+' corner reflector '+side);
  const m=wrap(side,t0,t1,filters[0],false,'Levin '+name+' corner glass '+side);m.castShadow=false;const twin=m.clone(false);twin.name=m.name+' reflection';twin.material=filters[1];twin.renderOrder=m.renderOrder+1;twin.castShadow=false;group.add(twin);
 }
 return batchLevinFascia(T,group,group.children.slice(firstAuthored),new Set([paint,rubber,charcoal,brass,chrome]));
}
export function installLevinFront(T,body,shell,pop,ops){
 if(!body||!shell||!pop||body.getObjectByName('LevinFixedFront'))throw Error('Levin front conversion source lifecycle');
 const mandatory=n=>{const o=body.getObjectByName(n);if(!o)throw Error('Levin source node '+n);return o};
 const primary=mandatory('CarBody_Primary_0'),group=new T.Group();group.name='LevinFixedFront';shell.add(group);
 const proof={bonnet:extendPrimary(T,primary,group),filtered:{}};
 for(const [name,seeds,count] of [['CarBody_Trim1_0',[5013,58,291,19011,19094,4917,4949],1710],['CarBody_Trim2_0',[2082,2625],1888],['CarBody_LampCovers_0',[1204,3994],4352],['CarBody_Reflector_0',[436,3085,994,3640,330,2962,817,3437,793,3457],2576]]){
  proof.filtered[name]=filter(T,mandatory(name),seeds,count);
 }
 const frontBadge=mandatory('CarBody_Trueno_0');guard(frontBadge);frontBadge.parent.remove(frontBadge);
 fixedOptics(T,pop,group);pop.parent.remove(pop);
 proof.fasciaBatch=frontPanels(T,group,primary.material,ops);
 proof.fixedHeadlights=2;proof.lensArea=LEVIN_LENS_AREA;proof.beamCenters=LEVIN_BEAM_CENTERS;proof.popupRemoved=!body.getObjectByName('DonorPopups');
 if(!proof.popupRemoved)throw Error('Levin hidden popups remain');
 group.userData.levinFrontProof=proof;body.userData.levinFrontProof=proof;return proof;
}
