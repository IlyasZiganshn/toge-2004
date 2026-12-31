import {alternateWorld} from './alternate-world-integration-earliest-871c5588c8c88074.mjs';
// One physical world controller. Existing render adapters are called by the
// native main frame loop; chart transitions never allocate/replace the car,
// change URL/document, or initiate a menu route. Candidate integration API.
import {rigidWorldFrame,makeLegacyProjection,createJoinedContact,poseFromLegacy,enterLegacyChart} from './legacy-world-contact.mjs';
import {createLegacySurveySampler} from './native-survey-contact.mjs';
import {createJourney,readWorldCheckpoint,importLegacyCheckpoint} from './unified-journey.mjs';
import {MIKAGE_SOUTH_FRAME} from './mikage-south-connector.mjs';
import {createResidentVisualLifecycle} from './resident-visual-lifecycle.mjs';
import {attachUnifiedGeography} from './mount-world-perf-return-c9f51eddda627d68.mjs';
const frame=rigidWorldFrame(MIKAGE_SOUTH_FRAME.translation,MIKAGE_SOUTH_FRAME.yaw);
export function createResidentUnifiedMainController({T,rootScene,residentRoads,earlyFallback,legacyCourse,legacySurface,legacyClearance,nativeRoadIndex,rootSun,rootHemi,prepareLegacyView,driveStep,rootRig,saveFuel,loadFuel,saveTread,loadTread,residentPhysics,returnLoop,initialStation=0}){
 if(!T||!rootScene||!residentRoads?.scene||!earlyFallback?.loaded||earlyFallback.scene!==residentRoads.scene||typeof prepareLegacyView!=='function'||typeof driveStep!=='function'||!residentPhysics)throw Error('Incomplete early resident world context');
 const loaded=earlyFallback.loaded,connector=residentRoads.connector,connectorMaterials=residentRoads.connectorMaterials;
 // Original preliminary negative road is retained, including the native
 // reverse allowance. End at station2048 because the connector owns +s.
 const projection=makeLegacyProjection(legacyCourse,frame,{from:-100,to:2048,step:2,cell:16,maxLateral:12});
 const sampler=createLegacySurveySampler({index:nativeRoadIndex,scene:rootScene});
 // Resident exact physics is the permanent provider; no full regional net
 // or visual generator is consulted here or at a subsequent promotion.
 const layers=residentPhysics.header?.layers,expected=[['native',72376],['north-turn',664],['south-turn',640],['parking',2746],['connector',8812]];
 if(!Array.isArray(layers)||layers.length!==expected.length||expected.some(([name,faces],i)=>layers[i].name!==name||layers[i].faces!==faces)||typeof residentPhysics.regional?.hit!=='function'||typeof residentPhysics.connector?.hit!=='function')throw Error('Wrong resident physics asset');
 // Preserve old joined provider and precedence exactly. Sample the real
 // original negative mesh only outside the old cap; new return uses packed
 // mesh contacts in native coordinates and the same rigid world frame.
 if(!returnLoop?.assertAttached())throw Error('Missing native Mikage return geometry');
 const originalWorldContact=createJoinedContact({legacy:projection,lookupLegacyTriangle:sampler.hit,legacySurface,legacyClearance,connector:residentPhysics.connector,regional:residentPhysics.regional});
 const negativeProjection=makeLegacyProjection(legacyCourse,frame,{from:-192,to:-100,step:2,cell:16,maxLateral:12});
 const none={hit:()=>null},negativeContact=createJoinedContact({legacy:negativeProjection,lookupLegacyTriangle:sampler.hit,legacySurface,legacyClearance,connector:none,regional:none}),returnContact=returnLoop.makeContact(frame);
 const alternate=alternateWorld().contact; if(!earlyFallback.loaded.alternateVisual)throw Error('Missing alternate exact visible geometry');const worldContact=Object.freeze({hit(x,z){return originalWorldContact.hit(x,z)??negativeContact.hit(x,z)??returnContact.hit(x,z)??alternate.hit(x,z)}});
 if(loaded.scene!==residentRoads.scene||loaded.connectorRoad!==residentRoads.connectorRoad||loaded.connectorMaterials!==connectorMaterials)throw Error('Resident art/road identity mismatch');
 const visuals=createResidentVisualLifecycle({scene:loaded.scene,roads:residentRoads,adapter:earlyFallback});
 const mount=attachUnifiedGeography({T:{...T,rig:rootRig},rootScene,loaded,frame,connector,materials:connectorMaterials,rootSun,rootHemi});
 const defaultWorldPose=poseFromLegacy({s:Math.max(-100,Math.min(2047.999999,initialStation)),x:-2,yaw:0},projection,{travel:0});
 let ride=null,legacyHint=0,lastContact=null;
 function prepLegacy(station,onAlternate=false){
  // Call the existing Mikage mesh streamer; no replacement road is invented.
  const v=prepareLegacyView(Math.max(-192,Math.min(2047.999999,station)),onAlternate);
  sampler.prepare(station,v?.version??null);legacyHint=station;
 }
 function sourcePose(p){return projection.project(p.x,p.z,{hint:legacyHint,limit:12})??negativeProjection.project(p.x,p.z,{hint:legacyHint,limit:12})}
 function alternatePose(p,old){const q=alternate.hit(p.x,p.z);return q&&(!old||Math.abs(old.lateral)>legacyClearance(old.s,old.lateral)+.001)?q:null}
 function physicalContactInRender(x,z){
  const [px,,pz]=frame.position([x,0,z]),q=worldContact.hit(px,pz);
  if(!q)return null;
  const local=frame.inverse([px,q.y,pz]),c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);
  return {...q,y:local[1],normalX:c*q.normalX+s*q.normalZ,normalZ:-s*q.normalX+c*q.normalZ};
 }
 function startOriginal(car,{id,station=car.s,offset=car.x,yaw=car.yaw,departure=1427,elapsed=0,weather=1,travel=0}={}){
  if(ride)throw Error('Journey already active');prepLegacy(station);
  const p=poseFromLegacy({s:station,x:offset,yaw},projection,{travel});
  ride=createJourney({car,pose:p,contact:worldContact,id,departure,elapsed,weather,saveFuel,loadFuel,saveTread,loadTread});lastContact=worldContact.hit(p.x,p.z);visuals.releaseResume();return ride;
 }
 function resume(car,q){
  if(ride||!q?.pose)throw Error('Invalid resume request');
  const old=sourcePose(q.pose),ap=alternatePose(q.pose,old);if(ap)prepLegacy(ap.legacyStation,true);else if(old)prepLegacy(old.s);else prepLegacy(returnContact.hit(q.pose.x,q.pose.z)?-192:2048);
  const source=worldContact.hit(q.pose.x,q.pose.z)?.source;if(!source)throw Error('Saved native contact absent');if(source!=='mikage'&&source!=='mikage-return')visuals.assertResume(q.pose);
  ride=createJourney({car,pose:q.pose,contact:worldContact,id:q.id,departure:q.departure,elapsed:q.elapsed,weather:q.weather,saveFuel,loadFuel,saveTread,loadTread});
  if(!ride.restore(q)){ride=null;throw Error('Rejected native world checkpoint')}
  lastContact=worldContact.hit(ride.pose.x,ride.pose.z);visuals.releaseResume();return ride;
 }
 function tick(dt,controls){
  if(!ride)return null;
  const old=sourcePose(ride.pose),ap=lastContact?.arm===alternate.arm?lastContact:alternatePose(ride.pose,old);
  if(ap)prepLegacy(ap.legacyStation,true);else if(old)prepLegacy(old.s);else if(lastContact?.source==='mikage-return'||returnContact.hit(ride.pose.x,ride.pose.z))prepLegacy(-192);else if(lastContact?.source==='connector')prepLegacy(2048);
  const result=ride.tick(dt,controls,(net,p,c,step,ctrl)=>{
   c.autoClutch=c.auto||!!ctrl.autoClutch;c.clutchPedal=+!!ctrl.clutch;
   driveStep(net,p,c,step,ctrl.gas,ctrl.brake,ctrl.steer,ctrl.hand,ctrl.wet??0);
  });
  lastContact=worldContact.hit(ride.pose.x,ride.pose.z);if(!lastContact)throw Error('Lost unified road');
  return result;
 }
 function frameState(){
  if(!ride)return null;
  const p=ride.pose,contact=worldContact.hit(p.x,p.z);if(!contact)throw Error('Lost physical world pose');mount.updateVisibility(p);
  // Translation/rotation alone preserve absolute pose and velocity; original
  // render adapter reads native chart coordinates, regional adapter reads
  // the same pose in the original render coordinates. No teleport.
  const local=mount.renderPoint([p.x,contact.y,p.z]),heading=mount.renderHeading(p.heading),chart=contact.source==='mikage'?sourcePose(p):null;
  if(chart){const yaw=Math.atan2(Math.sin(p.heading-chart.heading),Math.cos(p.heading-chart.heading));Object.assign(ride.car,{s:chart.s,x:chart.lateral,yaw});legacyHint=chart.s}
  const grade=contact.normalX*Math.sin(p.heading)-contact.normalZ*Math.cos(p.heading);
  return {car:ride.car,pose:p,renderPose:{x:local[0],z:local[2],heading,travel:p.travel},renderY:local[1],grade,contact,legacyChart:chart,minute:ride.minute,elapsed:ride.seconds,contactInRender:physicalContactInRender};
 }
 function syncRegional(sceneState,now,quality,dt){
  const runtime=earlyFallback.loaded,p=sceneState.pose,h=sceneState.contact;
  if(h.source==='mikage-return'||h.arm===alternate.arm&&!mount.scene.visible)return runtime.daylight.update(p,h.y,now,quality,dt);
  runtime.residences?.update?.(p.x,p.z);runtime.serviceFrontage?.update?.(p.x,p.z);runtime.ecology?.update?.(p.x,p.z,p.heading,sceneState.car.v);runtime.lakeLot?.update?.(p.x,p.z);
  if(runtime.house){const range=Math.hypot(p.x-runtime.house.x,p.z-runtime.house.z),old=runtime.frontageLevel,lod=range<48||(old===0&&range<55)?0:range<100||(old!==2&&range<115)?1:2;if(lod!==old){runtime.frontageLevel=lod;runtime.models?.forEach((m,i)=>m.visible=i===lod)}}
  const solar=runtime.daylight.update(p,h.y,now,quality,dt);
  runtime.serviceFrontage?.setNight?.(solar?.night??0);
  return solar;
 }
 function importOriginalSave(q,opts={}){if(q?.position>=projection.from&&q?.position<=projection.to)prepLegacy(q.position);return importLegacyCheckpoint(q,projection,worldContact,opts)}
 function resumeContact(q){if(!q?.pose)throw Error('Invalid saved resume preflight');const old=sourcePose(q.pose),ap=alternatePose(q.pose,old);if(ap)prepLegacy(ap.legacyStation,true);else if(old)prepLegacy(old.s);else prepLegacy(returnContact.hit(q.pose.x,q.pose.z)?-192:2048);const source=worldContact.hit(q.pose.x,q.pose.z)?.source;if(!source)throw Error('Saved native contact absent');return source}
 function resumeReady(q){try{const source=resumeContact(q);return source==='mikage'||source==='mikage-return'||visuals.assertResume(q.pose)}catch{return false}}
 async function prepareResume(q){const source=resumeContact(q);if(source==='mikage'||source==='mikage-return')return {ready:true,source};if(resumeReady(q))return {ready:true,source,reused:true};return {source,...await visuals.prepareResume(q.pose)}}
 function pumpVisuals(now){const p=ride?.pose??defaultWorldPose;if(lastContact?.source==='mikage-return')return;return visuals.pump({...p,v:ride?.car.v??0},now)}
 return Object.freeze({startOriginal,resume,tick,frameState,syncRegional,mount,worldContact,projection,projectLegacy:sourcePose,importOriginalSave,visuals,prepareResume,resumeReady,pumpVisuals,
  endTripForExplicitNewStart(storage){if(!ride)return true;ride.pause(true);if(!ride.save(storage))return false;ride=null;lastContact=null;return true},
  readCheckpoint(storage){
   // Restore native survey rows matching a legacy saved pose before validating.
   try{const q=JSON.parse(storage.getItem('toge.world.v1.2004')||'null');if(q?.pose){const old=sourcePose(q.pose),ap=alternatePose(q.pose,old);if(ap)prepLegacy(ap.legacyStation,true);else if(old)prepLegacy(old.s);else if(returnContact.hit(q.pose.x,q.pose.z))prepLegacy(-192)}}catch{}
   return readWorldCheckpoint(storage,worldContact)
  },
  get source(){return lastContact?.source??null},get journey(){return ride},get minute(){return ride?.minute??1427},get rootScene(){return rootScene}
 });
}
