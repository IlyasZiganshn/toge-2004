// Physical scene mount used by the unified main-world candidate. Keep original
// root scene/rig/geometry in its published coordinate frame. The geographic
// mesh group is rigidly placed around the original Mikage road, not teleported.
const finite=(...a)=>a.every(Number.isFinite);
const setXYZ=(v,a)=>v.set(a[0],a[1],a[2]);
function meshGeometry(T,mesh){
 if(!mesh||!mesh.positions?.length||!mesh.indices?.length||!mesh.slots||mesh.slots.length*3!==mesh.indices.length||mesh.roadStation.length!==mesh.positions.length/3*4)throw Error('Incomplete exact connector geometry');
 const g=new T.Geometry();
 g.setAttribute('position',new T.Attr(Float32Array.from(mesh.positions),3));
 g.setAttribute('uv',new T.Attr(Float32Array.from(mesh.uv),2));
 g.setAttribute('uv1',new T.Attr(Float32Array.from(mesh.uv),2));
 g.setAttribute('color',new T.Attr(Float32Array.from(mesh.colors),3));
 g.setAttribute('roadStation',new T.Attr(Float32Array.from(mesh.roadStation),4));
 const by=[[],[]];for(let i=0;i<mesh.slots.length;i++){const slot=mesh.slots[i];if(slot!==0&&slot!==1)throw Error('Unexpected connective material');by[slot].push(...mesh.indices.slice(i*3,i*3+3))}
 g.setIndex(by[0].concat(by[1]));g.addGroup(0,by[0].length,0);g.addGroup(by[0].length,by[1].length,1);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function attachUnifiedGeography({T,rootScene,loaded,frame,connector,materials,rootSun,rootHemi}){
 if(!rootScene?.isScene||!loaded?.scene?.isScene||loaded.scene===rootScene||loaded.scene.parent||!frame||!T?.Geometry||!T?.Attr||!T?.Mesh||!T?.Vec||!rootSun||!rootHemi||!loaded.sun||!loaded.hemi||!materials||materials.length!==2)throw Error('Incomplete unified scene assembly');
 if(connector.state?.sourceRegionalFaces!==76426||connector.state.seamErrorM>1e-7||connector.state.overlappingInterior!==0)throw Error('Unverified connector contact');
 const scene=loaded.scene,rootChildren=rootScene.children.slice(),rigParentBefore=T.rig?.parent;
 let road=loaded.connectorRoad??null;
 if(road){if(road.parent!==scene||road.geometry?.index?.count!==connector.indices.length||road.geometry?.attributes?.position?.count!==connector.positions.length/3)throw Error('Pre-attached connector geometry mismatch');}
 else{const geometry=meshGeometry(T,connector);road=new T.Mesh(geometry,materials);scene.add(road)}
 road.name='Mikage–Haruna / modelled continuous connection';road.receiveShadow=true;
 // Geographic master positions are converted into the native original scene
 // coordinate system by the same inverse rigid map used by physics/camera.
 setXYZ(scene.position,frame.inverse([0,0,0]));scene.rotation.set(0,frame.yaw,0);scene.name='Toge / connected Haruna geography';scene.updateMatrix();scene.matrixWorldNeedsUpdate=true;
 // Reject invalid render indices before the first drive can see geography.
 const checked=new Set();scene.traverse(o=>{const g=o.geometry;if(!g||checked.has(g))return;checked.add(g);if(g.index&&(!g.index.isBufferAttribute||!(g.index.array instanceof Uint8Array||g.index.array instanceof Uint16Array||g.index.array instanceof Uint32Array)))throw Error('Invalid native geographic GPU index '+o.name);});
 rootScene.add(scene);rootScene.updateMatrixWorld(true);
 const expected=frame.inverse(connector.positions.slice(0,3)),a0=road.geometry.attributes.position,actual=new T.Vec(a0.getX(0),a0.getY(0),a0.getZ(0)).applyMatrix4(road.matrixWorld),mountError=Math.hypot(actual.x-expected[0],actual.y-expected[1],actual.z-expected[2]);if(!Number.isFinite(mountError)||mountError>.001)throw Error('Unified native scene mount transform mismatch');
 if(rootChildren.some((n,i)=>rootScene.children[i]!==n)||T.rig?.parent!==rigParentBefore)throw Error('Original root geometry or camera ownership changed');
 // The chunk is already fully built. Conservative horizontal bounds cover
 // the measured map, modeled exterior terrain, and connecting road.
 // Outside the original 530m/extended 900m camera radius it cannot contribute
 // visible geometry; spatial render culling avoids drawing every non-frustum
 // native ecology bank in the original menu, without unloading any resources.
 const extent={minX:-1050,minZ:-3700,maxX:3650,maxZ:1650};scene.visible=false;
 function updateVisibility(pose){if(!pose||!Number.isFinite(pose.x)||!Number.isFinite(pose.z))throw Error('Invalid unified visibility pose');const dx=Math.max(extent.minX-pose.x,0,pose.x-extent.maxX),dz=Math.max(extent.minZ-pose.z,0,pose.z-extent.maxZ),d=Math.hypot(dx,dz);scene.visible=d<(scene.visible?1120:1050);return scene.visible;}
 const dome=scene.children.find(o=>o.name==='Haruna / continuous August sky');const originalSky=rootScene.getObjectByName('Mikage / original sky cylinder'),originalSkyVisibility=originalSky?.visible;
 // A remote modeled return lies outside the resident geography cull bounds.
 // Share the exact existing native sky dome, not a new sky, and keep the
 // original hidden when this clone is shown. Maintain one visible sky.
 const returnSky=dome?.clone(false)??null;
 if(returnSky){if(!T.Matrix)throw Error('Native return sky matrix binding');returnSky.name='Mikage / return sky (shared native Haruna dome)';returnSky.visible=false;returnSky.matrixAutoUpdate=false;rootScene.add(returnSky)}
 const regionalSun=loaded.sun,regionalHemi=loaded.hemi;
 // The root uses exactly one native key directional/hemisphere pair.
 // Keep native regional lighting controller as a calculation source, not a
 // duplicate set of visible lights. Copy its shadow parameters explicitly
 // into the actual global sun when using the common regional solar solution.
 regionalSun.visible=false;regionalHemi.visible=false;if(dome)dome.visible=false;
 // Mounted geography stays logically in the same scene. Its world matrix and all static
 // descendants have already been updated once by attachUnifiedGeography. Skip redundant
 // recursion while the whole subtree is outside the original view, re-enable on entry.
 const nativeUpdate=scene.updateMatrixWorld;let dormantSkips=0;
 scene.updateMatrixWorld=function(force){if(!this.visible&&!this.matrixWorldNeedsUpdate){dormantSkips++;return}return nativeUpdate.call(this,force)};
 const saved=new WeakMap();let partnerActive=false;
 const legacyVisual={environment:rootScene.environment,environmentIntensity:rootScene.environmentIntensity,background:rootScene.background,fog:rootScene.fog};const legacyEnvY=rootScene.environmentRotation?.y??0;
 const shadow0=rootSun.shadow,cam0=shadow0.camera;
 const backup={layers:cam0.layers.mask,mapSize:[shadow0.mapSize.x,shadow0.mapSize.y],bounds:[cam0.left,cam0.right,cam0.top,cam0.bottom,cam0.near,cam0.far],normalBias:shadow0.normalBias,bias:shadow0.bias,radius:shadow0.radius,autoUpdate:shadow0.autoUpdate};
 function releaseLegacyShadowLayer(){for(const child of rootScene.children){if(child===scene)continue;child.traverse(o=>{if(saved.has(o)){o.layers.mask=saved.get(o);saved.delete(o)}})}}
 function includeLegacyShadowLayer(){
  // Existing original physical meshes may cast shadows into the shared map.
  // Do not tag regional visible LOD meshes: their native shadow proxies
  // already occupy layer29 and must not be double rendered.
  for(const child of rootScene.children){if(child===scene)continue;child.traverse(o=>{if(o.isMesh&&o.castShadow&&o.layers&&!saved.has(o)){saved.set(o,o.layers.mask);o.layers.enable(29)}})}
 }
 function applySharedRegionalSolar(plan,returnMode=false){
  if(!plan||plan.light!==regionalSun)throw Error('Unexpected native regional solar plan');
  partnerActive=true;includeLegacyShadowLayer();
  regionalSun.visible=false;regionalHemi.visible=false;
  rootSun.visible=true;rootHemi.visible=true;
  rootSun.color.copy(regionalSun.color);rootSun.intensity=regionalSun.intensity;rootHemi.color.copy(regionalHemi.color);rootHemi.groundColor.copy(regionalHemi.groundColor);rootHemi.intensity=regionalHemi.intensity;
  // Regional sun/target are attached to the transformed geographic group.
  // Read world coordinates; do not move the player or original geometry.
  scene.updateMatrixWorld(true);
  rootSun.position.copy(regionalSun.getWorldPosition(new T.Vec()));rootSun.target.position.copy(regionalSun.target.getWorldPosition(new T.Vec()));
  const a=rootSun.shadow,b=regionalSun.shadow,c=a.camera,d=b.camera;
  c.layers.mask=d.layers.mask;[c.left,c.right,c.top,c.bottom,c.near,c.far]=[d.left,d.right,d.top,d.bottom,d.near,d.far];c.updateProjectionMatrix();
  a.mapSize.copy(b.mapSize);a.normalBias=b.normalBias;a.bias=b.bias;a.radius=b.radius;a.autoUpdate=false;a.needsUpdate=!!plan.refresh;
  rootSun.castShadow=!!plan.enabled;
  // The root Scene is the only scene rendered. Its global environment/fog
  // must use the chosen common clock/solar state; nested Scene backgrounds
  // are deliberately not relied on.
  rootScene.environment=scene.environment;rootScene.environmentIntensity=scene.environmentIntensity;rootScene.environmentRotation.y=frame.yaw+(scene.environmentRotation?.y??0);rootScene.fog=scene.fog;if(originalSky)originalSky.visible=false;
  if(dome)dome.visible=!returnMode;
  if(returnSky){returnSky.visible=!!returnMode;if(returnMode){dome.updateWorldMatrix(true,false);rootScene.updateWorldMatrix(true,false);returnSky.matrix.copy(new T.Matrix().copy(rootScene.matrixWorld).invert()).multiply(dome.matrixWorld);returnSky.matrixWorldNeedsUpdate=true}}
  return {...plan,light:rootSun};
 }
 function restoreOriginalLighting(){
  if(!partnerActive)return;
  partnerActive=false;regionalSun.visible=false;regionalHemi.visible=false;if(dome)dome.visible=false;if(returnSky)returnSky.visible=false;releaseLegacyShadowLayer();
  const a=rootSun.shadow,b=a.camera;b.layers.mask=backup.layers;a.mapSize.set(...backup.mapSize);
  [b.left,b.right,b.top,b.bottom,b.near,b.far]=backup.bounds;b.updateProjectionMatrix();
  a.normalBias=backup.normalBias;a.bias=backup.bias;a.radius=backup.radius;a.autoUpdate=backup.autoUpdate;a.needsUpdate=true;
  Object.assign(rootScene,legacyVisual);rootScene.environmentRotation.y=legacyEnvY;if(originalSky)originalSky.visible=originalSkyVisibility;
  // The original native frame's own lighting code restores time-dependent
  // colour, intensity, atmosphere and root solar camera before its render.
 }
 return Object.freeze({scene,road,rootScene,applySharedRegionalSolar,restoreOriginalLighting,includeLegacyShadowLayer,
  updateVisibility,renderPoint(p){return frame.inverse(p)},renderHeading(h){return frame.inverseHeading(h)},
  get dormantMatrixSkips(){return dormantSkips},get geometryMountErrorM(){return mountError},
  get originalChildrenPreserved(){return rootChildren.every(n=>n.parent===rootScene)},
  get sameScene(){return scene.parent===rootScene&&T.rig?.parent===rigParentBefore},
  get lightsUnique(){return !regionalSun.visible&&!regionalHemi.visible&&rootSun.visible&&rootHemi.visible}
 });
}
