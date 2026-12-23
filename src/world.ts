import cedarDetail from './cedar.webp?inline';
import plasterDetail from './render.webp?inline';
import stoneDetail from './masonry.webp?inline';
import * as T from "three";
import { asset } from "./assets";
import { poleLightColor } from "./night-balance";
import drinksUrl from "../models/packed/Drinks.glb?url&inline";
import ramenUrl from "../models/packed/Ramen.glb?url&inline";
import houseUrl from "../models/packed/Village.glb?url&inline";
import konbiniUrl from "../models/packed/Konbini.glb?url&inline";
import woodlandUrl from "../models/packed/Woodland.glb?url&inline";
import barkUrl from "./bark/diff.webp?inline";
import barkNormal from "./bark/nor_gl.webp?inline";

import shrub3dUrl from "../models/packed/Shrub3D.glb?url&inline";
type Context = CanvasRenderingContext2D;
function rng(n: number) {
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) | 0;
    return (n >>> 0) / 4294967296;
  };
}
function paint(width: number, height: number, draw: (c: Context) => void) {
  const a = document.createElement("canvas");
  a.width = width;
  a.height = height;
  draw(a.getContext("2d")!);
  const tex = new T.CanvasTexture(a);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
// Paint botanical branchlets in local twig coordinates, from the petiole out.
function sprayTex(species:number) {
  const random=rng(991+species*337);
  const tex=paint(512,512,c=>{
    function branch(x:number,y:number,angle:number,length:number,width:number){
      c.save();c.translate(x,y);c.rotate(angle);
      c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(-length*.065,-length*.45,0,-length);
      c.strokeStyle=width>3?"#433727":"#544a30";
      c.lineWidth=width;c.stroke();
      if(width>2){
        const count=species===3?11:15;
        for(let i=0;i<count;i++){
          const t=.07+.88*(i+random()*.42)/count;
          const side=i%2===0?1:-1;
          const tilt=side*(.56+.7*(1-t)+random()*.25);
          branch(-length*.13*t*(1-t),-length*t,tilt,
            length*(.22+.24*(1-t))*(.78+.32*random()),width*.48);
        }
      }else{
        const conifer=species<3;
        const count=conifer?28:11;
        for(let j=0;j<count;j++){
          const t=random(),side=j%2?1:-1;
          c.save();
          c.translate(-length*.13*t*(1-t),-length*t);
          c.rotate((.23+random()*1.08)*side);
          const hue=[104,89,97,79,85,82][species]+random()*15;
          const light=(species===5?27:17)+random()*17+t*5;
          c.fillStyle='hsl('+hue+','+(14+random()*15)+'%,'+light+'%)';
          const l=(conifer?(species===2?43:26):28)*(.56+random()*.68);
          const w=(conifer?(species===1?4:2.4):10)*(.65+random()*.56);
          c.beginPath();
          c.moveTo(0,0);
          if(species===3){
            for(let leaf=-2;leaf<=2;leaf++){
              const a=leaf*.54;
              c.lineTo(Math.sin(a)*l,-Math.cos(a)*l);
              c.lineTo(Math.sin(a+.27)*l*.36,-Math.cos(a+.27)*l*.36);
            }
          }else{
            c.bezierCurveTo(-w,-l*.3,-w*.7,-l*.8,0,-l);
            c.bezierCurveTo(w*.92,-l*.64,w,-l*.36,0,0);
          }
          c.closePath();c.fill();c.restore();
        }
      }
      c.restore();
    }
    if(species===5){
      for(let i=0;i<6;i++)branch(256,512,(i-2.5)*.31,235+random()*160,4);
    }else branch(256,512,0,436,6);
  });
  tex.flipY=false;
  return tex;
}
export async function world(
  scene: T.Scene,
  point: (s: number, x: number) => T.Vector3,
) {
  const [drinksBase, ramen, houseBase, konbini, woodland, shrubGlb] =
    await Promise.all([
      asset(drinksUrl),
      asset(ramenUrl),
      asset(houseUrl),
      asset(konbiniUrl),
      asset(woodlandUrl),
      asset(shrub3dUrl),
    ]);
  const extractGeo = (root: T.Object3D, name: string) => {
    root.updateMatrixWorld(true);
    let found: T.BufferGeometry | null = null;
    root.traverse((o) => {
      if (!found && o instanceof T.Mesh && o.name === name) {
        const g = o.geometry.clone();
        // Dequantize normalized Int16/Int8 attributes before applyMatrix4 so values > 1.0 never wrap around.
        for (const attr of ["position", "normal"] as const) {
          const a = g.getAttribute(attr);
          if (!a || a.array instanceof Float32Array) continue;
          const out = new Float32Array(a.count * 3);
          for (let i = 0; i < a.count; i++) {
            out[i * 3] = a.getX(i);
            out[i * 3 + 1] = a.getY(i);
            out[i * 3 + 2] = a.getZ(i);
          }
          g.setAttribute(attr, new T.Float32BufferAttribute(out, 3));
        }
        g.applyMatrix4(o.matrixWorld);
        g.computeBoundingBox();
        found = g;
      }
    });
    if (!found) throw new Error(`Missing mesh ${name}`);
    return found as T.BufferGeometry;
  };
  const emissive: { mat: T.MeshStandardMaterial; day: number; night: number }[] =
    [];
  const seen = new Set<T.Material>();
  const registerEmissive = (root: T.Object3D, day: number, night: number) => {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (
          !(m instanceof T.MeshStandardMaterial) ||
          seen.has(m) ||
          (m.emissive.r === 0 && m.emissive.g === 0 && m.emissive.b === 0)
        )
          continue;
        seen.add(m);
        emissive.push({ mat: m, day, night });
      }
    });
  };
  registerEmissive(drinksBase, 0.08, 1.05);
  registerEmissive(ramen, 0.1, 1.15);
  registerEmissive(houseBase, 0.02, 1.05);
  registerEmissive(konbini, 0.1, 0.85);
  // Tone down flat white interior box so the detailed storefront texture leads.
  konbini.traverse((o) => {
    if (
      o instanceof T.Mesh &&
      o.material instanceof T.MeshStandardMaterial &&
      o.material.name === "Konbini Interior"
    ) {
      o.material.emissiveIntensity = 0.04;
      o.material.color.setHex(0x283038);
    }
  });
  // Runtime lettering plane matching models/ramen.py comment (0, 3.22, 2.252), 4.80 x 0.74.
  const ramenSignTex = paint(1024, 160, (c) => {
    c.fillStyle = "#fff1cf";
    c.fillRect(0, 0, 1024, 160);
    c.strokeStyle = "#3a2518";
    c.lineWidth = 10;
    c.strokeRect(5, 5, 1014, 150);
    c.fillStyle = "#b8231c";
    c.fillRect(884, 24, 110, 112);
    c.fillStyle = "#fff4df";
    c.font = '700 44px "Zen Kaku Gothic New", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("営", 939, 55);
    c.fillText("業", 939, 106);
    c.fillStyle = "#1d1815";
    c.font = '700 52px "Zen Kaku Gothic New", sans-serif';
    c.textAlign = "left";
    c.fillText("手打ち中華そば", 44, 62);
    c.fillStyle = "#b8231c";
    c.font = '700 42px "Zen Kaku Gothic New", sans-serif';
    c.fillText("らーめん食堂", 46, 119);
  });
  const ramenSignMat = new T.MeshStandardMaterial({
    map: ramenSignTex,
    emissive: new T.Color(0xfff0cc),
    emissiveMap: ramenSignTex,
    emissiveIntensity: 0.08,
    roughness: 0.45,
  });
  const ramenSign = new T.Mesh(
    new T.PlaneGeometry(4.8, 0.74),
    ramenSignMat,
  );
  ramenSign.position.set(0, 3.22, 2.252);
  ramen.add(ramenSign);
  emissive.push({ mat: ramenSignMat, day: 0.08, night: 0.85 });
  // Runtime lettering plane matching models/konbini.py (0, 3.06, 2.575), 8.2 x 0.72.
  const konbiniSignTex = paint(1024, 96, (c) => {
    c.fillStyle = "#fffdf7";
    c.fillRect(0, 0, 1024, 96);
    c.fillStyle = "#1c8658";
    c.fillRect(0, 0, 1024, 12);
    c.fillStyle = "#e07022";
    c.fillRect(0, 84, 1024, 12);
    c.fillStyle = "#166844";
    c.font = '700 48px "Zen Kaku Gothic New", sans-serif';
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillText("榛名マート", 38, 49);
    c.fillStyle = "#d85f14";
    c.font = '700 36px "Zen Kaku Gothic New", sans-serif';
    c.textAlign = "right";
    c.fillText("24時間営業", 986, 49);
  });
  const konbiniSignMat = new T.MeshStandardMaterial({
    map: konbiniSignTex,
    emissive: new T.Color(0xfffaf0),
    emissiveMap: konbiniSignTex,
    emissiveIntensity: 0.14,
    roughness: 0.4,
  });
  const konbiniSign = new T.Mesh(
    new T.PlaneGeometry(8.2, 0.72),
    konbiniSignMat,
  );
  konbiniSign.position.set(0, 3.06, 2.608);
  konbini.add(konbiniSign);
  emissive.push({ mat: konbiniSignMat, day: 0.12, night: 0.9 });
  // Detailed 2004 Japanese konbini storefront interior (coolers, shelves, magazines, counter).
  const konbiniInnerTex = paint(1024, 256, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, "#eef5ea");
    bg.addColorStop(0.22, "#c8d0c4");
    bg.addColorStop(0.65, "#8f8d82");
    bg.addColorStop(1, "#4e504c");
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, 256);
    // Overhead fluorescent strips.
    c.fillStyle = "#f9fff6";
    for (let x = 40; x < 980; x += 210) c.fillRect(x, 12, 145, 11);
    // Multi-tier illuminated beverage coolers along back wall.
    for (let bay = 0; bay < 5; bay++) {
      const bx = 34 + bay * 124;
      c.fillStyle = "#34424c";
      c.fillRect(bx, 48, 112, 148);
      const glow = c.createLinearGradient(0, 52, 0, 190);
      glow.addColorStop(0, "#d9f3ff");
      glow.addColorStop(1, "#9cc9da");
      c.fillStyle = glow;
      c.fillRect(bx + 5, 54, 102, 136);
      const palette = ["#d83d32", "#2680b8", "#35a468", "#f0b636", "#f2ece0", "#684436"];
      for (let row = 0; row < 4; row++) {
        const ry = 66 + row * 31;
        c.fillStyle = "#48545c";
        c.fillRect(bx + 5, ry + 20, 102, 3);
        for (let col = 0; col < 9; col++) {
          c.fillStyle = palette[(bay * 3 + row * 5 + col) % palette.length];
          c.fillRect(bx + 9 + col * 11, ry + 3, 7, 17);
        }
      }
    }
    // Warm checkout register & oden counter on right bay.
    c.fillStyle = "#e8d2b0";
    c.fillRect(676, 132, 312, 124);
    c.fillStyle = "#3d332c";
    c.fillRect(676, 132, 312, 10);
    c.fillStyle = "#d9c298";
    c.fillRect(720, 96, 86, 36); // warm food warmer case
    c.fillStyle = "#ffdf9e";
    c.fillRect(728, 103, 70, 22);
    c.fillStyle = "#2b3036";
    c.fillRect(838, 102, 46, 30); // POS register
    // Low magazine rack against left storefront glass.
    c.fillStyle = "#d4d0c4";
    c.fillRect(24, 178, 368, 78);
    const covers = ["#d6412d", "#2c68b2", "#f0c848", "#2d8f58", "#e8842c", "#c8467a", "#f2efe4"];
    for (let m = 0; m < 13; m++) {
      c.fillStyle = covers[m % covers.length];
      c.fillRect(34 + m * 27, 186, 21, 32);
      c.fillStyle = covers[(m + 3) % covers.length];
      c.fillRect(34 + m * 27, 224, 21, 26);
    }
    // Mid-aisle snack gondola silhouette.
    c.fillStyle = "#ece7db";
    c.fillRect(420, 146, 220, 110);
    for (let s = 0; s < 3; s++) {
      for (let p = 0; p < 12; p++) {
        c.fillStyle = covers[(s * 4 + p) % covers.length];
        c.fillRect(428 + p * 17, 156 + s * 28, 13, 20);
      }
    }
    // Subtle vertical glass sheen / reflection.
    const sheen = c.createLinearGradient(0, 0, 1024, 256);
    sheen.addColorStop(0, "rgba(255,255,255,0.08)");
    sheen.addColorStop(0.35, "rgba(180,210,235,0.03)");
    sheen.addColorStop(0.7, "rgba(255,244,216,0.10)");
    sheen.addColorStop(1, "rgba(180,210,235,0.05)");
    c.fillStyle = sheen;
    c.fillRect(0, 0, 1024, 256);
  });
  const konbiniInnerMat = new T.MeshStandardMaterial({
    color: new T.Color(0x5a6066),
    map: konbiniInnerTex,
    emissive: new T.Color(0xfff4df),
    emissiveMap: konbiniInnerTex,
    emissiveIntensity: 0.48,
    roughness: 0.65,
    metalness: 0.05,
  });
  const konbiniInner = new T.Mesh(
    new T.PlaneGeometry(8.62, 2.24),
    konbiniInnerMat,
  );
  konbiniInner.position.set(0, 1.32, 2.305);
  konbini.add(konbiniInner);
  emissive.push({ mat: konbiniInnerMat, day: 0.16, night: 0.56 });
  ramen.visible = false;
  konbini.visible = false;
  scene.add(ramen, konbini);
  const detailLoader=new T.TextureLoader();
  const [cedar,render,foundationDetail]=await Promise.all([cedarDetail,plasterDetail,stoneDetail].map(async url=>{
    const map=await detailLoader.loadAsync(url);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=4;
    return map;
  }));
  houseBase.traverse(o=>{
    if(!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial))return;
    const m=o.material;
    if(m.name==="Pane"){
      m.transparent=true;
      m.opacity=.22;
      m.depthWrite=false;
      m.side=T.FrontSide;
      return;
    }
    const map=/Beam|Cedar/.test(m.name)?cedar:/Stone|tile|Kawara/.test(m.name)?foundationDetail:
      /Plaster|earth|siding/.test(m.name)?render:null;
    if(!map)return;
    m.map=m.bumpMap=m.roughnessMap=map;
    m.bumpScale=map===cedar?.003:.005;
  });
  const housePool = Array.from({ length: 4 }, (_,index) => {
    const source=houseBase.getObjectByName("Residence"+index);
    if(!source)throw new Error("Missing Gunma residence "+index);
    const g=source.clone(true);
    g.traverse(o=>{
      if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=!o.material.transparent;
    });
    g.visible = false;
    scene.add(g);
    return g;
  });
  const drinksPool = Array.from({ length: 4 }, () => {
    const g = drinksBase.clone(true);
    g.visible = false;
    scene.add(g);
    return g;
  });
  const tile = new T.PlaneGeometry(),
    cube = new T.BoxGeometry();
  const obj = new T.Object3D(),
    color = new T.Color();
  const batches: T.InstancedMesh[] = [];
  const batch = (
    geo: T.BufferGeometry,
    material: T.Material,
    max = 1200,
    castShadow = false,
  ) => {
    const mesh = new T.InstancedMesh(geo, material, max);
    mesh.frustumCulled = false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow=castShadow;
    batches.push(mesh);
    scene.add(mesh);
    return (
      p: T.Vector3,
      w: number,
      h: number,
      d: number,
      yaw: number,
      shade = 0xffffff,
      roll = 0,
      pitch = 0,
    ) => {
      if (mesh.count >= max) return;
      obj.position.copy(p);
      obj.scale.set(w, h, d);
      obj.rotation.set(pitch, yaw, roll, "YXZ");
      obj.updateMatrix();
      mesh.setMatrixAt(mesh.count, obj.matrix);
      mesh.setColorAt(mesh.count++, color.setHex(shade));
    };
  };
  const solid = batch(cube, new T.MeshLambertMaterial(), 4800);
  const lit = batch(cube, new T.MeshBasicMaterial(), 1400);
  const loader=new T.TextureLoader();
  const [bark,normal]=await Promise.all([barkUrl,barkNormal].map(x=>loader.loadAsync(x)));
  for(const t of [bark,normal]){
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.flipY=false;t.anisotropy=4;
  }
  bark.colorSpace=T.SRGBColorSpace;
  const barkMat=new T.MeshStandardMaterial({
    map:bark,normalMap:normal,normalScale:new T.Vector2(.62,.62),
    color:0xd6cbc1,vertexColors:true,roughness:.94,
  });
  const distantBark=new T.MeshLambertMaterial({map:bark,vertexColors:true,color:0xd6cbc1});
  const wind={value:0};
  function canopy(kind:number){
    const m=new T.MeshLambertMaterial({map:sprayTex(kind),alphaTest:.32,
      side:T.DoubleSide,vertexColors:true});
    m.onBeforeCompile=shader=>{
      shader.uniforms.breeze=wind;
      shader.vertexShader="uniform float breeze;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        float phase=dot(instanceMatrix[3].xz,vec2(.24,.15))+position.y*4.;
        float wave=sin(phase+breeze)*.004+sin(phase*2.2+breeze*1.81)*.002;
        transformed.x+=wave*(1.-uv.y)*position.y;
        transformed.z+=wave*.44*(1.-uv.y);
      `);
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        outgoingLight+=diffuseColor.rgb*.065*reflectedLight.directDiffuse.g;
        #include <opaque_fragment>
      `);
    };
    return m;
  }
  const crowns=[0,1,2,3,4].map(canopy);
  // Separate rear, near and distant clusters so every mirror can cull independently.
  let sector=0;
  function woodlandBatch(geo:T.BufferGeometry,material:T.Material,max:number,cast=false){
    const buckets=Array.from({length:3},()=>{
      const put=batch(geo,material,max,cast);
      batches[batches.length-1].frustumCulled=true;
      return put;
    });
    return (...args:Parameters<typeof buckets[number]>)=>buckets[sector](...args);
  }
  const variants=Array.from({length:10},(_,index)=>{
    const far=index>=5,id=index%5;
    const tag=id+(far?"Far":"Near");
    return {
      wood:woodlandBatch(extractGeo(woodland,"Wood"+tag),far?distantBark:barkMat,650,!far),
      crown:woodlandBatch(extractGeo(woodland,"Crown"+tag),crowns[id],650,!far)
    };
  });
  const placeTree=(kind:0|1,p:T.Vector3,w:number,h:number,yaw:number,
    shade=0xffffff,depth=1,lean=0,near=false)=>{
    const distribution=Math.sin(p.x*.13+p.z*.26)+Math.cos(p.z*.44)+Math.sin(yaw*7);
    const species=kind===0?(distribution>.98?2:distribution<-.44?1:0):distribution>0?3:4;
    const variant=variants[species+(near?0:5)];
    const width=w*(species===2?1.14:species===1?.88:1);
    variant.wood(p,width,h,width*depth,yaw,0xffffff,lean);
    variant.crown(p,width,h,width*depth,yaw,shade,lean);
  };
  const understory = (name:string,count:number)=>woodlandBatch(extractGeo(woodland,name),
    new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),count);
  const fern=understory("Fern",240),tuft=understory("Tuft",360),bamboo=understory("Bamboo",48);
  const grass = batch(
    tile,
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      alphaTest: 0.42,
      // The grass card is a scattering of separate tufts, not a continuous hedge.
      map: paint(512, 128, (c) => {
        const r = rng(6041);
        for (const center of [43, 117, 238, 302, 428, 480]) {
          const width = 8 + 22 * r();
          const scale = 0.62 + 0.38 * r();
          for (let i = 0; i < 42; i++) {
            const x = center + (r() - 0.5) * width * 2;
            const spread = (x - center) * 1.44 + (r() - 0.5) * 27;
            const high = (13 + Math.pow(r(), 1.5) * 112) * scale;
            const blade = 0.65 + r() * 2.15;
            const dry = r() < 0.13;
            const g = c.createLinearGradient(x, 128, x + spread, 128 - high);
            g.addColorStop(0, dry ? "#343225" : "#28321e");
            g.addColorStop(0.58, dry ? "#776143" : "#4d5d33");
            g.addColorStop(1, dry ? "#a29363" : "#728153");
            c.fillStyle = g;
            c.beginPath();
            c.moveTo(x - blade, 128);
            c.quadraticCurveTo(x + spread * 0.3, 128 - high * 0.56, x + spread, 128 - high);
            c.quadraticCurveTo(x + spread * 0.45 + blade, 128 - high * 0.53, x + blade, 128);
            c.closePath();
            c.fill();
            if (dry && high > 63) {
              c.fillStyle = "#aa9668";
              c.beginPath();
              c.ellipse(x + spread, 130 - high, 1.05, 5 + r() * 3, spread * 0.014, 0, Math.PI * 2);
              c.fill();
            }
          }
        }
      }),
    }),
  );
  const panel = (map: T.Texture) =>
    batch(tile, new T.MeshBasicMaterial({ map, alphaTest: 0.45 }), 64);
  const sign = panel(
    paint(1024, 448, (c) => {
      c.fillStyle = "#124799";
      c.fillRect(0, 0, 1024, 448);
      c.strokeStyle = c.fillStyle = "white";
      c.lineWidth = 7;
      c.strokeRect(10, 10, 1004, 428);
      c.textAlign = "center";
      c.font = 'bold 82px "Zen Kaku Gothic New",sans-serif';
      c.fillText("榛名湖", 505, 104);
      c.fillText("高 崎", 196, 275);
      c.fillText("渋 川", 828, 275);
      c.font = "bold 41px Arial";
      c.fillText("Lake Haruna", 505, 157);
      c.fillText("Takasaki", 196, 339);
      c.fillText("Shibukawa", 828, 339);
      c.lineWidth = 18;
      c.beginPath();
      c.moveTo(505, 412);
      c.lineTo(505, 192);
      c.moveTo(470, 229);
      c.lineTo(505, 192);
      c.lineTo(540, 229);
      c.moveTo(343, 292);
      c.lineTo(666, 292);
      c.moveTo(380, 255);
      c.lineTo(343, 292);
      c.lineTo(380, 329);
      c.moveTo(629, 255);
      c.lineTo(666, 292);
      c.lineTo(629, 329);
      c.stroke();
    }),
  );
  const limit = panel(
    paint(256, 256, (c) => {
      c.fillStyle = "#dc301e";
      c.beginPath();
      c.arc(128, 128, 126, 0, 7);
      c.fill();
      c.fillStyle = "white";
      c.beginPath();
      c.arc(128, 128, 104, 0, 7);
      c.fill();
      c.fillStyle = "#104591";
      c.textAlign = "center";
      c.font = "bold 137px Arial";
      c.fillText("40", 128, 175);
    }),
  );
  const curve = panel(
    paint(128, 160, (c) => {
      c.fillStyle = "#ffb211";
      c.fillRect(0, 0, 128, 160);
      c.fillStyle = "#1b1812";
      c.beginPath();
      c.moveTo(0, 12);
      c.lineTo(55, 12);
      c.lineTo(126, 80);
      c.lineTo(55, 148);
      c.lineTo(0, 148);
      c.lineTo(69, 80);
      c.fill();
    }),
  );
  const mirror = panel(
    paint(256, 256, (c) => {
      c.fillStyle = "#f56612";
      c.beginPath();
      c.arc(128, 128, 127, 0, 7);
      c.fill();
      const g = c.createRadialGradient(113, 115, 10, 129, 126, 123);
      g.addColorStop(0, "#bfc6cf");
      g.addColorStop(0.48, "#5b6b78");
      g.addColorStop(0.86, "#333735");
      g.addColorStop(1, "#070609");
      c.fillStyle = g;
      c.beginPath();
      c.arc(128, 128, 111, 0, 7);
      c.fill();
      c.fillStyle = "#ffffff80";
      c.beginPath();
      c.ellipse(81, 70, 38, 9, -0.63, 0, 7);
      c.fill();
    }),
  );
  const glow = batch(
    tile,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      map: paint(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "#ffffff86");
        g.addColorStop(0.16, "#ffffff3b");
        g.addColorStop(0.52, "#ffffff12");
        g.addColorStop(1, "#ffffff00");
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
    }),
    64,
  );

  // Diamond masonry, drainage ports, water stains and algae in shaded joints.
  const masonry = paint(1024, 512, (c) => {
    const random = rng(743);
    const img = c.createImageData(1024, 512);
    for (let x = 0; x < 1024; x++) {
      const streak = Math.max(
        0,
        Math.sin(x * 0.079) + 0.4 * Math.cos(x * 0.147) + random() * 0.37,
      );
      for (let y = 0; y < 512; y++) {
        const a = (x + y) % 128,
          b = (x - y + 512) % 128;
        const edge = Math.min(a, b, 128 - a, 128 - b);
        const bevel =
          edge < 4 ? -55 : edge < 10 ? (a < 10 || b > 118 ? 30 : -32) : 0;
        const block = Math.sin(
          Math.floor((x + y) / 128) * 16 + Math.floor((x - y) / 128) * 13,
        );
        const growth = Math.max(
          0,
          0.7 -
            Math.min(y, 512 - y) / 136 +
            random() * 0.26 +
            0.18 * Math.sin(x * 0.067 + y * 0.02),
        );
        const value =
          123 +
          bevel +
          random() * 49 -
          24 +
          block * 10 -
          growth * 51 -
          streak * 19 -
          22 * Math.pow(y / 512, 3);
        img.data.set(
          [
            value - 6 * growth,
            value + 9 * growth,
            value - 23 * growth - 5,
            255,
          ],
          (y * 1024 + x) * 4,
        );
      }
    }
    c.putImageData(img, 0, 0);
    for (let x = 64; x < 1024; x += 256) {
      const y = x % 512 === 64 ? 192 : 320;
      const run = c.createLinearGradient(x, y, x, 512);
      run.addColorStop(0, "#2c341da6");
      run.addColorStop(1, "#25301920");
      c.fillStyle = run;
      c.fillRect(x - 9, y, 18, 512 - y);
      c.fillStyle = "#aba89f";
      c.beginPath();
      c.arc(x, y, 9, 0, 7);
      c.fill();
      c.fillStyle = "#212220";
      c.beginPath();
      c.arc(x, y - 1, 7, 0, 7);
      c.fill();
    }
  });
  masonry.wrapS = T.RepeatWrapping;
  // Pool vertices for a continuous embankment swept along the route.
  const wallGeometry = new T.BufferGeometry();
  const wallPoints = new T.BufferAttribute(new Float32Array(8190 * 3), 3);
  const wallUV = new T.BufferAttribute(new Float32Array(8190 * 2), 2);
  const wallColors = new T.BufferAttribute(new Float32Array(8190 * 3), 3);
  wallGeometry.setAttribute("position", wallPoints);
  wallGeometry.setAttribute("uv", wallUV);
  wallGeometry.setAttribute("color", wallColors);
  const wall = new T.Mesh(
    wallGeometry,
    new T.MeshLambertMaterial({ map: masonry, vertexColors: true, side: T.DoubleSide }),
  );
  wall.frustumCulled = false;
  wall.receiveShadow = true;
  scene.add(wall);
  const shrub = batch(
    extractGeo(shrubGlb, "Foliage"),
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      alphaTest: 0.36,
      vertexColors: true,
      map: sprayTex(5),
    }),
    1900,
  );
  const forestGap = (s: number, side: number) =>
    Math.cos(s * 0.061 + side * 1.2) + 0.35 * Math.sin(s * 0.096) > 0.66;
  let last = -Infinity,
    dark = false;
  return (s: number, night: boolean,reset=false) => {
    wind.value=performance.now()*.00094;
    const start = Math.floor(s / 32);
    if (!reset && start === last && dark === night) return;
    dark = night;
    last = start;
    for (const m of batches) m.count = 0;
    for (const item of emissive)
      item.mat.emissiveIntensity = night ? item.night : item.day;
    let drinksUsed = 0;

    for (const g of drinksPool) g.visible = false;
    for (const g of housePool) g.visible = false;
    ramen.visible = false;
    konbini.visible = false;
    const placeDrinks = (p: T.Vector3, rotY: number) => {
      const g = drinksPool[drinksUsed++];
      if (!g) return;
      g.position.copy(p);
      g.rotation.set(0, rotY, 0);
      g.visible = true;
    };
    const placeHouse = (index:number,p: T.Vector3, rotY: number) => {
      const g = housePool[index];
      if (!g) return;
      g.position.copy(p);
      g.rotation.set(0, rotY, 0);
      g.visible = true;
    };
    const pos = (a: number, x: number, y: number) => {
      const v = point(a, x);
      v.y += y;
      return v;
    };
    let cursor = 0;
    const top = (s: number) =>
      3.7 + 0.64 * Math.sin(s * 0.062) + 0.47 * Math.sin(s * 0.094);
    const vertex = (s: number, x: number, h: number, v: number) => {
      const p = pos(s, x, h);
      wallPoints.setXYZ(cursor, p.x, p.y, p.z);
      wallUV.setXY(cursor, s / 8, v);
      // Macro weathering & base dampness/moss variation breaks up repeating concrete panels.
      const patch = 0.86 + 0.1 * Math.sin(s * 0.13) + 0.08 * Math.sin(s * 0.047 + 1.4);
      const damp = v < 0.28 ? 0.72 + (v / 0.28) * 0.28 : v > 0.9 ? 0.86 : 1;
      const shade = patch * damp;
      wallColors.setXYZ(cursor++, shade * 0.97, shade, shade * (v < 0.28 ? 0.92 : 0.97));
    };
    for (let i = start - 2; i <= start + 8; i++) {
      sector=i<start?0:i<=start+1?1:2;
      const k = ((i % 20) + 20) % 20,
        r = rng(i * 7919),
        a = i * 32;
      const tangent = point(a, 1).sub(point(a, 0)),
        yaw = Math.atan2(-tangent.z, tangent.x);
      if (k >= 14 && k <= 17) continue;
      const town = k >= 10 && k <= 12,
        valley = k >= 4 && k <= 7;

      const retaining = k <= 2 || (k >= 5 && k <= 8) || k === 13 || k >= 18;
      const q = rng(i * 7901 + 122);
      if (retaining) {
        for (let b = a; b < a + 32; b += 2) {
          const h = top(b),
            end = top(b + 2);
          const profile = [
            [5.42, -0.22, 0],
            [6.66, h, 1],
            [7.08, h, 0.96],
            [14.6, 3.18, 0.32],
          ];
          for (let j = 1; j < profile.length; j++) {
            const [x, y, t] = profile[j - 1],
              [u, v, z] = profile[j];
            const y2 = j === 1 ? y : end,
              v2 = j === 3 ? v : end;
            vertex(b, x, y, t);
            vertex(b + 2, x, y2, t);
            vertex(b, u, v, z);
            vertex(b, u, v, z);
            vertex(b + 2, x, y2, t);
            vertex(b + 2, u, v2, z);
          }
          const capA = pos(b, 6.6, h),
            capB = pos(b + 2, 6.6, end),
            d = capA.clone().sub(capB);
          solid(
            capA.lerp(capB, 0.5),
            0.52,
            0.18,
            d.length() + 0.07,
            Math.atan2(d.x, d.z),
            0x717365,
            0,
            -Math.asin(d.y / d.length()),
          );
          shrub(
            pos(b, 6.85 + q() * 0.65, h - 0.08),
            1.6 + q() * 0.9,
            1.2 + q() * 0.9,
            1.6 + q() * 0.9,
            yaw + 1.15 + q() * 1.7,
            q() > 0.5 ? 0xc2c895 : 0xffffff,
          );
          if (q() < 0.48)
            shrub(
              pos(b, 5.65, -0.05),
              1.1 + q() * 0.55,
              0.75 + q() * 0.55,
              1.1 + q() * 0.55,
              yaw + 1.5 + q() * 1.4,
              0xa6b992,
            );
        }
      }
      for (const side of [-1, 1]) {
        if (!town && !(side < 0 && valley)) {
          for (let j = 0; j < 23; j++) {
            const b = a + (j * 32) / 23,
              dist = side > 0 && retaining ? 8.2 + q() * 3.8 : 6.6 + q() * 2.4;
            const base = side > 0 && retaining ? top(b) : 0;
            const sc = 1.6 + q() * 1.1;
            shrub(
              pos(b, dist * side, base - 0.06),
              sc,
              1.2 + q() * 1.1,
              sc,
              yaw + q() * 3.14,
              q() > 0.41 ? 0xc0cba0 : 0x90a89e,
            );
          }
        }
        if (town && side > 0) {
          // Fill the upper embankment behind village houses so the hillside stays wooded.
          for (let j = 0; j < 18; j++) {
            const x = 13.5 + r() * 12,
              h = (j % 4 === 0 ? 6.5 : 12.2) * (1 + r() * 0.48),
              p = pos(a + r() * 32, x, -0.35 + Math.max(0, x - 8) * 0.6);
            if (i - start > 3 && j % 2) continue;
            const kind: 0 | 1 = h < 8.5 || r() < 0.35 ? 1 : 0,
              ang = yaw + r() * Math.PI * 2,
              width = h * (kind === 0 ? 0.56 + r() * 0.16 : 0.64 + r() * 0.20),
              shade = r() < 0.35 ? 0xc9d1be : 0xffffff;
            placeTree(kind, p, width, h, ang, shade);
          }
          const slope=rng(i*8437);
          for(let patch=0;patch<15;patch++){
            const offset=slope()*32,base=11.7+slope()*6;
            for(let j=0;j<6;j++){
              const x=base+slope()*3,b=a+offset+slope()*4;
              const sc=1.42+slope()*2.21;
              shrub(pos(b,x,(x-8.6)*.62-.19),sc,.86+sc*.62,sc,yaw+slope()*6.28,0xc6d2a6);
            }
          }
          for (let j = 0; j < 10; j++) {
            const x = 11.8 + q() * 4.8;
            const sc = 1.8 + q() * 1.2;
            shrub(
              pos(a + (j * 32) / 10, x, Math.max(0, x - 8) * 0.6 - 0.08),
              sc,
              1.3 + q() * 1.1,
              sc,
              yaw + q() * 3.14,
              q() > 0.45 ? 0xb9c690 : 0x89a396,
            );
          }
        }
        if (side < 0 && valley)
          for (let j = 0; j < 18; j++) {
            const d = 11.5 + q() * 7.5;
            const sc = 2.4 + q() * 1.4;
            shrub(
              pos(a + (j * 32) / 18, -d, -(d - 8) * 0.6 - 0.1),
              sc,
              1.6 + q() * 1.4,
              sc,
              yaw + q() * 3.14,
              0x99b68f,
            );
          }

        if (!town && !(side < 0 && valley)) {
          const brush=rng(i*5471+side*337);
          if(i>=start-1 && i<=start+2){
            for(let j=0;j<24;j++){
              const b=a+(j+brush())*32/24;
              const scale=.42+brush()*.71;
              const d=4.76+brush()*.55;
              const azimuth=brush()*Math.PI*2;
              if(Math.sin(b*.18+side*2)+brush()>.32)
                fern(pos(b,side*d,-.035),scale,scale,scale,azimuth,0x536034);
              tuft(pos(b,side*(4.68+brush()*.5),-.03),scale,scale,scale,azimuth,
                brush()<.32?0x88774e:0x697344);
            }
          }
          if((side<0 && (k===2||k===9))||(side>0 && k===3)){
            for(let j=0;j<8;j++){
              const b=a+4+brush()*17,scale=.8+brush()*.48;
              bamboo(pos(b,side*(6.3+brush()*1.95),-.03),scale,scale,scale,brush()*6.28,0x697745);
            }
          }
          // Distinct, contiguous patches of planted sugi and mixed deciduous woodland.
          // Each tier has its own spacing and silhouette; forestry gaps stay open.
          const forest = rng(i * 8317 + (side < 0 ? 193 : 801));
          for (let j = 0; j < 56; j++) {
            const layer = j < 12 ? 0 : j < 31 ? 1 : 2;
            const row = layer === 0 ? j : layer === 1 ? j - 12 : j - 31;
            const n = layer === 0 ? 12 : layer === 1 ? 19 : 25;
            const b = a + ((row + 0.22 + forest() * 0.56) * 32) / n;
            const hill = side > 0 && retaining;
            const d = (hill ? 8.75 : 7.15) + layer * (hill ? 5.1 : 5.85)
              + forest() * (layer === 0 ? 3.85 : 5.6);
            const stand = Math.sin(b * 0.017 + side * 1.7) + 0.43 * Math.sin(b * 0.061);
            const species = forest();
            const kind: 0 | 1 = species < (layer === 0 ? 0.39 : stand > 0 ? 0.82 : 0.54) ? 0 : 1;
            const stature = forest(),
              widthRoll = forest(),
              azimuth = yaw + forest() * Math.PI * 2,
              variation = forest(),
              depth = 0.8 + forest() * 0.4,
              lean = (forest() - 0.5) * (kind === 0 ? 0.062 : 0.18);
            if ((i - start > 3 && j % 2 > 0) ||
                (layer === 0 && forestGap(b, side) && row % 3 !== 0)) continue;
            const h = layer === 0
              ? (kind === 0 ? 8.4 + stature * 6.5 : 3.8 + stature * 5.3)
              : (kind === 0 ? 11.8 + stature * 8.6 : 7.0 + stature * 6.5);
            const width = h * (kind === 0 ? 0.45 + widthRoll * 0.2 : 0.68 + widthRoll * 0.25);
            const tint = layer === 2
              ? (variation > 0.49 ? 0xc9d3c3 : 0xa6b8b5)
              : (variation > 0.7 ? 0xf4f2d6 : variation > 0.3 ? 0xd5dfcb : 0xb5c8bc);
            const slope = (dd: number) => side * Math.max(0, dd - 8.6) *
              (side > 0 ? (10.75 + 0.05) / (26 - 8.6) : (11.45 - 0.05) / (27 - 8.6)) - 0.05;
            const foot = hill && d < 14.6
              ? Math.max(slope(d), T.MathUtils.lerp(top(b), 3.18, (d - 7.08) / (14.6 - 7.08)))
              : slope(d);
            placeTree(kind, pos(b, d * side, foot - 0.16), width, h, azimuth, tint, depth, lean,layer===0 && i>=start-1 && i<=start+2);
          }
        }
        for (let j = 0; j < 18; j++) {
          const b = a + (j * 32) / 18;
          if (!town && !(side < 0 && (k === 6 || k === 7))) {
            const shift = q();
            const rooted = Math.sin(b * 0.43 + side * 2.4) + 0.6 * Math.sin(b * 0.17 - side);
            const bx = b + (shift - 0.5) * 1.18;
            const dx = 4.88 + q() * 0.94;
            const tall = 0.53 + q() * 0.71;
            const azimuth = yaw + 1.25 + q() * 1.12;
            if ((rooted > -0.22 || q() > 0.76) && (i<start-1 || i>start+2)) {
              grass(pos(bx, side * dx, tall * 0.5 - 0.035),
                2.22 + q() * 0.94, tall, 1, azimuth,
                shift > 0.6 ? 0xd9d9bf : 0xc6d0b9, (q() - 0.5) * 0.25);
            }
          }
        }
      }
      const poleX = (n: number) => (n >= 6 && n <= 8 ? -8.2 : -5.45);
      const pole = (b: number, y: number) => pos(b, poleX(k), y);
      solid(pole(a, 4.5), 0.22, 9, 0.22, yaw, 0x726e63);
      solid(pole(a, 0.77), 0.24, 1.2, 0.24, yaw, 0x1b1c22);
      for (let j = 0; j < 4; j++)
        solid(pole(a, 0.27 + j * 0.31), 0.25, 0.12, 0.25, yaw, 0xf6a722);
      for (const y of [6.9, 8.5])
        solid(pole(a, y), 2.5, 0.095, 0.11, yaw, 0x393632);
      for (const off of [-1, 0, 1, 2]) {
        const x = poleX(k) + (off === 2 ? -0.7 : off),
          y = off === 2 ? 6.9 : 8.64;
        const u = pos(a, x, y),
          v = pos(a + 32, x + poleX(k + 1) - poleX(k), y);
        if (off !== 2) solid(u, 0.12, 0.24, 0.12, yaw, 0xc2c0af);
        let before = u;
        for (let j = 1; j <= 6; j++) {
          const after = u.clone().lerp(v, j / 6);
          after.y -= Math.sin((j * Math.PI) / 6) * (off === 2 ? 1.2 : 0.78);
          const delta = before.clone().sub(after);
          solid(
            before.clone().lerp(after, 0.5),
            0.034,
            0.034,
            delta.length() + 0.01,
            Math.atan2(delta.x, delta.z),
            0x171516,
            0,
            -Math.asin(delta.y / delta.length()),
          );
          before = after;
        }
      }
      if (i % 2 === 0 || town) {
        solid(pos(a, poleX(k) + 0.83, 5.9), 1.7, 0.1, 0.13, yaw, 0x5a574d);
        lit(pos(a, poleX(k) + 1.44, 5.81), 0.81, 0.12, 0.32, yaw, poleLightColor(i));
        if (night) glow(pos(a - 0.1, poleX(k) + 1.43, 5.79), 2.4, 2.4, 1, yaw, poleLightColor(i));
      }
      if (k === 6) {
        const axis = point(a + 9, 1).sub(point(a + 9, 0)),
          yaw = Math.atan2(-axis.z, axis.x);
        const corner = (x: number, y: number, z: number) =>
          pos(a + 9 - z, -7.97 + x, y);
        placeDrinks(corner(0, 0, 0), yaw + Math.PI / 2);
        for (const z of [-3, 3]) {
          for (const dz of [-0.77, 0.77])
            solid(corner(0, 0.2, z + dz), 0.5, 0.5, 0.09, yaw, 0x483727);
          for (const dx of [-0.2, 0, 0.2])
            solid(corner(dx, 0.48, z), 0.17, 0.08, 1.94, yaw, 0xa16e44);
        }
      }
      if (k === 0) {
        const dir = point(a + 24, 1).sub(point(a + 24, 0)),
          yaw = Math.atan2(-dir.z, dir.x);

        solid(pos(a + 24, -4.78, 3.15), 0.19, 6.3, 0.19, yaw, 0x878986);
        for (const y of [5.23, 6.28])
          solid(pos(a + 24, -2.4, y), 4.83, 0.12, 0.12, yaw, 0x878986);
        sign(
          pos(a + 23.84, -2.12, 5.82),
          4.3,
          1.88,
          1,
          yaw,
          night ? 0xb7c8da : 0xffffff,
        );
      }
      if (k % 4 === 0) {
        solid(pos(a + 10, -4.66, 1.35), 0.075, 2.7, 0.075, yaw, 0xb3b5ba);
        limit(pos(a + 9.91, -4.66, 2.5), 0.78, 0.78, 1, yaw);
        solid(pos(a + 17, 4.72, 1.52), 0.087, 3.04, 0.087, yaw, 0xff6010);
        mirror(
          pos(a + 16.86, 4.72, 2.93),
          0.96,
          0.96,
          1,
          yaw - 0.32,
          night ? 0xcaa58c : 0xffffff,
        );
      }
      const bend = point(a + 16, 0)
        .sub(point(a, 0))
        .normalize()
        .dot(tangent);
      if (!town && Math.abs(bend) > 0.118)
        for (let j = 0; j < 4; j++) {
          const side = bend > 0 ? -1 : 1,
            b = a + j * 8;
          if (j % 2 || (side < 0 && (k === 6 || k === 7))) continue;
          solid(pos(b, 4.68 * side, 0.74), 0.06, 1.48, 0.06, yaw, 0x999999);
          curve(
            pos(b - 0.08, 4.68 * side, 1.52),
            0.6,
            0.78,
            1,
            yaw,
            night ? 0xdbba92 : 0xffffff,
            side > 0 ? Math.PI : 0,
          );
        }
      if (valley || town) {
        const valleyRng = rng(i * 301 + 2);
        for (let j = 0; j < 24; j++) {
          const d = 14 + valleyRng() * 11;
          const h = 3 + (d - 14) * 0.44 + valleyRng() * 2;
          const where = pos(a + (j * 32) / 24, -d, -(d - 8) * 0.62 - 2.2);
          placeTree(
            1,
            where,
            h * 0.95,
            h * 1.15,
            yaw + 1.1 + valleyRng() * Math.PI,
            0x8ba58f,
          );
        }
      }
      if (valley && night)
        for (let j = 0; j < 110; j++) {
          const x = 22 + r() * 85;
          lit(
            pos(a + r() * 32, -x, 2 - (x - 8) * 0.55),
            0.48 + r(),
            0.45,
            0.62,
            yaw,
            r() < 0.59 ? 0xffb054 : 0xffedba,
          );
        }
      if (town) {
        for (let j = 0; j < 2; j++) {
          const b = a + 8 + j * 16;
          const axis = point(b, 1).sub(point(b, 0));
          const roadYaw = Math.atan2(-axis.z, axis.x);
          if (k === 11 && j === 0) {
            const dinerYaw = roadYaw + Math.PI / 2;
            ramen.position.copy(pos(b, -8.8, 0));
            ramen.rotation.set(0, dinerYaw, 0);
            ramen.visible = true;
            // Deeper plinth footing so the storefront never overhangs the valley slope.
            solid(pos(b, -8.8, -1.1), 7.6, 2.24, 4.1, dinerYaw, 0x5c5852);
            continue;
          }
          if (k === 10 && j === 1) {
            konbini.position.copy(pos(b, 9.0, 0));
            konbini.rotation.set(0, roadYaw - Math.PI / 2, 0);
            konbini.visible = true;
            continue;
          }
          const side = j === 0 ? -1 : 1;
          placeHouse(k===10?0:k===11?1:2+j,pos(b, side * 9.0, 0), roadYaw - (side * Math.PI) / 2);
          continue;
        }
        if(k!==12)placeDrinks(pos(a + (k === 11 ? 2.8 : 2.2), -6.15, 0), yaw + 1);
      }
    }
    wallGeometry.setDrawRange(0, cursor);
    wallPoints.needsUpdate = wallUV.needsUpdate = wallColors.needsUpdate = true;
    if (cursor > 0) wallGeometry.computeVertexNormals();
    for (const m of batches) {
      m.visible=m.count>0;
      if(m.visible && m.frustumCulled){
        m.computeBoundingSphere();
        m.boundingSphere!.radius+=1;
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
}
