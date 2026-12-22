// Small lobed crown cores for the middle canopy. Their taper, leeward lean and separated
// subordinate lobes survive strong minification; the folded botanical plates provide twig detail.
import * as T from 'three';
export function crownCore(form:number) {
 const pi=Math.PI,pos:number[]=[],norm:number[]=[],col:number[]=[],uv:number[]=[],ix:number[]=[];
 function lobe(cx:number,cz:number,cy:number,rx:number,rz:number,ry:number,phase:number,pine:boolean) {
  const segments=7,rings=5,base=pos.length/3;
  for(let j=0;j<rings;j++){const t=j/(rings-1),ring=pine?[.13,1,.76,.42,.01][j]:[.12,.84,1,.68,.09][j];
   for(let k=0;k<=segments;k++){const a=k%segments*2*pi/segments+.14*Math.sin(phase+1.8*t),b=1+.15*Math.sin(3*a+phase+1.2*t)+.10*Math.cos(5*a-phase+.9*t),r=ring*b;
    const x=cx+rx*r*Math.cos(a)+.045*t*Math.sin(phase),z=cz+rz*r*Math.sin(a),y=cy+ry*(t+.065*ring*Math.sin(2*a+phase));
    pos.push(x,y,z);const n=new T.Vector3(Math.cos(a)*ring,(2*t-1)*.84,Math.sin(a)*ring).normalize();norm.push(n.x,n.y,n.z);
    const light=.66+.30*t+.065*Math.sin(2*a+phase);col.push(light*.97,light,light*.92);uv.push(k/segments*2.45,t*1.48+phase*.14);
    if(j&&k){const i=base+j*(segments+1)+k,step=segments+1;ix.push(i-step-1,i,i-step,i-step-1,i-1,i);}}}
 }
 if(form===0){lobe(0,0,.19,.24,.21,.78,1.2,true);lobe(-.17,.05,.24,.16,.15,.48,2.9,true);lobe(.16,-.02,.25,.13,.14,.39,.86,true)}
 else if(form===1){lobe(-.12,0,.40,.24,.23,.41,1.5,false);lobe(.13,-.03,.45,.23,.25,.47,3.4,false);lobe(.02,.12,.31,.23,.20,.46,.8,false)}
 else {lobe(-.16,.02,.47,.23,.22,.34,4.1,false);lobe(.14,-.02,.53,.24,.21,.38,.5,false);lobe(.03,.09,.36,.23,.20,.40,1.9,false)}
 const g=new T.BufferGeometry();for(const [k,v,t]of [['position',pos,3],['normal',norm,3],['color',col,3],['uv',uv,2]]as const)g.setAttribute(k,new T.Float32BufferAttribute(v,t));g.setIndex(ix);return g;
}
