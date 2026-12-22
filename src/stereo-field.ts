// Distances in metres from period door / rear-deck speakers to the seated RHD listener.
// The far ear is not muted: early crossfeed preserves mono compatibility.
export const speakerPaths = [
 {row:0,channel:0,to:0,m:1.22,g:.76,hz:14300}, {row:0,channel:0,to:1,m:1.41,g:.18,hz:3150},
 {row:0,channel:1,to:1,m:.72,g:.79,hz:14800}, {row:0,channel:1,to:0,m:.90,g:.16,hz:3500},
 {row:1,channel:0,to:0,m:1.46,g:.72,hz:6900}, {row:1,channel:0,to:1,m:1.63,g:.19,hz:2650},
 {row:1,channel:1,to:1,m:1.12,g:.74,hz:7300}, {row:1,channel:1,to:0,m:1.29,g:.18,hz:2800},
 // A single attenuated windscreen / rear glazing return, no global reverb wash.
 {row:0,channel:0,to:0,m:2.55,g:.071,hz:4500},{row:0,channel:1,to:1,m:2.13,g:.069,hz:4600},
 {row:1,channel:0,to:0,m:2.82,g:.053,hz:3100},{row:1,channel:1,to:1,m:2.47,g:.052,hz:3300}
] as const;
export function faderWeights(x:number){const rear=(Math.min(1,Math.max(-1,Number.isFinite(x)?x:0))+1)*.5;return [1-rear,rear] as const}
export function coupeSpeakers(c:BaseAudioContext, input:AudioNode, output:AudioNode){
 const split=c.createChannelSplitter(2);const stereo=c.createGain();stereo.channelCount=2;stereo.channelCountMode='explicit';input.connect(stereo).connect(split);
 const rows=[c.createGain(),c.createGain()];const joins=[c.createChannelMerger(2),c.createChannelMerger(2)];joins.forEach((j,i)=>{j.connect(rows[i]).connect(output)});
 for(const p of speakerPaths){const filt=c.createBiquadFilter(),d=c.createDelay(.025),g=c.createGain();filt.type='lowpass';filt.frequency.value=p.hz;filt.Q.value=.64;d.delayTime.value=p.m/343;g.gain.value=p.g;
 split.connect(filt,p.channel,0);filt.connect(d).connect(g);g.connect(joins[p.row],0,p.to)}
 return (x:number,smooth=true)=>{faderWeights(x).forEach((v,i)=>{if(smooth)rows[i].gain.setTargetAtTime(v,c.currentTime,.028);else rows[i].gain.value=v})}
}
