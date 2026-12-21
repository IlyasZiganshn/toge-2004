// In the wheel frame, positive longitudinal force accelerates the vehicle.
// Implicit integration in the linear slip range prevents low-speed chatter.
export function contact(tire: {
  omega?: number; slipAngle:number; slipRatio:number;
  longitudinalForce:number; corneringForce:number; gripLimit:number;
}, dt:number, radius:number, vx:number, vy:number, loadLimit:number,
  mu:number, drive:number, service:number, parking:boolean, front:boolean, drivenInertia:number) {
  const inertia = front ? 1.28 : drivenInertia;
  const k = dt * radius * radius / inertia;
  const previous = Number.isFinite(tire.omega) ? tire.omega! * radius : vx;
  const reference = Math.max(2.6,Math.abs(vx));
  const alpha = -Math.atan2(vy,reference);
  const limit = Math.max(1,loadLimit);
  // Brake modulator permits steering under hard braking. Parking brake bypasses it.
  const absLimit = vx>2 ? limit*.98 : limit;
  const brake = parking ? limit*3.2 : Math.min(service,absLimit);
  const demand = previous+k*drive;
  const free = Math.max(-k*limit,demand-k*brake);
  const lateral = limit * Math.sin(1.42*Math.atan((front?8.8:11.5)*alpha/mu))
    * Math.min(1,Math.abs(vx)/2);
  const stiffness = limit * 10.2 / (mu*reference);
  const linear = (free-vx)*stiffness/(1+k*stiffness);
  const combined = Math.hypot(linear,lateral);
  const scale = Math.min(1,limit/Math.max(1,combined));
  const fx = linear*scale;
  const surface = Math.max(0,free-k*fx);
  const slip = (surface-vx)/reference;
  const slide = Math.min(1, Math.max(0,Math.abs(slip)-.11)*1.6);
  tire.omega = surface/radius;
  tire.slipRatio = slip;
  tire.slipAngle = alpha;
  tire.gripLimit = limit;
  tire.longitudinalForce = fx;
  tire.corneringForce = lateral*scale*(1-.8*slide);
}
