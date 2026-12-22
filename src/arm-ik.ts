import {Vector3,MathUtils} from 'three';
// Wrist is a constrained target, elbow lies on the intersection of two spheres.
// The pole follows the seat, never the camera; no length change on steering/gearshift.
const axis=new Vector3(),perp=new Vector3();
export function twoBones(shoulder:Vector3,target:Vector3,pole:Vector3,upper:number,fore:number,elbow:Vector3,wrist:Vector3){
 axis.subVectors(target,shoulder);const length=axis.length();if(length<1e-7)axis.set(0,0,-1);else axis.multiplyScalar(1/length);
 const d=MathUtils.clamp(length,Math.abs(upper-fore)+.00001,upper+fore-.00001);
 wrist.copy(shoulder).addScaledVector(axis,d);const a=(upper*upper+d*d-fore*fore)/(2*d);
 perp.subVectors(pole,shoulder);perp.addScaledVector(axis,-perp.dot(axis));
 if(perp.lengthSq()<1e-12){perp.set(Math.abs(axis.y)<.7?0:1,Math.abs(axis.y)<.7?1:0,0);perp.addScaledVector(axis,-perp.dot(axis));}
 elbow.copy(shoulder).addScaledVector(axis,a).addScaledVector(perp.normalize(),Math.sqrt(Math.max(0,upper*upper-a*a)));
 return Math.max(0,length-d);
}
export function gripPose(turn:number,side:number,support=0,closedUntilReturn=false){
 const leading=turn*side>0,lo=leading?1.59:.84,hi=leading?2.30:1.54;
 const before=MathUtils.smoothstep(Math.abs(turn),lo,hi),lift=Math.sin(Math.PI*before);
 const handed=.235*side+turn-Math.sign(turn)*before*1.75;
 // When the left hand operates a lever, the right hand MUST stay wrapped:
 // let the rim slip through the compressed pad beyond a comfortable wrist angle.
 const hold=.235*side+MathUtils.clamp(turn,-1.18,1.18);
 return {angle:MathUtils.lerp(handed,hold,support),lift:closedUntilReturn?0:lift*(1-support),release:closedUntilReturn?0:lift*.89*(1-support)};
}
