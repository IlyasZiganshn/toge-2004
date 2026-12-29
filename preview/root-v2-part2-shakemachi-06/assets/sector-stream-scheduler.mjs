// One world, stable physical road/low-resolution horizon owned separately.
// Detail chunks are optional, prefetched and prepared by a worker. Install
// uses resumable generators so no frame waits for a download or decode.
const dist=(b,x,z)=>Math.hypot(Math.max(b[0]-x,0,x-b[3]),Math.max(b[2]-z,0,z-b[5]));
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function createSectorStream({manifest,prepare,activate,release,clock=()=>performance.now(),near=160,prefetch=620,retain=900,maxConcurrent=3,budgetMs=1.5,maxSteps=2,updateDistance=12,retryMs=3000,indexCell=256}){
 if(!(0<near&&near<prefetch&&prefetch<retain&&maxConcurrent>=1&&budgetMs>0&&maxSteps>=1)||!Array.isArray(manifest)||typeof prepare!=='function'||typeof activate!=='function'||typeof release!=='function')throw Error('Invalid stream configuration');
 const tiles=new Map();for(const rec of manifest){if(!rec.key||tiles.has(rec.key)||!Array.isArray(rec.bounds)||rec.bounds.length!==6||!rec.bounds.every(Number.isFinite))throw Error('Invalid manifest sector');tiles.set(rec.key,{rec,status:'cold',distance:Infinity,priority:Infinity,failUntil:-Infinity,resource:null,job:null,abort:null,generation:0})}
 const grid=new Map(),resident=new Set(),ready=new Set();
 for(const t of tiles.values()){
  const b=t.rec.bounds;
  for(let i=Math.floor(b[0]/indexCell);i<=Math.floor(b[3]/indexCell);i++)for(let j=Math.floor(b[2]/indexCell);j<=Math.floor(b[5]/indexCell);j++){
   const k=i+','+j;let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(t)
  }
 }
 function query(x,z,r,out){
  for(let i=Math.floor((x-r)/indexCell);i<=Math.floor((x+r)/indexCell);i++)for(let j=Math.floor((z-r)/indexCell);j<=Math.floor((z+r)/indexCell);j++)for(const t of grid.get(i+','+j)??[])out.add(t);
 }
 let previousNearby=new Set(),inflight=0,lastX=Infinity,lastZ=Infinity,lastTime=-Infinity,lastHeading=Infinity;
 const metrics={prepared:0,activated:0,evicted:0,failed:0,overBudgetSteps:0,maxMainStepMs:0,peakConcurrent:0,nearMisses:0};
 const start=t=>{
  const abort=new AbortController(),gen=++t.generation;t.abort=abort;t.status='fetching';resident.add(t);inflight++;metrics.peakConcurrent=Math.max(metrics.peakConcurrent,inflight);
  Promise.resolve().then(()=>prepare(t.rec,abort.signal)).then(resource=>{
   if(gen!==t.generation||abort.signal.aborted){if(resource!=null)release(resource,t.rec,'aborted');return}
   t.resource=resource;t.status='prepared';ready.add(t);metrics.prepared++;
  },()=>{if(gen===t.generation&&!abort.signal.aborted){t.status='cold';resident.delete(t);t.failUntil=clock()+retryMs;metrics.failed++}}).finally(()=>{inflight--;if(gen===t.generation)t.abort=null;});
 };
 function evict(t){
  if(t.status==='cold')return;
  ready.delete(t);resident.delete(t);
  const was=t.status;t.generation++;t.abort?.abort();t.abort=null;
  if(t.job){t.job.return?.();t.job=null}
  if(t.resource!=null){release(t.resource,t.rec,was);t.resource=null}
  t.status='cold';metrics.evicted++;
 }
 function update({x,z,heading=0,v=0,force=false}){
  if(![x,z,heading,v].every(Number.isFinite))throw Error('Invalid stream position');
  const now=clock();if(!force&&Math.hypot(x-lastX,z-lastZ)<updateDistance&&Math.abs(Math.atan2(Math.sin(heading-lastHeading),Math.cos(heading-lastHeading)))<.3&&now-lastTime<500)return;
  lastX=x;lastZ=z;lastHeading=heading;lastTime=now;
  const speed=clamp(Math.abs(v),0,65),lead=clamp(speed*8,80,420),sx=Math.sin(heading)*Math.sign(v||1),sz=-Math.cos(heading)*Math.sign(v||1),fx=x+sx*lead,fz=z+sz*lead;
  const pending=[],nearby=new Set(resident);query(x,z,retain,nearby);query(fx,fz,retain,nearby);
  for(const t of previousNearby)if(!nearby.has(t)){t.distance=Infinity;t.priority=Infinity}previousNearby=nearby;
  for(const t of nearby){
   const d=dist(t.rec.bounds,x,z),fd=dist(t.rec.bounds,fx,fz);t.distance=d;t.priority=Math.min(d,fd+near*.6);
   if(d>retain&&fd>retain){evict(t);t.distance=Infinity;t.priority=Infinity;continue}
   if(t.status==='cold'&&now>=t.failUntil&&(d<prefetch||fd<prefetch))pending.push(t);
  }
  pending.sort((a,b)=>a.priority-b.priority||a.rec.key.localeCompare(b.rec.key));
  for(const t of pending){if(inflight>=maxConcurrent)break;start(t)}
 }
 function processFrame(){
  const start=clock(),queue=[...ready].sort((a,b)=>a.priority-b.priority);
  let steps=0;
  for(const t of queue){
   // Future sectors stay decoded in bounded prefetch range. Do not upload all
   // prepared sectors immediately; activate only within a 320m safety band.
   if(t.distance>near*2)continue;
   if(clock()-start>=budgetMs||steps>=maxSteps)break;
   try{
    if(t.status==='prepared'){t.job=activate(t.resource,t.rec);if(!t.job||typeof t.job.next!=='function')throw Error('Activation must yield small resumable work units');t.status='activating'}
    const before=clock(),step=t.job.next(),cost=clock()-before;steps++;metrics.maxMainStepMs=Math.max(metrics.maxMainStepMs,cost);if(cost>budgetMs)metrics.overBudgetSteps++;
    if(step.done){t.job=null;t.status='active';ready.delete(t);metrics.activated++}
   }catch{evict(t);t.failUntil=clock()+retryMs;metrics.failed++}
  }
  return steps;
 }
 function snapshot(){
  const counts={cold:0,fetching:0,prepared:0,activating:0,active:0};let missing=0;
  for(const t of tiles.values()){counts[t.status]++;if(t.distance<=near&&t.status!=='active')missing++}
  if(missing)metrics.nearMisses++;
  return {counts,missing,inflight,...metrics}
 }
 return {update,processFrame,snapshot,dispose(){for(const t of [...resident])evict(t)}}
}
