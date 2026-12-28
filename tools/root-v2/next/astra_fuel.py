"""Minimal fuel exhaustion/refill delta for frozen v2 Astra (68d0)."""
MODULES=("astra-fuel.mjs",)
def patch(source,once):
    hook='import {TANK_L as __fTank,burnFuel as __fBurn,emptyTank as __fEmpty,refuel as __fRefuel,saveFuel as __fSave,loadFuel as __fLoad} from "./astra-fuel.mjs";\n'
    source=once(source,'hits=0;fuel=.72;temp=.14;engine=!0;ignition=',
      'hits=0;fuel=.72;get fuelLitres(){return this.fuel*__fTank}refuel(litres){return __fRefuel(this,litres)}temp=.14;engine=!0;ignition=')
    source=once(source,'toggleEngine(){if(Math.abs(this.v)>.35)return;',
      'toggleEngine(){if(Math.abs(this.v)>.35||this.fuel<=0)return;')
    source=once(source,'let c=SC(this.ignition,e,this.temp);',
      'this.fuel<=0&&__fEmpty(this);let c=SC(this.ignition,e,this.temp);')
    # Preserve v2 ignition and ordinary parked-engine behavior. At starvation
    # only, let the chassis physics continue, with the engine unpowered.
    source=once(source,'this.updateInstruments(e),c!==null&&!this.stalled){for(const w of this.wheels)__tp(w,e);return;}this.stalled&&(t=0),this.engine&&(this.fuel=Math.max(0,this.fuel-(.85+this.throttle*(3+this.rpm*.005))/55*e/3600));',
      '''this.updateInstruments(e),c!==null&&!this.stalled&&(this.fuel>0||this.ignition.phase!==`off`)){for(const w of this.wheels)__tp(w,e);return;}
__fBurn(this,e);(this.stalled||!this.engine)&&(t=0);''')
    # Reverse is the same existing kinematic reverse, with no RPM or throttle
    # commanded by an unpowered motor.
    source=once(source,'this.rpm=p(this.rpm,xC(this.temp)+this.throttle*470+Math.abs(this.v)*295,8),this.yawRate*=',
      'this.rpm=this.engine?p(this.rpm,xC(this.temp)+this.throttle*470+Math.abs(this.v)*295,8):0,this.yawRate*=')
    source=once(source,'M=this.gear===-1||this.pedalTravel>0||!this.assisted||this.stalled;',
      'M=this.gear===-1||this.pedalTravel>0||!this.assisted||this.stalled||!this.engine;')
    source=once(source,'this.stalled&&(this.clutchTorque=this.engineTorque=0,this.revCut=!1,this.cutTimer=0);',
      '(this.stalled||!this.engine)&&(this.clutchTorque=this.engineTorque=0,this.revCut=!1,this.cutTimer=0);')
    source=once(source,'function uN(){if(yj=performance.now(),(gj===`endless`||gj===`free`)&&!(vj<1&&Tj<1)){',
      'function uN(forceFuel=false){if(yj=performance.now(),(gj===`endless`||gj===`free`)&&(forceFuel===true||!(vj<1&&Tj<1))){')
    source=once(source,'tread:__tSave($.wheels)};try{localStorage.setItem',
      'tread:__tSave($.wheels),fuelState:__fSave($)};try{localStorage.setItem')
    source=once(source,'__tLoad($.wheels,n.tread)),r||Math.abs(t-$.s)>192',
      '__tLoad($.wheels,n.tread),__fLoad($,n.fuelState)),r||Math.abs(t-$.s)>192')
    return hook+source
