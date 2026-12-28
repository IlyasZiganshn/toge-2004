export function summarize(values){
  const a=values.filter(x=>Number.isFinite(x)&&x>0).sort((a,b)=>a-b);
  const n=a.length;
  const average=arr=>arr.reduce((sum,x)=>sum+x,0)/arr.length;
  const percentile=q=>a[Math.ceil(q*n)-1]??null;
  const tail=q=>n>=Math.round(1/q)?1000/average(a.slice(-Math.ceil(n*q))):null;
  return {count:n,fps:n?1000/average(a):null,low1:tail(.01),low01:tail(.001),
    p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:a.at(-1)??null};
}

export function makeFrameMonitor({adaptive=false,now=()=>performance.now()}={}){
  const capacity=3600,frames=new Array(capacity),short=new Array(90);
  let cursor=0,size=0,shortCursor=0,shortSize=0,scale=1,lastChange=0,stable=0,pendingInput=null;
  const details={road:null,overBudget:0};
  const interval=new Map();
  return {
    get scale(){return scale;},
    markInput(){pendingInput??=now();},
    mark(name,start){interval.set(name,now()-start);},
    road(value){details.road=value;},
    frame(ms,begin,gpu,calls,tris){
      const end=now();
      const cpu=end-begin;
      const prep=interval.get("surface index")??0;
      interval.clear();
      const input=pendingInput===null?null:end-pendingInput;
      pendingInput=null;
      frames[cursor]={ms,cpu,gpu,calls,tris,prep,input};
      cursor=(cursor+1)%capacity;
      size=Math.min(size+1,capacity);
      short[shortCursor]=ms;
      shortCursor=(shortCursor+1)%short.length;
      shortSize=Math.min(shortSize+1,short.length);
      if(ms>1000/30)details.overBudget++;
    },
    adjust(time,cap,quality,recording){
      if(!adaptive||recording||quality>1||shortSize<45||time-lastChange<900)return false;
      const budget=1000/Math.min(cap||60,60);
      const sorted=short.slice(0,shortSize).sort((a,b)=>a-b);
      const median=sorted[Math.floor(sorted.length/2)];
      const p95=sorted[Math.ceil(.95*sorted.length)-1];
      let next=scale;
      if(median>budget*1.09){
        stable=0;
        next=Math.max(.57,scale-(median>budget*1.5?.12:.06));
      }else if(median<=budget*1.02&&p95<budget*1.09){
        if(++stable>=7){next=Math.min(1,scale+.04);stable=0;}
      }else stable=0;
      next=Math.round(next*100)/100;
      if(scale===next)return false;
      scale=next;
      lastChange=time;
      return true;
    },
    snapshot(){
      const sample=frames.slice(0,size);
      const pick=k=>sample.map(f=>f[k]);
      return {
        scale, display:summarize(pick("ms")),cpuSubmit:summarize(pick("cpu")),
        gpu:summarize(pick("gpu")),inputToSubmit:summarize(pick("input")),
        surfacePrep:summarize(pick("prep")),
        maxDrawCalls:sample.reduce((max,f)=>Math.max(max,f.calls),0),
        maxTriangles:sample.reduce((max,f)=>Math.max(max,f.tris),0),
        roadCache:details.road, overBudget:details.overBudget,
      };
    },
    reset(){
      cursor=0;size=0;shortCursor=0;shortSize=0;stable=0;scale=1;
      lastChange=0;pendingInput=null;details.overBudget=0;interval.clear();
    },
  };
}
