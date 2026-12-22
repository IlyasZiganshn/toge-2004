/** Construct the two acoustic plates off the click path. Write-only PCM:
 * do not read browser AudioBuffers per sample (expensive on private devices). */
export async function rainSamples(glass:boolean,deviceRate:number,turn:()=>Promise<void>=()=>new Promise(r=>setTimeout(r,0)),clock:()=>number=()=>performance.now()){
 const sr=Math.max(8000,Math.min(24000,Math.round(deviceRate)||24000)),N=Math.round(sr*(glass?5.7:6.9));
 const a=new Float32Array(N),b=new Float32Array(N);let state=glass?812713:481731,maxSlice=0,slices=0;
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 let start=clock(),ops=0;
 for(let j=0;j<(glass?290:205);j++){
   const at=Math.floor(rand()*N),amp=.05+.32*rand()**2.1,pan=rand(),f=(glass?1550:450)*(1+.64*rand()),dt=(glass?.004:.014)*(1+.95*rand()),len=Math.ceil(6*dt*sr),left=Math.sqrt(1-pan),right=Math.sqrt(pan);
   for(let i=0;i<len;i++){
    const t=i/sr,env=(1-Math.exp(-t/.00052))*Math.exp(-t/dt),z=amp*env*(.57*Math.sin(Math.PI*2*f*t)+.25*Math.sin(Math.PI*2*f*1.62*t)+.39*(rand()*2-1)),k=(at+i)%N;
    a[k]+=z*left;b[k]+=z*right;
    if(++ops===512){ops=0;const elapsed=clock()-start;if(elapsed>=4){maxSlice=Math.max(maxSlice,elapsed);slices++;await turn();start=clock();}}
   }
 }
 return {a,b,sr,N,maxSlice:Math.max(maxSlice,clock()-start),slices};
}

const plates=new Map<string,ReturnType<typeof rainSamples>>();
export function readyRain(glass:boolean,rate:number){const key=(glass?'g':'r')+Math.max(8000,Math.min(24000,Math.round(rate)||24000));let p=plates.get(key);if(!p){p=rainSamples(glass,rate);plates.set(key,p);p.catch(()=>plates.delete(key))}return p;}
export async function preloadRain(){await readyRain(false,24000);await readyRain(true,24000);}
