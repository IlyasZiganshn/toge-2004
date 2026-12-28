"""Part II §13: replace the near-road painted grass banners with original 3-D clumps.

The native Haruna tree, drift, fern and scanned material assets remain pinned.
Only grass geometry/material, wind and these two planted-edge roots change.
"""
MODULES=("astra-part2-botany.mjs",)
INTRO='''import {buildVergeGrass,vergeVariant,installGrassWind} from "./astra-part2-botany.mjs";
'''
BANK='''__vergeClock={value:0},
__vergeBanks=Array.from({length:6},(_,v)=>{
  const b=buildVergeGrass(v),geometry=new xo();
  geometry.setAttribute("position",new q(b.position,3));
  geometry.setAttribute("color",new q(b.color,3));
  geometry.setAttribute("uv",new q(b.uv,2));
  geometry.setIndex(b.indices);geometry.computeVertexNormals();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  // Allow the entire bounded wind excursion in the native world culler.
  geometry.boundingBox.expandByScalar(.065);geometry.boundingSphere.radius+=.065;
  const material=installGrassWind(oe(new Y({name:"Haruna native folded grass "+v,
    vertexColors:true,roughness:.87,metalness:0,side:2})),__vergeClock,true);
  const plant=I(geometry,material,400,true);
  const mesh=F[F.length-1];mesh.name="Haruna rooted 3-D grass clump "+v;
  mesh.receiveShadow=true;mesh.castShadow=true;
  mesh.customDepthMaterial=installGrassWind(new nm({depthPacking:ut,side:2}),__vergeClock,false);
  return plant;
}),
pe=(pos,sx,sy,sz,yaw,tint=0xffffff)=>{
  const v=vergeVariant(pos.x,pos.z);
  __vergeBanks[v.variant](pos,sx*v.width,sy*v.height,sz*v.width,yaw,tint);
}'''

def patch(source,once):
    start='pe=I(j,new tm({side:2,alphaTest:.42,map:wE(512,128'
    end=',me=e=>I(j,new Y({map:e,alphaTest:.45'
    if source.count(start)!=1 or source.count(end)!=1:
        raise ValueError("Expected the single native verge grass billboard")
    i=source.index(start);j=source.index(end,i)
    if j-i>1500:raise ValueError("Unrecognized verge grass billboard definition")
    source=once(source,source[i:j],BANK)
    source=once(source,'ae.value=v9.value=s,R.value=+!!r;let c=Math.floor(t/32);',
        'ae.value=v9.value=s,R.value=+!!r,__vergeClock.value=performance.now()*.001;let c=Math.floor(t/32);')
    # The old card was centered above ground; the replacement is rooted at y=0.
    # Retain all original chainage, offsets, random-number consumption and yaw.
    source=once(source,'pe(m(t,n,Math.max(0,n-8)*.6+.12)',
        'pe(m(t,n,rootGroundContact(rootNearTerrainPoint,t,n,Math.max(0,n-8)*.6)-.012)')
    source=once(source,'pe(m(r,n*(4.9+a()),.26)',
        'pe((off=>m(r,off,rootGroundContact(rootNearTerrainPoint,r,off,0)-.012))(n*(4.9+a()))')
    return INTRO+source

