import * as T from "three";
/** A sleeve does not protrude straight out of a flexed wrist. A short knitted
 * gusset bends from the hand's own cuff plane to the forearm's tangent. Both
 * endpoints are expressed in the stable car frame; no camera-plane sprites. */
export function knitCuff(root:T.Group,side:number,cloth:T.Material,edge:T.Material){
 const n=32,rings=11,arr=new Float32Array(n*rings*3),norms=new Float32Array(arr.length),uv=new Float32Array(n*rings*2),idx:number[]=[];
 const ca=new Float32Array(n),sa=new Float32Array(n);for(let j=0;j<n;j++){ca[j]=Math.cos(j*2*Math.PI/n);sa[j]=Math.sin(j*2*Math.PI/n);}
 for(let i=0;i<rings;i++)for(let j=0;j<n;j++){let z=i*n+j;uv[z*2]=j/n;uv[z*2+1]=i/(rings-1);if(!i)continue;let a=z-n,b=(i-1)*n+(j+1)%n,c=b+n;idx.push(a,b,c,a,c,z);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(arr,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('normal',new T.BufferAttribute(norms,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(idx);geo.addGroup(0,2*n*6,1);geo.addGroup(2*n*6,idx.length-2*n*6,0);
 cloth.side=T.DoubleSide;edge.side=T.DoubleSide;
 const ob=new T.Mesh(geo,[cloth,edge]);ob.name="Bent knitted wrist opening "+side;ob.frustumCulled=false;root.add(ob);
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3(),tan0=new T.Vector3(),tan1=new T.Vector3(),cen=new T.Vector3(),tan=new T.Vector3(),ux=new T.Vector3(),vx=new T.Vector3(),x0=new T.Vector3(),v=new T.Vector3(),qn=new T.Quaternion();
 const radii=[[.026,.032],[.028,.0335],[.029,.0345],[.0295,.035],[.0295,.035],[.0305,.036],[.032,.037],[.033,.037],[.034,.038],[.036,.039],[.038,.0395]];
 return(hand:T.Group,wrist:T.Vector3,elbow:T.Vector3)=>{
   a.set(.018*side,-.022,.072).applyQuaternion(hand.quaternion).add(hand.position);
   tan0.set(.014*side,-.26,1).normalize().applyQuaternion(hand.quaternion);
   tan1.subVectors(elbow,wrist).normalize();d.copy(wrist).addScaledVector(tan1,.055);b.copy(a).addScaledVector(tan0,.024);c.copy(d).addScaledVector(tan1,-.020);
   x0.set(1,0,0).applyQuaternion(hand.quaternion);x0.addScaledVector(tan0,-x0.dot(tan0)).normalize();
   for(let i=0;i<rings;i++){const t=i/(rings-1),u=1-t;cen.copy(a).multiplyScalar(u*u*u).addScaledVector(b,3*u*u*t).addScaledVector(c,3*u*t*t).addScaledVector(d,t*t*t);
    tan.copy(a).multiplyScalar(-3*u*u).addScaledVector(b,3*u*u-6*u*t).addScaledVector(c,6*u*t-3*t*t).addScaledVector(d,3*t*t).normalize();
    qn.setFromUnitVectors(tan0,tan);ux.copy(x0).applyQuaternion(qn);vx.crossVectors(tan,ux).normalize();
    for(let j=0;j<n;j++){const z=(i*n+j)*3,rib=1+.015*Math.cos(j*Math.PI);v.copy(cen).addScaledVector(ux,radii[i][0]*ca[j]*rib).addScaledVector(vx,radii[i][1]*sa[j]*rib);arr[z]=v.x;arr[z+1]=v.y;arr[z+2]=v.z;
     v.copy(ux).multiplyScalar(ca[j]/radii[i][0]).addScaledVector(vx,sa[j]/radii[i][1]).normalize();norms[z]=v.x;norms[z+1]=v.y;norms[z+2]=v.z;}
   }geo.attributes.position.needsUpdate=true;geo.attributes.normal.needsUpdate=true;
 };
}
