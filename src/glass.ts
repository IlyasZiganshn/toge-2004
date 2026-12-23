// Outer water is projected by the same curved surface / camera as the rubber
// lip. One GPU-to-GPU copy on wet driver frames only. No Canvas2D readback,
// screenshot-space clip polygon, fixed reflection sprite or inverted old frame.
import * as T from "three";
import {BeadField} from "./bead-field";
import type {Sweep} from "./pane-contact";
export function glass(camera:T.PerspectiveCamera,rig:T.Group){
 const field=new BeadField(),g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
 g.setIndex(quad.index);g.setAttribute('position',quad.getAttribute('position'));const beads=new T.InstancedBufferAttribute(new Float32Array(1400*4),4).setUsage(T.DynamicDrawUsage);
 g.setAttribute('bead',beads);g.instanceCount=0;
 const U={uBack:{value:null as T.Texture|null},uSize:{value:new T.Vector2(1,1)},uFixture:{value:new T.Vector3()},uColour:{value:new T.Color()},uDark:{value:1},uShine:{value:0}};
 const m=new T.ShaderMaterial({transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:U,
 vertexShader:`attribute vec4 bead; varying vec2 lens; varying vec3 pv; varying float streak; uniform vec3 uFixture; varying vec3 lampV;
 void main(){lens=position.xy;float x=-1.36+2.02*bead.x+position.x*bead.z;float dx=(x+.35)/.95;
 float v=bead.y+position.y*(bead.z*1.04+bead.w*.27)/.72;
 float y=-.322+v*.72+.016*(1.-dx*dx),z=-1.142+v*.44-.072*dx*dx-.0011;
 vec4 eye=modelViewMatrix*vec4(x,y,z,1.);pv=eye.xyz;lampV=(viewMatrix*vec4(uFixture,1.)).xyz-eye.xyz;
 streak=bead.w*28.;gl_Position=projectionMatrix*eye;}`,
 fragmentShader:`uniform sampler2D uBack;uniform vec2 uSize;uniform float uDark,uShine;uniform vec3 uColour;varying vec2 lens;varying vec3 pv,lampV;varying float streak;
 void main(){vec2 q=lens;q.x*=1.+.16*q.y+.12*streak*q.y;float rr=dot(q,q);
 if(rr>=1.)discard;float z=sqrt(max(0.,1.-rr)),aa=max(.045,fwidth(rr)*.9);
 vec2 uv=gl_FragCoord.xy/uSize;vec3 V=normalize(-pv);
 // A convex outer bead bends the actual neighbouring scene in screen space.
 // Normalized offsets account for viewport aspect, not the browser window size.
 vec2 disp=q*(.0088+.0135*rr)*vec2(uSize.y/uSize.x,1.)*(.62+.38*z);
 vec3 refr=texture2D(uBack,clamp(uv-disp,.001,.999)).rgb;
 vec3 back=texture2D(uBack,uv).rgb;
 vec3 N=normalize(vec3(q.x,-q.y*.91,z+.32)); vec3 L=normalize(lampV);float dist2=max(1.,dot(lampV,lampV));
 float hl=pow(max(0.,dot(N,normalize(L+V))),20.)*uShine*min(1.1,90./dist2);
 float skyHl=pow(max(0.,dot(N,normalize(vec3(-0.18,0.84,0.52)))),10.)*(.12+.24*(1.-uDark));
 float headGlint=pow(max(0.,dot(N,normalize(vec3(0.,-0.45,0.88)))),14.)*uDark*0.09*smoothstep(0.1,0.9,rr);
 float rim=smoothstep(.46,.96,rr);float sky=(.095+.14*(1.-uDark))*max(0.,-q.y+.28)*rim;
 float darkRing=smoothstep(.58,.93,rr)*(1.-max(0.,-q.y))*0.28;
 vec3 outc=mix(refr,back,.08)*(1.-darkRing)+vec3(.68,.79,.94)*(sky+skyHl)+vec3(1.,.90,.72)*headGlint+uColour*(.62*hl);
 gl_FragColor=vec4(outc,(1.-smoothstep(1.-aa,1.,rr))*(.82+.16*rim));}`});
 const mesh=new T.Mesh(g,m);mesh.name='Kasumi physical water lenses';mesh.userData.opticalLayer=true;mesh.frustumCulled=false;mesh.renderOrder=110;mesh.layers.set(7);camera.layers.enable(7);rig.add(mesh);const size=new T.Vector2();
 // Rain suspended in the air is independent of the pane. Fixed world-space
 // cells descend coherently; head movement does not respawn random streaks.
 const rg=new T.BufferGeometry(),aa=new Float32Array(164*6),ends=new Float32Array(328);
 let seed=39107;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<164;i++){const xx=rand()*9,yy=rand()*6,zz=rand()*13;for(let j=0;j<2;j++){aa.set([xx,yy,zz],(2*i+j)*3);ends[2*i+j]=j;}}
 rg.setAttribute('position',new T.BufferAttribute(aa,3));rg.setAttribute('endPt',new T.BufferAttribute(ends,1));
 const rr={uT:{value:0},uEye:{value:new T.Vector3()},uPower:{value:0},uDay:{value:0},uLamp:U.uFixture,uTint:U.uColour};
 const rm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:rr,vertexShader:`
 attribute float endPt;uniform vec3 uEye,uLamp,uTint;uniform float uT,uPower,uDay;varying vec4 vRain;
 void main(){vec3 box=vec3(9.,6.,13.);float v=7.6+.22*position.z;vec3 wp=uEye+mod(position+vec3(-.55,-v,.18)*uT-uEye+box*.5,box)-box*.5;
 wp+=vec3(.006,.19+position.x*.008,-.008)*endPt;
 float d=length(wp-uEye),light=1./(1.+.075*dot(wp-uLamp,wp-uLamp));
 vRain=vec4(mix(vec3(.56,.67,.82),uTint,light*.75),uPower*smoothstep(1.5,2.45,d)*(.115+.14*uDay+.30*light));
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,fragmentShader:`varying vec4 vRain;void main(){gl_FragColor=vRain;}`});
 const falling=new T.LineSegments(rg,rm);falling.name='Kasumi freefall in the world';falling.layers.set(7);falling.frustumCulled=false;falling.renderOrder=107;rig.add(falling);
 let copy:T.FramebufferTexture|null=null,lastW=0,lastH=0;
 mesh.onBeforeRender=(r,_,cam)=>{if(cam!==camera)return;const target=r.getRenderTarget();if(target)size.set(target.width,target.height);else r.getDrawingBufferSize(size);
   const fmt=target?.texture.type??T.UnsignedByteType;
   if(!copy||lastW!==size.x||lastH!==size.y||copy.type!==fmt){copy?.dispose();lastW=size.x;lastH=size.y;copy=new T.FramebufferTexture(lastW,lastH);copy.type=fmt;copy.minFilter=copy.magFilter=T.LinearFilter;copy.generateMipmaps=false;copy.needsUpdate=true;U.uBack.value=copy;}
   U.uSize.value.copy(size);r.copyFramebufferToTexture(copy);};
 return(dt:number,water:number,strokes:Sweep[],speed:number,steer:number,roof:boolean,level:number,color:number,night:boolean,position:T.Vector3)=>{
  falling.visible=water>.045&&!roof;rr.uEye.value.copy(rig.position);rr.uT.value+=dt;rr.uPower.value=roof?0:water;rr.uDay.value=night?0:1;
  field.update(dt,water,speed,steer,strokes,roof);let i=0;for(const b of field.items)beads.setXYZW(i++,b.x,b.y,b.r,b.tail);g.instanceCount=i;mesh.visible=i>0;if(i){beads.clearUpdateRanges();beads.addUpdateRange(0,i*4);beads.needsUpdate=true}
  U.uFixture.value.copy(position);U.uColour.value.setHex(color);U.uShine.value=level;U.uDark.value=night?1:0;
 };
}
