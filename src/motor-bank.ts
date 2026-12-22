import worklet from './gunma-motor.worklet.js?raw';
/** Native worklet preferred; the ordinary buffer graph remains available while
 * a restrictive browser loads/declines the processor. Nothing blocks driving. */
export function chamberMotor(c:AudioContext,bus:AudioNode){
 const g=c.createGain(),bulk=c.createBiquadFilter(),panel=c.createBiquadFilter();g.gain.value=0;
 // Front bulkhead transmission: damp high intake harmonics and leave the
 // exhaust's low-mid response legible over wet tyre noise at a normal volume.
 bulk.type='lowpass';bulk.frequency.value=2300;bulk.Q.value=.60;panel.type='peaking';panel.frequency.value=122;panel.Q.value=1.0;panel.gain.value=2.4;g.connect(bulk).connect(panel).connect(bus);let active=false,node:AudioWorkletNode|undefined;let state={rpm:0,load:0,boost:0,on:0,engine:0,exhaust:0};
 if(c.audioWorklet&&typeof AudioWorkletNode!=='undefined'){
  // Chromium assigns a unique opaque origin to double-clicked Play.html:
  // blob:null module fetches fail CORS, but a self-contained data module works.
  const file=location.protocol==='file:',url=file?'data:text/javascript;charset=utf-8,'+encodeURIComponent(worklet):URL.createObjectURL(new Blob([worklet],{type:'text/javascript'}));
  void c.audioWorklet.addModule(url).then(()=>{
    const n=new AudioWorkletNode(c,'gunma-two-litre',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});node=n;n.port.postMessage(state);n.connect(g);active=true;g.gain.setTargetAtTime(1.75,c.currentTime,.052);
    n.onprocessorerror=()=>{active=false;g.gain.setTargetAtTime(0,c.currentTime,.02);};
  }).catch(()=>{active=false}).finally(()=>{if(!file)URL.revokeObjectURL(url)});
 }
 return {update(rpm:number,load:number,boost:number,on:boolean,engine:number,exhaust:number){state={rpm,load,boost,on:+on,engine,exhaust};node?.port.postMessage(state);},get ready(){return active}};
}
