// Ecology L0/L1 window currently 17 cells × 28m = 476m. A 476m window
// can intersect at most two 512m macro-cells on either axis. Reserve the
// maximum model population over every adjacent 2×2 macro-cell block,
// rather than all instances of that model across several square kilometres.
// The existing canopyWindow clears old outside cells before allocating new
// near-window members; proof fixture checks intermediate counts too.
export function localEcologyCaps(rows,{macro=512,window=17*28,key=p=>p.kind+':'+p.variant}={}){
 if(macro<window||window<=0)throw Error('Macro cell must contain window extent');
 const models=new Map(),totals=new Map();
 for(const p of rows){const k=key(p),x=Math.floor(p.x/macro),z=Math.floor(p.z/macro),cell=x+','+z;
  if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Invalid ecology row');
  let m=models.get(k);if(!m)models.set(k,m=new Map());
  m.set(cell,(m.get(cell)||0)+1);totals.set(k,(totals.get(k)||0)+1)
 }
 const caps=new Map();
 for(const [k,cells] of models){let max=0;const anchors=new Set();for(const c of cells.keys()){const [x,z]=c.split(',').map(Number);for(const i of [x-1,x])for(const j of [z-1,z])anchors.add(i+','+j)}
  for(const anchor of anchors){const [x,z]=anchor.split(',').map(Number);let n=0;for(let i=x;i<x+2;i++)for(let j=z;j<z+2;j++)n+=cells.get(i+','+j)||0;max=Math.max(max,n)}
  caps.set(k,max);
 }
 return {caps,totals};
}
