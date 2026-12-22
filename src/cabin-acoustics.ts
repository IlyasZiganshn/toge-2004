import {cover,village,chainage,portals,PERIOD} from './district-plan';
import type {AudioMixer} from './audio';
export type AcousticContacts={distance:number;offset:number;brake:number;lever:number;sweep:number;wheelSpeed:number[];slipRatio:number[];throttle:number};
export const noContacts:AcousticContacts={distance:0,offset:-1.7,brake:0,lever:0,sweep:0,wheelSpeed:[0,0,0,0],slipRatio:[0,0,0,0],throttle:0};
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v)),tau=Math.PI*2;
export const zoneAt=(s:number)=>{return {tunnel:cover(s)==="bore",gallery:cover(s)==="gallery",town:village(s)};};
export const wheelSurface=(s:number,x:number)=>{const p=((s-4)%8+8)%8;return {gravel:clamp((Math.abs(x)-4.10)/.32),grid:x>4.62&&x<5.13&&(p<.37||p>7.63),portal:portals.some(k=>Math.abs(chainage(s)-k)<.32)};};
export class CabinAcoustics{
 readonly ext:GainNode;private roof:GainNode;private glass:GainNode;private rubber:GainNode;private tread:GainNode;private spray:GainNode;private gust:GainNode;private plant:GainNode;private rainLP:BiquadFilterNode;private rubberFilter:BiquadFilterNode;private rollSource:AudioBufferSourceNode;private wetEcho:GainNode;private blade:GainNode;private bladePan:StereoPannerNode;private prevClock=0;
 private grain:AudioBuffer;private rng=9313085;private controls=0;private lastS=0;private lastWipe=0;private prevSweep=0;private lastGravel=0;private lastGear=1;private lastRun=false;private lastLever=0;private lastBrake=0;private ab=0;private nextBird=0;private nextSusp=0;private nextShift=0;private prevContact=0;private roadCell=-1;private portal=-1;private lastWet=0;
 constructor(private c:AudioContext,private bus:AudioNode){
  this.ext=c.createGain();this.ext.connect(bus);this.wetEcho=c.createGain();this.wetEcho.gain.value=0;
  // Only exterior sources enter the stone cutting / tunnel return. The head
  // unit, indicator and control clicks stay in the car.
  for(const [delay,hz,gain,pan] of [[.024,2300,.25,-.60],[.041,1650,.22,.64],[.072,1090,.17,-.30],[.113,790,.13,.38]]){
   const d=c.createDelay(.3),lp=c.createBiquadFilter(),g=c.createGain(),p=c.createStereoPanner();d.delayTime.value=delay;lp.type='lowpass';lp.frequency.value=hz;g.gain.value=gain;p.pan.value=pan;
   this.ext.connect(d).connect(lp).connect(g).connect(p).connect(this.wetEcho);
  }this.wetEcho.connect(bus);
  this.grain=c.createBuffer(2,c.sampleRate*3,c.sampleRate);for(let ch=0;ch<2;ch++){const a=this.grain.getChannelData(ch);let p=0;for(let j=0;j<a.length;j++){const n=this.random()*2-1;p+=.19*(n-p);a[j]=.33*n+.67*p;}}
  const loop=(buffer:AudioBuffer,filter:BiquadFilterType,hz:number,q:number,pan:number,dest:AudioNode)=>{
   const src=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),p=c.createStereoPanner();src.buffer=buffer;src.loop=true;f.type=filter;f.frequency.value=hz;f.Q.value=q;g.gain.value=0;p.pan.value=pan;src.connect(f).connect(g).connect(p).connect(dest);src.start(0,this.random()*buffer.duration);return {src,g,f};};
  // Impact process against glass and damped sheet metal. Samples write modulo
  // the loop, including their decay tails; no clipped splash at the join.
  const rain=(glass:boolean)=>{const sr=c.sampleRate,N=Math.round(sr*(glass?5.7:6.9)),buf=c.createBuffer(2,N,sr);for(let j=0;j<(glass?290:205);j++){const at=Math.floor(this.random()*N),amp=.05+.32*this.random()**2.1,pan=this.random(),f=(glass?1550:450)*(1+.64*this.random()),dt=(glass?.004:.014)*(1+.95*this.random()),len=Math.ceil(6*dt*sr);
    for(let i=0;i<len;i++){const t=i/sr,env=(1-Math.exp(-t/.00052))*Math.exp(-t/dt),zz=amp*env*(.57*Math.sin(tau*f*t)+.25*Math.sin(tau*f*1.62*t)+.39*(this.random()*2-1));const k=(at+i)%N;buf.getChannelData(0)[k]+=zz*Math.sqrt(1-pan);buf.getChannelData(1)[k]+=zz*Math.sqrt(pan);}}
   return buf;};
  let z=loop(rain(false),'lowpass',2100,.68,-.12,bus);this.roof=z.g;z=loop(rain(true),'lowpass',3000,.55,.08,bus);this.glass=z.g;this.rainLP=z.f;
  const sr=c.sampleRate,treadBuf=c.createBuffer(1,Math.round(sr*1.4),sr),td=treadBuf.getChannelData(0);const blocks=465;
  for(let i=0;i<blocks;i++){const at=Math.round((i+.31*this.random())/blocks*td.length),am=.32+.51*this.random();for(let j=0;j<92;j++){const t=j/sr,e=Math.exp(-t/.00040)*(1-Math.exp(-t/.00011));td[(at+j)%td.length]+=am*e*(.82*Math.cos(t*tau*630)+.45*(this.random()*2-1));}}
  z=loop(treadBuf,'lowpass',760,.64,-.08,this.ext);this.tread=z.g;this.rollSource=z.src;
  z=loop(this.grain,'bandpass',920,1.55,.15,this.ext);this.rubber=z.g;this.rubberFilter=z.f;
  z=loop(this.grain,'highpass',1460,.68,-.03,this.ext);this.spray=z.g;
  z=loop(this.grain,'lowpass',390,.72,-.35,this.ext);this.gust=z.g;
  const wipeP=c.createStereoPanner();wipeP.connect(bus);this.bladePan=wipeP;
  z=loop(this.grain,'bandpass',930,.65,.02,wipeP);this.blade=z.g;
  const hum=c.createBuffer(1,sr,sr),h=hum.getChannelData(0);for(let i=0;i<h.length;i++){const ph=tau*i/sr;h[i]=.36*Math.sin(100*ph)+.14*Math.sin(300*ph)+.12*Math.sin(495*ph)+.22*(this.random()*2-1);}
  z=loop(hum,'lowpass',720,.67,.56,this.ext);this.plant=z.g;
 }
 private random(){this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0;return this.rng/4294967296;}
 private damp(p:AudioParam,v:number,lag=.075){p.setTargetAtTime(v,this.c.currentTime,lag);}
 // Modal pulse: independent front/rear or control position, finite duration,
 // no feedback state and no permanently live voices.
 private hit(freq:number[],amp:number,decay:number,pan:number,hiss=.16,ext=false,delay=0){
  if(amp<.00015)return;const c=this.c,sr=c.sampleRate,N=Math.ceil((decay*5+.001)*sr),buf=c.createBuffer(1,N,sr),dest=buf.getChannelData(0),seed=this.random();
  for(let j=0;j<N;j++){const t=j/sr,attack=1-Math.exp(-t/.0007);let v=0;for(let k=0;k<freq.length;k++)v+=Math.sin(tau*freq[k]*(1+.012*seed)*t)*Math.exp(-t/decay*(1+.47*k))/(1+.66*k);
   dest[j]=amp*attack*(v+(this.random()*2-1)*hiss*Math.exp(-t/(decay*.52)));}
  const src=c.createBufferSource(),p=c.createStereoPanner();src.buffer=buf;p.pan.value=pan;src.connect(p).connect(ext?this.ext:this.bus);src.start(c.currentTime+delay);src.onended=()=>{src.disconnect();p.disconnect()};}
 update(r:AcousticContacts,kph:number,wet:number,slip:number,impact:number,gear:number,driving:boolean,running:boolean,night:boolean,tunnel:boolean,m:AudioMixer){
  const t=this.c.currentTime,v=Math.abs(kph),zone=zoneAt(r.distance),delta=Math.abs(r.distance-this.lastS),p=driving?1:0;this.controls=m.ambience;
  this.damp(this.wetEcho.gain,driving?(zone.gallery?.24:tunnel?.64:zone.town?.10:.032):0,.20);
  this.damp(this.roof.gain,p*(tunnel?.007:.28)*wet*m.rain,.33);this.damp(this.glass.gain,p*(tunnel?.006:.19)*wet*m.rain*(.68+clamp(v/100)*.78),.28);this.damp(this.rainLP.frequency,2250+clamp(v/90)*1050,.2);
  this.damp(this.rollSource.playbackRate,clamp(v/48,.12,2.9),.08);this.damp(this.tread.gain,p*clamp(v/75)*(.114-.055*wet)*m.tires);
  const longitudinal=Math.max(...r.slipRatio.map(Math.abs)),brakingSlip=clamp((longitudinal-.064)/.21)*r.brake;
  const slipT=Math.max(clamp((slip-.055)/.36),brakingSlip*.63),standing=clamp(v/16);this.damp(this.rubber.gain,p*standing*slipT*(.166-.091*wet)*m.tires,.035);
  this.damp(this.rubberFilter.frequency,650+800*slipT+clamp(v/100)*270,.075);this.damp(this.spray.gain,p*wet*clamp(v/67)**1.34*.14*m.tires,.11);this.damp(this.gust.gain,p*(.009+.17*clamp(v/128)**2)*m.ambience*(tunnel?.66:1),.23);
  const shop=Math.max(0,1-Math.min(Math.abs(chainage(r.distance)-344),Math.abs(chainage(r.distance)-110))/50);this.damp(this.plant.gain,p*shop*m.ambience*(1-clamp(v/65))*.039,.4);
  const dt=clamp(t-this.prevClock,.008,.23);this.prevClock=t;
  const rub=clamp(Math.abs(r.sweep-this.prevSweep)/dt/3.4);
  this.damp(this.blade.gain,p*rub*(.069-.037*wet)*m.ambience,.040);this.damp(this.bladePan.pan,.30-.64*clamp(r.sweep/1.46),.065);
  if(!driving){this.lastRun=false;this.lastS=r.distance;this.prevSweep=r.sweep;this.lastWipe=0;this.prevContact=0;return;}
  if(running&&!this.lastRun&&r.distance<2)this.hit([82,176,725],.033*m.engine,.037,.12,.39);
  this.lastRun=running;
  if(gear!==this.lastGear&&t>this.nextShift){this.hit([153,497,1090],.044*m.ambience,.020,-.49,.45);this.hit([84,261],.020*m.engine,.031,-.15,.23,false,.045);this.nextShift=t+.18;}
  this.lastGear=gear;
  if((r.lever>.78&&this.lastLever<.78)||(r.lever<.2&&this.lastLever>=.2)){const on=r.lever>.6;this.hit(on?[498,1065]:[196,627],.035*m.ambience,.016,-.52,.55);if(on)this.hit([610,1330],.017*m.ambience,.009,-.5,.40,false,.031);}
  this.lastLever=r.lever;
  if(r.brake>.4&&this.lastBrake<.4)this.hit([107,764],.012*m.ambience,.019,.24,.28);
  this.lastBrake=r.brake;
  const diff=r.sweep-this.prevSweep,dir=Math.abs(diff)>.00009?Math.sign(diff):this.lastWipe;
  if(dir&&dir!==this.lastWipe){this.hit([118,275,510],(.019+.011*(1-wet))*m.ambience,.028,r.sweep>.8?-.12:.21,.32);
   this.hit([490,960],(.008+.011*(1-wet))*m.ambience,.051,-.06,.93,false,.018);}
  this.lastWipe=dir;this.prevSweep=r.sweep;
  const shoulder=Math.max(wheelSurface(r.distance,r.offset-.73).gravel,wheelSurface(r.distance,r.offset+.73).gravel);
  if(shoulder>.04&&v>4&&t>this.lastGravel){this.lastGravel=t+.052+this.random()*.14;this.hit([470+this.random()*390,1370],(.016+.02*this.random())*shoulder*m.tires,.013,Math.sign(r.offset)*.65,.78,true);}
  const load=Math.max(...r.wheelSpeed.map(Math.abs));
  if(load>.20&&load>this.prevContact+.07&&t>this.nextSusp){this.hit([57,104,244],Math.min(.105,.029+load*.09)*m.tires,.042,r.wheelSpeed[0]>r.wheelSpeed[1]?-.45:.45,.18);this.nextSusp=t+.16;}
  this.prevContact=load;
  const grate=wheelSurface(r.distance,r.offset+.73),gridCell=Math.floor((r.distance-3.63)/8);if(grate.grid&&gridCell!==this.roadCell&&v>3){this.hit([129,331,690],.056*m.tires,.029,.65,.38,true);this.roadCell=gridCell;}
  // Actual portal transition joints crossed by front then rear axle at speed.
  if(delta>0&&delta<9&&v>5){for(let k of portals){const i=Math.floor((r.distance-k)/PERIOD),cross=i*PERIOD+k;if(this.lastS<cross&&r.distance>=cross&&this.portal!==cross){this.hit([75,198,437],.052*m.tires,.027,-.15,.28);this.hit([65,161],.041*m.tires,.034,.17,.31,false,clamp(2.55/(v/3.6),.045,.35));this.portal=cross;}}}
  if(impact>.45&&this.lastWet<.31)this.hit([48,121,416,820],clamp(impact)*.19*m.tires,.065,.1,.61);this.lastWet=impact;
  if(!night&&!zone.town&&!tunnel&&wet<.21&&v<38&&t>this.nextBird){this.nextBird=t+3.1+this.random()*6.7;const f=1580+this.random()*410;for(let j=0;j<2;j++)this.hit([f+j*295,f*1.7],.0033*m.ambience,.060,-.58,.13,true,j*.13);}
  this.lastS=r.distance;
 }
 indicator(on:boolean){this.hit(on?[611,1330]:[442,920],.037*this.controls,.009,.21,.55);}
 pass(v:number,wet:number,amb:number){
  // Doppler falls across the right window: local short pressure arrival, then
  // a quieter lowpassed tail. The old mono noise blob had no vehicle at all.
  const c=this.c,t=c.currentTime;const g=c.createGain(),pan=c.createStereoPanner(),f=c.createBiquadFilter(),src=c.createBufferSource();
  src.buffer=this.grain;src.loop=true;f.type='bandpass';f.Q.value=.63;f.frequency.setValueAtTime(850+220*wet,t);f.frequency.exponentialRampToValueAtTime(235,t+1.08);
  pan.pan.setValueAtTime(.31,t);pan.pan.linearRampToValueAtTime(.83,t+.24);pan.pan.linearRampToValueAtTime(.44,t+1.15);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime((.072+clamp(v/120)*.075)*amb+.001,t+.15);g.gain.exponentialRampToValueAtTime(.001,t+1.14);src.connect(f).connect(g).connect(pan).connect(this.ext);src.start(t,this.random());src.stop(t+1.17);
  const o=c.createOscillator(),m=c.createGain();o.setPeriodicWave(c.createPeriodicWave(new Float32Array(8),Float32Array.from([0,.52,.27,.28,.10,.09,.07,.04])));o.frequency.setValueAtTime(104+Math.min(35,v*.21),t);o.frequency.exponentialRampToValueAtTime(70,t+.65);m.gain.value=.38;o.connect(m).connect(g);o.start(t);o.stop(t+1.15);src.onended=()=>{src.disconnect();f.disconnect();g.disconnect();m.disconnect();o.disconnect();pan.disconnect()};
 }
}
