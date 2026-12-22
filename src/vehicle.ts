import { contact } from "./contact";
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

/** Road-relative dynamics. SI units, positive lateral motion to the right. */
export const shiftDuration = .46;
export class Vehicle {
  travelMeters = 0;
  indicatedSpeed = 0;
  indicatedRpm = 860;
  shiftCooldown = 0;
  get displayedGear(){
    return this.shiftTime>shiftDuration*.5 ? this.previousGear : this.gear;
  }
  private updateInstruments(dt:number){
    const speed=Math.hypot(this.v,this.lateral)*3.6;
    this.travelMeters += dt*speed/3.6;
    this.indicatedSpeed += (speed-this.indicatedSpeed)*(1-Math.exp(-dt*24));
    this.indicatedRpm += (this.rpm-this.indicatedRpm)*(1-Math.exp(-dt*16));
    if(speed<.1 && this.indicatedSpeed<.5)this.indicatedSpeed=0;
  }
  shiftRpm = 0;
  previousGear = 1;
  get clutch() {
    const f = this.shiftTime / shiftDuration;
    const u = clamp(Math.max(1 - f / .38, (f - .86) / .14), 0, 1);
    return u*u*(3-2*u);
  }
  get shiftProgress(){
    return clamp((1-this.shiftTime/shiftDuration-.12)/.66,0,1);
  }
  get revBlip(){
    if(this.gear<1 || this.previousGear<=this.gear || !this.shiftTime)return 0;
    const roadRpm=this.v*ratios[this.gear]*finalDrive*30/(radius*Math.PI);
    const lift=clamp((roadRpm-this.shiftRpm)/2200,0,1);
    const pulse=Math.sin(Math.PI*this.shiftProgress);
    return lift*pulse*pulse;
  }
  get engineLoad(){
    return this.clutch*this.throttle+(1-this.clutch)*this.revBlip*.72;
  }
  s = 0;
  x = -2.0;
  v = 0;
  yaw = 0;
  steer = 0;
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
  brakePressure = 0;
  get scrub(){
    return Math.max(...this.wheels.map(w=>clamp((Math.hypot(w.slipRatio,w.slipAngle)-.085)*3,0,1)));
  }
  hits = 0;
  fuel = 0.72;
  temp = 0.14;
  engine = true;
  toggleEngine() {
    if (Math.abs(this.v) > 0.35) return;
    this.engine = !this.engine;
    this.rpm = this.engine ? 1150 : 0;
    this.v = this.lateral = this.yawRate = this.throttle = this.boost = 0;
  }
  rail = 0;
  impact = 0;
  // The bumper reaches the rail before the centre of mass.
  clearance() {
    const local = this.s % 640;
    const bay =
      this.x < 0
        ? clamp(Math.min(local - 195, 253 - local) / 12, 0, 1) * 3.05
        : 0;
    return (
      4.36 +
      bay -
      0.86 * Math.cos(this.yaw) -
      1.98 * Math.abs(Math.sin(this.yaw))
    );
  }
  wheels = Array.from({ length: 4 }, () => ({
    load: 0,
    omega: undefined as number|undefined,
    slipAngle: 0,
    slipRatio: 0,
    longitudinalForce: 0,
    corneringForce: 0,
    gripLimit: 0,
    travel: 0,
    velocity: 0,
  }));
  shift(direction: 1 | -1, allowReverse = true) {
    if (this.shiftTime > 0) return;
    if (this.gear===0 && this.v<-.25) return;
    if (allowReverse && direction === -1 && this.gear === 1 && this.v < 0.15) {
      this.previousGear = 1;
      this.gear = 0;
      this.shiftTime = shiftDuration;
      return;
    }
    const next = clamp(this.gear + direction, 1, 6);
    if (
      next === this.gear ||
      (this.v * ratios[next] * finalDrive * 30) / (Math.PI * radius) > 7800
    )
      return;
    this.shiftCooldown = shiftDuration+.43;
    this.previousGear = this.gear;
    this.shiftRpm = this.rpm;
    this.gear = next;
    this.shiftTime = shiftDuration;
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
    this.updateInstruments(dt);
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
    this.steer = approach(
      this.steer,
      clamp(right, -1, 1),
      right * this.steer < 0 ? 18 : right === 0 ? 12 : 8.6,
    );
    const absV = Math.abs(v);
    const sideSlip = Math.atan2(lateral, Math.max(3,absV));
    const slipWeight = clamp((Math.abs(sideSlip)-.035)/.085,0,1)*(1-.85*this.brakePressure);
    const counterLock = sideSlip*this.steer>0 ? Math.min(.29,Math.abs(sideSlip)*.95)*slipWeight : 0;
    const delta = this.steer*(.032+.34/(1+.018*absV*absV)+counterLock);
    // Smooth automatic reverse engagement when holding brake at rest (and exit on gas).
    this.shiftTime = Math.max(0, this.shiftTime - dt);
    this.shiftCooldown = Math.max(0,this.shiftCooldown-dt);
    if (this.gear === 0) {
      if (gas > 0.1 && this.v > -0.12) {
        this.previousGear = 0;
        this.gear = 1;
        this.shiftTime = shiftDuration;
        this.shiftRpm = this.rpm;
        this.v = this.reverseWait = this.brakePressure = this.throttle = 0;
      } else {
        const engaged = this.shiftTime < shiftDuration*.38 ? this.clutch : 0;
        const reverse = gas>0 || hand ? 0 : brake*engaged;
        this.throttle = approach(this.throttle, reverse, 3.5);
        const target = -5.2*reverse;
        const rate = gas>0 || hand ? 6.5 : target<this.v ? 2.65*this.throttle : 1.65;
        this.v += clamp(target-this.v,-rate*dt,rate*dt);
        this.ax = approach(this.ax,(this.v-v)/dt,9);
        this.rpm = approach(this.rpm, 860+this.throttle*470+Math.abs(this.v)*295,8);
        this.yawRate *= Math.min(1,-this.v*3);
        this.lateral=0;
        for(const w of this.wheels){w.omega=this.v/radius; w.slipRatio=w.slipAngle=0;}
        const revCurv = this.v * Math.sin(delta) / wheelbase;
        this.yawRate = approach(this.yawRate, revCurv, 6);
        // The streamed road also extends behind the starting position.
        const ds = Math.max(-100-this.s, this.v*Math.cos(this.yaw)*dt);
        if(this.s+ds<=-100)this.v=0;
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
      if (this.reverseWait >= 0.50) {
        this.previousGear=this.gear;
        this.shiftTime=shiftDuration;
        this.v=this.throttle=0;
        this.gear = 0;
        this.reverseWait = 0;
        return;
      }
    } else this.reverseWait = 0;
    this.brakePressure = approach(this.brakePressure,brake,brake>this.brakePressure?13:21);
    this.throttle = approach(this.throttle, brake>.15 ? 0 : gas, gas > this.throttle ? 5.6 : 10);
    this.boost = approach(
      this.boost,
      this.throttle * clamp((this.rpm - 1550) / 2200, 0, 1),
      this.throttle > 0.5 ? 2.8 : 7,
    );
    if (this.auto && this.shiftCooldown===0 && !hand && Math.abs(lateral)<2.5) {
      const up = 3150+this.throttle*3550;
      const down = 1240+this.throttle*1150;
      const roadRpm = v*ratios[this.gear]*finalDrive*30/(Math.PI*radius);
      if (roadRpm>up && this.rpm>up-180) this.shift(1,false);
      else if (roadRpm<down && this.gear>1) this.shift(-1,false);
    }
    const ratio = ratios[this.gear];
    const engagedRatio = this.shiftTime>shiftDuration*.86 && this.previousGear>0
      ? ratios[this.previousGear] : ratio;
    const reduction = engagedRatio*finalDrive/radius;
    const axle = radius*((this.wheels[2].omega ?? v/radius)+(this.wheels[3].omega ?? v/radius))*.5;
    const locked = Math.max(v*.82,axle)*ratio*finalDrive*30/(radius*Math.PI);
    const target = Math.max(860 + this.throttle * 480, locked + this.throttle * 760 * clamp(1 - v/7,0,1));
    const u = this.shiftProgress;
    const revMatch = 210*this.revBlip;
    this.rpm = approach(this.rpm,Math.min(7780,this.shiftRpm+(target-this.shiftRpm)*u*u*(3-2*u)+revMatch), 18);
    const torque =
      (158 +
        42 * Math.sin(Math.PI * clamp((this.rpm - 950) / 7000, 0, 1)) +
        this.boost * 74) *
      clamp((7650 - this.rpm) / 300, 0, 1);
    const dragTorque = (12 + this.rpm*.0052)*(1-this.throttle)*clamp((locked-950)/700,0,1);
    const launch = .58 + .42*clamp(v/12,0,1);
    const coupling = Math.max(.33,1-Math.max(0,axle-v-1.5)*.21*clamp(1-v/9,0,1));
    const drive = hand ? 0 : this.clutch * (torque*this.throttle*launch*coupling - dragTorque) * reduction * .87;
    const inertia = 1.55+.095*(reduction*radius)**2*this.clutch*clamp((axle-v*.6)/3,0,1);
    const diff = clamp(((this.wheels[2].omega??0)-(this.wheels[3].omega??0))*28,-570,570);
    const mu = 1.08 - wet * (0.29 + 0.23 * clamp((v - 23) / 20, 0, 1));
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
      const steerAngle = fore ? Math.atan2(Math.tan(delta),1-side*track*Math.tan(delta)/(2*wheelbase)) : 0;
      const sn = Math.sin(steerAngle), cs = Math.cos(steerAngle);
      const longitudinal = v-side*yawRate*track*.5;
      const transverse = lateral+arm*yawRate;
      contact(tire,dt,radius,longitudinal*cs+transverse*sn,transverse*cs-longitudinal*sn,
        limit,mu,fore?0:drive*.5+side*diff,this.brakePressure*mass*5.35*(fore?.63:.37),hand&&!fore,fore,inertia);
      const tx = tire.longitudinalForce*cs-tire.corneringForce*sn;
      const ty = tire.corneringForce*cs+tire.longitudinalForce*sn;
      fx += tx;
      fy += ty;
      moment += arm*ty-side*track*.5*tx;
    }
    const drag =
      0.4 * v * v +
      mass * .14 * Math.min(1, v);
    const accel = (fx - drag) / mass - g * grade;
    this.ax = approach(this.ax, accel, 12);
    this.ay = approach(this.ay, fy / mass, 12);
    this.v = clamp(v + dt * (accel + lateral * yawRate), 0, 78);
    this.lateral =
      (lateral + dt * (fy / mass - v * yawRate)) * Math.min(1, this.v / 2);
    this.yawRate =
      clamp(
        yawRate + dt * (moment / 2150 - yawRate * (hand ? 0.45 : 1.55)),
        -1.55,
        1.55,
      ) * Math.min(1, this.v / 2);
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
        this.v = Math.max(0, this.v - normal * (0.5 + incidence));
        this.yawRate -= side * Math.min(0.55, normal * 0.13);
      }
      this.lateral -= side * normal * Math.cos(this.yaw) * (entering ? 1.1 : 1);
      this.yawRate *= Math.exp(-6 * dt);
      // Scrubbing the barrier consumes drive force. Steering out unloads the nose.
      const away = Math.max(0, -this.steer * side);
      // At the front bumper, a sustained normal impulse also turns the chassis.
      this.yawRate -= side*dt*away*Math.min(9,normal*5);
      this.yaw *= Math.exp(-away*Math.min(3,v)*dt);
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
