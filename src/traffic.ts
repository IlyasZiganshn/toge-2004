import * as T from "three";
import { reflectorResponse, dippedDistribution } from "./coupe-optical";
import { asset } from "./assets";
declare const __COACHWORK_PATH__:string;
import farUrl from "../models/packed/CoupeFar.glb?url&inline";
import keiUrl from "../models/packed/Kei.glb?url&inline";

type CarRig = {
  group: T.Group;
  body?: T.MeshStandardMaterial;
  head?: T.MeshStandardMaterial;
  tail?: T.MeshStandardMaterial;
  blink?: T.MeshStandardMaterial;
  haze: T.SpriteMaterial;
  tailHaze: T.SpriteMaterial;
  beamMat: T.ShaderMaterial;
  lamp: T.SpotLight;
  lampHex: number;
  colors: number[];
  sprites:T.Sprite[];
  tailSprites:T.Sprite[];
  near?:T.Group; far?:T.Group;
};

function asymmetricDippedMap(){
  const n=96,px=new Uint8Array(n*n*4),tan=Math.tan(.37);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=((i+.5)/n*2-1)*tan,y=((j+.5)/n*2-1)*tan;
    const v=Math.round(255*dippedDistribution(x,y)),k=(j*n+i)*4;
    px[k]=px[k+1]=px[k+2]=v;px[k+3]=255;
  }
  const t=new T.DataTexture(px,n,n,T.RGBAFormat);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;t.name="Oncoming JDM dipped reflector cutoff";return t;
}
function makeRig(
  model: T.Group,
  haloTex: T.Texture,
  tailHaloTex: T.Texture,
  colors: number[],
  dippedMap:T.DataTexture,
  haloX: number,
  haloY: number,
  haloZ: number,
  tailZ: number,
  tailY: number,
  lampHex: number,
): CarRig {
  const group = model.clone(true);
  let body: T.MeshStandardMaterial | undefined;
  let head: T.MeshStandardMaterial | undefined;
  let tail: T.MeshStandardMaterial | undefined;
  let blink: T.MeshStandardMaterial | undefined;
  group.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const mat = o.material as T.MeshStandardMaterial;
    mat.side = T.FrontSide;
    if (mat.name === "Coupe Paint") {
      body = mat;
      mat.roughness = 0.22;
      mat.metalness = 0.48;
      if (o.geometry.hasAttribute("color")) mat.vertexColors = true;
    } else if (mat.name === "Coupe Head") {
      head = mat;
      mat.emissive.setHex(lampHex);
    } else if (mat.name === "Coupe Tail") {
      tail = mat;
      mat.emissive.setHex(0xff2616);
    } else if (mat.name === "Coupe Amber") {
      blink = mat;
    } else if (mat.name === "Coupe Glass") {
      mat.roughness = 0.08;
      mat.metalness = 0.24;
    }
  });
  const lamp = new T.SpotLight(lampHex, 115, 52, 0.39, 0.78, 1.55);
  lamp.position.set(0, haloY + 0.03, haloZ + 0.14);
  lamp.target.position.set(-.14,haloY-.11,16.5);lamp.map=dippedMap;
  group.add(lamp, lamp.target);
  // Feathered Fresnel-and-distance-faded volumetric low-beam mist (ZERO hard polygon edges!)
  const beamGeo = new T.ConeGeometry(1.05, 8.8, 24, 1, true);
  beamGeo.translate(0, -4.4, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new T.ShaderMaterial({
    uniforms: {
      uColor: { value: new T.Color(lampHex) },
      uOpacity: { value: 0.095 },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        // vUv.y = 1 near lamp apex, 0 at far open mouth
        float along = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.90, vUv.y);
        float edge = pow(clamp(abs(dot(normalize(vNormalV), normalize(vViewDir))), 0.0, 1.0), 2.35);
        float a = along * edge * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
  });
  for (const side of [-1, 1]) {
    const beam = new T.Mesh(beamGeo, beamMat);
    beam.position.set(side * haloX, haloY, haloZ + 0.04);
    beam.rotation.x = 0.14;
    group.add(beam);
  }
  const haze = new T.SpriteMaterial({
    map: haloTex,
    color: lampHex,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  });
  const sprites: T.Sprite[] = [];
  for (const side of [-1, 1]) {
    const halo = new T.Sprite(haze);
    halo.position.set(side * haloX, haloY, haloZ);
    halo.scale.set(.68,.42,1);
    group.add(halo);
    sprites.push(halo);
  }
  const tailHaze = new T.SpriteMaterial({
    map: tailHaloTex,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    opacity: 0.85,
  });
  const tailSprites: T.Sprite[] = [];
  for (const side of [-1, 1]) {
    const th = new T.Sprite(tailHaze);
    th.position.set(side * (haloX * 0.96), tailY, tailZ);
    th.scale.set(0.55, 0.34, 1);
    group.add(th);
    tailSprites.push(th);
  }
  return { group, body, haze, tailHaze, beamMat, lamp, lampHex, head, tail, blink, colors, sprites, tailSprites };
}

export async function traffic(
  scene: T.Scene,
  point: (s: number, x: number) => T.Vector3,
  angle: (s: number) => number,
  onPass?: () => void,
) {
  const [farModel,keiModel]=await Promise.all([asset(farUrl),asset(keiUrl)]);
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#ffffffff");
  g.addColorStop(0.095, "#fff6d99e");
  g.addColorStop(0.30, "#ffe9bf1e");
  g.addColorStop(1, "#ffd99b00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const haloTex = new T.CanvasTexture(c);
  const tc = document.createElement("canvas");
  tc.width = tc.height = 128;
  const tctx = tc.getContext("2d")!,
    tg = tctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  tg.addColorStop(0, "#ff8866ff");
  tg.addColorStop(0.18, "#ff2814aa");
  tg.addColorStop(0.45, "#cc140a33");
  tg.addColorStop(1, "#88000000");
  tctx.fillStyle = tg;
  tctx.fillRect(0, 0, 128, 128);
  const tailHaloTex = new T.CanvasTexture(tc);
  const dippedMap=asymmetricDippedMap();
  const rigs = [
    // Early-2000s JDM coupe with crisp HID xenon headlights (~5500K cool white).
    makeRig(
      farModel,
      haloTex,
      tailHaloTex,
      [0x7e2219, 0x263f48, 0x2a2c32, 0xbec1c4],
      dippedMap,0.52,
      0.59,
      2.24,
      -2.20,
      0.68,
      0xebf4ff,
    ),
    // Rural Gunma kei tall-wagon with warm halogen headlights (~3400K).
    makeRig(
      keiModel,
      haloTex,
      tailHaloTex,
      [0xc8c8be, 0x48625c, 0x8f3f2e, 0x4e5c72],
      dippedMap,0.48,
      0.66,
      1.74,
      -1.73,
      1.07,
      0xffdda8,
    ),
  ];
  // Decimated geometry beyond the visual resolution of the near detail;
  // use the SAME materials so lamp/paint changes do not pop at the boundary.
  const near=new T.Group(),far=new T.Group(),shared=new Map<string,T.Material>();let nearReady=false;
  near.name="Coachwork near shell";far.name="Coachwork far shell";
  const first=rigs[0];for(const child of [...first.group.children]){if(!first.sprites.includes(child as T.Sprite)&&!first.tailSprites.includes(child as T.Sprite)&&child!==first.lamp&&child!==first.lamp.target&&!(child instanceof T.Mesh&&child.material===first.beamMat))far.add(child);}
  far.traverse(o=>{if(o instanceof T.Mesh)shared.set(o.material.name,o.material)});
  first.group.add(near,far);first.near=near;first.far=far;near.visible=false;far.visible=true;
  // Do not make the starting line depend on the high-detail scan. Local Play.html
  // embeds the same bytes; a slow/offline hosted request simply leaves the far car.
  const hosted=__COACHWORK_PATH__,embedded=(globalThis as typeof globalThis&{togePortableModels?:Record<string,string>}).togePortableModels;
  void asset(embedded?.[hosted]??hosted).then(prototype=>{
    const detailed=prototype.clone(true);detailed.traverse(o=>{if(o instanceof T.Mesh&&shared.has(o.material.name))o.material=shared.get(o.material.name)!});
    near.add(detailed);nearReady=true;
  }).catch(()=>{nearReady=false;});
  for (const r of rigs) {
    r.group.visible = false;
    scene.add(r.group);
  }
  rigs[0].group.visible = true;
  const ray=new T.Vector3(),lampInv=new T.Quaternion();
  let position = 90,
    hit = false,
    passed = false,
    index = 0,
    active = 0,
    prev = 0;
  return (s: number, x: number, dt: number, night: boolean, reset = false) => {
    if (reset) {
      index = 0;
      active = 0;
      passed = false;
      rigs[0].body?.color.setHex(rigs[0].colors[0]);
      rigs[0].group.visible = true;
      rigs[1].group.visible = false;
    }
    if (reset || s < prev - 15) {
      position = s + 90;
      hit = false;
      passed = false;
    }
    prev = s;
    const old = position - s;
    position -= dt * (night ? 11.3 : 14.6);
    if (position < s - 68 || position > s + 430) {
      index++;
      active = index % 2;
      for (let i = 0; i < rigs.length; i++) rigs[i].group.visible = i === active;
      const rig = rigs[active];
      rig.body?.color.setHex(rig.colors[(index >> 1) % rig.colors.length]);
      position = s + 215 + (index % 4) * 32;
      hit = false;
      passed = false;
    }
    if (!passed && dt > 0 && old > 0 && position - s <= 0) {
      passed = true;
      onPass?.();
    }
    const rig = rigs[active];
    if(rig.near&&rig.far){const dist=Math.abs(position-s);
      const show=nearReady && (rig.near.visible?dist<65:dist<53);rig.near.visible=show;rig.far.visible=!show;
    }
    const lane = 2.02;
    rig.group.position.copy(point(position, lane));
    const slope = point(position - 1, lane).sub(point(position + 1, lane));
    rig.group.rotation.set(
      -Math.atan2(slope.y, Math.hypot(slope.x, slope.z)),
      -angle(position),
      0,
      "YXZ",
    );
    rig.lamp.intensity = night ? 120 : 0;
    rig.beamMat.uniforms.uOpacity.value = night ? 0.11 : 0;
    rig.tailHaze.opacity = night ? 0.90 : 0;
    ray.copy(point(s,x));ray.y+=1.12;ray.sub(rig.group.position).applyQuaternion(lampInv.copy(rig.group.quaternion).invert());
    const optic=reflectorResponse(ray.length(),ray.x,ray.y-.64,ray.z-1.8);
    rig.haze.opacity=night?optic.halo*1.18:0;
    for(const sprite of rig.sprites)sprite.scale.set(optic.width*1.12,optic.height*1.12,1);

    if (rig.head) {
      rig.head.color.setHex(night ? rig.lampHex : 0x919495);
      rig.head.emissiveIntensity = night ? optic.face * 1.42 : 0;
    }
    if (rig.tail) rig.tail.emissiveIntensity = night ? 1.85 : 0.12;
    if (rig.blink) rig.blink.emissiveIntensity = night ? 1.05 : 0.08;
    if (
      !hit &&
      dt > 0 &&
      old > -4 &&
      position - s < 4 &&
      Math.abs(x - lane) < 1.68
    ) {
      hit = true;
      return true;
    }
    return false;
  };
}
