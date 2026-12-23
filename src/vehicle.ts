import {cycle,idleSpeed,type Ignition} from "./ignition";
import {roadEdge} from "./roadside";
import { contact } from "./contact";
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(n, max));
import {coupe,surfaceAt,terrain,type Surface} from "./dynamics";
const {mass,g,wheelbase,front,track,height,radius,finalDrive,ratios,calibration}=coupe;
const rear=wheelbase-front;
/** Road-relative dynamics. SI units, positive lateral motion to the right. */
export const shiftDuration = .46;
export class Vehicle {
  engineTorque=0;
  fanActive=false;
  absEnabled=true;
  heave=0;
  heaveRate=0;
  private previousGrade:number|undefined;
  // Optional sampled road displacement in metres relative to the grade plane.
  roadDisplacement(_s:number,_x:number):number{return 0;}
  roadSurface(s:number,x:number):Surface{return surfaceAt(s,x);}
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
  autoClutch=true;
  clutchPedal=0;
  clutchTorque=0;
  private pedalTravel=0;
  private stalled=false;
  get isStalled(){return this.stalled;}
  revCut=false;
  private cutTimer=0;
  private get assisted(){return this.auto||this.autoClutch;}
  get clutch() {
    if(this.gear===-1||this.stalled)return 0;
    const pedal=1-this.pedalTravel;
    if(!this.assisted)return pedal;
    const f = this.shiftTime / shiftDuration;
    const u = clamp(Math.max(1 - f / .38, (f - .86) / .14), 0, 1);
    return pedal*u*u*(3-2*u);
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
    if(this.gear===-1||this.pedalTravel>.05)return this.throttle;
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
  get brakeLine(){return this.brakePressure;}
  rackVelocity = 0;
  rearLever = 0;
  // Reverse chosen with the selector: throttle drives backwards, brake only brakes.
  directed = false;
  chooseDirection():"moving"|"busy"|"D"|"R"{
    if(Math.abs(this.v)>.35)return "moving";
    if(this.shiftTime>0||(!this.assisted&&this.pedalTravel<.85))return "busy";
    const reverse=this.gear!==0;
    this.previousGear=this.gear;
    this.gear=reverse?0:1;
    this.directed=reverse;
    this.v=this.lateral=this.yawRate=this.throttle=this.reverseWait=0;
    this.shiftRpm=this.rpm;
    this.shiftTime=shiftDuration;
    this.shiftCooldown=shiftDuration+.43;
    return reverse?"R":"D";
  }
  get scrub(){
    return Math.max(...this.wheels.map(w=>w.grounded?clamp((Math.hypot(w.slipRatio,w.slipAngle)-.085)*3,0,1):0));
  }
  hits = 0;
  fuel = 0.72;
  temp = 0.14;
  engine = true;
  ignition:Ignition={phase:"running",elapsed:0,origin:0};
  toggleEngine() {
    if (Math.abs(this.v) > 0.35) return;
    const start=this.ignition.phase==="off"||this.ignition.phase==="stopping";
    this.ignition={phase:start?"prime":"stopping",elapsed:0,origin:this.rpm};
    this.stalled=false;
    this.engine=false;
    this.v = this.lateral = this.yawRate = this.throttle = this.boost = 0;
  }
  rail = 0;
  impact = 0;
  // The bumper reaches the rail before the centre of mass.
  clearance() {
    return (
      roadEdge(this.s,this.x) -
      0.86 * Math.cos(this.yaw) -
      1.98 * Math.abs(Math.sin(this.yaw))
    );
  }
  wheels = Array.from({ length: 4 }, () => ({
    load: 0,
    surface:"asphalt" as Surface, grounded:true, steerAngle:0,
    absActive:false, absScale:1, driveTorque:0, brakeTorque:0,
    relaxedAngle:0, rotation:0,
    omega: undefined as number|undefined,
    slipAngle: 0,
    slipRatio: 0,
    longitudinalForce: 0,
    corneringForce: 0,
    gripLimit: 0,
    travel: 0,
    velocity: 0,
  }));
  /** Restore a saved ride, including saves made before the current tyre model. */
  restore(saved:Partial<Vehicle>){
    const {wheels,...rest}=saved;
    const fresh=this as unknown as Record<string,unknown>;
    for(const [key,value] of Object.entries(rest))
      if(Object.hasOwn(this,key)&&(typeof value!=="number"||Number.isFinite(value)))fresh[key]=value;
    this.wheels.forEach((w,i)=>{
      const old=wheels?.[i] as Record<string,unknown>|undefined;
      if(old)for(const key of Object.keys(w))if(old[key]!==undefined)(w as Record<string,unknown>)[key]=old[key];
    });
    if(!saved.ignition)this.ignition={phase:this.engine?"running":"off",elapsed:0,origin:0};
    return this;
  }
  selectNeutral(){
    if(this.gear===-1||this.shiftTime>0||this.v<-.01)return;
    this.previousGear=this.gear;
    this.gear=-1;
    this.shiftTime=shiftDuration;
    this.shiftRpm=this.rpm;
    this.reverseWait=0;
  }
  shift(direction: 1 | -1, allowReverse = true) {
    if (this.shiftTime > 0) return;
    if(!this.assisted&&this.pedalTravel<.85)return;
    if(this.gear===-1){
      if(direction===-1&&(!allowReverse||Math.abs(this.v)>.08))return;
      let next=direction===-1?0:1;
      while(next>0&&next<6&&this.v*ratios[next]*finalDrive*30/(Math.PI*radius)>6800)next++;
      this.previousGear=-1;
      this.shiftRpm=this.rpm;
      this.gear=next;
      this.shiftTime=shiftDuration;
      this.shiftCooldown=shiftDuration+.43;
      return;
    }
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
    this.rearLever += (+hand-this.rearLever)*(1-Math.exp(-dt*(hand?16:7)));
    const spin=cycle(this.ignition,dt,this.temp);
    if(spin!==null)this.rpm=spin;
    this.engine=this.ignition.phase==="running"||this.ignition.phase==="catch";
    if(!this.engine){this.revCut=false;this.cutTimer=0;}
    this.temp +=
      ((this.engine
        ? 0.58 + this.throttle * 0.12 - this.temp
        : 0.1 - this.temp) *
        dt) /
      (this.engine ? 155 : 450);
    this.clutchTorque=0;
    const pedal=clamp(this.clutchPedal,0,1);
    this.pedalTravel+=clamp(pedal-this.pedalTravel,-dt*5.8,dt*14);
    this.engineTorque=0;
    this.fanActive=this.engine && this.temp>(this.fanActive?.58:.63);
    this.updateInstruments(dt);
    if(spin!==null&&!this.stalled)return;
    if(this.stalled)gas=0;
    // Estimated litres per hour for the 55 litre tank. No fuel starvation in free drive.
    if(this.engine)this.fuel = Math.max(
      0,
      this.fuel -
        (((0.85 + this.throttle * (3 + this.rpm * 0.005)) / 55) * dt) / 3600,
    );
    const { v, lateral, yawRate } = this;
    const approach = (value: number, target: number, rate: number) =>
      value + (target - value) * (1 - Math.exp(-dt * rate));
    // Exact critically damped rack: finite acceleration, no overshoot, quick opposite lock.
    const request=clamp(right,-1,1);
    const w=request*this.steer<0?34:request===0?14:26;
    const offset=this.steer-request,carry=(this.rackVelocity+w*offset)*dt,decay=Math.exp(-w*dt);
    this.rackVelocity=(this.rackVelocity-w*carry)*decay;
    this.steer=clamp(request+(offset+carry)*decay,-1,1);
    const absV = Math.abs(v);
    const sideSlip = Math.atan2(lateral, Math.max(3,absV));
    const slipWeight = clamp((Math.abs(sideSlip)-.035)/.085,0,1)*(1-.85*this.brakePressure);
    const counterLock = sideSlip*this.steer>0 ? Math.min(.29,Math.abs(sideSlip)*.95)*slipWeight : 0;
    const delta = this.steer*(.032+.34/(1+.018*absV*absV)+counterLock);
    // Smooth automatic reverse engagement when holding brake at rest (and exit on gas).
    this.shiftTime = Math.max(0, this.shiftTime - dt);
    this.shiftCooldown = Math.max(0,this.shiftCooldown-dt);
    if(this.gear!==0)this.directed=false;
    const pedalReverse=this.auto&&!this.directed;
    if (this.gear === 0) {
      if (pedalReverse && gas > 0.1 && this.v > -0.12) {
        this.previousGear = 0;
        this.gear = 1;
        this.shiftTime = shiftDuration;
        this.shiftRpm = this.rpm;
        this.v = this.reverseWait = this.brakePressure = this.throttle = 0;
      } else {
        const engaged = this.shiftTime < shiftDuration*.38 ? this.clutch : 0;
        const stopping=pedalReverse?gas:brake;
        const reverse = stopping>0 || hand ? 0 : (pedalReverse?brake:gas)*engaged;
        this.throttle = approach(this.throttle, reverse, 3.5);
        const target = -5.2*reverse;
        const rate = stopping>0 || hand ? 6.5 : target<this.v ? 2.65*this.throttle : 1.65;
        this.v += clamp(target-this.v,-rate*dt,rate*dt);
        this.ax = approach(this.ax,(this.v-v)/dt,9);
        this.rpm = approach(this.rpm, idleSpeed(this.temp)+this.throttle*470+Math.abs(this.v)*295,8);
        this.yawRate *= Math.min(1,-this.v*3);
        this.lateral=0;
        for(const w of this.wheels){
          w.omega=this.v/radius;
          w.rotation=(w.rotation+w.omega*dt)%(Math.PI*2);
          w.slipRatio=w.slipAngle=w.relaxedAngle=0;
          w.longitudinalForce=w.corneringForce=w.brakeTorque=w.driveTorque=0;
          w.absActive=false;
          w.absScale=1;
        }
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
    } else if (this.auto && this.gear>0 && this.pedalTravel===0 && v <= 0.08 && brake > 0.2 && gas < 0.05) {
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
      this.throttle * this.clutch * clamp((this.rpm - 1550) / 2200, 0, 1),
      this.throttle*this.clutch > 0.5 ? 2.8 : 7,
    );
    if (this.engine&&this.gear>0&&!this.pedalTravel&&this.auto && this.shiftCooldown===0 && !hand && Math.abs(lateral)<2.5) {
      const up = 3150+this.throttle*3550;
      const down = 1240+this.throttle*1150;
      const roadRpm = v*ratios[this.gear]*finalDrive*30/(Math.PI*radius);
      if (roadRpm>up && this.rpm>up-180) this.shift(1,false);
      else if (roadRpm<down && this.gear>1) this.shift(-1,false);
    }
    const ratio = ratios[this.gear]??0;
    const engagedRatio = this.shiftTime>shiftDuration*.86 && this.previousGear>0
      ? ratios[this.previousGear] : ratio;
    const reduction = engagedRatio*finalDrive/radius;
    const axle = radius*((this.wheels[2].omega ?? v/radius)+(this.wheels[3].omega ?? v/radius))*.5;
    const locked = Math.max(v*.82,axle)*ratio*finalDrive*30/(radius*Math.PI);
    const target = Math.max(idleSpeed(this.temp) + this.throttle * 480, locked + this.throttle * 760 * clamp(1 - v/7,0,1));
    const u = this.shiftProgress;
    const revMatch = 210*this.revBlip;
    const independent=this.gear===-1||this.pedalTravel>0||!this.assisted||this.stalled;
    if(!independent)this.rpm = approach(this.rpm,Math.min(7780,this.shiftRpm+(target-this.shiftRpm)*u*u*(3-2*u)+revMatch), 18);
    if(this.engine&&this.rpm>=7480&&this.throttle>0.05){
      this.cutTimer=(this.cutTimer+dt)%0.072;
      this.revCut=this.cutTimer<0.044;
    }else if(this.rpm<7340||this.throttle<=0.05){
      this.revCut=false;
      this.cutTimer=0;
    }
    const fuel=this.revCut?0:1;
    const torque =
      (158 +
        42 * Math.sin(Math.PI * clamp((this.rpm - 950) / 7000, 0, 1)) +
        this.boost * 74) *
      clamp((7780 - this.rpm) / 300, 0, 1) * fuel;
    const dragTorque = (12 + this.rpm*.0052)*(1-this.throttle*fuel)*clamp((locked-950)/700,0,1);
    const launch = .58 + .42*clamp(v/12,0,1);
    const coupling = Math.max(.33,1-Math.max(0,axle-v-1.5)*.21*clamp(1-v/9,0,1));
    this.engineTorque=torque*this.throttle-dragTorque;
    this.clutchTorque=this.clutch*(torque*this.throttle*launch*coupling-dragTorque);
    if(independent&&this.engine){
      // SI torque balance for a free crank and a finite-capacity friction clutch.
      // Use reflected axle inertia to bound the synchronizing impulse each step.
      const flywheel=.225;
      const rpmPerRad=30/Math.PI;
      const idle=idleSpeed(this.temp);
      const governor=clamp((idle-this.rpm)*.29,-65,52);
      const losses=clamp((this.rpm-idle)*.008,0,60);
      this.engineTorque=torque*this.throttle+governor*(1-this.throttle)-losses;
      const free=this.rpm/rpmPerRad+this.engineTorque*dt/flywheel;
      const shaft=ratio*finalDrive;
      const difference=free-axle*shaft/radius;
      const effective=1/(1/flywheel+shaft*shaft/(2*coupe.wheelInertia[1]));
      const launchAssist=this.assisted?clamp(this.throttle*2+Math.abs(axle)/3,0,1):1;
      const capacity=320*this.clutch*this.clutch*launchAssist;
      this.clutchTorque=clamp(effective*difference/dt,-capacity,capacity);
      this.rpm=Math.max(0,(free-this.clutchTorque*dt/flywheel)*rpmPerRad);
      if(!this.assisted&&this.rpm<410&&this.clutch>.65){
        this.ignition={phase:"stopping",elapsed:0,origin:this.rpm};
        this.stalled=true;
        this.engine=false;
        this.throttle=this.boost=this.clutchTorque=this.engineTorque=0;
      }
    }
    if(this.stalled){this.clutchTorque=this.engineTorque=0;this.revCut=false;this.cutTimer=0;}
    const drive=hand?0:this.clutchTorque*reduction*coupe.efficiency;
    const inertia = independent?coupe.wheelInertia[1]:1.55+.095*(reduction*radius)**2*this.clutch*clamp((axle-v*.6)/3,0,1);
    const diff = clamp(((this.wheels[2].omega??0)-(this.wheels[3].omega??0))*28,-570,570);
    const mu = 1.08 - wet * (0.29 + 0.23 * clamp((v - 23) / 20, 0, 1));
    let vertical=-mass*g,rollMoment=0,pitchMoment=0,rolling=0;
    // The chassis moves relative to the road tangent. A crest reduces the
    // tangent velocity while the chassis retains its vertical momentum.
    this.heaveRate-=v*(grade-(this.previousGrade??grade));
    this.previousGrade=grade;
    for(let i=0;i<4;i++){
      const side=i%2?1:-1,arm=i<2?front:-rear,tire=this.wheels[i];
      const x=this.x+side*track*.5*Math.cos(this.yaw)+arm*Math.sin(this.yaw);
      const s=this.s+arm*Math.cos(this.yaw)-side*track*.5*Math.sin(this.yaw);
      tire.surface=this.roadSurface(s,x);
      const bump=(this.roadDisplacement(s-.09,x)+2*this.roadDisplacement(s,x)+this.roadDisplacement(s+.09,x))*.25;
      const travel=bump-this.heave-arm*this.pitch-side*track*.5*this.roll;
      tire.grounded=travel>-calibration.extension;
      const next=clamp(travel,-calibration.extension,.16);
      tire.velocity=clamp((next-tire.travel)/dt,-4,4);
      tire.travel=next;
    }
    let fx = 0,
      fy = 0,
      moment = 0;
    for (let i = 0; i < 4; i++) {
      const tire = this.wheels[i],
        fore = i < 2,
        side = i % 2 ? 1 : -1;
      const arm = fore ? front : -rear;
      const staticLoad = (mass * g * (fore ? rear : front)) / (2 * wheelbase);
      // Equal ride frequencies front and rear decouple pure pitch from heave.
      const sprungShare=4*staticLoad/(mass*g);
      const damping=calibration.damping*sprungShare;
      const stabilizer=calibration.bar[fore?0:1]*(tire.travel-this.wheels[i^1].travel);
      const stop=Math.max(0,tire.travel-calibration.compression)*calibration.stop;
      const load=tire.grounded?Math.max(0,staticLoad+coupe.spring*sprungShare*tire.travel+damping*tire.velocity+stabilizer+stop):0;
      tire.load=load;
      tire.grounded=load>0;
      vertical+=load;
      rollMoment+=side*load*track*.5;
      pitchMoment+=arm*load;
      const properties=terrain[tire.surface];
      rolling+=properties[2]*load*.0143;
      const grip=mu*(properties[0]+wet*(properties[1]-properties[0]));
      const limit=load*grip*clamp(1-.08*(load/staticLoad-1),.68,1.08);
      const steerAngle = fore ? Math.atan2(Math.tan(delta),1-side*track*Math.tan(delta)/(2*wheelbase)) : 0;
      tire.steerAngle=steerAngle;
      const sn = Math.sin(steerAngle), cs = Math.cos(steerAngle);
      const longitudinal = v-side*yawRate*track*.5;
      const transverse = lateral+arm*yawRate;
      contact(tire,dt,radius,longitudinal*cs+transverse*sn,transverse*cs-longitudinal*sn,
        limit,grip,fore?0:drive*.5+side*diff,this.brakePressure*mass*coupe.peakBrakeAcceleration*.5*
          (fore?coupe.brakeBias:1-coupe.brakeBias),hand&&!fore,fore,inertia,this.absEnabled);
      tire.rotation=(tire.rotation+(tire.omega??0)*dt)%(Math.PI*2);
      const tx = tire.longitudinalForce*cs-tire.corneringForce*sn;
      const ty = tire.corneringForce*cs+tire.longitudinalForce*sn;
      fx += tx;
      fy += ty;
      moment += arm*ty-side*track*.5*tx;
    }
    const drag =
      0.5*calibration.airDensity*calibration.dragArea*v*v + rolling*Math.min(1,v);
    const accel = (fx - drag) / mass - g * grade;
    this.ax = approach(this.ax, accel, 12);
    this.ay = approach(this.ay, fy / mass, 12);
    this.v = Math.max(0,v + dt * (accel + lateral * yawRate));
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
    this.heaveRate+=dt*vertical/mass;
    this.heave+=dt*this.heaveRate;
    this.rollRate+=dt*(rollMoment+height*fy)/calibration.rollInertia;
    this.pitchRate+=dt*(pitchMoment+height*fx)/calibration.pitchInertia;
    this.roll+=this.rollRate*dt;
    this.pitch+=this.pitchRate*dt;
  }
}
