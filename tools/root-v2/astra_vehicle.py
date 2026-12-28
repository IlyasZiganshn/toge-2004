"""Condition and road-audio changes for the hash-verified v2-11 shipping bundle.

Every insertion must match exactly once. The adjacent ES module holds the
readable equations; no Vite class, external URL or replacement car is used.
"""

def patch_vehicle(source, once):
    hook = 'import {treadGrip as __tg,stepTread as __ts,parkedTread as __tp,saveTreads as __tSave,loadTreads as __tLoad,roadNoise as __tNoise,settleBrakes as __tBrake} from "./astra-tyres.mjs";\n'
    source = once(source, "step(e,t,n,r,i,a,o,s){this.impact*=",
                  "step(e,t,n,r,i,a,o,s){const __tGrade=s,__tWet=a;this.impact*=")
    source = once(source, "this.heaveRate-=u*(s-(this.previousGrade??s)),this.previousGrade=s;",
                  """const __holdBudget=u<=.15&&Math.abs(d)<=.07&&Math.abs(f)<=.035&&Math.abs(L)<=40?
(i?24000+this.brakePressure*EC*s6.peakBrakeAcceleration*s6.brakeBias:this.brakePressure*EC*s6.peakBrakeAcceleration):0;
this.heaveRate-=u*(s-(this.previousGrade??s)),this.previousGrade=s;""")
    source = once(source, 'gripLimit:0,travel:0,velocity:0}));restore(e)',
                  'gripLimit:0,travel:0,velocity:0,treadC:25,treadWear:0,waterLift:0}));restore(e)')
    source = once(source, 'this.updateInstruments(e),c!==null&&!this.stalled)return;',
                  'this.updateInstruments(e),c!==null&&!this.stalled){for(const w of this.wheels)__tp(w,e);return;}')
    source = once(source, 'y=(1.09-v*re)*(_[0]+v*(_[1]-_[0])),b=g*y',
                  'y=(1.09-v*re)*(_[0]+v*(_[1]-_[0]))*__tg(n,v,u),b=g*y')
    source = once(source, 'i&&!r,r,te,this.absEnabled),n.rotation=',
                  '''i&&!r,r,te,this.absEnabled),
__holdBudget>1&&__tBrake(n,e,u,d,f,__tGrade,L,__holdBudget,EC,ew,T*w+E*S,aw),
__ts(n,e,T*w+E*S,E*w-T*S,aw,v),n.rotation=''')
    # In the shipping build reverse is kinematic. Resolve actual reverse wheel
    # patches and static normal loads for rolling noise & cooling; do NOT feed
    # stale forward forces or slip-energy into this branch.
    source = once(source, 'for(let t of this.wheels)t.omega=this.v/aw,',
                  '''for(let k=0;k<4;k++){
const w=this.wheels[k], arm=k<2?nw:-lw, half=(k%2?1:-1)*ae86Track(k)*.5;
const ws=this.s+arm*Math.cos(this.yaw)-half*Math.sin(this.yaw),wx=this.x+half*Math.cos(this.yaw)+arm*Math.sin(this.yaw);
w.surface=this.roadSurface(ws,wx);w.load=EC*ew*(k<2?lw:nw)/(2*tw);w.grounded=true;
w.longitudinalForce=w.corneringForce=0;w.omega=this.v/aw;w.waterLift=0;
__ts(w,e,this.v,0,aw,__tWet*C3(ws));}
for(let t of this.wheels)t.omega=this.v/aw,''')
    source = once(source, 'seconds:vj,weather:uk,hits:$.hits,auto:$.auto};try{localStorage.setItem',
                  'seconds:vj,weather:uk,hits:$.hits,auto:$.auto,tread:__tSave($.wheels)};try{localStorage.setItem')
    source = once(source, 'cM=n.id,Tj=n.furthest),r||Math.abs(t-$.s)>192',
                  'cM=n.id,Tj=n.furthest,__tLoad($.wheels,n.tread)),r||Math.abs(t-$.s)>192')
    source = once(source, 'wheelLoad=0;impact=0;grid=-1;nextBump=0;constructor(e,t)',
                  'wheelLoad=0;impact=0;grid=-1;nextBump=0;treadMix={hard:0,loose:0};constructor(e,t)')
    source = once(source, 'wheelSpeed:$.wheels.map(e=>e.velocity),slipRatio:',
                  'contactWheels:$.wheels,wheelSpeed:$.wheels.map(e=>e.velocity),slipRatio:')
    source = once(source, 'y=Math.max(v.gravel,rO(e.distance,e.offset-.73).gravel),b=1-.84*y;',
                  '''contact=e.contactWheels&&__tNoise(e.contactWheels,this.treadMix),
y=contact?contact.loose:Math.max(v.gravel,rO(e.distance,e.offset-.73).gravel),
b=contact?contact.hard:1-.84*y;''')
    return hook + source
