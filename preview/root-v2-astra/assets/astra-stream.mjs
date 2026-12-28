// Keep the original seven-cell cache target and memory budget. Order its work using
// measured travel, not heading (backing downhill and reverse gear both work).
const STILL=[0,1,-1,2,-2,3,-3], CRUISE=[0,1,-1,2,3,-2,4], FAST=[0,1,-1,2,3,4,5];
export function createForestPrefetch(){
  let lastS=NaN, lastT=NaN, filtered=0, facing=1, order=STILL, anchor=NaN;
  return {
    update(s,t){
      if(!Number.isFinite(s)||!Number.isFinite(t))return;
      if(Number.isFinite(lastT)){
        const dt=(t-lastT)/1000,d=s-lastS;
        if(dt>0&&dt<.6&&Math.abs(d)<=Math.max(8,dt*120)){
          const a=1-Math.exp(-dt*4);
          filtered+=(d/dt-filtered)*a;
          if(Math.abs(s-anchor)>.4){facing=s>anchor?1:-1;anchor=s;}
        }else if(dt>=.6||Math.abs(d)>8){filtered=0;anchor=s;}
      }else anchor=s;
      lastT=t;lastS=s;
      const speed=Math.abs(filtered);
      order=speed>22?FAST:speed>5?CRUISE:STILL;
    },
    next(cell,has){
      for(const offset of order){const n=cell+offset*facing;if(!has(n))return n;}
      return null;
    },
    get direction(){return facing;},
    reset(){lastS=lastT=anchor=NaN;filtered=0;facing=1;order=STILL;}
  };
}
export function idleSlice(deadline){
  if(!deadline||typeof deadline.timeRemaining!=='function')return 2.1;
  const avail=deadline.timeRemaining()-.55;
  if(avail>=.35)return Math.min(2.1,avail);
  // A timed-out callback must make progress even under sustained GPU/CPU load.
  return deadline.didTimeout?.5:0;
}

