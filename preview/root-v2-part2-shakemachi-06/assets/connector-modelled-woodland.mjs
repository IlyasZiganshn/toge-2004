// Original designed woodland for the unmeasured transition, not a surveyed
// location. Reuse nearby native Haruna growth parameters/species/forms and
// render through existing native LOD/caster batches. Never edit source rows.
const finite=(...v)=>v.every(Number.isFinite),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const key=(i,j)=>i+','+j,seed=(i,j,k)=>((Math.imul(i,0x9e3779b1)^Math.imul(j,0x85ebca77)^Math.imul(k,0x21f0aaad)^0x2004beef)>>>0);
const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
const SPECIES=['sugi','pine','maple','fern','sedge'];
export function makeModelledConnectorRows({sourceLayout,connector,earth,renderedAt,maxTrees=280,maxUnderstory=420}){
 if(!Array.isArray(sourceLayout)||!connector?.state?.modelled||!earth?.containsMeasured||typeof renderedAt!=='function')throw Error('Missing native donor woodland / modelled ground');
 const port=connector.state.nativePort,donors=sourceLayout.filter(p=>p.kind>=0&&p.kind<=4&&finite(p.x,p.z,p.h,p.r,p.tone,p.rot,p.stage,p.variant)&&p.h>0&&p.r>0&&Math.hypot(p.x-port[0],p.z-port[2])<=245),treeDonors=donors.filter(p=>p.kind<3),underDonors=donors.filter(p=>p.kind>=3);
 if(treeDonors.length<20||underDonors.length<20)throw Error('No credible local native donor plant forms');
 const sourceCount=sourceLayout.length,rows=[],bins=new Map(),cell=8;const sourceTrees=treeDonors.map(p=>({x:p.x,z:p.z,r:p.r,kind:p.kind}));
 const remember=p=>{const k=key(Math.floor(p.x/cell),Math.floor(p.z/cell));if(!bins.has(k))bins.set(k,[]);bins.get(k).push(p);};for(const p of sourceTrees)remember(p);
 function spaced(x,z,r,tree){const a=Math.floor(x/cell),b=Math.floor(z/cell);for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(const p of bins.get(key(i,j))||[]){const d=Math.hypot(x-p.x,z-p.z),clear=tree?.9+.26*r+.22*p.r:.35+.18*p.r;if(d<clear)return false;}return true}
 const distanceOut=(x,z,b)=>Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]));
 let steepRejected=0,roadRejected=0,modelRejected=0;
 function plant(s,l,rnd,donor,tree,id){const [x,z]=connector.worldXZ(l,331.7-s);if(s<=9||s>=318||earth.containsMeasured(x,z)||distanceOut(x,z,earth.bounds)<2){modelRejected++;return false;}
  const n=earth.nearest(x,z),road=n?.distance??Math.max(0,Math.abs(l)-5.4);const scale=.87+.24*rnd(),radius=donor.r*scale,height=donor.h*scale;
  const probe={x,z,kind:donor.kind,r:radius};if(road<(tree?Math.max(2.4,.65*radius):1.05)||earth.clearPlant(probe)||connector.hit(x,z)){roadRejected++;return false;}
  let y=renderedAt(x,z);if(!Number.isFinite(y)){modelRejected++;return false;}
  const x1=renderedAt(x+.7,z),x0=renderedAt(x-.7,z),z1=renderedAt(x,z+.7),z0=renderedAt(x,z-.7);if(!finite(x1,x0,z1,z0))return false;const slope=Math.hypot((x1-x0)/1.4,(z1-z0)/1.4);if(slope>(tree?1.02:.83)){steepRejected++;return false;}
  if(!spaced(x,z,radius,tree))return false;const p={id:'modelled-connector:'+id,x,z,y:y-.015,kind:donor.kind,h:height,r:radius,stage:donor.stage,variant:donor.variant,rot:rnd()*Math.PI*2,tone:clamp(donor.tone*(.94+.10*rnd()),.63,1.17),road,modelledConnector:true};rows.push(p);if(tree)remember(p);return true;
 }
 // Bounded woodland bands on the actual connecting landscape, not a global
 // noise field. Vary stand density with staggered pockets, keep the immediate
 // framed road and mountain cut readable. Start soft near Mikage's fixed edge.
 let trees=0,understory=0;const candidates=[];for(let col=0;col<17;col++)for(let i=0;i<48;i++)for(const sign of [-1,1]){const random=rng(seed(i,col,sign));let s=11+i*5.95+(random()-.5)*4.8,l=sign*(9.5+col*5.0+(random()-.5)*3.9);const score=.55+.20*Math.sin(s*.083+sign*.9)+.14*Math.cos(col*.9+s*.025)+.12*Math.sin(s*.034-col*.57);if(random()>score)continue;candidates.push({s,l,random,id:`tree:${i}:${col}:${sign}`,priority:col+random()*.8});}
 candidates.sort((a,b)=>a.priority-b.priority);for(const q of candidates){if(trees>=maxTrees)break;const donor=treeDonors[Math.floor(q.random()*treeDonors.length)];if(plant(q.s,q.l,q.random,donor,true,q.id))trees++;}
 const groundCandidates=[];for(let i=0;i<54;i++)for(let col=0;col<10;col++)for(const sign of [-1,1]){const random=rng(seed(i,col,sign*7)),s=9+i*5.05+(random()-.5)*3.9,l=sign*(6.9+col*2.65+(random()-.5)*2.1);if(random()>.74)continue;groundCandidates.push({s,l,random,id:`under:${i}:${col}:${sign}`,priority:col+random()});}groundCandidates.sort((a,b)=>a.priority-b.priority);for(const q of groundCandidates){if(understory>=maxUnderstory)break;const donor=underDonors[Math.floor(q.random()*underDonors.length)];if(plant(q.s,q.l,q.random,donor,false,q.id))understory++;}
 const species=Object.fromEntries(SPECIES.map((name,i)=>[name,rows.filter(p=>p.kind===i).length]));if(sourceLayout.length!==sourceCount||!trees||!understory||rows.some(p=>earth.containsMeasured(p.x,p.z)||earth.clearPlant(p)||connector.hit(p.x,p.z)))throw Error('Modeled connector woodland outside intended bounds');
 const state=Object.freeze({active:true,modelled:true,source:'Designed transition, sampled nearby native species/model variants; no historical plot claim',sourceRowsPreserved:true,donorLocalTrees:treeDonors.length,donorLocalUnderstory:underDonors.length,trees,understory,total:rows.length,species,steepRejected,roadRejected,modelRejected});return {rows,state};
}
