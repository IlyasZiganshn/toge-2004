// Timing in simulation seconds. Pure data so a ride can be saved mid-crank.
export type Ignition={phase:"off"|"prime"|"crank"|"catch"|"running"|"stopping",elapsed:number,origin:number}
export const idleSpeed=(temp:number)=>860+430*Math.max(0,Math.min(1,(.51-temp)/.39));
export function cycle(state:Ignition,dt:number,temp:number){
  state.elapsed+=dt;
  const cold=Math.max(0,Math.min(1,(.51-temp)/.39));
  const duration=.39+.37*cold;
  const enter=(phase:Ignition["phase"],seconds:number)=>{
    state.elapsed-=seconds;
    state.phase=phase;
  };
  if(state.phase==="prime" && state.elapsed>=.31)enter("crank",.31);
  if(state.phase==="crank" && state.elapsed>=duration)enter("catch",duration);
  if(state.phase==="catch" && state.elapsed>=.43)enter("running",.43);
  if(state.phase==="stopping" && state.elapsed>=.42)enter("off",.42);
  const t=state.elapsed;
  switch(state.phase){
    case "prime":case "off":return 0;
    case "crank":return (210+22*Math.sin(2*Math.PI*7*t))*(1-Math.exp(-32*t));
    case "catch":return 215+(idleSpeed(temp)+350-215)*(1-Math.exp(-14*t));
    case "stopping":return state.origin*(1-t/.42)**2;
    default:return null;
  }
}
