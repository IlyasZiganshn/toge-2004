/**
 * QA candidate for a rare existing decorative native village HOUSE slot.
 * Actual downloaded Old Japanese Store by Frid.blend (CC BY 4.0).
 * No added world area, route, physics or functional store/fuel changes.
 * Preserve native footprint and grounding; fail closed to original house.
 */
export function fitSourceVillageStore({Group,Box,Vector,source,target}){
 if(!source||!target)throw Error('Source and original house unavailable');
 const model=source.clone(true),targetProbe=target.clone(true),box=new Box,ref=new Box;
 targetProbe.updateMatrixWorld(true);model.updateMatrixWorld(true);
 ref.setFromObject(targetProbe,true);box.setFromObject(model,true);
 const a=box.getSize(new Vector),b=ref.getSize(new Vector),mid=box.getCenter(new Vector),dest=ref.getCenter(new Vector);
 if(![a.x,a.y,a.z,b.x,b.y,b.z].every(x=>Number.isFinite(x)&&x>.5))throw Error('Invalid native decor bounds');
 const sx=b.x/a.x,sz=b.z/a.z,sy=Math.min(sx,b.y/a.y);
 if(Math.min(sx,sy,sz)<.45||Math.max(sx,sy,sz)>1.3||Math.max(sx,sy,sz)/Math.min(sx,sy,sz)>1.6)throw Error('Source storefront does not fit native decorative parcel');
 const root=new Group;root.name='Licensed old Japanese store (decorative native slot)';
 const transformed=new Group;transformed.add(model);transformed.scale.set(sx,sy,sz);
 transformed.position.set(dest.x-mid.x*sx,ref.min.y-box.min.y*sy,dest.z-mid.z*sz);root.add(transformed);
 let triangles=0,draws=0,materials=new Set;
 model.traverse(o=>{if(!o.isMesh)return;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;draws++;o.castShadow=true;o.receiveShadow=true;const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)materials.add(m)});
 if(triangles!==498||draws!==3||materials.size!==2)throw Error('Exact source store geometry census changed');
 for(const m of materials){if(m.name==='material'){m.roughness=.78;m.metalness=0;m.needsUpdate=true}}
 root.updateMatrixWorld(true);const fit=new Box().setFromObject(root,true);
 const eps=.005;
 if(Math.abs(fit.min.y-ref.min.y)>eps||fit.min.x<ref.min.x-eps||fit.max.x>ref.max.x+eps||fit.min.z<ref.min.z-eps||fit.max.z>ref.max.z+eps||fit.max.y>ref.max.y+eps)throw Error('Source store exceeds native decorative slot envelope');
 root.userData.sourceVillageStore={source:'Frid.blend CC BY 4.0 source GLB',triangles,draws,materials:materials.size,scales:[sx,sy,sz],originalBounds:[ref.min.toArray(),ref.max.toArray()],fittedBounds:[fit.min.toArray(),fit.max.toArray()],footprintContained:true,frontRoughness:.78};
 return root;
}
