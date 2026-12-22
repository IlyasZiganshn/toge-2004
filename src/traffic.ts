import * as T from "three";
import { asset } from "./assets";
import { trafficLampGlow } from "./night-balance";
import coupeUrl from "../models/packed/Coupe.glb?url&inline";
import keiUrl from "../models/packed/Kei.glb?url&inline";

type CarRig = {
  group: T.Group;
  body?: T.MeshStandardMaterial;
  head?: T.MeshStandardMaterial;
  tail?: T.MeshStandardMaterial;
  blink?: T.MeshStandardMaterial;
  haze: T.SpriteMaterial;
  lamps: T.SpotLight[];
  colors: number[];
};

function makeRig(
  model: T.Group,
  haloTex: T.Texture,
  colors: number[],
  haloX: number,
  haloY: number,
  haloZ: number,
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
    if (mat.name === "Coupe Paint") body = mat;
    else if (mat.name === "Coupe Head") head = mat;
    else if (mat.name === "Coupe Tail") tail = mat;
    else if (mat.name === "Coupe Amber") blink = mat;
  });
  const lamps = [-1,1].map(side=>{
    const lamp = new T.SpotLight(0xffeed1,0,43,.405,.88,1.84);
    lamp.position.set(side*haloX, haloY+.015,haloZ+.12);
    lamp.target.position.set(side*(haloX+.38)+.25,side>0?-.28:-.54,15);
    group.add(lamp,lamp.target);
    return lamp;
  });
  const haze = new T.SpriteMaterial({
    map: haloTex,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  });
  for (const side of [-1, 1]) {
    const halo = new T.Sprite(haze);
    halo.position.set(side * haloX, haloY, haloZ);
    halo.scale.set(1.9, 1.24, 1);
    group.add(halo);
  }
  return { group, body, haze, lamps, head, tail, blink, colors };
}

export async function traffic(
  scene: T.Scene,
  point: (s: number, x: number) => T.Vector3,
  angle: (s: number) => number,
  onPass?: () => void,
) {
  const [coupeModel, keiModel] = await Promise.all([
    asset(coupeUrl),
    asset(keiUrl),
  ]);
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#ffffffff");
  g.addColorStop(0.09, "#ffffdcad");
  g.addColorStop(0.3, "#ffe9bf42");
  g.addColorStop(1, "#ffd99b00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const haloTex = new T.CanvasTexture(c);
  const rigs = [
    makeRig(
      coupeModel,
      haloTex,
      [0x87281e, 0x375962, 0x847568, 0xbdbdb6],
      0.52,
      0.59,
      2.24,
    ),
    makeRig(
      keiModel,
      haloTex,
      [0xd4d2c6, 0x62827a, 0xa84f3c, 0x6a7890],
      0.48,
      0.66,
      1.78,
    ),
  ];
  for (const r of rigs) {
    r.group.visible = false;
    scene.add(r.group);
  }
  rigs[0].group.visible = true;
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
    const lane = 2.02;
    rig.group.position.copy(point(position, lane));
    const slope = point(position - 1, lane).sub(point(position + 1, lane));
    rig.group.rotation.set(
      -Math.atan2(slope.y, Math.hypot(slope.x, slope.z)),
      -angle(position),
      0,
      "YXZ",
    );
    for(const lamp of rig.lamps)lamp.intensity = night ? 126 : 0;
    rig.haze.opacity = night ? trafficLampGlow(position - s) : 0;
    if (rig.head) {
      rig.head.color.setHex(night ? 0xfff7db : 0x919495);
      rig.head.emissiveIntensity = night ? 1.4 : 0;
    }
    if (rig.tail) rig.tail.emissiveIntensity = night ? 1.25 : 0.12;
    if (rig.blink) rig.blink.emissiveIntensity = night ? 0.9 : 0.08;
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
