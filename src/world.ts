import {kaido} from './kaido'; import {cover,village,verge,chainage,utilityPoleX,grade as districtGrade} from './district-plan';
import {retainingMasonry,stoneCut,cutTop} from "./cutstone";
import { ridgeline } from "./ridgeline";
import * as T from "three";
import { asset } from "./assets";
import { loadPBR } from "./pbr";
import drinksUrl from "../models/packed/Drinks.glb?url&inline";
import ramenUrl from "../models/packed/Ramen.glb?url&inline";
import houseUrl from "../models/packed/House.glb?url&inline";
import konbiniUrl from "../models/packed/Konbini.glb?url&inline";
import cedarUrl from "../models/packed/HeroSugiA.glb?url&inline";
import cedarBUrl from "../models/packed/HeroSugiB.glb?url&inline";
import broadleafUrl from "../models/packed/HeroBroadleaf.glb?url&inline";
import shrub3dUrl from "../models/packed/Shrub3D.glb?url&inline";
import sugiUrl from "../models/packed/SugiGrove.glb?url&inline";
import fernUrl from "../models/packed/FernBank.glb?url&inline";
import fernLeafUrl from "../models/botany/fern-scan.webp?url&inline";
import fernNormalUrl from "../models/botany/fern-normal.webp?url&inline";
import sugiOpenUrl from "../models/botany/sugi-open.webp?url&inline";
import sugiDroopUrl from "../models/botany/sugi-droop.webp?url&inline";
import broadleafUrlAtlas from "../models/botany/broadleaf.webp?url&inline";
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
export async function world(
  scene: T.Scene,
  point: (s: number, x: number) => T.Vector3,
) {
  const [drinksBase, ramen, houseBase, konbini, cedarGlb, cedarBGlb, broadleafGlb, shrubGlb, sugiGrove, fernBank] =
    await Promise.all([
      asset(drinksUrl),
      asset(ramenUrl),
      asset(houseUrl),
      asset(konbiniUrl),
      asset(cedarUrl),
      asset(cedarBUrl),
      asset(broadleafUrl),
      asset(shrub3dUrl),
      asset(sugiUrl),asset(fernUrl),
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
        if(name==="Bark" && !g.hasAttribute("uv")){
          // The legacy trunk meshes have no TEXCOORD_0. A normal/colour sample
          // at (0,0) gives a featureless pole even if a bark scan is loaded.
          const pos=g.getAttribute("position"),uv:number[]=[];
          for(let i=0;i<pos.count;i++){
            uv.push(.5+Math.atan2(pos.getZ(i),pos.getX(i))/(Math.PI*2),pos.getY(i));
          }
          g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
        }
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
  registerEmissive(drinksBase, 0.03, 0.72);
  drinksBase.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!(m instanceof T.MeshStandardMaterial)) continue;
      if (m.emissive.r > 0 || m.emissive.g > 0 || m.emissive.b > 0) continue;
      // Mute candy-red vending machine body slightly so it fits natural 2004 Gunma daylight.
      if (m.color.r > 0.45 && m.color.g < 0.25 && m.color.b < 0.25) {
        m.color.lerp(new T.Color(0x5c221d), 0.62);
        m.roughness = Math.max(m.roughness, 0.58);
      }
    }
  });
  registerEmissive(ramen, 0.04, 0.78);
  ramen.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!(m instanceof T.MeshStandardMaterial)) continue;
      if (m.emissive.r > 0 || m.emissive.g > 0 || m.emissive.b > 0) continue;
      m.vertexColors = true;
      m.color.multiplyScalar(0.72);
      m.roughness = Math.max(m.roughness, 0.86);
    }
  });
  registerEmissive(houseBase, 0.02, 0.95);
  // Real weathered Gunma 2004 concrete/plaster & cedar PBR scans mapped onto House.glb & Konbini.glb UVs!
  const housePlasterPBR = loadPBR("concrete", 1.8, 1.8);
  const houseCedarTex = new T.TextureLoader().load("./textures/kaido-wood-wood.webp");
  houseCedarTex.colorSpace = T.SRGBColorSpace;
  houseCedarTex.wrapS = houseCedarTex.wrapT = T.RepeatWrapping;
  const houseCedarNor = new T.TextureLoader().load("./textures/kaido-wood-normal.webp");
  houseCedarNor.wrapS = houseCedarNor.wrapT = T.RepeatWrapping;
  houseBase.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!(m instanceof T.MeshStandardMaterial)) continue;
      if (m.emissive.r > 0 || m.emissive.g > 0 || m.emissive.b > 0) continue;
      m.vertexColors = true;
      if (m.name === "House Plaster" || m.name === "House Stone") {
        // Use concrete normal/roughness grain WITHOUT concrete_diff's mossy yellow-green albedo!
        m.color.setHex(m.name === "House Plaster" ? 0xaba596 : 0x767672);
        m.map = null;
        m.normalMap = housePlasterPBR.normalMap;
        m.normalScale.set(0.55, 0.55);
        m.roughnessMap = housePlasterPBR.roughnessMap;
        m.roughness = 0.94;
      } else if (m.name === "House Cedar" || m.name === "House Beam") {
        m.color.setHex(m.name === "House Cedar" ? 0x9c7b5f : 0x5c4636);
        m.map = houseCedarTex;
        m.normalMap = houseCedarNor;
        m.normalScale.set(0.55, 0.55);
        m.roughness = 0.88;
      } else if (m.name === "House Kawara") {
        m.roughness = 0.42;
        m.metalness = 0.16;
      } else {
        m.roughness = Math.max(m.roughness, 0.65);
      }
    }
  });
  registerEmissive(konbini, 0.08, 0.82);
  // Map weathered concrete normal/roughness grain onto Konbini shell/plinth (avoid mossy concrete_diff albedo!).
  konbini.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!(m instanceof T.MeshStandardMaterial)) continue;
      if (m.name === "Konbini Interior") {
        m.emissiveIntensity = 0.04;
        m.color.setHex(0x283038);
      } else if (m.name === "Konbini Wall" || m.name === "Konbini Concrete") {
        m.vertexColors = true;
        m.color.setHex(m.name === "Konbini Wall" ? 0xb4b0a6 : 0x7c7e7c);
        m.map = null;
        m.normalMap = housePlasterPBR.normalMap;
        m.normalScale.set(0.45, 0.45);
        m.roughnessMap = housePlasterPBR.roughnessMap;
        m.roughness = 0.90;
      }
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
  emissive.push({ mat: konbiniSignMat, day: 0.10, night: 0.50 });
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
  emissive.push({ mat: konbiniInnerMat, day: 0.14, night: 0.42 });
  ramen.visible = false;
  konbini.visible = false;
  scene.add(ramen, konbini);
  const housePool = Array.from({ length: 4 }, () => {
    const g = houseBase.clone(true);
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
    mesh.receiveShadow = castShadow;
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
  // Real CC0 Poly Haven photogrammetric cedar bark scan (chinese_cedar_bark) + mossy retaining wall concrete.
  const scanBark = loadPBR("bark", 2.5, 4.5);
  const scanWall = loadPBR("concrete", 3, 2);
  const barkMat = new T.MeshStandardMaterial({
    map: scanBark.map,
    normalMap: scanBark.normalMap,
    normalScale: new T.Vector2(1.6, 1.6),
    roughnessMap: scanBark.roughnessMap,
    aoMap: scanBark.aoMap,
    aoMapIntensity: 0.72,
    color: 0xbba793,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });
  const skyCrown={value:0},skyWater={value:0};
  const crownField=(m:T.MeshStandardMaterial|T.MeshLambertMaterial)=>{
    m.onBeforeCompile=(shader)=>{
      shader.uniforms.uCrownSky=skyCrown;shader.uniforms.uSkyWet=skyWater;
      shader.vertexShader="varying float vCrownOpen;\n"+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
        // Relative height in metres above THIS specimen's root, not above sea level.
        vec3 localTree=(instanceMatrix*vec4(transformed,1.)).xyz-instanceMatrix[3].xyz;
        vCrownOpen=smoothstep(.8,7.5,localTree.y)*(.83+.17*sin(instanceMatrix[3].x*.31+instanceMatrix[3].z*.18));
      `);
      shader.fragmentShader="uniform float uCrownSky,uSkyWet; varying float vCrownOpen;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
       vec3 wn=normalize(inverseTransformDirection(normal,viewMatrix));
       float sector=max(0.,dot(wn,normalize(vec3(-.54,.62,.38))));
       float visibleSky=(.11+.89*smoothstep(.04,.98,vCrownOpen))*(.18+.82*sector);
       float rim=pow(1.-abs(dot(wn,normalize(inverseTransformDirection(vec3(0.,0.,1.),viewMatrix)))),2.0);
       float film=.028*uSkyWet*rim*(.42+.58*sector);
       // Directional, bounded sky return from the wet outside faces, not emission from leaf pigment.
       reflectedLight.indirectDiffuse+=vec3(.51,.63,.74)*film*visibleSky*uCrownSky;
       reflectedLight.indirectDiffuse+=BRDF_Lambert(diffuseColor.rgb)*vec3(.52,.69,.84)*visibleSky*uCrownSky;
      `);
    };return m;
  };
  crownField(barkMat);
  const cedarBark = batch(extractGeo(cedarGlb, "Bark"), barkMat, 1200, true);
  const cedarBBark = batch(extractGeo(cedarBGlb, "Bark"), barkMat, 1200, false);
  const textureLoader=new T.TextureLoader();
  const atlas=(url:string,isColour=true)=>{
    const t=textureLoader.load(url);t.flipY=false;t.colorSpace=isColour?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=4;
    return t;
  };
  const openSpray=atlas(sugiOpenUrl),bentSpray=atlas(sugiDroopUrl),broadSpray=atlas(broadleafUrlAtlas);
  // Deep natural Japanese Sugi cedar & mountain deciduous foliage pigment (eliminates chalky pastel tint!)
  const foliage=(map:T.Texture,threshold=.24,col=0x7a9072)=>crownField(new T.MeshLambertMaterial({color:col,map,side:T.DoubleSide,alphaTest:threshold,vertexColors:true}));
  const cedarFoliageMat = foliage(openSpray,.22,0x738a6d), shelterFoliage=foliage(bentSpray,.22,0x677e62);
  const cedarLeaf = batch(extractGeo(cedarGlb,"Foliage"), cedarFoliageMat,1200,true);
  const cedarBLeaf = batch(extractGeo(cedarBGlb,"Foliage"), shelterFoliage,1200,false);
  const sugiForms=[0,1,2].map(i=>{
    const bark=batch(extractGeo(sugiGrove,"Trunk"+i),barkMat,256,false);
    batches[batches.length-1].name="Sugi trunk "+i;
    const foliage=batch(extractGeo(sugiGrove,"Crown"+i),i===1?cedarFoliageMat:shelterFoliage,256,true);
    batches[batches.length-1].name="Sugi crown "+i;
    return {bark,foliage};
  });

  const broadBark = batch(extractGeo(broadleafGlb, "Bark"), barkMat, 1200, false);
  const broadLeaf = batch(
    extractGeo(broadleafGlb, "Foliage"),
    crownField(new T.MeshLambertMaterial({
      color: 0x7c926a,
      map: broadSpray,
      side: T.DoubleSide,
      alphaTest: 0.28,
      vertexColors: true,
    })),
    1200,
    true,
  );
  const placeTree = (
    kind: 0 | 1,
    p: T.Vector3,
    w: number,
    h: number,
    yaw: number,
    shade = 0xffffff,
    roadside = false,
  ) => {
    if (kind === 0) {
      const stamp=Math.abs((Math.imul(Math.floor(p.x*1.7),73856093)^Math.imul(Math.floor(p.z*.9),19349663))|0);
      if(roadside && stamp%7<4) {
        const form=sugiForms[Math.floor(stamp/7)%3];
        form.bark(p,w,h,w,yaw,0xffffff);form.foliage(p,w,h,w,yaw,shade);
        return;
      }
      if (stamp & 1) {
        cedarBark(p, w * 1.15, h * 1.12, w * 1.15, yaw, 0xffffff);
        cedarLeaf(p, w * 1.15, h * 1.12, w * 1.15, yaw, shade);
      } else {
        cedarBBark(p, w * 1.18, h * 1.16, w * 1.18, yaw, 0xffffff);
        cedarBLeaf(p, w * 1.18, h * 1.16, w * 1.18, yaw, shade);
      }
    } else {
      broadBark(p, w * 1.05, h * 1.05, w * 1.05, yaw, 0xffffff);
      broadLeaf(p, w * 1.05, h * 1.05, w * 1.05, yaw, shade);
    }
  };
  const grass = batch(
    tile,
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      alphaTest: 0.42,
      map: paint(512, 128, (c) => {
        const r = rng(1);
        for (let i = 0; i < 640; i++) {
          const x = r() * 512,
            y = r() * 112;
          c.fillStyle =
            "hsl(" + (70 + r() * 34) + ",26%," + (10 + r() * 14) + "%)";
          c.beginPath();
          c.moveTo(x, 128);
          c.lineTo(x + r() * 90 - 45, y);
          c.lineTo(x + 7, 128);
          c.fill();
        }
      }),
    }),
  );
  // Retroreflective signs respond vividly to headlights & streetlights (matching 08_wet_mountain_road.jpg).
  const panel = (map: T.Texture) =>
    batch(
      tile,
      new T.MeshStandardMaterial({
        map,
        alphaTest: 0.45,
        roughness: 0.24,
        metalness: 0.18,
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: 0.18,
      }),
      64,
    );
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
      // Classic Japanese curved-road convex mirror with high-vis orange hood rim & crisp parabolic sheen.
      c.fillStyle = "#e85410";
      c.beginPath();
      c.arc(128, 128, 127, 0, 7);
      c.fill();
      c.fillStyle = "#f4f2ec";
      c.beginPath();
      c.arc(128, 128, 117, 0, 7);
      c.fill();
      const g = c.createRadialGradient(110, 108, 8, 128, 128, 114);
      g.addColorStop(0, "#dce4ec");
      g.addColorStop(0.45, "#788a96");
      g.addColorStop(0.84, "#36423c");
      g.addColorStop(1, "#0d1012");
      c.fillStyle = g;
      c.beginPath();
      c.arc(128, 128, 110, 0, 7);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.58)";
      c.beginPath();
      c.ellipse(82, 72, 42, 10, -0.63, 0, 7);
      c.fill();
    }),
  );
  const mirrorNote = panel(
    paint(96, 256, (c) => {
      c.fillStyle = "#eceae2";
      c.fillRect(0, 0, 96, 256);
      c.strokeStyle = "#d94d12";
      c.lineWidth = 6;
      c.strokeRect(3, 3, 90, 250);
      c.fillStyle = "#1d1d1f";
      c.font = '700 44px "Zen Kaku Gothic New", sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("←", 48, 52);
      c.fillText("注", 48, 128);
      c.fillText("意", 48, 198);
    }),
  );
  const makeGlowBatch = (inner: string, mid: string, outer: string) =>
    batch(
      tile,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        map: paint(128, 128, (c) => {
          const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
          g.addColorStop(0, inner);
          g.addColorStop(0.14, mid);
          g.addColorStop(0.46, outer);
          g.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = g;
          c.fillRect(0, 0, 128, 128);
        }),
      }),
      64,
    );
  const glowWarm = makeGlowBatch("#ffeed2ee", "#ffae5452", "#ff842815");
  const glowCool = makeGlowBatch("#f4f9ffee", "#c6e0ff4e", "#9cc2ff14");

  // Recessed weep pipes with a warm mineral lip, shaded throat and separate back.
  // Geometry is in metres; openings stand proud of the sloped shotcrete surface.
  const drainMaterial=new T.MeshStandardMaterial({color:0x666456,roughness:.89,side:T.DoubleSide});
  const ring=new T.LatheGeometry([[.042,-.025],[.049,.04],[.065,.047],[.071,.028],[.071,-.029]].map(([r,y])=>new T.Vector2(r,y)),12);
  const weepPipe=batch(ring,drainMaterial,256);
  const weepBack=batch(new T.CylinderGeometry(.042,.042,.004,12),new T.MeshStandardMaterial({color:0x171a16,roughness:1}),256);
  // Pool vertices for a continuous embankment swept along the route.
  const wallGeometry = new T.BufferGeometry();
  const wallPoints = new T.BufferAttribute(new Float32Array(8190 * 3), 3);
  const wallUV = new T.BufferAttribute(new Float32Array(8190 * 2), 2);
  const wallColors = new T.BufferAttribute(new Float32Array(8190 * 3), 3);
  wallGeometry.setAttribute("position", wallPoints);
  wallGeometry.setAttribute("uv", wallUV);
  wallGeometry.setAttribute("color", wallColors);
  // Subtle galvanized diamond rockfall mesh overlay for retaining-wall cliff faces (Section 17).
  const netTex = paint(256, 256, (c) => {
    c.strokeStyle = "rgba(38,44,48,0.52)";
    c.lineWidth = 2;
    for (let i = -256; i < 512; i += 24) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 256, 256); c.stroke();
      c.beginPath(); c.moveTo(i + 256, 0); c.lineTo(i, 256); c.stroke();
    }
    c.strokeStyle = "rgba(110,118,122,0.28)";
    c.lineWidth = 1;
    for (let i = 0; i < 256; i += 128) {
      c.beginPath(); c.moveTo(0, i); c.lineTo(256, i); c.stroke();
    }
  });
  netTex.wrapS = netTex.wrapT = T.RepeatWrapping;
  const wall = new T.Mesh(
    wallGeometry,
    new T.MeshStandardMaterial({
      map: scanWall.map,
      normalMap: scanWall.normalMap,
      normalScale: new T.Vector2(0.85, 0.85),
      roughnessMap: scanWall.roughnessMap,
      vertexColors: true,
      aoMap: scanWall.aoMap,
      aoMapIntensity: 0.5,
      roughness: 0.92,
      metalness: 0.04,
      side: T.DoubleSide,
    }),
  );
  // Formwork is separate from the stone grain. Recessed joints, weather streaks,
  // and water-darkened toes use metre-scale coordinates continuous across chunks.
  wall.material.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 vWall;\n"+shader.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>\nvWall=uv;");
    shader.fragmentShader="varying vec2 vWall;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      float metres=vWall.x*8.;
      float band=floor(metres/7.2);
      float jointDistance=min(fract(metres/7.2),1.-fract(metres/7.2))*7.2;
      float joint=1.-smoothstep(.017,.017+max(.014,fwidth(metres)),jointDistance);
      float mineral=dot(diffuseColor.rgb,vec3(.25,.62,.13));
      diffuseColor.rgb=mix(vec3(mineral*.91,mineral*.94,mineral*.90),diffuseColor.rgb,.22+.54*(1.-smoothstep(.03,.46,vWall.y)));
      float form=.95+.075*sin(band*15.73)+.045*sin(band*37.1);
      float toe=1.-smoothstep(0.,.31,vWall.y);
      float streak=.5+.5*sin(metres*1.12+sin(metres*.29));
      diffuseColor.rgb*=form*(1.-joint*.60)*(1.-toe*(.19+.22*streak));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.74,.91,.65),toe*streak);
    `);
  };
  // Second delicate rockfall wire-mesh skirt on upper wall segments.
  const netMat = new T.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    opacity: 0.48,
    roughness: 0.62,
    metalness: 0.48,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    side: T.DoubleSide,
  });
  const rockNet = new T.Mesh(wallGeometry, netMat);
  rockNet.frustumCulled = false;
  wall.frustumCulled = false;
  wall.receiveShadow = true;wall.castShadow=true;
  scene.add(wall, rockNet);
  const shrubFallback=batch(extractGeo(shrubGlb,"Foliage"),foliage(broadSpray,.27),1500);
  const fernPaint=new T.MeshStandardMaterial({
    map:atlas(fernLeafUrl), normalMap:atlas(fernNormalUrl,false), normalScale:new T.Vector2(.47,.47),
    roughness:.78,metalness:0, side:T.DoubleSide,alphaTest:.34,
  });
  const fernForms=['A','B','C','D'].map(n=>{
    const form=batch(extractGeo(fernBank,'Fern'+n),fernPaint,130,false);
    batches[batches.length-1].name='Fern bank '+n;batches[batches.length-1].receiveShadow=true;return form;
  });
  const shrub=(p:T.Vector3,w:number,h:number,d:number,ang:number,tint:number)=>{
    const stamp=Math.abs((Math.imul(Math.floor(p.x*9.9),1274126177)^Math.imul(Math.floor(p.z*5.3),1013904223))|0);
    // Alternate dense moist pockets with open banks. Fronds are real 3D specimens
    // at natural scale, not one giant texture blown up to fill the verge.
    const pocket=Math.sin(p.z*.088+p.x*.10)+.64*Math.sin(p.z*.21-p.x*.14);
    if(pocket>.04 && stamp%7<4){
      const variation=.84+(stamp%47)*.009;
      const scale=Math.min(1.65,Math.max(.86,w*.67))*variation;
      fernForms[(stamp>>>5)%4](p,scale,scale*(.94+.022*(stamp%7)),scale,ang,tint);
    }else if(pocket>-.68 && stamp%6!==0){
      shrubFallback(p,w*.79,h*.82,d*.83,ang,tint);
    }
  };
  const stone=await retainingMasonry(scene,point).catch(err=>{console.warn("Stone scan unavailable; preserving original shotcrete face.",err);return null});
  const distantWood=await ridgeline(scene,point);const precincts=await kaido(scene,point);
  type Tile={b:{i:number,m:Float32Array,c:Float32Array|null}[],p:Float32Array,uv:Float32Array,col:Float32Array,bytes:number};
  const tileCache=new Map<string,Tile>();let tileBytes=0,hits=0,misses=0;
  const store=(key:string,t:Tile)=>{tileCache.set(key,t);tileBytes+=t.bytes;while(tileBytes>20*1024*1024||tileCache.size>48){const first=tileCache.keys().next().value!;tileBytes-=tileCache.get(first)!.bytes;tileCache.delete(first)}};
  let last = -Infinity,
    dark = false;
  const update = (s: number, night: boolean,reset=false,water=0) => {
    skyWater.value=water;
    skyCrown.value=night?1:0;
    const start = Math.floor(s / 32);if(reset){tileCache.clear();tileBytes=0;}
    stone?.(start,water,reset);
    if (!reset && start === last && dark === night) return;
    dark = night;
    last = start;
    distantWood(s,night);precincts(s,night,reset);
    for (const m of batches) m.count = 0;
    for (const item of emissive)
      item.mat.emissiveIntensity = night ? item.night : item.day;
    let drinksUsed = 0;
    let housesUsed = 0;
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
    const placeHouse = (p: T.Vector3, rotY: number) => {
      const g = housePool[housesUsed++];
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
    const top=cutTop;
    const vertex = (s: number, x: number, h: number, v: number) => {
      const p = pos(s, x, h);
      wallPoints.setXYZ(cursor, p.x, p.y, p.z);
      wallUV.setXY(cursor, s / 8, v);
      // Non-repeating macro weathering + base damp/moss darkening (ROAD-008).
      const patch = 0.86 + 0.09 * Math.sin(s * 0.13) + 0.08 * Math.sin(s * 0.047 + 1.4);
      const damp = v < 0.28 ? 0.72 + (v / 0.28) * 0.28 : v > 0.9 ? 0.86 : 1;
      const shade = patch * damp;
      wallColors.setXYZ(cursor++, shade * 0.97, shade, shade * (v < 0.28 ? 0.91 : 0.97));
    };
    for (let i = start - 2; i <= start + 7; i++) {
      const k = ((i % 20) + 20) % 20,
        r = rng(i * 7919),
        a = i * 32;
      // The same overlapping forest cell used to allocate and reseed its individual
      // trees on every crossing. Saved GPU-ready rows are byte-identical, not a lower LOD.
      const canCache=!village(a+8)&&chainage(a)!==192&&cover(a+8)==='sky';
      const tileKey=i+':'+Number(night)+':'+Number(i-start>3),cached=canCache?tileCache.get(tileKey):undefined;
      if(cached){for(const z of cached.b){const o=batches[z.i],n=Math.min(z.m.length/16,o.instanceMatrix.count-o.count);if(n<=0)continue;o.instanceMatrix.array.set(z.m.subarray(0,n*16),o.count*16);if(z.c&&o.instanceColor)o.instanceColor.array.set(z.c.subarray(0,n*3),o.count*3);o.count+=n;}
        wallPoints.array.set(cached.p,cursor*3);wallUV.array.set(cached.uv,cursor*2);wallColors.array.set(cached.col,cursor*3);cursor+=cached.p.length/3;hits++;continue;}
      const prior=canCache?batches.map(o=>o.count):[],from=cursor;
      const tangent = point(a, 1).sub(point(a, 0)),
        yaw = Math.atan2(-tangent.z, tangent.x);
      if (cover(a+8)!=="sky") continue;
      const town = village(a+8),
        valley = k >= 4 && k <= 7;

      const retaining = verge(a+16,1)<.06 && (k <= 2 || (k >= 5 && k <= 8) || k === 13 || k >= 18);
      const q = rng(i * 7901 + 122);
      if (retaining) {
        const stoneFace=!!stone&&stoneCut(i);
        for(let n=0;n<4;n++){
          const b=a+4+n*8, y=.46+.06*Math.sin(b*.19), h=top(b);
          const x=5.42+1.24*(y+.22)/(h+.22);
          const roll=Math.atan2(h+.22,1.24);
          weepPipe(pos(b,x-(stoneFace?.078:.052),y),1,1,1,yaw,0xffffff,roll);
          weepBack(pos(b,x-(stoneFace?.081:.055),y-.005),1,1,1,yaw,0xffffff,roll);
        }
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
            if(j===1 && stoneFace)continue;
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
        if(verge(a+16,side)>.06)continue;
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
          // Fill the upper embankment behind village houses so the hillside stays wooded & vegetated.
          for (let j = 0; j < 26; j++) {
            const x = 12.6 + r() * 13.5,
              h = (j % 4 === 0 ? 6.5 : 12.2) * (1 + r() * 0.48),
              p = pos(a + r() * 32, x, -0.35 + Math.max(0, x - 8) * 0.6);
            if (i - start > 3 && j % 2) continue;
            const kind: 0 | 1 = h < 8.5 || r() < 0.35 ? 1 : 0,
              ang = yaw + r() * Math.PI * 2,
              width = h * (kind === 0 ? 0.58 + r() * 0.16 : 0.66 + r() * 0.20),
              shade = r() < 0.35 ? 0xbcc7b2 : 0xffffff;
            placeTree(kind, p, width, h, ang, shade,x<17);
          }
          for (let j = 0; j < 44; j++) {
            const x = 10.6 + q() * 12.0;
            const sc = 2.0 + q() * 1.5;
            shrub(
              pos(a + (j * 32) / 44, x, Math.max(0, x - 8) * 0.6 + 0.04),
              sc,
              1.25 + q() * 1.15,
              sc,
              yaw + q() * 3.14,
              q() > 0.45 ? 0xb4c29e : 0x8ea492,
            );
          }
          // Low grass & moss tufts along bare soil skirt beside village houses.
          for (let j = 0; j < 28; j++) {
            const b = a + (j * 32) / 28;
            const gx = 9.8 + r() * 6.8;
            grass(
              pos(b, gx, Math.max(0, gx - 8) * 0.6 + 0.12),
              2.2 + r() * 1.0,
              0.46 + r() * 0.62,
              1,
              yaw + 1.4 + r() * 0.8,
              r() > 0.45 ? 0xd9e0cc : 0xc4cfb8,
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

        if (!town)
          for (let j = 0; j < 62; j++) {
            const x =
              retaining && side > 0 ? 8.6 + r() * 16.5 : side * (7.2 + r() * 18);
            if (side < 0 && valley) continue;
            const h = (j % 4 === 0 ? 5.8 : 14.4) * (1 + r() * 0.65), along=a+r()*32;
            const bank=retaining&&side>0&&x<14.6?
              top(along)+(3.18-top(along))*Math.max(0,(x-7.08)/7.52):-.05+side*Math.max(0,Math.abs(x)-8.6)*.60;
            const height=retaining&&side>0&&x<14.6?bank:districtGrade(along,x,bank);const p=pos(along,x,height-.11);
            const kind: 0 | 1 = h < 7.8 || r() < 0.34 ? 1 : 0,
              angle = yaw + r() * Math.PI * 2;
            const width = h * (kind === 0 ? 0.56 + r() * 0.16 : 0.64 + r() * 0.20),
              shade = r() < 0.35 ? 0xc9d1be : 0xffffff;
            if (i - start > 3 && j % 2) continue;
            const breakInCanopy=Math.sin(along*.083+side*1.68)+.38*Math.sin(along*.179-side*.44);
            if(Math.abs(x)<12.7 && breakInCanopy>.12 && j%4!==0)continue;
            // Small cuts on the downhill side open an irregular window onto the second
            // and third ridges. Keep specimen edge trees instead of thinning uniformly.
            const cut=side<0 ? .56*Math.sin(along*.022+.78)+.33*Math.cos(along*.060-.46)+.13*Math.sin(along*.173) : -.4;
            const survivor=Math.abs(Math.floor(along*.71+x*2.89))%11;
            if(cut>.18 && Math.abs(x)<15+12*cut && survivor>Math.max(1,4-4*cut))continue;
            placeTree(kind,p,width,h,angle,shade,Math.abs(x)<14.5);
          }
        for (let j = 0; j < 18; j++) {
          const b = a + (j * 32) / 18;
          if (!town && !(side < 0 && (k === 6 || k === 7)) && Math.sin(b*.19+side*1.2)+.49*Math.cos(b*.288) > -.2)
            grass(
              pos(b, side * (4.9 + r()), 0.26),
              1.8,
              0.22 + r() * 0.42,
              1,
              yaw + 1.5 + r() * 0.64,
            );
          if (j % 6 === 0 && !(side < 0 && (k === 6 || k === 7))) {
            const p = pos(b, side * 4.55, 0.51);
            solid(p, 0.083, 1.02, 0.083, yaw, 0xe5e2da);
            lit(
              p.add(new T.Vector3(0, 0.42, 0)),
              0.107,
              0.12,
              0.103,
              yaw,
              side > 0 ? 0xff9433 : 0xfffada,
            );
          }
        }
      }
      const poleX = (n: number) => utilityPoleX(a+32*(n-k));
      const pole = (b: number, y: number) => pos(b, poleX(k), y);
      solid(pole(a, 4.5), 0.22, 9, 0.22, yaw, 0x726e63);
      solid(pole(a, 0.77), 0.24, 1.2, 0.24, yaw, 0x1b1c22);
      for (let j = 0; j < 4; j++)
        solid(pole(a, 0.27 + j * 0.31), 0.25, 0.12, 0.25, yaw, 0xf6a722);
      for (const y of [6.9, 8.5])
        solid(pole(a, y), 2.5, 0.095, 0.11, yaw, 0x393632);
      // Pole-mounted cylindrical distribution transformer on every third Japanese utility pole (Section 17).
      if (i % 3 === 0) {
        solid(pos(a, poleX(k) - 0.34, 6.25), 0.46, 0.72, 0.46, yaw, 0x62666b);
        solid(pos(a, poleX(k) - 0.34, 6.66), 0.52, 0.08, 0.52, yaw, 0x45494e);
      }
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
        const mercury = k === 0 || k === 2 || k === 10 || k === 12;
        solid(pos(a, poleX(k) + 0.83, 5.9), 1.7, 0.1, 0.13, yaw, 0x5a574d);
        lit(pos(a, poleX(k) + 1.44, 5.81), 0.81, 0.12, 0.32, yaw, mercury ? 0xeaf3ff : 0xffb466);
        if (night) (mercury ? glowCool : glowWarm)(pos(a - 0.1, poleX(k) + 1.43, 5.79), 2.45, 2.05, 1, yaw);
      }
      if (chainage(a)===192) {
        const axis = point(a + 9, 1).sub(point(a + 9, 0)),
          yaw = Math.atan2(-axis.z, axis.x);
        const corner = (x: number, y: number, z: number) =>
          pos(a + 9 - z, -7.6 + x, y);
        placeDrinks(corner(0, 0, 0), yaw + Math.PI / 2);
        for (const z of [-3, 3]) {
          for (const dz of [-0.77, 0.77])
            solid(corner(0, 0.2, z + dz), 0.5, 0.5, 0.09, yaw, 0x483727);
          for (const dx of [-0.2, 0, 0.2])
            solid(corner(dx, 0.48, z), 0.17, 0.08, 1.94, yaw, 0xa16e44);
        }
      }
      if (chainage(a)===0) {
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
      if (k % 4 === 0 && verge(a+12,-1)<.06 && verge(a+12,1)<.06) {
        solid(pos(a + 10, -4.66, 1.35), 0.075, 2.7, 0.075, yaw, 0xb3b5ba);
        limit(pos(a + 9.91, -4.66, 2.5), 0.78, 0.78, 1, yaw);
        solid(pos(a + 17, 4.72, 1.52), 0.087, 3.04, 0.087, yaw, 0xe85614);
        // Orange rain hood cap overhanging top rim of Japanese convex road mirror (06_retaining_wall_mirror.jpg)
        solid(pos(a + 16.92, 4.72, 3.41), 0.72, 0.06, 0.24, yaw - 0.32, 0xe85614);
        mirrorNote(pos(a + 16.92, 4.72, 2.02), 0.20, 0.56, 1, yaw - 0.32);
        mirror(
          pos(a + 16.86, 4.72, 2.93),
          0.96,
          0.96,
          1,
          yaw - 0.32,
          night ? 0xe0c4aa : 0xffffff,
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
          if (j % 2 || verge(b,side)>.06 || (side < 0 && (k === 6 || k === 7))) continue;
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
      if ((valley || town) && verge(a+16,-1)<.06) {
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
      // The inhabited valley now has actual rooted homes with paired lit windows, not suspended random points.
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
          placeHouse(pos(b, side * 9.0, 0), roadYaw - (side * Math.PI) / 2);
          continue;
        }
        placeDrinks(pos(a + (k === 11 ? 2.8 : 2.2), -6.15, 0), yaw + 1);
      }
      if(canCache&&!batches.some(o=>o.count>=o.instanceMatrix.count)){const b:Tile['b']=[];let size=0;for(let j=0;j<batches.length;j++){const o=batches[j],n=prior[j];if(o.count===n)continue;const m=Float32Array.from(o.instanceMatrix.array.subarray(n*16,o.count*16)),c=o.instanceColor?Float32Array.from(o.instanceColor.array.subarray(n*3,o.count*3)):null;b.push({i:j,m,c});size+=m.byteLength+(c?.byteLength||0);}
       const p=Float32Array.from(wallPoints.array.subarray(from*3,cursor*3)),uv=Float32Array.from(wallUV.array.subarray(from*2,cursor*2)),col=Float32Array.from(wallColors.array.subarray(from*3,cursor*3));store(tileKey,{b,p,uv,col,bytes:size+p.byteLength+uv.byteLength+col.byteLength});misses++;}
    }
    scene.userData.streamTiles={hits,misses,bytes:tileBytes,tiles:tileCache.size};
    wallGeometry.setDrawRange(0, cursor);
    wallPoints.needsUpdate = wallUV.needsUpdate = wallColors.needsUpdate = true;
    if (cursor > 0) wallGeometry.computeVertexNormals();
    for (const m of batches) {
      m.instanceMatrix.clearUpdateRanges();
      if (m.count) m.instanceMatrix.addUpdateRange(0, m.count * 16);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) {
        m.instanceColor.clearUpdateRanges();
        if (m.count) m.instanceColor.addUpdateRange(0, m.count * 3);
        m.instanceColor.needsUpdate = true;
      }
    }
  };
  const invalidateFrom = (_minS: number) => {
    tileCache.clear();
    tileBytes = 0;
    last = -Infinity;
  };
  return Object.assign(update, {
    prepForest: distantWood.prewarm,
    resetForest: distantWood.reset,
    invalidateFrom,
  });
}
