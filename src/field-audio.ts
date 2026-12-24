import cicadas from "./samples/ambienceHigurashi.wav?inline";
import shower from "./samples/ambienceRain.wav?inline";

// Enclosed cabin. The two copies are separated by seconds to avoid comb filtering.
export function fields(c:AudioContext,left:AudioNode,right:AudioNode){
  const bridge:GainNode[]=[];
  const ready:Promise<void>[]=[];
  const layers=[cicadas,shower].map((url,i)=>{
    const level=c.createGain(),damp=c.createBiquadFilter();
    damp.type="lowpass";damp.frequency.value=i?3300:3150;damp.Q.value=.4;
    level.gain.value=0;
    damp.connect(level);
    const decoded=c.decodeAudioData(Uint8Array.from(atob(url.split(",")[1]),ch=>ch.charCodeAt(0)).buffer);
    ready.push(decoded.then(buffer=>{
      for(const [side,target] of [left,right].entries()){
        const src=c.createBufferSource();
        src.buffer=buffer;src.loop=true;
        const f=side?c.createBiquadFilter():damp;
        if(side){
          f.frequency.value=damp.frequency.value*.9;
          f.Q.value=.45;
          const copy=c.createGain();copy.gain.value=0;
          bridge[i]=copy;
          f.connect(copy).connect(target);
        }else level.connect(target);
        src.connect(f);
        src.start(0,side*4.87);
      }
    }).catch(e=>{console.error("Field recording decode failed",e);}));
    return level;
  });
  const loaded=Promise.all(ready).then(()=>undefined);
  const update=(night:boolean,rain:number,tunnel:boolean,speed:number,ambience:number,water:number)=>{
    const summer=night?0:.035*(1-rain)**2*ambience/(1+speed*.017);
    const rainLevel=rain**1.28*.164*water;
    for(let i=0;i<2;i++){
      const value=(i?rainLevel:summer)*(tunnel?.018:1);
      layers[i].gain.setTargetAtTime(value,c.currentTime,.24);
      bridge[i]?.gain.setTargetAtTime(value*.84,c.currentTime,.24);
    }
  };
  return Object.assign(update,{loaded});
}
