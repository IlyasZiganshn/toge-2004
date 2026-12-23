import type {Vehicle} from "./vehicle";
import {coupe,type Surface} from "./dynamics";

export const build="1.5.0-dev.1";
const surfaces:Surface[]=["asphalt","paint","gravel","grass","mud"];
const fields=["contact","surface","load_N","fx_N","fy_N","slipRatio","slipAngle_rad",
  "travel_m","vertical_mps","omega_radps","abs","drive_Nm","brake_Nm","steer_rad"];
const columns=["time_s","dt_s","fps","physics_ms","lost_s","s_m","x_m","heave_m","v_mps","lateral_mps",
  "ax_mps2","ay_mps2","yawRate_radps","slip_rad","yaw_rad","roll_rad","pitch_rad","request","steer",
  "rpm","gear","gas","brake","clutch","engine_Nm","clutch_Nm","wet","hits",
  ...["FL","FR","RL","RR"].flatMap(c=>fields.map(f=>c+"_"+f))];
const width=columns.length;
const surfaceIndex=columns.map((k,i)=>k.endsWith("_surface")?i:-1).filter(i=>i>=0);

// Fixed storage, allocated on demand. A 20 Hz trace retains the most recent half hour.
export class Telemetry {
  private data?:Float32Array;
  private cursor=0;
  private last=-Infinity;
  count=0;
  constructor(private capacity=36000){}
  clear(){this.cursor=this.count=0;this.last=-Infinity;}
  sample(c:Vehicle,time:number,frameMs:number,cpu:number,lost:number,input:number,wet:number){
    if(time-this.last<.05-1e-6)return;
    this.last=time;
    const a=this.data??=new Float32Array(width*this.capacity);
    let i=this.cursor*width;
    a[i++]=time;a[i++]=1/120;a[i++]=1000/frameMs;a[i++]=cpu;a[i++]=lost;
    a[i++]=c.s;a[i++]=c.x;a[i++]=c.heave;a[i++]=c.v;a[i++]=c.lateral;
    a[i++]=c.ax;a[i++]=c.ay;a[i++]=c.yawRate;
    a[i++]=Math.atan2(c.lateral,Math.max(.01,Math.abs(c.v)));
    a[i++]=c.yaw;a[i++]=c.roll;a[i++]=c.pitch;a[i++]=input;a[i++]=c.steer;
    a[i++]=c.rpm;a[i++]=c.gear;a[i++]=c.throttle;a[i++]=c.brakePressure;a[i++]=c.clutch;
    a[i++]=c.engineTorque;a[i++]=c.clutchTorque;a[i++]=wet;a[i++]=c.hits;
    for(const w of c.wheels){
      a[i++]=+w.grounded;a[i++]=surfaces.indexOf(w.surface);
      a[i++]=w.load;a[i++]=w.longitudinalForce;a[i++]=w.corneringForce;
      a[i++]=w.slipRatio;a[i++]=w.slipAngle;a[i++]=w.travel;a[i++]=w.velocity;
      a[i++]=w.omega??0;a[i++]=+w.absActive;a[i++]=w.driveTorque;a[i++]=w.brakeTorque;
      a[i++]=w.steerAngle;
    }
    this.cursor=(this.cursor+1)%this.capacity;
    this.count=Math.min(this.capacity,this.count+1);
  }
  export(format:"csv"|"json",seed:number){
    const json=format==="json";
    const header=JSON.stringify({build,seed,profile:coupe,columns});
    const parts=[json?header.slice(0,-1)+',"samples":[':"build,seed,profile,"+columns.join(",")+"\n"];
    let block="";
    for(let j=0;j<this.count;j++){
      const i=((this.cursor-this.count+j+this.capacity)%this.capacity)*width;
      const row:(string|number)[]=Array.from(this.data!.subarray(i,i+width),v=>+v.toFixed(6));
      for(const n of surfaceIndex)row[n]=surfaces[+row[n]];
      block+=json?(j?",":"")+JSON.stringify(row):[build,seed,coupe.model,...row].join(",")+"\n";
      if(j%250===249){parts.push(block);block="";}
    }
    parts.push(block,json?"]}":"");
    return new Blob(parts,{type:json?"application/json":"text/csv"});
  }
}
