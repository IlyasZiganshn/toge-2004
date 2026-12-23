import { expect, it } from "vitest";
import { assist } from "./assist";
import { Vehicle, shiftDuration } from "./vehicle";
import { route } from "./road";

it("helps a keyboard driver through Gunma in the rain",()=>{
  const car = new Vehicle(), {angle,height}=route(2004);
  for(let n=0;n<120*190 && car.s<2000;n++){
    const {s}=car;
    const {right,gas,brake}=assist(car,angle,1,n%800<12 ? (n%1600<800?1:-1):0,1,0,true);
    car.step(1/120,gas,brake,right,false,1,angle(s+.5)-angle(s-.5),height(s+.5)-height(s-.5));
  }
  expect(car.hits).toBe(0);
  expect(car.s).toBeGreaterThanOrEqual(2000);
});
it("lets the driver change line and brake without cruise control in races",()=>{
  const car = new Vehicle();
  car.v=24;
  const {angle}=route(2004);
  const command=assist(car,angle,1,0,1,0,false);
  expect(command.gas).toBe(1);
  expect(command.brake).toBe(0);
  expect(assist(car,angle,1,1,0,1,true).right).toBeGreaterThan(assist(car,angle,1,-1,0,1,true).right);
  expect(assist(car,angle,1,0,0,1,true).brake).toBe(1);
});
it("unloads the clutch and drops revs smoothly during an upshift",()=>{
  const car = new Vehicle();
  car.v=16; car.auto=false; car.rpm=6480; car.throttle=1;
  car.shift(1);
  let lowest=1;
  for(let n=0;n<Math.ceil(120*shiftDuration);n++){
    const initial=car.rpm;
    car.step(1/120,1,0,0,false,0,0,0);
    expect(Math.abs(car.rpm-initial)).toBeLessThan(135);
    lowest=Math.min(lowest,car.clutch);
  }
  expect(lowest).toBe(0);
  expect(car.clutch).toBe(1);
  expect(car.rpm).toBeLessThan(4700);
});

it("preserves throttle and countersteer in a slide with touring enabled",()=>{
  const car = new Vehicle();
  car.v=26;
  const straight=()=>0;
  expect(assist(car,straight,1,1,1,0,true).right).toBeGreaterThan(.75);
  car.lateral=-5;
  car.yaw=.35;
  expect(assist(car,straight,1,-1,.85,0,true)).toEqual({right:-1,gas:.85,brake:0});
});
