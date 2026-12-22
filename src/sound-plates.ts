/** Static excitation plates, generated before the start line without opening an audio device.
 * PCM stays independent from AudioBuffer until trusted user activation. */
export interface Plates {sr:number;grain:Float32Array[];noise:Float32Array[];tread:Float32Array;hum:Float32Array}
let bank:Plates|undefined,pending:Promise<Plates>|undefined;
export const warmPlates=()=>bank;
export function prebuildSound(){if(pending)return pending;pending=build();return pending;}
async function build():Promise<Plates>{const sr=32000,grain=[new Float32Array(sr*3),new Float32Array(sr*3)],noise=[new Float32Array(sr*4),new Float32Array(sr*4)],hum=new Float32Array(sr),tread=new Float32Array(Math.round(sr*1.4));let state=19313085;
 const r=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296),turn=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
 for(let ch=0;ch<2;ch++){let low=0,b0=0,b1=0,b2=0;for(let p=0;p<noise[ch].length;p+=4096){const end=Math.min(noise[ch].length,p+4096);for(let j=p;j<end;j++){const n=2*r()-1;b0=.997*b0+.029*n;b1=.985*b1+.032*n;b2=.95*b2+.048*n;noise[ch][j]=(b0+b1+b2+n*.06)*2.2;if(j<grain[ch].length){const g=2*r()-1;low+=.19*(g-low);grain[ch][j]=.33*g+.67*low;}}if(p%16384===0)await turn();}}
 for(let j=0;j<hum.length;j++){const ph=2*Math.PI*j/sr;hum[j]=.36*Math.sin(100*ph)+.14*Math.sin(300*ph)+.12*Math.sin(495*ph)+.22*(r()*2-1);}
 for(let i=0;i<465;i++){const pos=Math.round((i+.31*r())/465*tread.length),amp=.32+.51*r();for(let j=0;j<92;j++){const t=j/sr;tread[(pos+j)%tread.length]+=amp*Math.exp(-t/.00040)*(1-Math.exp(-t/.00011))*(.82*Math.cos(t*2*Math.PI*630)+.45*(2*r()-1));}if(i%128===0)await turn();}
 bank={sr,grain,noise,hum,tread};return bank;}
export function toBuffer(c:AudioContext,arr:Float32Array[],sr:number){const b=c.createBuffer(arr.length,arr[0].length,sr);for(let i=0;i<arr.length;i++)b.copyToChannel(arr[i] as Float32Array<ArrayBuffer>,i);return b;}
