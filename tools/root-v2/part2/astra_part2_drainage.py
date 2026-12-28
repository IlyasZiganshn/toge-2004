"""Attach two genuine concrete cross-drain assets to the native road-cell life cycle."""
MODULES=("astra-part2-drainage.mjs",)
def patch(source, once):
    source=once(source,"function*ie(e,t){function r(r,i,a=2,o=``){",
        """const __part2DrainLining=w.clone();__part2DrainLining.name='Original cross-drain damp interior';
__part2DrainLining.color.multiplyScalar(.57);__part2DrainLining.roughness=.94;
function __part2InstallDrain(cell,group){
 const ground=(s,x)=>n(s,x).y+rootGroundContact(n,s,x,-.05+Math.sign(x)*Math.max(0,Math.abs(x)-8.6)*.62);
 const list=__part2DrainCell(cell,n,ground,ck===2004&&cell>=0&&cell<32);
 for(const {plan,geometry} of list){
  for(const [name,data,mat] of [
    ['Reinforced concrete cross-drain and headwall',geometry.concrete,w],
    ['Hollow damp culvert lining',geometry.inside,__part2DrainLining],
    ['Rain-fed downhill chute film',geometry.water,T]]){
   if(!data.indices.length)continue;
   const g=new xo();g.setAttribute('position',new q(data.positions,3));g.setAttribute('uv',new q(data.uvs,2));g.setIndex(data.indices);g.computeVertexNormals();
   const mesh=new J(g,mat);mesh.name=name+' / '+plan.station;mesh.castShadow=mat!==T;mesh.receiveShadow=true;
   mesh.userData.part2Drain={station:plan.station,grade:plan.grade,cover:plan.cover,drop:plan.drop};
   group.add(mesh);
  }
 }
}
function*ie(e,t){function r(r,i,a=2,o=``){""")
    source=once(source,"h.receiveShadow=true;t.add(h)})(),yield,S3(e*64+2)===`bore`)",
        "h.receiveShadow=true;t.add(h)})(),yield,__part2InstallDrain(e,t),S3(e*64+2)===`bore`)")
    return "import {drainCell as __part2DrainCell} from './astra-part2-drainage.mjs';\n"+source
