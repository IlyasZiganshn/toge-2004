import type {Vehicle} from "./vehicle";
import type {PerspectiveCamera} from "three";
import {coupe} from "./dynamics";
import {wheelMix} from "./wheel-mix";

// Listener and emitters are in the same driver-relative frame (metres).
// The body moves through the world without Doppler shifting its own engine.
export function cabinSpace(ctx:AudioContext,bus:GainNode){
  const wall=ctx.createBiquadFilter(),delay=ctx.createDelay(.2),echo=ctx.createGain();
  const feedback=ctx.createGain();
  delay.delayTime.value=.068;
  wall.frequency.value=2600;
  echo.gain.value=.025;
  feedback.gain.value=.13;
  delay.connect(wall).connect(echo).connect(bus);
  wall.connect(feedback).connect(delay);
  const source=(x:number,y:number,z:number)=>{
    const spatial=ctx.createPanner();
    spatial.panningModel="equalpower";
    spatial.distanceModel="inverse";
    spatial.refDistance=1;
    spatial.rolloffFactor=.26;
    spatial.positionX.value=x;spatial.positionY.value=y;spatial.positionZ.value=z;
    const direct=ctx.createGain(),diffuse=ctx.createGain(),input=ctx.createGain();
    direct.gain.value=.53;
    diffuse.gain.value=.51;
    input.connect(spatial).connect(direct).connect(bus);
    input.connect(diffuse).connect(bus);
    input.connect(delay);
    return input;
  };
  const engine=source(-.31,-.62,-1.42),tail=source(-.68,-.98,2.32);
  const lever=source(-.36,-.5,-.31),column=source(.085,-.41,-.48);
  const contact=[-1,1,-1,1].map((side,i)=>source(-.31+side*coupe.track/2,-1.12,
    i<2?-coupe.front:coupe.wheelbase-coupe.front));
  const left=source(-1.14,-.15,-.47),right=source(.51,-.15,-.47);
  const forward={x:0,y:0,z:0};
  function update(camera:PerspectiveCamera,s:number,tunnel:boolean){
    const listener=ctx.listener,now=ctx.currentTime;
    const aim=(param:AudioParam,n:number)=>param.setTargetAtTime(n,now,.034);
    aim(listener.positionX,camera.position.x);aim(listener.positionY,camera.position.y);
    aim(listener.positionZ,camera.position.z);
    const m=camera.matrix.elements;
    forward.x=-m[8];forward.y=-m[9];forward.z=-m[10];
    aim(listener.forwardX,forward.x);aim(listener.forwardY,forward.y);aim(listener.forwardZ,forward.z);
    aim(listener.upX,m[4]);aim(listener.upY,m[5]);aim(listener.upZ,m[6]);
    const k=((Math.floor(s/32)%20)+20)%20;
    const village=k>=10&&k<=12,cut=k<=2||k===5||k===8||k===13||k>=18;
    echo.gain.setTargetAtTime(tunnel?.29:village?.105:cut?.074:.023,now,.25);
    feedback.gain.setTargetAtTime(tunnel?.43:.1,now,.32);
    wall.frequency.setTargetAtTime(tunnel?3800:2100,now,.18);
  }
  return {engine,tail,lever,column,contact,left,right,update};
}

export function runningGear(ctx:AudioContext,space:ReturnType<typeof cabinSpace>,noise:AudioBuffer,
  buses?:{tires:GainNode;transmission:GainNode;wind:GainNode;brakes:GainNode}){
  const _ = buses; void _;
  const band=(target:AudioNode,type:BiquadFilterType,freq:number,q:number,offset:number)=>{
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain();
    src.loop=true;src.buffer=noise;
    filter.type=type;filter.Q.value=q;filter.frequency.value=freq;
    level.gain.value=0;
    src.connect(filter).connect(level).connect(target);
    src.start(0,offset);
    return (gain:number,hz:number,lag=.05)=>{
      level.gain.setTargetAtTime(gain,ctx.currentTime,lag);
      filter.frequency.setTargetAtTime(hz,ctx.currentTime,.04);
    };
  };
  const wheels=space.contact.map((target,i)=>({
    roll:band(target,"lowpass",300,.8,i*.71),
    scrub:band(target,"bandpass",1100,6,.17+i*.88),
    spray:band(target,"bandpass",1700,1,.63+i*.9),
    thud:band(target,"lowpass",130,1.3,.4+i*.84),
    pad:band(target,"bandpass",1550,2.4,.29+i*.53)
  }));
  const turbo=band(space.engine,"bandpass",1350,15,.5);
  const fan=band(space.engine,"lowpass",560,1.6,.61);
  const whine=band(space.lever,"bandpass",600,26,1.6);
  const windL=band(space.left,"bandpass",520,.8,2.3);
  const windR=band(space.right,"bandpass",440,.9,1.3);
  const pump=band(space.tail,"bandpass",415,13,1.8);
  const brakeServo=band(space.column,"bandpass",297,3,.68);
  const clutchBearing=band(space.lever,"bandpass",715,5,1.2);
  const wiper=band(space.column,"bandpass",465,3.2,1.94);
  let gear=1,wasBraking=false,hand=false,primed=false;
  let previousPhase=0,lights=false,absTime=0,clutchOpen=false;
  let prevTorque=0,lashTime=0;
  const roadChatter=space.contact.map(()=>0);
  const knock=(target:AudioNode,gain:number,hz:number,duration:number)=>{
    const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
    src.buffer=noise;f.type="bandpass";f.frequency.value=hz;f.Q.value=1.15;
    const t=ctx.currentTime;
    g.gain.setValueAtTime(.0001,t);
    g.gain.linearRampToValueAtTime(gain,t+.004);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    src.connect(f).connect(g).connect(target);
    src.start(t,(t*7)%3,duration+.01);
  };
  return (car:Vehicle,wet:number,parking:boolean,tires:number,engine:number,air:number,paused:boolean,phase:number,high:boolean,windowOpen=0)=>{
    const speed=Math.hypot(car.v,car.lateral);
    const wind=Math.min(.142,(speed/45)**2*.107)*air;
    const openTurb=1+windowOpen*1.85;
    windL(wind*(1+windowOpen*.45),510+speed*6+windowOpen*360);
    windR(wind*.93*openTurb,470+speed*6+windowOpen*680);
    const boost=car.engine?car.boost:0;
    turbo(boost*boost*.138*engine,1150+boost*1830,.065);
    fan(car.fanActive?.054*engine:0,620,.22);
    const reverse=car.gear===0;
    whine(Math.min(1,speed/6)*(reverse?.117:.019+.026*car.engineLoad)*engine,
      Math.min(2900,95+speed*(reverse?146:24)));
    const braking=car.brakePressure>.12;
    const pedalDown=car.clutchPedal>.5||(car.shiftTime>0&&car.clutch<.15);
    const now=ctx.currentTime;
    const priming=car.ignition.phase==="prime"||car.ignition.phase==="crank";
    pump(priming?.115*engine:0,420+car.ignition.elapsed%1*22,.04);
    brakeServo(braking?car.brakePressure*engine*.014:0,305+car.brakePressure*110);
    clutchBearing(car.engine&&pedalDown?.029*engine:0,280+car.rpm*.074);
    const sweep=Math.abs(Math.sin(phase));
    wiper(phase!==previousPhase?air*(.026+.061*sweep)*(1-.36*wet):0,290+sweep*435,.026);
    if(primed&&!paused){
      if(lights!==high)knock(space.column,.14*engine,850,.055);
      if(pedalDown!==clutchOpen)knock(space.lever,.087*engine,pedalDown?470:215,.067);
      if((phase<previousPhase)||(phase>=Math.PI&&previousPhase<Math.PI))
        knock(space.column,.086*air,230,.084);
      if(now>absTime&&car.wheels.some(w=>w.absActive)){
        absTime=now+.081;
        knock(space.column,.145*tires,137,.071);
      }
      if(gear!==car.displayedGear)knock(space.lever,.275*engine,gear>car.gear?256:367,.094);
      if(wasBraking!==braking)knock(space.column,.085*engine,braking?310:520,.06);
      if(hand!==parking)knock(space.lever,.24*engine,parking?930:250,.108);
      if(now>lashTime&&car.clutch>.72&&speed>2&&Math.abs(car.engineTorque-prevTorque)>65&&
        (car.engineTorque>10&&prevTorque< -5||car.engineTorque< -5&&prevTorque>15)){
        lashTime=now+.28;
        knock(space.lever,.11*engine,175,.065);
      }
    }
    prevTorque=car.engineTorque;
    previousPhase=phase;lights=high;clutchOpen=pedalDown;
    gear=car.displayedGear;wasBraking=braking;hand=parking;primed=true;
    for(let i=0;i<4;i++){
      const w=car.wheels[i],voice=wheels[i],mix=wheelMix(w,speed,wet);
      if(!paused&&w.grounded&&speed>2&&w.surface==="gravel"&&now>roadChatter[i]){
        roadChatter[i]=now+.04+Math.random()*.14;
        knock(space.contact[i],tires*Math.min(.095,speed*.006),460+Math.random()*930,.042);
      }
      voice.roll(tires*mix.roll,mix.pitch);
      voice.scrub(tires*mix.sliding,860+mix.slip*450+45*i,.03);
      voice.spray(tires*mix.spray,1450+speed*12);
      voice.thud(tires*mix.impact,105+12*i,.022);
      const padNoise=braking&&w.grounded&&speed>1.2?car.brakePressure*Math.min(1,speed/14)*.024*tires:0;
      voice.pad(padNoise,1250+speed*18+i*55,.045);
    }
  };
}
