import idle from "./idle.wav?inline";
import low from "./vtec150.wav?inline";
import mid from "./vtec185.wav?inline";
import high from "./vtec202.wav?inline";
import red from "./vtec232.wav?inline";

// Recorded intake, phase-stabilised before looping. See scripts/motor.py.
export function motor(ctx: AudioContext, output: AudioNode) {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = .55;
  filter.connect(output);
  const bands = [idle, low, mid, high, red].map((url,i) => {
    const src = ctx.createBufferSource(), amp = ctx.createGain();
    amp.gain.value = 0;
    src.loop = true;
    src.connect(amp).connect(filter);
    const bytes = Uint8Array.from(atob(url.split(",")[1]),ch=>ch.charCodeAt(0));
    ctx.decodeAudioData(bytes.buffer).then(buffer=>{
      src.buffer = buffer;
      src.start();
    }).catch(()=>console.warn("Motor sample unavailable",i));
    return {src, amp, reference:[1290,4500,5550,6060,6960][i]};
  });
  const centers = [1250,3950,5200,6060,6960];
  return (rpm:number, load:number) => {
    const t = ctx.currentTime;
    filter.frequency.setTargetAtTime(1250 + load*3400 + rpm*.31,t,.05);
    bands.forEach(({src,amp,reference},i)=>{
      const center = centers[i];
      const next = centers[i+(rpm>center ? 1 : -1)];
      const mix = next ? Math.min(1,Math.abs((rpm-center)/(next-center))) : 0;
      const level = (.32 + .55*load + .31*rpm/7500)*Math.cos(mix*Math.PI*.5);
      amp.gain.setTargetAtTime(rpm>0 ? level : 0,t,.029);
      src.playbackRate.setTargetAtTime(Math.max(.38,Math.min(2,rpm/reference)),t,.026);
    });
  };
}
