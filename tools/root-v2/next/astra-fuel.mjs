// Fuel-only continuation of immutable v2. The tank size and consumption
// equation are the existing game's estimates, not a new tuning/calibration.
export const TANK_L=55;
const clip=(x,min,max)=>Math.max(min,Math.min(max,x));
export function emptyTank(car) {
  car.fuel=0;
  car.engine=false;
  if(car.ignition.phase!=='off')car.ignition={phase:'off',elapsed:0,origin:0};
  car.rpm=car.throttle=car.boost=car.clutchTorque=car.engineTorque=0;
  car.revCut=false;
  car.cutTimer=0;
}
export function burnFuel(car,dt) {
  if (!car.engine) return;
  // The expression/order is intentionally identical to the v2.0 formula.
  car.fuel=Math.max(0,car.fuel-(.85+car.throttle*(3+car.rpm*.005))/TANK_L*dt/3600);
  if(car.fuel<=0) emptyTank(car);
}
export function refuel(car,litres) {
  if(!Number.isFinite(litres)||litres<=0||Math.abs(car.v)>.25||car.engine||car.ignition.phase!=='off')return 0;
  const old=clip(car.fuel,0,1);
  const next=clip(old+litres/TANK_L,0,1);
  car.fuel=next;
  return Math.min(litres,(next-old)*TANK_L);
}
export function saveFuel(car) {
  return {version:1,fuel:car.fuel,running:car.engine};
}
export function loadFuel(car,data) {
  // Legacy saves deliberately keep v2's default 72% tank and running state.
  if(!data||data.version!==1||!Number.isFinite(data.fuel))return;
  car.fuel=clip(data.fuel,0,1);
  if(car.fuel<=0)emptyTank(car);
  else if(data.running===false) {
    car.engine=false;car.ignition={phase:'off',elapsed:0,origin:0};
    car.rpm=car.throttle=car.boost=car.clutchTorque=car.engineTorque=0;
  }
}
