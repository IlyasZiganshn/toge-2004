import {it,expect} from "vitest";
import {GripCycle} from "./grip";

it.each([24,60,120])("regrips on held steering, with one hand always planted at %i fps",fps=>{
  const cycle=new GripCycle();
  for(const input of [.45,.58,1,-1,.58,-.45,0]){
    for(let i=0;i<fps;i++){
      cycle.step(input,1/fps);
      expect(cycle.positions.some(Number.isInteger)).toBe(true);
    }
    expect(cycle.positions.every(Number.isInteger)).toBe(true);
    if(input===.58)expect(cycle.offset(0)).toBe(1);
    if(input===.45)expect(cycle.offset(0)).toBe(0);
  }
  expect(cycle.positions).toEqual([0,0]);
});

it("holds the gesture on pause and avoids chatter at the reach threshold",()=>{
 const cycle=new GripCycle();
 cycle.step(.56,.08);
 const before=cycle.offset(0);
 cycle.step(0,0);
 expect(cycle.offset(0)).toBe(before);
 cycle.step(.56,.08);
 for(let i=0;i<100;i++)cycle.step(.515+.02*Math.sin(i),1/60);
 expect(cycle.offset(0)).toBe(1);
});
