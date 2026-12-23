import {coupe} from "./dynamics";
﻿// In the wheel frame, positive longitudinal force accelerates the vehicle.
// Implicit integration in the linear slip range prevents low-speed chatter.
export function contact(tire: {
  absActive:boolean; absScale:number; driveTorque:number; brakeTorque:number; relaxedAngle:number;
  omega?: number; slipAngle:number; slipRatio:number;
  longitudinalForce:number; corneringForce:number; gripLimit:number;
}, dt:number, radius:number, vx:number, vy:number, loadLimit:number,
  mu:number, drive:number, service:number, parking:boolean, front:boolean, drivenInertia:number,absEnabled:boolean) {
  const inertia = front ? coupe.wheelInertia[0] : drivenInertia;
  const k = dt * radius * radius / inertia;
  const previous = Number.isFinite(tire.omega) ? tire.omega! * radius : vx;
  const reference = Math.max(2.6,Math.abs(vx));
  const alpha = -Math.atan2(vy,reference);
  const limit = Math.max(0,loadLimit);
  const abs=absEnabled&&!parking&&service>0&&vx>2;
  if(!abs)tire.absScale=1;
  else if(tire.slipRatio<-.145)tire.absScale=Math.max(.1,tire.absScale-dt*11);
  else if(tire.slipRatio>-.09)tire.absScale=Math.min(1,tire.absScale+dt*3.8);
  tire.absActive=abs&&tire.absScale<.999;
  const brake=parking?12000:service*tire.absScale;
  tire.driveTorque=drive*radius;
  tire.brakeTorque=brake*radius;
  tire.relaxedAngle+=(alpha-tire.relaxedAngle)*(1-Math.exp(-reference*dt/coupe.calibration.relaxation));
  const demand = previous+k*drive;
  const free = Math.max(-k*limit,demand-k*brake);
  const lateral = limit * Math.sin(1.44*Math.atan((front?9.4:11.7)*tire.relaxedAngle/mu))
    * Math.min(1,Math.abs(vx)/2);
  const stiffness = limit * 10.6 / (mu*reference);
  const linear = (free-vx)*stiffness/(1+k*stiffness);
  const combined = Math.hypot(linear,lateral);
  const scale = Math.min(1,limit/Math.max(1,combined));
  // Sliding rubber delivers less longitudinal force past the adhesion peak.
  // Use the previous integrated slip, not a brake or handbrake input threshold.
  const pastPeak=Math.max(0,Math.abs(tire.slipRatio)-.17);
  const residual=1-.16*pastPeak*pastPeak/(.085+pastPeak*pastPeak);
  const fx = linear*scale*residual;
  const surface = Math.max(0,free-k*fx);
  const slip = (surface-vx)/reference;
  const slide = Math.min(1, Math.max(0,Math.abs(slip)-.12)*1.5);
  tire.omega = surface/radius;
  tire.slipRatio = slip;
  tire.slipAngle = alpha;
  tire.gripLimit = limit;
  tire.longitudinalForce = fx;
  tire.corneringForce = lateral*scale*(1-.68*slide);
}
