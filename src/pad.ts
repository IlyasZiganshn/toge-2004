// Standard default; calibration also supports a signed axis pedal with any resting value.
export type PadAction="steer"|"gas"|"brake"|"handbrake"|"shiftUp"|"shiftDown"|"wipers"|"lights"|"radio"|"pause";
export type PadBinding={kind:"button",index:number}|{kind:"axis",index:number,rest:number,sign:1|-1};
export type PadMap=Record<PadAction,PadBinding>;
export type PadLike={index:number,id?:string,connected?:boolean,mapping?:string,axes:readonly number[],buttons:ReadonlyArray<{value?:number,pressed?:boolean}>};
export const factory:PadMap={steer:{kind:"axis",index:0,rest:0,sign:1},gas:{kind:"button",index:7},brake:{kind:"button",index:6},handbrake:{kind:"button",index:0},shiftUp:{kind:"button",index:5},shiftDown:{kind:"button",index:4},wipers:{kind:"button",index:3},lights:{kind:"button",index:2},radio:{kind:"button",index:1},pause:{kind:"button",index:9}};
export const padActions=Object.keys(factory) as PadAction[];
const val=(p:PadLike,i:number)=>Math.max(0,Math.min(1,p.buttons[i]?.value??(p.buttons[i]?.pressed?1:0)));
export function readPad(p:PadLike|null,a:PadAction,b:PadBinding){if(!p)return 0;if(b.kind==="button")return val(p,b.index);
 const raw=p.axes[b.index];if(!Number.isFinite(raw))return 0;const d=(raw-b.rest)*b.sign;
 const span=(d<0&&a==="steer")?(b.sign>0?1+b.rest:1-b.rest):(b.sign>0?1-b.rest:1+b.rest);
 return Math.min(1,Math.max(a==="steer"?-1:0,d/Math.max(.05,span)))}
export const axisShape=(raw:number,dz:number,power:number)=>Math.abs(raw)>dz?Math.sign(raw)*Math.pow((Math.abs(raw)-dz)/Math.max(.01,1-dz),power):0;
export function choosePad(pool:ReadonlyArray<PadLike|null>,preferred:number,last:number):PadLike|null{
 const pads=pool.filter((p):p is PadLike=>!!p&&p.connected!==false);
 if(preferred>=0)return pads.find(p=>p.index===preferred)||null;
 const engaged=pads.filter(p=>p.buttons.some((_,i)=>val(p,i)>.17)||p.axes.some(a=>Math.abs(a)>.28&&Math.abs(a)<.985));
 return (engaged.find(p=>p.index===last)||engaged[0]||pads.find(p=>p.index===last)||pads[0]||null);
}
export function snapshot(p:PadLike){return {axes:Array.from(p.axes),buttons:p.buttons.map((_,i)=>val(p,i))}}
export function learnPad(p:PadLike,neutral:ReturnType<typeof snapshot>,a:PadAction):PadBinding|null{
 if(a!=="steer"){const i=p.buttons.findIndex((_,i)=>val(p,i)>.64&&(neutral.buttons[i]??0)<.28);if(i>=0)return{kind:"button",index:i}}
 let d=0,idx=-1;for(let i=0;i<p.axes.length;i++){const v=p.axes[i]-(neutral.axes[i]??0);if(Math.abs(v)>Math.abs(d)){d=v;idx=i}}
 if(Math.abs(d)<.45)return null;return {kind:"axis",index:idx,rest:Math.max(-1,Math.min(1,neutral.axes[idx]||0)),sign:d>0?1:-1}
}
export function validatedMap(v:unknown):PadMap{const m={...factory};if(!v||typeof v!=="object")return m;for(const a of padActions){const b=(v as Record<string,PadBinding>)[a];if(!b||!Number.isInteger(b.index)||b.index<0||b.index>63)continue;if(b.kind==="button"&&a!=="steer"||b.kind==="axis"&&Number.isFinite(b.rest)&&Math.abs(b.rest)<=1&&(b.sign===1||b.sign===-1))m[a]=b}return m}
export function conflict(m:PadMap,a:PadAction,b:PadBinding){return padActions.find(k=>{const q=m[k];return k!==a&&q.index===b.index&&q.kind===b.kind&&(b.kind==="button"||q.kind==="axis"&&(a==="steer"||k==="steer"||q.sign===b.sign))})}
