/* Gunma 2.0T, invented 1999 longitudinal inline four. No samples from another
 * game: four firing chambers, separated exhaust runners and mechanical paths.
 * Original continuously running Web Audio DSP; note that the acoustic tube modes
 * stay at their physical frequencies while the firing rate follows the crank. */
class GunmaChambers {
 constructor(sr){this.sr=sr;this.phase=.23;this.cyl=0;this.rpm=850;this.load=0;this.boost=0;this.rng=0x40a53;this.time=0;this.on=0;this.ig=0;this.fireTail=0;this.valve=0;this.puff=0;this.lash=0;this.air=0;this.airLow=0;this.last=0;this.dc=0;this.pipe=new Float32Array(2048);this.pos=0;this.rp=[.64,.73,.69,.80].map(m=>Math.round(m/435*sr));this.rear=Math.round(2.25/430*sr);this.cut=0;this.hiss=0;this.tickdt=0;this.spool=0;this.feed=[1,.972,1.032,.99];this.want={rpm:850,load:0,boost:0,on:0,engine:1,exhaust:1};
 this.mode=(f,dec)=>{let a=Math.exp(-1/(dec*sr));return [2*a*Math.cos(2*Math.PI*f/sr),-a*a,2*(1-a)*Math.sin(2*Math.PI*f/sr),0,0]};
 this.block1=this.mode(280,.017);this.block2=this.mode(630,.008);this.block3=this.mode(1560,.003);
 this.flute=this.mode(425,.015);this.h1=this.mode(82,.039);this.h2=this.mode(154,.024);this.h3=this.mode(289,.018);this.h4=this.mode(575,.010);this.aE=0;this.aX=0;this.jitter=1;
 }
 band(m,x){const v=m[0]*m[3]+m[1]*m[4]+m[2]*x;m[4]=m[3];m[3]=v;return v;}
 step(outL,outR){const sr=this.sr,W=this.want,n=outL.length,h=this.pipe;let rpm=this.rpm,ampE=this.aE,ampX=this.aX,load=this.load,bt=this.boost,gate=this.on;
 const slew=1-Math.exp(-1/(.032*sr)),sg=1-Math.exp(-1/(.025*sr)),g0=1-Math.exp(-1/(.072*sr));const cfast=Math.exp(-1/(.0019*sr)),cslow=Math.exp(-1/(.0042*sr)),ctick=Math.exp(-1/(.0014*sr)),cp=Math.exp(-1/(.0058*sr)); 
 for(let i=0;i<n;i++){rpm+=(Math.max(440,W.rpm)-rpm)*slew;load+=(W.load-load)*sg;bt+=(W.boost-bt)*g0;gate+=(W.on-gate)*sg;ampE+=(W.engine-ampE)*sg;ampX+=(W.exhaust-ampX)*sg;
 this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0;const white=(this.rng/2147483648)-1;this.airLow+=.17*(white-this.airLow);this.air+=(.047*(this.airLow-this.air));
 const lastPhase=this.phase;this.phase+=rpm/sr/30*this.jitter;
 if(this.phase>=1){this.phase-=1;this.cyl=(this.cyl+1)&3;this.jitter=1+(.0029+.0034*(1-load))*white;const press=(.55+.91*load+.21*bt)*this.feed[this.cyl]*(1+.028*white);
 this.ig+=press;this.fireTail+=press;this.puff+=(.18+.52*load)*this.feed[this.cyl];this.lash+=.23+.19*load;}
 if(lastPhase<.42&&this.phase>=.42)this.valve+=.17+.25*load;
 if(lastPhase<.71&&this.phase>=.71)this.valve+=.10+.07*load;
 this.ig*=cfast;this.fireTail*=cslow;this.puff*=cp;this.lash*=ctick;this.valve*=ctick;
 const press=this.fireTail-this.ig,gatePulse=this.puff;
 const mouth=press*(1+.24*this.airLow)+gatePulse*this.air*.67;
 h[this.pos]=mouth;const collector=.70*h[(this.pos-this.rp[this.cyl]+2048)&2047]+.30*h[(this.pos-this.rp[(this.cyl+1)&3]-9+2048)&2047];
 const tail=h[(this.pos-this.rear+2048)&2047];this.pos=(this.pos+1)&2047;
 const exhaustInput=collector+.34*tail;
 const low=this.band(this.h1,exhaustInput),order=this.band(this.h2,exhaustInput),can=this.band(this.h3,tail),rasp=this.band(this.h4,collector);
 this.dc+=.0058*(collector-this.dc);const dry=collector-this.dc;
 const airMass=this.airLow*gatePulse*(.65+1.6*load);const flap=this.band(this.flute,airMass+press*.76);
 const block=this.band(this.block1,press),cam=this.band(this.block2,this.valve+.25*press),top=this.band(this.block3,this.valve*(.65+.85*white));
 this.spool+=Math.min(.38,(92+410*bt+rpm*.032)/sr);if(this.spool>1)this.spool-=1;
 // Blade-order tone masked by inlet flow; it only builds on real boost.
 const compressor=bt*bt*(.016*Math.sin(2*Math.PI*this.spool)+.026*(this.airLow-this.air));
 const eng=(.40*dry+.86*block+.61*cam+.49*top+(.41+.58*load)*flap+.16*airMass+compressor)*ampE;
 const ex=(.43*dry+1.44*low+1.08*order+.71*can+.51*rasp+.12*airMass)*ampX;
 // Slight front-right vs rear-left positioning in a right-hand-drive steel cabin.
 const idleWeight=1+.82*Math.max(0,1-(rpm-850)/1800)*(1-.30*load);
 outL[i]=(eng*.54+ex*.52)*gate*idleWeight;outR[i]=(eng*.61+ex*.41)*gate*idleWeight;
 }
 this.rpm=rpm;this.aE=ampE;this.aX=ampX;this.load=load;this.boost=bt;this.on=gate;
 }}
class GunmaMotor extends AudioWorkletProcessor {
 constructor(){super();this.motor=new GunmaChambers(sampleRate);this.port.onmessage=e=>{const p=e.data||{},v=this.motor.want;for(const k of ['rpm','load','boost','on','engine','exhaust'])if(Number.isFinite(p[k]))v[k]=Math.max(0,Math.min(k==='rpm'?8300:1,p[k]));};}
 process(i,o){if(o[0]?.length>=2)this.motor.step(o[0][0],o[0][1]);return true;}
}
registerProcessor('gunma-two-litre',GunmaMotor);
