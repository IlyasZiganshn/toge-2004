// The two original residences occupy documented long-established settlement
// pockets only. All world coordinates are measured against the existing R7A
// terrain, road exclusions, full cedar layout and approved localized herbs.
// No road geometry / dynamics / existing plant positions are modified.
const sites=[{id:'A',x:-25.72,z:24.26},{id:'E',x:81.08,z:-81.57}],SHADOW_LAYER=29;
export function installResidences(T,scene,model){
 if(!model?.getObjectByName)throw Error('Residential Blender scene was not loaded');
 const stage=new T.Group();stage.name='Shakemachi / two local period-informed residences';
 const states=sites.map(p=>{
   const nodes=[0,1,2].map(n=>model.getObjectByName(p.id+'_LOD'+n));
   if(nodes.some(n=>!n))throw Error('Residential LOD group missing '+p.id);
   for(const node of nodes){
     node.traverse(m=>{if(m.isMesh){m.receiveShadow=true;m.castShadow=false}});
   }
   // Fixed shell shadow at the middle geometry. It includes true solid roof
   // and wall silhouettes, not a second visual model. Matches the regional
   // light camera's dedicated existing caster layer; its visibility never
   // depends on the viewing camera or visual LOD.
   const shadow=nodes[1].clone(true);shadow.name='Haruna residence static solar caster '+p.id;
   shadow.traverse(m=>{m.layers.set(SHADOW_LAYER);if(m.isMesh){m.castShadow=true;m.receiveShadow=false}});
   stage.add(shadow);
   return {...p,nodes,level:-1};
 });
 stage.add(model);scene.add(stage);
 function update(x,z){
   for(const p of states){
     const d=Math.hypot(x-p.x,z-p.z);
     let level=p.level;
     if(level===0)level=d>68?(d>170?2:1):0;
     else if(level===1)level=d<58?0:d>170?2:1;
     else level=d<58?0:d<150?1:2;
     if(level===p.level)continue;p.level=level;p.nodes.forEach((n,i)=>{n.visible=i===level});
   }
 }
 update(-17.08613375243249,51.54797066674941);
 return {group:stage,update,snapshot:()=>states.map(p=>({id:p.id,level:p.level,x:p.x,z:p.z,activeMeshes:p.nodes[p.level].children.length}))};
}
