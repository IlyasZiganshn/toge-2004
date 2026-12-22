import {curbLimit,chainage} from './district-plan';
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(n, max));
const ratios = [0, 3.32, 2.02, 1.39, 1, 0.78, 0.65];
const mass = 1320,
  g = 9.81,
  wheelbase = 2.55,
  front = 1.19,
  rear = wheelbase - front,
  track = 1.53,
  height = 0.49;
const radius = 0.318,
  finalDrive = 4.08;

export const maxSteerAngle = (absV: number) =>
  0.055 + 0.44 / (1 + 0.0055 * absV * absV);

/** Road-relative sim-cade dynamics tuned for keyboard + gamepad on mountain switchbacks. */
export class Vehicle {
  s = 0;
  x = -2.0;
  v = 0;
  yaw = 0;
  steer = 0;
  rackVelocity = 0;
  brakeLine = 0;
  rearLever = 0;
  rpm = 860;
  gear = 1;
  private reverseWait = 0;
  roll = 0;
  pitch = 0;
  lateral = 0;
  yawRate = 0;
  ax = 0;
  ay = 0;
  rollRate = 0;
  pitchRate = 0;
  auto = true;
  shiftTime = 0;
  boost = 0;
  throttle = 0;
  hits = 0;
  fuel = 0.72;
  temp = 0.14;
  engine = true;
  toggleEngine() {
    if (this.v > 0.35) return;
    this.engine = !this.engine;
    this.rpm = this.engine ? 1150 : 0;
    this.v = this.lateral = this.yawRate = this.throttle = this.boost = 0;
  }
  rail = 0;
  impact = 0;
  // The bumper reaches the rail before the centre of mass.
  clearance() {
    const local = chainage(this.s);
    const bay =
      this.x < 0
        ? clamp(Math.min(local - 195, 253 - local) / 12, 0, 1) * 3.05
        : 0;
    return (
      4.36 +
      bay +(this.x<0?curbLimit(this.s):0)-
      0.86 * Math.cos(this.yaw) -
      1.98 * Math.abs(Math.sin(this.yaw))
    );
  }
  wheels = Array.from({ length: 4 }, () => ({
    load: 0,
    slipAngle: 0,
    slipRatio: 0,
    travel: 0,
    velocity: 0,
    lateralForce: 0,
    longitudinalForce: 0,
    capacity: 0,
  }));
  shift(direction: 1 | -1, allowReverse = true) {
    if (this.shiftTime > 0) return;
    if (allowReverse && direction === -1 && this.gear === 1 && this.v < 0.8) {
      this.gear = 0;
      this.shiftTime = 0.21;
      return;
    }
    const next = clamp(this.gear + direction, 1, 6);
    if (
      next === this.gear ||
      (this.v * ratios[next] * finalDrive * 30) / (Math.PI * radius) > 7800
    )
      return;
    this.gear = next;
    this.shiftTime = 0.21;
  }
  step(
    dt: number,
    gas: number,
    brake: number,
    right: number,
    hand: boolean,
    wet: number,
    curvature: number,
    grade: number,
  ) {
    this.impact *= Math.exp(-9 * dt);
    this.temp +=
      ((this.engine
        ? 0.58 + this.throttle * 0.12 - this.temp
        : 0.1 - this.temp) *
        dt) /
      (this.engine ? 155 : 450);
    if (!this.engine) return;
    // Estimated litres per hour for the 55 litre tank. No fuel starvation in free drive.
    this.fuel = Math.max(
      0,
      this.fuel -
        (((0.85 + this.throttle * (3 + this.rpm * 0.005)) / 55) * dt) / 3600,
    );
    const { v, lateral, yawRate } = this;
    const approach = (value: number, target: number, rate: number) =>
      value + (target - value) * (1 - Math.exp(-dt * rate));
    // Rack inertia: no instantaneous wheel velocity on an A/D edge. Releasing the
    // wheel and reversing hand pressure have different dynamics, both bounded.
    const absV = Math.abs(v), demand=clamp(right,-1,1), opposite=demand*this.steer<-.015;
    const omega=(opposite?22:demand===0?17:13.8)/(1+.0025*Math.min(40,absV));
    this.rackVelocity+=dt*(omega*omega*(demand-this.steer)-2*.96*omega*this.rackVelocity);
    this.rackVelocity=clamp(this.rackVelocity,-7.4,7.4);
    this.steer=clamp(this.steer+dt*this.rackVelocity,-1,1);
    this.brakeLine=approach(this.brakeLine,brake,brake>this.brakeLine?15:19);
    // Cable take-up, rear lock and progressive reattachment after releasing Space.
    this.rearLever=approach(this.rearLever,hand?1:0,hand?12:5.5);
    // Natural caster self-aligning countersteer assist stabilizes wet slides without blocking handbrake drifts.
    const bodySlip = Math.atan2(lateral, Math.max(4, absV));
    const assist = (1-this.rearLever) * clamp(bodySlip * 0.57, -0.32, 0.32);
    const effSteer = clamp(this.steer + assist * (1 - 0.45 * Math.abs(this.steer)), -1, 1);
    const delta = effSteer * maxSteerAngle(absV);
    // Smooth automatic reverse engagement when holding brake at rest (and exit on gas).
    if (this.gear === 0) {
      if (gas > 0.1 && this.v > -0.6) {
        this.gear = 1;
        this.reverseWait = 0;
      } else {
        const revSpeed = approach(this.v, brake > 0.05 && !hand ? -11 * brake : 0, gas > 0.1 ? 8 : 3.2);
        this.v = clamp(revSpeed, -11, 0);
        this.throttle = approach(this.throttle, brake, 8);
        this.rpm = approach(this.rpm, 920 + Math.abs(this.v) * 280, 12);
        const revCurv = this.v * Math.sin(delta) / wheelbase;
        this.yawRate = approach(this.yawRate, revCurv, 6);
        const ds = Math.max(-this.s, this.v * Math.cos(this.yaw) * dt);
        this.s += ds;
        this.yaw = clamp(this.yaw + dt * (this.yawRate - curvature * (ds / dt)), -1.3, 1.3);
        this.x += dt * this.v * Math.sin(this.yaw);
        const revGap = this.clearance() - Math.abs(this.x);
        if (revGap < 0) {
          this.x = Math.sign(this.x) * this.clearance();
          this.rail = Math.sign(this.x);
          this.v *= 0.5;
        } else if (revGap > 0.035) this.rail = 0;
        this.pitch = approach(this.pitch, brake * 0.012, 6);
        this.roll = approach(this.roll, 0, 6);
        return;
      }
    } else if (v <= 0.08 && brake > 0.2 && gas < 0.05) {
      this.reverseWait += dt;
      if (this.reverseWait >= 0.35) {
        this.gear = 0;
        this.reverseWait = 0;
        return;
      }
    } else this.reverseWait = 0;
    this.throttle = approach(this.throttle, gas, gas > this.throttle ? 8 : 13);
    this.boost = approach(
      this.boost,
      this.throttle * clamp((this.rpm - 1550) / 2200, 0, 1),
      this.throttle > 0.5 ? 2.8 : 7,
    );
    this.shiftTime = Math.max(0, this.shiftTime - dt);
    if (this.auto) {
      if (this.rpm > 6500) this.shift(1, false);
      else if (this.rpm < 2150 && this.gear > 1) this.shift(-1, false);
    }
    const reduction = (ratios[this.gear] * finalDrive) / radius;
    const locked = (v * reduction * 30) / Math.PI;
    this.rpm = approach(
      this.rpm,
      Math.max(860 + this.throttle * 1150, locked),
      15,
    );
    const torque =
      (158 +
        42 * Math.sin(Math.PI * clamp((this.rpm - 950) / 7000, 0, 1)) +
        this.boost * 74) *
      clamp((7650 - this.rpm) / 300, 0, 1);
    // A forgiving wet-road launch: progressive clutch engagement at low wheel
    // speed, not a power cap at road speed. Dry 2nd-6th gearing is unchanged.
    const clutchRoll = this.gear===1 ? 1-(.055+.245*wet)*(1-clamp((v-4)/10,0,1)) : 1;
    const drive = this.shiftTime > 0 ? 0 : torque*this.throttle*reduction*.87*clutchRoll;
    // Street-sport JDM tire grip: ~1.12 G dry, ~0.84 G wet (realistic drop, still drivable on hairpins).
    const mu = 1.12 - wet * (0.28 + 0.14 * clamp((v - 24) / 22, 0, 1));
    let fx = 0,
      fy = 0,
      moment = 0;
    for (let i = 0; i < 4; i++) {
      const tire = this.wheels[i],
        fore = i < 2,
        side = i % 2 ? 1 : -1;
      const arm = fore ? front : -rear;
      const staticLoad = (mass * g * (fore ? rear : front)) / (2 * wheelbase);
      const load = Math.max(
        150,
        staticLoad +
          mass *
            height *
            (((fore ? -1 : 1) * this.ax) / wheelbase -
              (side * this.ay) / track) *
            0.5,
      );
      tire.load = load;
      const bump =
        0.005 * Math.sin((this.s + arm) * 1.9 + side) * Math.min(1, v / 8);
      tire.velocity +=
        dt *
        ((load -
          staticLoad +
          32000 * bump -
          32000 * tire.travel -
          3000 * tire.velocity) /
          105);
      tire.travel = clamp(tire.travel + tire.velocity * dt, -0.1, 0.1);
      const limit = load * mu * (1 - 0.08 * (load / staticLoad - 1));
      const requested =
        (fore ? 0 : (drive - (this.shiftTime>0?0:(1-this.throttle)*clamp((this.rpm-920)/4200,0,1)*32*reduction))*0.5) -
        this.brakeLine * mass * 5.35 * (fore ? 0.63 : 0.37) -
        (!fore ? this.rearLever * limit * 1.75 : 0);
      const longitudinal = clamp(requested, -limit, limit);
      tire.slipRatio = (requested / limit) * 0.12;
      tire.slipAngle =
        (fore ? delta : 0) -
        Math.atan2(
          lateral + arm * yawRate,
          Math.max(3, v - (side * yawRate * track) / 2),
        );
      // Braking and cornering share the same contact-patch budget. Lateral
      // relaxation distance grows in the wet; clamping the stored force also
      // prevents creating a lateral impulse on lock/unlock.
      const reserve=Math.sqrt(Math.max(0,1-(longitudinal/limit)**2));
      const targetSide=limit*reserve*Math.sin(1.42*Math.atan(((fore?11.2:13.8)*tire.slipAngle)/mu))*Math.min(1,v/1.8);
      const relax=clamp(Math.max(3,v)/((fore?.45:.56)*(1+.30*wet)),9,84);
      const cornering=clamp(approach(tire.lateralForce,targetSide,relax),-reserve*limit,reserve*limit);
      tire.lateralForce=cornering;tire.longitudinalForce=longitudinal;tire.capacity=limit;
      fx += longitudinal - (fore ? cornering * Math.sin(delta) : 0);
      fy += cornering;
      moment += arm * cornering;
    }
    const drag =
      0.4 * v * v +
      mass * (0.13 + 0.022 * v * (1 - this.throttle)) * Math.min(1, v);
    const accel = (fx - drag) / mass - g * grade;
    this.ax = approach(this.ax, accel, 12);
    this.ay = approach(this.ay, fy / mass, 12);
    this.v = clamp(v + dt * (accel + lateral * yawRate), 0, 78);
    this.lateral =
      (lateral + dt * (fy / mass - v * yawRate)) * Math.min(1, this.v / 2);
    // Countersteer follows the direction of travel relative to the nose. Once the rear
    // tyres regain contact, self-aligning torque damps the yaw transient; it never
    // forces the body angle or position to zero and leaves a held handbrake slide intact.
    const catching=(1-this.rearLever)*clamp((Math.abs(bodySlip)-.095)/.25,0,1)*
      (.35+.65*clamp(-this.steer*Math.sign(yawRate)*1.5,0,1));
    this.yawRate =
      clamp(
        yawRate + dt * (moment / 1920 - yawRate * (2.15-1.60*this.rearLever+2.6*catching)),
        -1.65,
        1.65,
      ) * Math.min(1, this.v / 1.8);
    const progress = Math.max(
      0,
      (this.v * Math.cos(this.yaw) - this.lateral * Math.sin(this.yaw)) /
        (1 - this.x * curvature),
    );
    this.s += dt * progress;
    this.yaw = clamp(
      this.yaw + dt * (this.yawRate - curvature * progress),
      -1.3,
      1.3,
    );
    this.x +=
      dt * (this.v * Math.sin(this.yaw) + this.lateral * Math.cos(this.yaw));
    const gap = this.clearance() - Math.abs(this.x);
    if (gap < 0) {
      const side = Math.sign(this.x);
      const entering = this.rail !== side;
      const normal = Math.max(
        0,
        side *
          (this.v * Math.sin(this.yaw) + this.lateral * Math.cos(this.yaw)),
      );
      const incidence = Math.max(0, side * Math.sin(this.yaw));
      this.x = side * this.clearance();
      this.rail = side;
      if (entering) {
        this.hits++;
        this.impact = Math.min(1, normal / 7);
        this.v = Math.max(0, this.v - normal * (0.42 + incidence * 0.85));
        this.yawRate -= side * Math.min(0.28, normal * 0.08);
      }
      this.lateral -= side * normal * Math.cos(this.yaw) * (entering ? 1.02 : 1);
      this.yawRate *= Math.exp(-6 * dt);
      // Scrubbing the barrier consumes drive force. Steering out unloads the nose.
      const away = Math.max(0, -this.steer * side);
      const drag = (1.6 + incidence * 33 + normal * 0.65) * (1 - away);
      this.v = Math.max(0, this.v - dt * drag);
      if (!this.v && !v) {
        this.s -= dt * progress;
        this.yaw += curvature * dt * progress;
      }
    } else if (gap > 0.035) this.rail = 0;
    const compression = this.wheels.map((w) => w.travel);
    this.rollRate +=
      dt *
      (130 *
        ((compression[0] - compression[1] + compression[2] - compression[3]) /
          (2 * track) -
          this.roll) -
        16 * this.rollRate);
    this.pitchRate +=
      dt *
      (110 *
        ((compression[2] + compression[3] - compression[0] - compression[1]) /
          (2 * wheelbase) -
          this.pitch) -
        15 * this.pitchRate);
    this.roll += this.rollRate * dt;
    this.pitch += this.pitchRate * dt;
  }
}
