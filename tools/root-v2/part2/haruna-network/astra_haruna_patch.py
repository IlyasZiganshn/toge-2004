"""Add the region selection to the actual pinned World 01 game bundle, not its obsolete Vite page."""
def once(s,a,b):
    n=s.count(a)
    if n!=1:raise ValueError(f'Expected 1 native region anchor, found {n}: {a[:64]}')
    return s.replace(a,b,1)
BRIDGE=r"""
var __region=__installHaruna({
 Geometry:xo,Attr:q,Mesh:J,Material:Y,Group:hi,Scene:wi,Color:K,Fog:Ci,pbr:xw,load:c7,
 scene:Sk,hemi:aA,sun:oA,rig:Ck,menu:Q('menu'),menuLayer:dO,oldCar:()=>$,
 makeCar:()=>{const c=new dw();c.auto=!Q('manualMode').checked;return c},normalCar:c=>{$=c},
 saveFuel:__fSave,loadFuel:__fLoad,refuel:__fRefuel,clearKeys:()=>{hN.clear();for(let k of Object.keys(yO))yO[k]=false},
 setPaused:v=>{_j=v;Q('touchPad').hidden=v||!Q('touchOn').checked;
 for(let k of ['hud','topActions','gaugeCluster','telemetry','tips','pacenote','driftBox'])Q(k).hidden=true;},
 restoreMenu:()=>fN(),resetTime:()=>{tP=performance.now();nP=0},audioInit:hM,
 controls:()=>{let pad=ok(),layout=ek,dead=(+Q('padDeadzone').value||0)/100,
 curve=(+Q('padCurve').value||120)/100,p=n8(t8(pad,'steer',layout.steer),dead,curve),
 key=a=>Number(yC(hN,gO,a)||!!yO[a]);
 return {gas:Math.max(key('gas'),t8(pad,'gas',layout.gas)),brake:Math.max(key('brake'),t8(pad,'brake',layout.brake)),
 steer:p||((key('right')-key('left'))*(+Q('steering').value/100)),hand:!!key('handbrake')||t8(pad,'handbrake',layout.handbrake)>.45,
 clutch:!!key('clutch'),autoClutch:Q('autoClutch').checked}},
 setView:(p,y,grade,c,r,paused)=>{
 Ck.position.set(p.x,y,p.z);EN=U.damp(EN,paused?0:eP,6,r);wN=U.damp(wN,paused?0:TN,6,r);
 iM.update(Ck,wk,c,Math.max(.0001,r),()=>p.heading,s=>y+s*grade,
 {motion:Q('motion').value/100,stabilization:Q('horizon').value/100,seatX:Q('seatX').value/100,seatY:Q('seat').value/100,
 seatZ:Q('seatZ').value/100,pitch:U.degToRad(+Q('lookPitch').value)+wN*(wN<0?.89:.34),yaw:-EN*1.58,verticalFov:+Q('fov').value,zoom:!paused&&hN.has(gO.zoom)});
 Ck.position.set(p.x,y+U.clamp(c.heave,-.075,.075),p.z);Ck.position.add(new G(.3668,1.162254,.2519465).applyQuaternion(Ck.quaternion))},
 render:(scene,c,r,ctrl,paused)=>{
 const t=paused?0:r,night=0;CN=U.damp(CN,c.steer,22,t);SA(t,Math.max(0,c.displayedGear),c.shiftTime,ctrl.hand);
 xA(CN,Q('hands').checked,c.shiftTime,ctrl.hand,ctrl.gas,ctrl.brake,t);CA(t,c.ay,c.ax,c.impact,c.steer);
 vA(c.v*3.6,c.rpm,c.displayedGear,CN,night,false,'11:30','FM','',c.fuel,c.temp,+Q('brightness').value/100,false,false,0,false,c.engine?c.boost*.76-(1-c.throttle)*.45:0,0,+Q('quality').value);
 __astraWire(t,0,c.brakeLine>.035,c.ignition.phase!=='off',c.gear===0,0);
 if(hj)hj.update(c.rpm,c.v*3.6,ctrl.gas,0,0,paused,c.impact,!!c.rail,0,false,false,false,c.boost,c.scrub,c.gear,
 {distance:c.travelMeters,offset:0,brake:c.brakeLine,lever:c.rearLever,sweep:0,contactWheels:c.wheels,wheelSpeed:c.wheels.map(w=>w.velocity),slipRatio:c.wheels.map(w=>w.slipRatio),throttle:c.throttle},c);
 const oldExposure=_k.toneMappingExposure,oldMapping=_k.toneMapping;_k.toneMapping=4;_k.toneMappingExposure=1.07;
 const target=_k.getRenderTarget();try{_k.setRenderTarget(null);_k.render(scene,wk)}finally{_k.setRenderTarget(target);_k.toneMappingExposure=oldExposure;_k.toneMapping=oldMapping}
 }
});
if(fO.get('qa')==='1')Object.defineProperty(window,'qaShakemachi',{get:()=>__region.snapshot()});
"""
def patch(source):
    source=once(source,'function fP(e){if(dP','''%s
function fP(e){if(__region.active){try{__region.frame(e)}catch(err){__region.failure(err)}uP||requestAnimationFrame(fP);return}if(dP'''%BRIDGE)
    source=once(source,'function fN(){_j=!0','function fN(){if(__region?.active){__region.pause();return}_j=!0')
    source=once(source,'function mN(){_j=!1','function mN(){if(__region?.active){__region.resume();return}_j=!1')
    source=once(source,'function uN(forceFuel=false){','function uN(forceFuel=false){if(__region?.active)return;')
    source=once(source,'function uM(e=!1){','function uM(e=!1){if(__region?.active)return;')
    source=once(source,'function SN(e){if(!_j){','''function SN(e){if(__region?.active){if(!_j){
      if(e===gO.engine)$.toggleEngine();else if(e===gO.direction)$.chooseDirection();else if(e===gO.neutral)$.selectNeutral();
      else if(e===gO.shiftUp)$.shift(1);else if(e===gO.shiftDown)$.shift(-1);else if(e===gO.gearbox)$.auto=!$.auto;
    }return}if(!_j){''')
    return 'import {installHaruna as __installHaruna} from "./haruna-runtime.mjs";\n'+source
