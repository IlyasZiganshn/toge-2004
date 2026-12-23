import idle from "./idle.wav?inline";
import low from "./vtec150.wav?inline";
import mid from "./vtec185.wav?inline";
import high from "./vtec202.wav?inline";
import red from "./vtec232.wav?inline";
import drop1 from "./samples/coast95.wav?inline";
import drop2 from "./samples/coast140.wav?inline";
import drop3 from "./samples/coast180.wav?inline";
import drop4 from "./samples/coast210.wav?inline";
import crank from "./samples/crank.wav?inline";
import key from "./samples/key.wav?inline";
import catchFire from "./samples/catch.wav?inline";
import type {Vehicle} from "./vehicle";

export function motor(ctx: AudioContext, output: AudioNode,tail:AudioNode,controls:AudioNode) {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = .55;
  filter.connect(output);
  const tailSend=ctx.createGain();
  tailSend.gain.value=.48;
  filter.connect(tailSend).connect(tail);
  const decode=(url:string)=>ctx.decodeAudioData(
    Uint8Array.from(atob(url.split(",")[1]),ch=>ch.charCodeAt(0)).buffer);
  const ignition=new Map<string,AudioBuffer>();
  const ready=Object.entries({prime:key,crank,catch:catchFire}).map(async ([name,url])=>{
    ignition.set(name,await decode(url));
  });
  // Independently running recordings on the rising and falling sides of the torque curve.
  const bands=[idle,low,mid,high,red,drop1,drop2,drop3,drop4].map((url,i)=>{
    const src=ctx.createBufferSource(),amp=ctx.createGain();
    amp.gain.value=0;
    src.loop=true;
    src.connect(amp).connect(filter);
    ready.push(decode(url).then(buffer=>{src.buffer=buffer;src.start()}));
    return {src,amp,reference:[1290,4500,5550,6060,6960,2850,4200,5400,6300][i]};
  });
  const loaded=Promise.all(ready).then(()=>undefined);
  loaded.catch(e=>console.error("Could not decode motor bank",e));
  const rising=[1250,3950,5200,6060,6960],falling=[2850,4200,5400,6300];
  let phase="",voice:AudioBufferSourceNode|undefined,level:GainNode|undefined;
  let coolTickAt=0;
  function stopVoice(){
    if(!voice||!level)return;
    level.gain.setTargetAtTime(0,ctx.currentTime,.012);
    voice.stop(ctx.currentTime+.08);
    voice=undefined;
  }
  function stallShudder(){
    const t=ctx.currentTime,osc=ctx.createOscillator(),amp=ctx.createGain();
    osc.type="triangle";
    osc.frequency.setValueAtTime(52,t);
    osc.frequency.exponentialRampToValueAtTime(19,t+.24);
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.linearRampToValueAtTime(.22,t+.015);
    amp.gain.exponentialRampToValueAtTime(.0001,t+.28);
    osc.connect(amp).connect(output);
    osc.start(t);osc.stop(t+.3);
  }
  function coolTick(heat:number){
    const t=ctx.currentTime,osc=ctx.createOscillator(),amp=ctx.createGain();
    osc.type="sine";
    const base=2400+Math.random()*1900;
    osc.frequency.setValueAtTime(base,t);
    osc.frequency.exponentialRampToValueAtTime(base*.72,t+.018);
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.linearRampToValueAtTime(.014*heat,t+.0015);
    amp.gain.exponentialRampToValueAtTime(.0001,t+.026);
    osc.connect(amp).connect(output);
    osc.start(t);osc.stop(t+.03);
  }
  function event(car:Vehicle,paused:boolean){
    const next=car.ignition.phase;
    if(paused){stopVoice();phase="";return}
    if(next===phase)return;
    if(next!=="running")stopVoice();
    // Stalling enters "stopping" without turning the key; play a shudder instead of key click.
    if(next==="stopping"&&car.isStalled){
      stallShudder();
      phase=next;
      return;
    }
    const sound=ignition.get(next==="stopping"?"prime":next);
    if(sound){
      voice=ctx.createBufferSource();
      level=ctx.createGain();
      const contact=next==="prime"||next==="stopping";
      voice.buffer=sound;
      level.gain.value=contact?.38:next==="crank"?.72:.54;
      voice.connect(level).connect(contact?controls:output);
      voice.start(ctx.currentTime,Math.min(car.ignition.elapsed,sound.duration-.01));
    }
    if(sound||next==="running"||next==="off")phase=next;
  }
  function update(car:Vehicle,rpm:number,load:number,paused:boolean){
    event(car,paused);
    const t=ctx.currentTime;
    if(!paused&&!car.engine&&car.ignition.phase==="off"&&car.temp>.34){
      if(coolTickAt===0)coolTickAt=t+2.5+Math.random()*3.5;
      else if(t>=coolTickAt){
        coolTick(Math.min(1,(car.temp-.32)/.35));
        coolTickAt=t+3.2+Math.random()*6.8;
      }
    }else coolTickAt=0;
    const cold=Math.max(0,Math.min(1,(.48-car.temp)/.34));
    const cutGain=car.revCut?.16:1;
    const coast=Math.min(1,Math.max(0,(rpm-1600)/1150))*
      Math.min(1,Math.max(0,(.22-load)*3.6-car.engineTorque/110))*car.clutch;
    filter.frequency.setTargetAtTime(1220+load*3400+rpm*.31-coast*440+cold*320,t,car.revCut?.008:.042);
    bands.forEach(({src,amp,reference},i)=>{
      const drop=i>=5,centers=drop?falling:rising,index=drop?i-5:i;
      const center=centers[index],next=centers[index+(rpm>center?1:-1)];
      const mix=next?Math.min(1,Math.abs((rpm-center)/(next-center))):0;
      const direction=drop?Math.sqrt(coast):Math.sqrt(1-coast);
      const rough=1+cold*.12*Math.sin(t*29+i*1.7);
      const volume=(.37+.61*load+.3*rpm/7500+.12*coast)*rough*cutGain*Math.cos(mix*Math.PI*.5);
      amp.gain.setTargetAtTime(car.engine?volume*direction:0,t,car.revCut?.007:.025);
      src.playbackRate.setTargetAtTime(Math.max(.54,Math.min(1.78,rpm/reference)),t,.018);
    });
  }
  return {update,loaded};
}
