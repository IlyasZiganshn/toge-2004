// Shared journey state. Scene chunks and coordinate charts are not game modes.
// Single owned car instance throughout the drive, single time and save record.
import {poseFromLegacy} from './legacy-world-contact.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const finite=(...v)=>v.every(Number.isFinite);
const dayWrap=m=>((m%1440)+1440)%1440;
export const CHECKPOINT_KEY='toge.world.v1.2004';
export const WORLD_ID='mikage-haruna2004-v1';
function validPose(p){return !!p&&finite(p.x,p.z,p.heading,p.travel)&&p.travel>=0}
function validateCheckpoint(q,contact){
 return !!q&&q.version===1&&q.world===WORLD_ID&&typeof q.id==='string'&&q.id.length>0&&validPose(q.pose)&&finite(q.elapsed,q.departure,q.hits)&&q.elapsed>=0&&q.departure>=0&&q.departure<1440&&q.hits>=0&&typeof q.auto==='boolean'&&[0,1,2,3].includes(q.weather)&&!!contact.hit(q.pose.x,q.pose.z)
}
export function createJourney({car,pose,contact,id,departure=1427,elapsed=0,weather=1,saveFuel,loadFuel,saveTread,loadTread}){
 if(!car||!validPose(pose)||!contact?.hit||!contact.hit(pose.x,pose.z)||typeof id!=='string'||!id||!finite(departure,elapsed)||elapsed<0||![0,1,2,3].includes(weather))throw Error('Invalid unified world journey');
 const p={...pose,heading:wrap(pose.heading)};let start=dayWrap(departure),seconds=elapsed,paused=true,weatherState=weather;
 const state={car,pose:p,id,contact,
  get seconds(){return seconds},get minute(){return dayWrap(start+seconds/60)},get departure(){return start},get weather(){return weatherState},get paused(){return paused},
  pause(v=true){paused=!!v},
  setWeather(v){if([0,1,2,3].includes(v))weatherState=v},
  selectMinute(v){if(!paused||!Number.isFinite(v))return false;start=dayWrap(v-seconds/60);return true},
  // Call on a true native fixed physics tick. No elapsed time is lost or
  // duplicated at a chart boundary, and no update while paused/offline.
  tick(dt,controls,step){
   if(paused)return null;
   if(!finite(dt)||dt<=0||dt>1/30||typeof step!=='function')throw Error('Invalid fixed tick');
   const prev={x:p.x,z:p.z,travel:p.travel},speed=Math.hypot(car.v||0,car.lateral||0);
   const before=contact.hit(p.x,p.z);if(!before)throw Error('Lost joined contact before tick');
   step(contact,p,car,dt,controls);
   if(!validPose(p)||!contact.hit(p.x,p.z))throw Error('Lost joined contact after tick');
   const distance=Math.hypot(p.x-prev.x,p.z-prev.z),bound=(Math.max(speed,Math.hypot(car.v||0,car.lateral||0))+4)*dt+.03;
   if(distance>bound||p.travel+1e-7<prev.travel)throw Error('Unexpected world pose discontinuity');
   seconds+=dt;return {distance,minute:state.minute,contact:contact.hit(p.x,p.z)};
  },
  snapshot(){
   return {version:1,world:WORLD_ID,id,pose:{x:p.x,z:p.z,heading:p.heading,travel:p.travel},elapsed:seconds,departure:start,weather:weatherState,hits:Math.max(0,car.hits||0),auto:!!car.auto,fuelState:saveFuel?.(car)??null,tread:saveTread?.(car.wheels)??null};
  },
  save(storage){
   const q=state.snapshot(),raw=JSON.stringify(q);
   if(!validateCheckpoint(q,contact))return false;
   try{storage.setItem(CHECKPOINT_KEY,raw);return storage.getItem(CHECKPOINT_KEY)===raw}catch{return false}
  },
  // For initial resume only; never use this operation while crossing a
  // physical seam. The native validated fuel/tread serializers own their data.
  restore(q){
   if(!paused||!validateCheckpoint(q,contact)||q.id!==id)return false;
   Object.assign(p,q.pose,{heading:wrap(q.pose.heading)});seconds=q.elapsed;start=q.departure;weatherState=q.weather;car.hits=q.hits;car.auto=q.auto;
   if(q.fuelState!==null)loadFuel?.(car,q.fuelState);if(q.tread!==null)loadTread?.(car.wheels,q.tread);return true;
  }
 };
 return Object.freeze(state);
}
export function readWorldCheckpoint(storage,contact){
 try{const q=JSON.parse(storage.getItem(CHECKPOINT_KEY)||'null');return validateCheckpoint(q,contact)?q:null}catch{return null}
}
// Old main root save is never modified or erased. It can be migrated only
// where the original fixed Mikage road still exists in the connected world.
// Old endless saves beyond the original retained segment require a conscious
// migration decision, not a silent jump to Haruna or to spawn.
export function importLegacyCheckpoint(q,projection,contact,{seed=2004,defaultLateral=-2,departure=1427}={}){
 if(seed!==2004||!q||!['free','endless'].includes(q.mode)||typeof q.id!=='string'||typeof q.auto!=='boolean'||![0,1,2,3].includes(q.weather)||!finite(q.position,q.start,q.furthest,q.seconds,q.hits)||q.seconds<0||q.furthest<0||q.hits<0)return {ok:false,reason:'invalid-original-save'};
 if(q.position<projection.from||q.position>projection.to)return {ok:false,reason:'outside-retained-mikage',oldStation:q.position};
 // The old native save has NO lateral/heading, and resumes in default lane.
 const pose=poseFromLegacy({s:q.position,x:defaultLateral,yaw:0},projection,{travel:q.furthest});
 if(!contact.hit(pose.x,pose.z))return {ok:false,reason:'native-original-contact-not-ready'};
 const migrated={version:1,world:WORLD_ID,id:q.id,pose:{x:pose.x,z:pose.z,heading:pose.heading,travel:pose.travel},elapsed:q.seconds,departure:dayWrap(departure),weather:q.weather,hits:q.hits,auto:q.auto,fuelState:q.fuelState??null,tread:q.tread??null};
 return {ok:validateCheckpoint(migrated,contact),checkpoint:migrated};
}
