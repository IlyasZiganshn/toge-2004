import {visibleInstances} from "./instance-view";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { asset } from "./assets";
import { loadPBR } from "./pbr";
import cockpitUrl from "../models/packed/Cockpit.glb?url&inline";

export async function cockpit(
  rig: T.Group,
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  eye: T.PerspectiveCamera,
) {
  const model = await asset(cockpitUrl);
  const mount = (p: T.Object3D, x: number, y: number, z: number, rx = 0) => {
    const m = new T.Group();
    p.add(m);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    return m;
  };
  const base = mount(rig, 0, 0, 0);
  const mesh = (
    p: T.Object3D,
    g: T.BufferGeometry,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const a = new T.Mesh(g, m);
    a.position.set(x, y, z);
    p.add(a);
    return a;
  };
  function paint(
    w: number,
    h: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) {
    let a = document.createElement("canvas");
    a.width = w;
    a.height = h;
    draw(a.getContext("2d")!);
    const t = new T.CanvasTexture(a);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const grain = paint(512, 512, (c) => {
    let seed = 41;
    const d = c.createImageData(512, 512);
    for (let i = 0; i < d.data.length; i += 4) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = seed >>> 24;
      d.data[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
  });
  grain.colorSpace = T.NoColorSpace;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(3, 2);
  function finish(
    color: number,
    roughness = 0.65,
    metalness = 0.02,
    depth = 0.00035,
  ) {
    return new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      bumpMap: depth ? grain : null,
      bumpScale: depth,
      emissive: color,
      emissiveIntensity: 0.0,
    });
  }
  const vinyl = finish(0x202329, 0.86, 0.0, 0.00145),
    rubber = finish(0x0f1114, 0.94, 0.0, 0.00065),
    hide = finish(0x181a1f, 0.44, 0.04, 0.00085),
    trim = finish(0x4c515b, 0.28, 0.78, 0.0),
    alloy = finish(0xb0b5bc, 0.20, 0.88, 0.0);
  const lit = (color: number) =>
    new T.MeshBasicMaterial({ color, toneMapped: false });
  const ember = lit(0xff6324),
    marker = lit(0xb6a58d),
    stitch = finish(0xaa3222);
  function box(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.004,
  ) {
    return mesh(
      p,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
    );
  }
  function ring(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
  ) {
    return mesh(p, new T.TorusGeometry(r, t, 12, 80), m, x, y, z);
  }
  function tube(
    p: T.Object3D,
    m: T.Material,
    r: number,
    ...points: number[][]
  ) {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    mesh(p, new T.TubeGeometry(curve, points.length * 5, r, 12), m);
  }
  const screen = (
    p: T.Object3D,
    t: T.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) => {
    const material = new T.MeshBasicMaterial({ map: t, toneMapped: false });
    mesh(p, new T.PlaneGeometry(w, h), material, x, y, z);
    return material;
  };
  // Procedural seamless PBR micro-textures for authentic automotive vinyl, leather, perforated grip & brushed alloy.
  const makeTile = (size: number, draw: (d: Uint8ClampedArray, size: number) => void, rx: number, ry: number) => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const ctx = cv.getContext("2d")!;
    const img = ctx.createImageData(size, size);
    draw(img.data, size);
    ctx.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    return t;
  };
  const hash2 = (x: number, y: number, seed: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // Fine pebble automotive soft-touch dash vinyl (smooth organic bumps, matte valleys / slightly satin crowns)
  const vinylBump = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const cx = x >> 2, cy = y >> 2;
        const fx = (x & 3) / 4 - 0.5, fy = (y & 3) / 4 - 0.5;
        const cell = hash2(cx, cy, 17);
        const fine = hash2(x, y, 31) * 0.25;
        const dome = Math.max(0, 1 - Math.hypot(fx + (cell - 0.5) * 0.35, fy + (hash2(cx, cy, 43) - 0.5) * 0.35) * 2.1);
        const v = Math.round(92 + dome * 120 + fine * 42);
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = Math.min(255, v);
        d[o + 3] = 255;
      }
    }
  }, 40, 40);
  const vinylRough = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = hash2(x >> 2, y >> 2, 17) * 0.5 + hash2(x >> 4, y >> 4, 89) * 0.5;
        const v = Math.round(178 + n * 48); // ~0.70..0.89 matte vinyl variation
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v;
        d[o + 3] = 255;
      }
    }
  }, 40, 40);
  // Supple leather grain with natural subtle wear creases
  const leatherBump = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const wave = Math.sin(x * 0.19 + Math.sin(y * 0.11) * 2.2) * 0.5 + 0.5;
        const cell = hash2(x >> 1, y >> 1, 53);
        const v = Math.round(80 + wave * 68 + cell * 85);
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = Math.min(255, v);
        d[o + 3] = 255;
      }
    }
  }, 32, 32);
  const leatherRough = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const sheen = hash2(x >> 3, y >> 3, 71);
        const fine = hash2(x, y, 101);
        const v = Math.round(126 + sheen * 44 + fine * 18); // ~0.49..0.74 supple leather
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v;
        d[o + 3] = 255;
      }
    }
  }, 18, 18);
  // Dimpled perforated steering wheel leather
  const perfBump = makeTile(128, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const px = ((x + (y & 8 ? 4 : 0)) % 8) - 4;
        const py = (y % 8) - 4;
        const dist = Math.hypot(px, py);
        const dimple = dist < 2.1 ? dist / 2.1 : 1.0;
        const v = Math.round(dimple * (185 + hash2(x, y, 29) * 45));
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = Math.min(255, v);
        d[o + 3] = 255;
      }
    }
  }, 48, 48);
  // Brushed satin aluminum hairline streaks
  const brushedBump = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      const row = hash2(0, y, 131);
      for (let x = 0; x < s; x++) {
        const v = Math.round(108 + row * 92 + hash2(x >> 3, y, 149) * 32);
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = Math.min(255, v);
        d[o + 3] = 255;
      }
    }
  }, 24, 24);
  const brushedRough = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      const row = hash2(0, y, 163);
      for (let x = 0; x < s; x++) {
        const v = Math.round(58 + row * 48); // ~0.23..0.42 brushed satin metal
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v;
        d[o + 3] = 255;
      }
    }
  }, 24, 24);

  // Real CC0 photogrammetric leather/grain scan (Poly Haven fabric_leather_02) for dash/wheel/doors.
  const scanLeather = loadPBR("leather", 18, 18);
  const scanDash = loadPBR("leather", 26, 26);

  // Mount sculpted Blender Cockpit.glb (dashboard, cowl, binnacle, console, vents, pillars, stalks, Wheel).
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material;
    if (!(m instanceof T.MeshStandardMaterial)) return;
    m.emissive.setHex(0x000000);
    m.emissiveIntensity = 0;
    if (m.name === "DashVinyl" || m.name === "DashUpper") {
      // Deep charcoal anti-glare soft-touch dash vinyl with subtle form-revealing grain (matches S15 ref).
      m.color.multiplyScalar(m.name === "DashUpper" ? 0.60 : 0.72);
      m.normalMap = scanDash.normalMap;
      m.normalScale.set(0.28, 0.28);
      m.roughnessMap = null;
      m.roughness = m.name === "DashUpper" ? 0.80 : 0.76;
      m.metalness = 0.01;
      m.aoMap = scanDash.aoMap;
      m.aoMapIntensity = 0.78;
    } else if (m.name === "Cluster brushed silver" || m.name === "Stack metallic silver" || m.name === "Wheel spoke satin") {
      m.color.multiplyScalar(m.name === "Wheel spoke satin" ? 0.72 : 0.78);
      m.bumpMap = brushedBump;
      m.bumpScale = 0.00042;
      m.roughnessMap = brushedRough;
      m.roughness = 0.96;
      m.metalness = m.name === "Stack metallic silver" ? 0.62 : 0.74;
    } else if (m.name === "Wheel emblem chrome") {
      m.roughness = 0.16;
      m.metalness = 0.92;
    } else if (m.name === "Wheel crimson stitch") {
      m.roughness = 0.68;
      m.metalness = 0.0;
    } else if (m.name === "Hazard red cap") {
      m.roughness = 0.36;
      m.metalness = 0.04;
      m.emissive.setHex(0x3a0503);
      m.emissiveIntensity = 0.28;
    } else if(m.name==="Door woven moquette"){
      const weave=makeTile(128,(d,n)=>{for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=(y*n+x)*4,w=(Math.floor(x/3)+Math.floor(y/4))%2,c=128+(w?28:-24)*Math.cos((w?y:x)*Math.PI*.51)+18*(hash2(x,y,41)-.5);d[k]=d[k+1]=d[k+2]=c;d[k+3]=255}},24,15);
      m.bumpMap=weave;m.bumpScale=.00075;m.roughness=.95;
      const tex=paint(128,128,c=>{const img=c.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,warp=((x>>2)+(y>>2))&1,v=(warp?.84:1.10)*(1+.10*Math.cos((warp?y:x)*1.3))*(.92+.14*hash2(x,y,516));img.data[i]=136*v;img.data[i+1]=134*v;img.data[i+2]=128*v;img.data[i+3]=255}c.putImageData(img,0,0)});tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(27,20);m.map=tex;
    } else if(m.name==="Moulded graphite"||m.name==="Warm French grey moulding"){
      m.color.multiplyScalar(m.name==="Warm French grey moulding"?.40:.54);
      m.normalMap=scanDash.normalMap;m.normalScale.set(.26,.26);m.roughness=m.name==="Moulded graphite"?.68:.82;
    } else if(m.name==="Wheel worn hide"||m.name==="Wheel side hide"||m.name==="Wheel horn urethane"){
      m.color.multiplyScalar(m.name==="Wheel horn urethane"?.54:.66);
      m.normalMap=m.name==="Wheel horn urethane"?scanDash.normalMap:scanLeather.normalMap;
      m.normalScale.setScalar(m.name==="Wheel side hide"?.34:.22);
      m.roughness=m.name==="Wheel worn hide"?.48:m.name==="Wheel side hide"?.62:.80;
      m.metalness=0;
    } else if (m.name === "SportLeather") {
      m.normalMap = scanLeather.normalMap;
      m.normalScale.set(0.45, 0.45);
      m.roughnessMap = scanLeather.roughnessMap;
      m.roughness = 0.92;
      m.aoMap = scanLeather.aoMap;
      m.aoMapIntensity = 0.65;
    } else if (m.name === "PerfLeather") {
      m.bumpMap = perfBump;
      m.bumpScale = 0.0022;
      m.roughnessMap = scanLeather.roughnessMap;
      m.roughness = 1.0;
    } else if (m.name === "SoftRubber") {
      m.normalMap = scanDash.normalMap;
      m.normalScale.set(0.22, 0.22);
      m.roughness = 0.88;
    } else if (m.name === "BrushedAlloy" || m.name === "SatinTrim") {
      m.bumpMap = brushedBump;
      m.bumpScale = 0.00055;
      m.roughnessMap = brushedRough;
      m.roughness = 1.0;
    }
  });
  const wheelNode = model.getObjectByName("Wheel")!;
  if (!wheelNode) throw new Error("Missing Wheel pivot in Cockpit.glb");
  const wheelBaseQ = wheelNode.quaternion.clone();
  const wheelTurnQ = new T.Quaternion();
  const wheelAxis = new T.Vector3(0, 0, 1);
  // Keep Wheel outside `base` hide toggle? Actually keep `model` inside `base` so rear mirror render hides dash cleanly!
  base.add(model);
  // Two optical paths, not two crops of a shared rear panorama. The fixed
  // mirror normal reflects the driver's moving eye for real seat parallax.
  const paths:{cam:T.PerspectiveCamera;target:T.WebGLRenderTarget;normal:T.Vector3}[]=[];
  const origin=new T.Vector3(), upwards=new T.Vector3(0,1,0);
  const ray=new T.Vector3(), viewRotation=new T.Matrix4();
  let frame=0;
  function mirror(parent:T.Group,x:number,y:number,z:number,w:number,h:number,side:boolean){
    const W=side?224:416,H=side?112:112;
    const target=new T.WebGLRenderTarget(W,H,{depthBuffer:true});
    const cam=new T.PerspectiveCamera(side?40:19,W/H,.15,360);
    cam.name=side?"Convex right mirror camera":"Interior rearview camera";
    rig.add(cam);
    parent.updateWorldMatrix(true,false);rig.updateWorldMatrix(true,false);
    cam.position.copy(rig.worldToLocal(parent.localToWorld(new T.Vector3(x,y,z))));
    const outward=new T.Vector3(side?.62:-.05,side?-.105:-.035,1).normalize();
    const normal=cam.position.clone().normalize().sub(outward).normalize();
    paths.push({cam,target,normal});
    const g=new T.PlaneGeometry(w,h,side?12:4,side?6:2),uv=g.getAttribute("uv"),pos=g.getAttribute("position");
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i)*2-1,v=uv.getY(i)*2-1,r=u*u+v*v;
      // A slightly bowed lens widens the outer field, slight green edge in the coating.
      pos.setXYZ(i,pos.getX(i)*(1-.042*Math.abs(v)**4),pos.getY(i),side?.0038*(1.-.50*r):0);
      const k=side?(1+.095*r)/1.19:1;
      uv.setXY(i,.5-u*k*.5,.5+v*k*.5);
    }
    g.computeVertexNormals();
    const coating=new T.MeshBasicMaterial({map:target.texture,color:side?0xc0c9c7:0xd1d5cf,toneMapped:true,fog:false});
    return mesh(parent,g,coating,x,y,z);
  }
  // Sleek right side mirror housing with tapered door-corner sail mount (no floating stub).
  const sideMir = mount(base, 0.486, -0.156, -0.578, 0);
  sideMir.rotation.y = -0.32;
  box(sideMir, hide, 0, 0, 0, 0.222, 0.118, 0.088, 0.032);
  box(sideMir, rubber, 0, 0, 0.038, 0.208, 0.106, 0.018, 0.012);
  mirror(sideMir, 0, 0, 0.048, 0.188, 0.086, true);
  // Continuous triangular sail base & angled arm connecting housing cleanly into the right A-pillar/door corner.
  box(base, rubber, 0.398, -0.194, -0.602, 0.118, 0.042, 0.072, 0.016).rotation.set(0.12, -0.30, -0.38);
  box(base, hide, 0.376, -0.222, -0.668, 0.048, 0.108, 0.132, 0.014).rotation.set(0.06, -0.22, -0.10);
  // Sleeker interior rearview mirror bezel, recessed glass, day/night tab & curved stem to header.
  const rear = mount(base, -0.346, 0.128, -0.635, -0.062);
  rear.rotation.y = 0.20;
  box(rear, hide, 0, 0, -0.008, 0.274, 0.082, 0.030, 0.014);
  box(rear, rubber, 0, 0, 0.007, 0.266, 0.075, 0.014, 0.009);
  mirror(rear, 0, 0, 0.0155, 0.252, 0.064, false);
  box(rear, hide, 0, -0.042, 0.005, 0.032, 0.012, 0.016, 0.004);
  tube(rear, rubber, 0.0085, [0, 0.008, -0.016], [0, 0.046, -0.066], [0, 0.098, -0.118]);
  box(rear, rubber, 0, 0.102, -0.122, 0.040, 0.022, 0.028, 0.006);
  // Instrument gauge mount (hood & backing come from sculpted Cockpit.glb)
  const panel = mount(base, 0, -0.343, -0.699, -0.417);
  const faces: {m:T.MeshBasicMaterial;day:T.Texture;night:T.Texture}[]=[];
  type DialKind="tach"|"speed"|"fuel"|"water";
  const esc=(x:number)=>Math.max(0,Math.min(1,x));
  function dialFace(id:DialKind,night:boolean){
    return paint(512,512,c=>{
      c.translate(256,256);
      // Iconic S15 pale-silver/white daylight dials -> crisp backlit dark charcoal amber/white night dials!
      const bg=c.createRadialGradient(-42,-78,6,0,0,262);
      if(night){
        bg.addColorStop(0,"#1c1714");bg.addColorStop(.82,"#0c0a09");bg.addColorStop(1,"#050506");
      }else{
        bg.addColorStop(0,"#d2d8de");bg.addColorStop(.78,"#b8c0c8");bg.addColorStop(1,"#8c959e");
      }
      c.fillStyle=bg;c.fillRect(-256,-256,512,512);
      // Subtle recessed concentric hairline ring inside each dial face
      c.strokeStyle=night?"rgba(235,175,112,0.16)":"rgba(40,46,52,0.18)";
      c.lineWidth=2.5;c.beginPath();c.arc(0,0,226,0,Math.PI*2);c.stroke();
      const main=id==="tach"||id==="speed",units=id==="tach"?9:id==="speed"?12:4,minor=main?(id==="tach"?5:4):2;
      const C=night?"#f6cb94":"#15191e",dim=night?"#b88858":"#49515a",red=night?"#ff5430":"#cf2b1d";
      const start=(main?-.755:-.53)*Math.PI,span=main?1.51*Math.PI:1.06*Math.PI;
      if(id==="tach"){
        c.strokeStyle=red;c.lineWidth=11;c.beginPath();c.arc(0,0,222,start-Math.PI/2+span*7/9,start-Math.PI/2+span);c.stroke();
      }
      for(let i=0;i<=units*minor;i++){
        const major=i%minor===0,a=start+span*i/(units*minor);
        c.save();c.rotate(a);c.fillStyle=id==="tach"&&i>=7*minor?red:major?C:dim;
        c.fillRect(major?-3.2:-1.4,-220,major?6.4:2.8,major?29:14);c.restore();
        if(!major)continue;
        const k=i/minor;let label:string="";
        if(id==="tach")label=String(k);
        if(id==="speed")label=String(k*20);
        if(!main&&(k===0||k===units))label=id==="fuel"?(k?"F":"E"):(k?"H":"C");
        c.font=(main?(id==="speed"?"700 30px":"700 38px"):"700 46px")+" Arial, sans-serif";c.textAlign="center";c.textBaseline="middle";
        c.fillStyle=id==="tach"&&k>=7?red:C;c.fillText(label,Math.sin(a)*(main?164:144),-Math.cos(a)*(main?164:144))
      }
      c.textAlign="center";c.fillStyle=dim;c.font=(main?"700 20px":"700 23px")+" Arial, sans-serif";
      c.fillText(id==="tach"?"×1000 r/min":id==="speed"?"km/h":id==="fuel"?"FUEL":"TEMP",0,main?66:87);
      if(main){c.font="600 13px Arial";c.fillStyle=night?"#967350":"#5d6670";c.fillText(id==="tach"?"SR20 · TWIN CAM":"GUNMA   2004",0,main?99:108)}
    })
  }
  function dial(x:number,y:number,r:number,max:number,id:DialKind){
    const day=dialFace(id,false),dark=dialFace(id,true);
    const gauge=new T.MeshBasicMaterial({map:day,toneMapped:false});
    faces.push({m:gauge,day,night:dark});mesh(panel,new T.CircleGeometry(r,64),gauge,x,y,.0785);
    const n=mount(rig,0,0,0);
    n.position.set(x,y,.082).applyMatrix4(new T.Matrix4().compose(panel.position,panel.quaternion,panel.scale));n.rotation.x=panel.rotation.x;
    const shape=new T.Shape();shape.moveTo(-r*.037,-r*.16);shape.lineTo(-r*.027,r*.23);shape.lineTo(-r*.008,r*.82);shape.lineTo(r*.005,r*.82);shape.lineTo(r*.022,r*.23);shape.lineTo(r*.031,-r*.16);shape.closePath();
    mesh(n,new T.ShapeGeometry(shape),ember,0,0,0);mesh(n,new T.CircleGeometry(r*.090,24),hide,0,0,.001);
    return (v:number)=>{const span=(id==="tach"||id==="speed")?.755:.53;n.rotation.z=(span-2*span*esc(v/max))*Math.PI}
  }
  const tach=dial(0,.008,.0734,9,"tach"),speed=dial(-.131,-.003,.0529,240,"speed"),
        fuelGauge=dial(.138,.022,.0359,1,"fuel"),temperature=dial(.142,-.050,.0229,1,"water");
  // A quiet, era-correct 52 mm manifold-pressure gauge on the right A-pillar.
  // The 1999 S15 launch press kit describes its 250° sweep. The case, artwork
  // and mechanics here are original; this is not a reproduction of its dial.
  const pod=mount(base,.334,-.158,-.726,-.12);pod.rotation.y=-.34;
  const housing=mesh(pod,new T.CylinderGeometry(.031,.028,.054,36),rubber,0,0,-.024);housing.rotation.x=Math.PI/2;
  // Thick sculpted mounting arm + collar fusing boost pod solidly into the right A-pillar (ZERO floating gap!)
  box(pod,rubber,.036,-.010,-.034,.078,.038,.040,.012).rotation.set(0.08,-0.22,-0.20);
  box(pod,hide,.064,-.018,-.036,.048,.052,.050,.014).rotation.set(0.06,0.08,-0.16);
  ring(pod,trim,0,0,.007,.0279,.0026);
  function pressureFace(night:boolean){return paint(256,256,c=>{
    c.translate(128,128);c.fillStyle=night?'#100d0b':'#ccd3da';c.fillRect(-128,-128,256,256);
    const pigment=night?'#f0c080':'#181c22';c.textAlign='center';c.textBaseline='middle';
    for(let i=0;i<=15;i++){const a=(-125+(250/15)*i)*Math.PI/180,major=i%5===0;c.save();c.rotate(a);c.fillStyle=i>=11?'#d93826':pigment;c.fillRect(major?-2.2:-1.0,-107,major?4.4:2.0,major?16:8);c.restore();
      if(major){c.fillStyle=i>=11?'#d93826':pigment;c.font='700 22px sans-serif';c.fillText((-.5+i*.10).toFixed(1),Math.sin(a)*75,-Math.cos(a)*75);}}
    c.font='bold 18px sans-serif';c.fillStyle=pigment;c.fillText('BOOST',0,43);c.font='600 13px sans-serif';c.fillText('bar',0,63);
  })}
  const bDay=pressureFace(false), bNight=pressureFace(true),bFace=new T.MeshBasicMaterial({map:bDay,toneMapped:false});
  faces.push({m:bFace,day:bDay,night:bNight});mesh(pod,new T.CircleGeometry(.026,40),bFace,0,0,.0075);
  // A live pivot must not be folded into the static material batches.
  const boostNeedle=mount(rig,.334,-.158,-.726,-.12);boostNeedle.rotation.y=-.34;
  const pressurePivot=mount(boostNeedle,0,0,.0088);pressurePivot.name="Pillar manifold pressure needle";
  const pointer=new T.Shape();pointer.moveTo(-.0013,-.003);pointer.lineTo(-.00035,.0208);pointer.lineTo(.00035,.0212);pointer.lineTo(.0012,-.003);pointer.closePath();
  mesh(pressurePivot,new T.ShapeGeometry(pointer),ember);mesh(pressurePivot,new T.CircleGeometry(.00235,20),rubber,0,0,.0006);
  // One gently bowed polycarbonate cover, subtle Fresnel reflection responding to sky and fixtures.
  const lensGeom=new T.PlaneGeometry(.431,.162,18,9),lp=lensGeom.getAttribute("position");
  for(let i=0;i<lp.count;i++){const x=lp.getX(i),v=lp.getY(i),u=x/.2155;lp.setXYZ(i,x*(1-.035*Math.abs(v/.081)**4),v*(1-.31*Math.abs(u)**3),.094+.010*(1-u*u)-.023*v)}
  lensGeom.computeVertexNormals();
  const lens=new T.MeshPhysicalMaterial({color:0x9eabb0,metalness:0,roughness:.105,transparent:true,opacity:.042,depthWrite:false,clearcoat:.9,clearcoatRoughness:.11,side:T.FrontSide});
  mesh(panel,lensGeom,lens);
  const telltales = mount(rig, 0, -0.343, -0.699, -0.417);
  const lamps = [0x419eff, 0x74efa2].map((color, i) =>
    mesh(
      telltales,
      new T.CircleGeometry(0.0038, 14),
      new T.MeshBasicMaterial({ color }),
      i ? 0.081 : -0.078,
      0.045,
      0.082,
    ),
  );

  const arrows = [-1, 1].map((side) => {
    const sign = new T.Shape();
    sign.moveTo(-0.009, -0.0025);
    sign.lineTo(0, -0.0025);
    sign.lineTo(0, -0.006);
    sign.lineTo(0.009, 0);
    sign.lineTo(0, 0.006);
    sign.lineTo(0, 0.0025);
    sign.lineTo(-0.009, 0.0025);
    const a = mesh(
      telltales,
      new T.ShapeGeometry(sign),
      new T.MeshBasicMaterial({ color: 0x65ff91 }),
      side * 0.094,
      0.065,
      0.084,
    );
    if (side < 0) a.rotation.z = Math.PI;
    return a;
  });
  const gears = screen(
    panel,
    paint(64, 64, () => {}),
    0.070,
    -0.053,
    0.083,
    0.022,
    0.022,
  );
  let last = -99;
  // Center console runtime overlays (shell, vents, bezels & buttons come from sculpted Cockpit.glb)
  const console = mount(base, -0.418, -0.405, -0.61, -0.341);
  console.rotation.y = 0.175;
  box(console, ember, 0.085, -0.016, 0.063, 0.012, 0.006, 0.003);
  const lcd = screen(
    console,
    paint(512, 128, () => {}),
    0,
    -0.016,
    0.063,
    0.136,
    0.032,
  );
  function knob(x: number, y: number, r: number) {
    ring(console, trim, x, y, 0.064, r, 0.003);
    mesh(
      console,
      new T.CylinderGeometry(r, r, 0.028, 32),
      hide,
      x,
      y,
      0.074,
    ).rotation.x = Math.PI / 2;
    box(console, ember, x, y + r * 0.72, 0.089, 0.002, 0.007, 0.002, 0);
  }
  knob(-0.089, -0.016, 0.016);
  for (let j = -3; j <= 3; j++) {
    box(console, ember, j * 0.029, -0.054, 0.065, 0.009, 0.001, 0.001, 0);
  }
  for (let j = -1; j <= 1; j++) knob(j * 0.076, -0.11, 0.027);
  // Screen-printed indices are on the 1-DIN face, not floating billboard labels.
  // Print only in unoccupied bays: no plate is laid over the live stereo display.
  const hvacInk=paint(768,250,c=>{c.clearRect(0,0,768,250);c.strokeStyle="#c5c4ad";c.fillStyle="#bdbdb1";c.lineCap="round";c.textAlign="center";
    for(const [i,txt] of ["TEMP","FAN","MODE"].entries()){let x=135+i*249;c.save();c.translate(x,138);for(let j=0;j<9;j++){const a=(-.78+j*.195)*Math.PI;c.strokeStyle=i===0?(j<4?"#7194a7":j>4?"#af705a":"#c1bfb1"):"#b6b6a6";c.lineWidth=j%2?2:3;c.beginPath();c.moveTo(85*Math.sin(a),-85*Math.cos(a));c.lineTo(92*Math.sin(a),-92*Math.cos(a));c.stroke()}c.restore();c.font="500 19px Arial";c.fillText(txt,x,246)}
  });
  const printMat=new T.MeshStandardMaterial({map:hvacInk,transparent:true,alphaTest:.22,roughness:.85,metalness:0,side:T.FrontSide,emissive:0x35261c,emissiveMap:hvacInk,emissiveIntensity:.28});mesh(console,new T.PlaneGeometry(.236,.079),printMat,0,-.110,.061);
  const presets=paint(480,40,c=>{c.clearRect(0,0,480,40);c.fillStyle="#b4b4a9";c.textAlign="center";c.font="25px Arial";["1","2","3","4","5","6","AM"].forEach((n,i)=>c.fillText(n,35+i*68,31))});
  mesh(console,new T.PlaneGeometry(.204,.0095),new T.MeshStandardMaterial({map:presets,roughness:.9,transparent:true,alphaTest:.2}),0,-.054,.068);
  let wasSource = "";
  let wasClock = "";
  let wasRadio: boolean | undefined;
  // Batch only runtime procedural mirror/knob/vent meshes (NOT the imported GLB!).
  function batch(group: T.Group) {
    group.updateWorldMatrix(true, true);
    const inv = group.matrixWorld.clone().invert(),
      parts = new Map<T.Material, T.BufferGeometry[]>();
    const toRemove: T.Object3D[] = [];
    group.traverse((a) => {
      if (!(a instanceof T.Mesh)) return;
      // Leave imported Cockpit.glb subtree untouched (preserves Wheel pivot & PBR materials).
      let cur: T.Object3D | null = a;
      while (cur) {
        if (cur === model) return;
        cur = cur.parent;
      }
      let geo = a.geometry.index ? a.geometry.toNonIndexed() : a.geometry;
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, a.matrixWorld));
      if (!parts.has(a.material)) parts.set(a.material, []);
      parts.get(a.material)!.push(geo);
      toRemove.push(a);
    });
    for (const o of toRemove) o.removeFromParent();
    parts.forEach((g, m) => mesh(group, mergeGeometries(g), m));
  }
  batch(base);
  return (
    kmh: number,
    rpm: number,
    gear: number,
    steer: number,
    night: boolean,
    radio: boolean,
    clock: string,
    source: string,
    title: string,
    fuel: number,
    temp: number,
    brightness: number,
    high: boolean,
    fog: boolean,
    signal: number,
    mirrorsOn = true,
    pressureBar=0,
  ) => {
    if (mirrorsOn && (++frame === 1 || frame % 2 === 0)) {
      // One off-screen pass per refresh; both lenses initialized on entry.
      const first=frame===1, saved=renderer.getRenderTarget(), old=base.visible,auto=renderer.shadowMap.autoUpdate;
      base.visible=false;renderer.shadowMap.autoUpdate=false; // same world/light map as the main view; never rerender depth per mirror
      try {
        for(let j=0;j<paths.length;j++){
          if(!first && j!==((frame>>1)&1))continue;
          const {cam,target,normal}=paths[j];
          ray.copy(cam.position).sub(eye.position).normalize().reflect(normal);
          cam.quaternion.setFromRotationMatrix(viewRotation.lookAt(origin,ray,upwards));
          renderer.setRenderTarget(target); visibleInstances(scene,cam,false,()=>renderer.render(scene,cam));
        }
      }finally{renderer.setRenderTarget(saved);base.visible=old;renderer.shadowMap.autoUpdate=auto;}
    }
    pressurePivot.rotation.z=(125-250*T.MathUtils.clamp((pressureBar+.5)/1.5,0,1))*Math.PI/180;
    fuelGauge(fuel);
    temperature(temp);
    arrows[0].visible = signal === -1 || signal === 2;
    arrows[1].visible = signal > 0;
    lamps[0].visible = high;
    lamps[1].visible = fog;
    for(const f of faces){f.m.map=night?f.night:f.day;f.m.color.setScalar(night?brightness:Math.max(.76,brightness));}
    gears.color.setScalar(brightness);
    lcd.color.setScalar(brightness);
    speed(kmh);
    tach(rpm / 1000);
    wheelNode.quaternion
      .copy(wheelBaseQ)
      .multiply(wheelTurnQ.setFromAxisAngle(wheelAxis, -steer * 2.42));
    if (last !== gear) {
      last = gear;
      const tex = gears.map as T.CanvasTexture;
      const c = (tex.image as HTMLCanvasElement).getContext("2d")!;
      c.fillStyle = "#140e0b";
      c.fillRect(0, 0, 64, 64);
      c.fillStyle = "#ff702b";
      c.font = "bold 52px monospace";
      c.textAlign = "center";
      c.fillText(gear < 0 ? "N" : gear === 0 ? "R" : String(gear), 32, 51);
      tex.needsUpdate = true;
    }
    if (
      radio !== wasRadio ||
      clock !== wasClock ||
      source + title !== wasSource
    ) {
      wasSource = source + title;
      wasClock = clock;
      wasRadio = radio;
      const tex = lcd.map as T.CanvasTexture;
      const c = (tex.image as HTMLCanvasElement).getContext("2d")!;
      c.fillStyle = "#231109";
      c.fillRect(0, 0, 512, 128);
      c.fillStyle = "#ffb34a";
      c.font = "bold 63px monospace";
      c.fillText(clock, 300, 86);
      c.font = "bold 44px monospace";
      c.fillText(radio ? source : "STANDBY", 19, 63);
      c.font = "24px monospace";
      c.fillText(
        radio ? title.slice(0, 17) : "STEREO   EQ  01",
        17,
        100,
        262,
      );
      tex.needsUpdate = true;
    }
    for (const m of [hide, trim, vinyl, rubber]) m.emissiveIntensity = 0;
  };
}
