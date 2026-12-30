// Adapts the original runtime's actual road-index.mjs bins to a world contact.
// Input triangle format is byte-for-byte the source road-index's 15-number row.
// Unlike legacy camera relief, no invented centerline fallback is permitted.
const finite=(...v)=>v.every(Number.isFinite);
// Existing index uses native survey station/lateral bins, 2m on both axes.
// Each mesh may appear in multiple bins; duplicate triangle references are safe.
export function sampleLegacySurvey(bins,{s,lateral,localX,localY,localZ},coordinateFrame=null){
 if(!(bins instanceof Map)||!finite(s,lateral,localX,localY,localZ))return null;
 // The survey mesh coordinates may be native root coordinates (default) or
 // transformed into the one regional world. Frame is explicit, never guessed.
 const [wx,refY,wz]=coordinateFrame?coordinateFrame.position([localX,localY,localZ]):[localX,localY,localZ];
 const u=Math.floor(s/2),v=Math.floor(lateral/2);
 let best=null;
 function scan(list){
  if(!list)return;
  for(const tri of list){
   const [ax,ay,az,bx,by,bz,cx,cy,cz,inv,recv,index,minX,maxX,minZ,maxZ]=tri;
   if(wx<minX-1e-4||wx>maxX+1e-4||wz<minZ-1e-4||wz>maxZ+1e-4)continue;
   const a=((bz-cz)*(wx-cx)+(cx-bx)*(wz-cz))*inv,b=((cz-az)*(wx-cx)+(ax-cx)*(wz-cz))*inv,c=1-a-b;
   if(Math.min(a,b,c)<-1e-5)continue;
   const y=a*ay+b*by+c*cy;if(!finite(y)||Math.abs(y-refY)>.25)continue;
   if(!best||y>best.y){
    // Same slope convention as Haruna native triangle contact.
    const dx1=bx-ax,dz1=bz-az,dx2=cx-ax,dz2=cz-az,dy1=by-ay,dy2=cy-ay,det=dx1*dz2-dz1*dx2;
    if(Math.abs(det)<1e-10)continue;
    const normalX=(dy1*dz2-dy2*dz1)/det,normalZ=(dx1*dy2-dx2*dy1)/det;
    if(finite(normalX,normalZ))best={y,normalX,normalZ,recv,index};
   }
  }
 }
 scan(bins.get(u+':'+v));
 if(!best)for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++)if(i!==u||j!==v)scan(bins.get(i+':'+j));
 if(!best)return null;
 if(!coordinateFrame)return best;
 // Convert native world gradients back to old chart coordinates; the joined
 // resolver applies the frame exactly once to produce master world contacts.
 const t=coordinateFrame.yaw,c=Math.cos(t),sine=Math.sin(t);
 return {...best,y:best.y-coordinateFrame.translation[1],normalX:c*best.normalX+sine*best.normalZ,normalZ:-sine*best.normalX+c*best.normalZ};
}
// Factory called on original streaming geometry updates. Reuse immutable
// mesh cache in road-index.mjs. Prepare ahead outside 120-Hz substeps.
export function createLegacySurveySampler({index,scene,meshWorldFrame=null,prepareWindow=8}){
 if(!index||typeof index.fill!=='function'||!scene||!(prepareWindow>0&&prepareWindow<=10))throw Error('Missing native road sampler');
 const bins=new Map();let center=NaN,sceneVersion=null,counts=null;
 function prepare(s,version=null){
  if(!Number.isFinite(s))throw Error('Invalid Mikage station');
  if(sceneVersion!==version){
   // Refresh ACTIVE rows at every stream-cell change. The existing exact
   // road-index WeakMap cache owns immutable mesh triangle data, guarded by
   // geometry/attribute/index stamps, matrix and receiveShadow; retaining it
   // does not retain any invisible/removed mesh in the bins query. Do not
   // reuse this scoped sampler with unversioned custom index implementations.
   sceneVersion=version;center=NaN
  }
  if(Number.isFinite(center)&&Math.abs(center-s)<prepareWindow&&bins.size)return counts;
  bins.clear();counts=index.fill(scene,s,bins);center=s;return counts;
 }
 return Object.freeze({prepare,hit:q=>sampleLegacySurvey(bins,q,meshWorldFrame),get center(){return center},get counts(){return counts}});
}
