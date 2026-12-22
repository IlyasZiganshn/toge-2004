export const wheelAngle=(steer:number)=>-2.42*steer;

// Each integer is a stable grip. A partial step means the wrist is crossing
// the rim. Finish it even if the steering input stops changing.
export class GripCycle {
  positions=[0,0];
  private next=[0,0];
  private active=-1;
  step(steer:number,dt:number){
    if(dt<=0)return;
    const turn=wheelAngle(steer);
    if(this.active===-1){
      let priority=0;
      for(let i=0;i<2;i++){
        const local=i===0?-turn:turn;
        const held=this.positions[i];
        const upper=held===1 ? .86 : 1.25;
        const lower=held===-1 ? -1.24 : -1.57;
        const goal=local>upper ? 1 : local<lower ? -1 : 0;
        if(goal===held)continue;
        const extension=Math.abs(.51+local-held*1.93);
        if(extension>priority){
          priority=extension;
          this.active=i;
          this.next[i]=held+Math.sign(goal-held);
        }
      }
    }
    const i=this.active;
    if(i<0)return;
    const remaining=this.next[i]-this.positions[i];
    const distance=dt/.155;
    if(Math.abs(remaining)<=distance){
      this.positions[i]=this.next[i];
      this.active=-1;
    }else this.positions[i]+=Math.sign(remaining)*distance;
  }
  offset(index:number){
    const phase=this.positions[index];
    const t=Math.abs(phase);
    return Math.sign(phase)*t*t*(3-2*t);
  }
}
