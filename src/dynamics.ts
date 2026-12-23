import {chainage,curbLimit} from './district-plan';
// Original fictional 2004 coupe. No manufacturer configuration is asserted.
// Source for every inherited estimate: vehicle.ts at 61140dc. New constants
// below are engineering calibrations for the same coupe. All dimensions in SI.
export const coupe={
  model:"Gunma RWD turbo coupe",status:"estimated",source:"61140dc",
  mass:1320,g:9.81,wheelbase:2.55,front:1.19,track:1.53,height:.49,
  yawInertia:2150,radius:.318,finalDrive:4.08,efficiency:.87,
  ratios:[0,3.32,2.02,1.39,1,.78,.65],spring:32000,
  wheelInertia:[1.28,1.55],diffViscosity:28,diffLimit:570,
  brakeBias:.63,peakBrakeAcceleration:10.7,
  calibration:{
    status:"calibration",source:"simulation tuning",
    pitchInertia:1930,rollInertia:570,damping:3000,
    bar:[6600,4400],stop:175000,extension:.095,compression:.085,
    airDensity:1.225,dragArea:.653,relaxation:.13
  }
};
export type Surface="asphalt"|"paint"|"gravel"|"grass"|"mud";
export const terrain={
  asphalt:[1,1,1],paint:[.91,.68,1],gravel:[.63,.68,3],
  grass:[.49,.36,4],mud:[.38,.31,6]
};
export function surfaceAt(s:number,x:number):Surface{
  const d=Math.abs(x),local=chainage(s);
  if(d>4.1){
    if(x<0&&local>=192&&local<256&&d<8.4)return "asphalt";
    if(x<0&&d<4.1+curbLimit(s))return "asphalt";
    if(d<5.4)return "gravel";
    return "grass";
  }
  return d<.077||Math.abs(d-3.5875)<.085?"paint":"asphalt";
}
