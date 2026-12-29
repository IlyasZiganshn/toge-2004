// One physical world controller. Existing render adapters are called by the
// native main frame loop; chart transitions never allocate/replace the car,
// change URL/document, or initiate a menu route. Candidate integration API.
import {rigidWorldFrame,makeLegacyProjection,createJoinedContact,poseFromLegacy,enterLegacyChart} from './legacy-world-contact.mjs';
import {createLegacySurveySampler} from './native-survey-contact.mjs';
import {createJourney,readWorldCheckpoint,importLegacyCheckpoint} from './unified-journey.mjs';
import {MIKAGE_SOUTH_FRAME} from './mikage-south-connector.mjs';
import {attachUnifiedGeography} from './mount-world-scene.mjs';
const frame=rigidWorldFrame(MIKAGE_SOUTH_FRAME.translation,MIKAGE_SOUTH_FRAME.yaw);
export function createUnifiedMainController({T,rootScene,prepared,connector,legacyCourse,legacySurface,legacyClearance,nativeRoadIndex,connectorMaterials,rootSun,rootHemi,prepareLegacyView,driveStep,rootRig,saveFuel,loadFuel,saveTread,loadTread}){
 if(!T||!rootScene||!prepared?.loaded||!prepared.net||prepared.net.triangles?.length!==76426||!connector||typeof prepareLegacyView!=='function'||typeof driveStep!=='function')throw Error('Incomplete native unified main context');
 // Original preliminary negative road is retained, including the native
 // reverse allowance. End at station2048 because the connector owns +s.
 const projection=makeLegacyProjection(legacyCourse,frame,{from:-100,to:2048,step:2,cell:16,maxLateral:12});
 const sampler=createLegacySurveySampler({index:nativeRoadIndex,scene:rootScene});
 const worldContact=createJoinedContact({legacy:projection,lookupLegacyTriangle:sampler.hit,legacySurface,legacyClearance,connector,regional:prepared.net});
 const mount=attachUnifiedGeography({T:{...T,rig:rootRig},rootScene,loaded:prepared.loaded,frame,connector,materials:connectorMaterials,rootSun,rootHemi});
 let ride=null,legacyHint=0,lastContact=null;
 function prepLegacy(station){
  // Call the existing Mikage mesh streamer; no replacement road is invented.
  const v=prepareLegacyView(Math.max(-100,Math.min(2047.999999,station)));
  sampler.prepare(station,v?.version??null);legacyHint=station;
 }
 function sourcePose(p){return projection.project(p.x,p.z,{hint:legacyHint,limit:12})}
 function physicalContactInRender(x,z){
  const [px,,pz]=frame.position([x,0,z]),q=worldContact.hit(px,pz);
  if(!q)return null;
  const local=frame.inverse([px,q.y,pz]),c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);
  return {...q,y:local[1],normalX:c*q.normalX+s*q.normalZ,normalZ:-s*q.normalX+c*q.normalZ};
 }
 function startOriginal(car,{id,station=car.s,offset=car.x,yaw=car.yaw,departure=1427,elapsed=0,weather=1,travel=0}={}){
  if(ride)throw Error('Journey already active');prepLegacy(station);
  const p=poseFromLegacy({s:station,x:offset,yaw},projection,{travel});
  ride=createJourney({car,pose:p,contact:worldContact,id,departure,elapsed,weather,saveFuel,loadFuel,saveTread,loadTread});lastContact=worldContact.hit(p.x,p.z);return ride;
 }
 function resume(car,q){
  if(ride||!q?.pose)throw Error('Invalid resume request');
  const old=sourcePose(q.pose);if(old)prepLegacy(old.s);else prepLegacy(2048);
  ride=createJourney({car,pose:q.pose,contact:worldContact,id:q.id,departure:q.departure,elapsed:q.elapsed,weather:q.weather,saveFuel,loadFuel,saveTread,loadTread});
  if(!ride.restore(q)){ride=null;throw Error('Rejected native world checkpoint')}
  lastContact=worldContact.hit(ride.pose.x,ride.pose.z);return ride;
 }
 function tick(dt,controls){
  if(!ride)return null;
  const old=sourcePose(ride.pose);
  if(old)prepLegacy(old.s);else if(lastContact?.source==='connector')prepLegacy(2048);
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
  if(chart){if(!enterLegacyChart(ride.car,p,projection,legacyHint))throw Error('Legacy chart lost');legacyHint=chart.s}
  const grade=contact.normalX*Math.sin(p.heading)-contact.normalZ*Math.cos(p.heading);
  return {car:ride.car,pose:p,renderPose:{x:local[0],z:local[2],heading,travel:p.travel},renderY:local[1],grade,contact,legacyChart:chart,minute:ride.minute,elapsed:ride.seconds,contactInRender:physicalContactInRender};
 }
 function syncRegional(sceneState,now,quality,dt){
  const loaded=prepared.loaded,p=sceneState.pose,h=sceneState.contact;
  loaded.residences.update(p.x,p.z);loaded.serviceFrontage.update(p.x,p.z);loaded.ecology.update(p.x,p.z,p.heading,sceneState.car.v);loaded.lakeLot.update(p.x,p.z);
  if(loaded.house){const range=Math.hypot(p.x-loaded.house.x,p.z-loaded.house.z),old=loaded.frontageLevel,lod=range<48||(old===0&&range<55)?0:range<100||(old!==2&&range<115)?1:2;if(lod!==old){loaded.frontageLevel=lod;loaded.models.forEach((m,i)=>m.visible=i===lod)}}
  const solar=loaded.daylight.update(p,h.y,now,quality,dt);
  loaded.serviceFrontage.setNight(solar?.night??0);
  return solar;
 }
 function importOriginalSave(q,opts={}){if(q?.position>=projection.from&&q?.position<=projection.to)prepLegacy(q.position);return importLegacyCheckpoint(q,projection,worldContact,opts)}
 return Object.freeze({startOriginal,resume,tick,frameState,syncRegional,mount,worldContact,projection,importOriginalSave,
  endTripForExplicitNewStart(storage){if(!ride)return true;ride.pause(true);if(!ride.save(storage))return false;ride=null;lastContact=null;return true},
  readCheckpoint(storage){
   // Restore native survey rows matching a legacy saved pose before validating.
   try{const q=JSON.parse(storage.getItem('toge.world.v1.2004')||'null');if(q?.pose){const old=sourcePose(q.pose);if(old)prepLegacy(old.s)}}catch{}
   return readWorldCheckpoint(storage,worldContact)
  },
  get source(){return lastContact?.source??null},get journey(){return ride},get minute(){return ride?.minute??1427},get rootScene(){return rootScene}
 });
}
