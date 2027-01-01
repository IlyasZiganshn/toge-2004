// Hand-source animation only; physical controls and every original mesh,
// IK target and raw native visual action envelope remain unchanged.
export function createNativeGripHandoffSchedule(math,measure){
 const {smoothstep,clamp,lerp}=math,cap=128,history=new Float64Array(cap*3),out=new Float64Array(8),ACTION=.01;
 let head=0,count=0,time=0,delay=0,active=false,angleHold=0,lastC=0,lastH=0,lastLeftC=0;
 let phase=0,liftStart=0,releaseStart=0,liftProgress=0,lastLift=0,lastRelease=0,initialized=false;
 let leftPhase=0,leftStartLift=0,leftStartRelease=0,leftProgress=0,lastNormalLeftLift=0,lastNormalLeftRelease=0;
 function push(t,c,h){
  if(count&&history[3*((head+count-1)%cap)]===t){const a=3*((head+count-1)%cap);history[a+1]=c;history[a+2]=h;return}
  if(count===cap){head=(head+1)%cap;count--}const a=3*((head+count)%cap);history[a]=t;history[a+1]=c;history[a+2]=h;count++;
 }
 return function(r,c,h,dt){
  const prevTime=time;dt=Number.isFinite(dt)?Math.max(0,dt):0;time+=dt;
  const raw=measure(r,1),rawLeft=measure(r,-1);
  if(!initialized){lastLift=raw.lift;lastRelease=raw.release;lastNormalLeftLift=rawLeft.lift;lastNormalLeftRelease=rawLeft.release;initialized=true}
  let leftC=c,leftH=h;
  // Capture actual previously displayed right lift, not the current
  // steering phase (which can change abruptly during a real reversal).
  if(c>ACTION&&(!active||(lastC<=ACTION&&lastLeftC<=ACTION&&phase!==1))){
   active=true;delay=.12*smoothstep(lastLift,0,.2);head=0;count=0;push(prevTime,lastC,lastH);
   if(delay>1e-5){leftPhase=1;leftStartLift=lastNormalLeftLift;leftStartRelease=lastNormalLeftRelease;leftProgress=0}
  }
  if(active&&delay>0){
   push(time,c,h);const target=time-delay;
   while(count>1&&history[3*((head+1)%cap)]<=target){head=(head+1)%cap;count--}
   const a=3*head,b=3*((head+1)%cap),m=count>1?clamp((target-history[a])/Math.max(1e-9,history[b]-history[a]),0,1):0;
   leftC=lerp(history[a+1],count>1?history[b+1]:history[a+1],m);leftH=lerp(history[a+2],count>1?history[b+2]:history[a+2],m);
  }
  const wants=c>ACTION||leftC>ACTION;
  let lift,release;
  if(wants){
   if(phase!==1){phase=1;liftStart=lastLift;releaseStart=lastRelease;liftProgress=0}
   liftProgress=clamp(liftProgress+dt/.10,0,1);const keep=1-smoothstep(liftProgress,0,1);
   // Once gripping, never initiate a new steering handover while the left
   // hand is away. If it was previously airborne, close the actual
   // previous lift/release smoothly. Angle progression stays independent.
   lift=liftStart*keep;release=releaseStart*keep;
  }else{
   if(phase===1){phase=2;liftStart=lastLift;releaseStart=lastRelease;liftProgress=0}
   if(phase===2){liftProgress=clamp(liftProgress+dt/.14,0,1);const m=smoothstep(liftProgress,0,1);lift=lerp(liftStart,raw.lift,m);release=lerp(releaseStart,raw.release,m);if(liftProgress===1)phase=0}
   else{lift=raw.lift;release=raw.release}
  }
  // While preparing a previously airborne right hand, an already
  // engaged left hand must not start a NEW steering handover under rapid
  // steering reversal. The original shiftLift/move remains in the native
  // callback. Only its normal steering handover contribution is held.
  let leftLift,leftRelease;
  if(leftPhase===1&&wants){
   leftProgress=clamp(leftProgress+dt/.04,0,1);const keep=1-smoothstep(leftProgress,0,1);leftLift=leftStartLift*keep;leftRelease=leftStartRelease*keep;
  }else{
   if(leftPhase===1){leftPhase=2;leftStartLift=lastNormalLeftLift;leftStartRelease=lastNormalLeftRelease;leftProgress=0}
   if(leftPhase===2){leftProgress=clamp(leftProgress+dt/.14,0,1);const m=smoothstep(leftProgress,0,1);leftLift=lerp(leftStartLift,rawLeft.lift,m);leftRelease=lerp(leftStartRelease,rawLeft.release,m);if(leftProgress===1)leftPhase=0}
   else{leftLift=rawLeft.lift;leftRelease=rawLeft.release}
  }
  angleHold=clamp(angleHold+dt*(wants?1/.10:-1/.14),0,1);
  if(!wants&&phase===0&&angleHold===0){active=false;delay=0;head=0;count=0}
  lastC=c;lastH=h;lastLeftC=leftC;lastLift=lift;lastRelease=release;lastNormalLeftLift=leftLift;lastNormalLeftRelease=leftRelease;
  out[0]=leftC;out[1]=leftH;out[2]=smoothstep(angleHold,0,1);out[3]=delay;out[4]=lift;out[5]=release;out[6]=leftLift;out[7]=leftRelease;return out;
 };
}
