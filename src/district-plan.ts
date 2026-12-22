import{bankRelief}from'./mountain-field';
// An authored 2.048 km sequence. Different route seeds keep their own bends and gradients.
export const PERIOD=2048;
export const chainage=(s:number)=>((s%PERIOD)+PERIOD)%PERIOD;
const ease=(u:number)=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u)};
const win=(s:number,a:number,b:number,c:number,d:number)=>ease((s-a)/(b-a))*ease((d-s)/(d-c));
export const cover=(s:number)=>{const u=chainage(s);return u>=448&&u<576?'bore':u>=1728&&u<1792?'gallery':'sky'};
export const village=(s:number)=>{const u=chainage(s);return u>=320&&u<416};
export const verge=(s:number,side:number)=>{const u=chainage(s);return side<0?Math.max(win(u,66,83,146,169),win(u,1382,1405,1478,1505)):win(u,675,693,797,828)};
export const railSetback=(s:number,side:number)=>{if(side>=0)return 0;const u=chainage(s);return Math.max(2.52*win(u,71,91,140,162),3.15*win(u,1390,1414,1471,1498))};
// Low curb backs the two stopping forecourts in place of a steel rail across the entrance.
export const frontage=(s:number)=>{const u=chainage(s);return (u>=94&&u<140)||(u>=1418&&u<1472)};
export const curbLimit=(s:number)=>{const u=chainage(s);return Math.max(railSetback(s,-1),4.48*win(u,94,102,132,140),5.05*win(u,1418,1428,1462,1472))};
export const utilityPoleX=(s:number)=>{const k=((Math.floor(s/32)%20)+20)%20;return (k>=6&&k<=8?-8.2:-5.45)-curbLimit(s)};
export const onLayby=(s:number)=>chainage(s)>=192&&chainage(s)<256;
export const portals=[448,576,1728,1792];
export function grade(s:number,x:number,h:number){const w=verge(s,Math.sign(x))*ease((Math.abs(x)-5.35)/2.3)*ease((31-Math.abs(x))/4);const field=verge(s,Math.sign(x));const natural=h+bankRelief(s,x)*(1-field);let out=natural+((x>0?.18:-.07)-natural)*w;
 const d=Math.abs(x);if(x>0&&field>.01&&d>23&&d<32){
  const bore=(m:number,w:number)=>1/(1+Math.exp(-(d-m)/w)),terrace=.18+.21*(d-23)+3.1*bore(25.25+.48*Math.sin(s*.071),.51)+4.6*bore(28.15+.5*Math.cos(s*.063),.65)+3.50*bore(30.40+.24*Math.sin(s*.15),.46);
  const mix=field*ease((d-23)/2.3)*ease((32-d)/2.3);out+=(terrace-out)*mix;
 }return out;}
export const plots=[
 {name:'Miyagawa Service House',s:119,x:-19.4,ry:1.39,dy:.09},
 {name:'Miyagawa Butterfly Canopy',s:109,x:-12.2,ry:1.38,dy:.05},
 {name:'Miyagawa Totem',s:92,x:-8.05,ry:-.04,dy:.02},
 {name:'Kuwadai Silk Hall',s:767,x:16.4,ry:-1.17,dy:.29},
 {name:'Kuwadai Bus Shelter',s:746,x:7.85,ry:-1.02,dy:.20},
 {name:'Hoshimi Azumaya',s:1458,x:-14.05,ry:1.24,dy:.13},
 {name:'Hoshimi Relief Map',s:1435,x:-11.25,ry:.65,dy:.13},
 ...Array.from({length:8},(_,k)=>({name:'Kurose Gallery Bay',s:1728+8*k,x:0,ry:0,dy:0})),
 {name:'Kurose Portal Plate',s:1727.65,x:0,ry:0,dy:4.98}
];
