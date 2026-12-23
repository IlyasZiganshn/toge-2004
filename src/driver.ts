import {GripCycle,wheelAngle} from "./grip";
import { shiftDuration } from "./vehicle";
﻿import * as T from "three";
import { asset } from "./assets";
import driverUrl from "../models/packed/Driver.glb?url&inline";

// Glove patterns are in millimetres. The right glove is mirrored at the left wrist.
type Section = [number, number, number, number, number];
function sections(rows: Section[], fabric = false) {
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const sides = 32;
  rows.forEach(([z, x, y, rx, ry], i) => {
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides;
      const fold = fabric
        ? 1 +
          0.043 * Math.sin(7 * a + i * 0.41) +
          0.035 * Math.sin(4 * a - i * 0.65)
        : 1;
      const crinkle = fabric ? Math.sin(a * 3 + i * 0.32) * 3 : 0;
      pos.push(
        x + rx * Math.cos(a) * fold,
        y + ry * Math.sin(a) * fold,
        z + crinkle,
      );
      uv.push(j / sides, i / rows.length);
      if (!i) continue;
      const p = (i - 1) * sides + j,
        q = (i - 1) * sides + ((j + 1) % sides);
      indices.push(p, q, p + sides, p + sides, q, q + sides);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function sweep(points: number[][], radius: number, ratios?: number[]) {
  const path = new T.CatmullRomCurve3(
    points.map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  const steps = points.length * 4;
  const tube = new T.TubeGeometry(path, steps, radius, 10);
  if (ratios) {
    const pos = tube.getAttribute("position");
    const v = new T.Vector3();
    for (let j = 0; j <= steps; j++) {
      const center = path.getPointAt(j / steps);
      const u = ((ratios.length - 1) * j) / steps;
      const i = Math.min(ratios.length - 2, Math.floor(u));
      const weight = T.MathUtils.lerp(ratios[i], ratios[i + 1], u - i);
      for (let k = 0; k <= 10; k++) {
        const idx = j * 11 + k;
        v.fromBufferAttribute(pos, idx)
          .sub(center)
          .multiplyScalar(weight)
          .add(center);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    tube.computeVertexNormals();
  }
  return tube;
}

export async function driver(rig: T.Group) {
  const model = await asset(driverUrl);
  const pixels = new Uint8Array(256 * 256 * 4);
  let n = 731;
  for (let i = 0; i < pixels.length; i += 4) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = n >>> 24;
    pixels[i + 3] = 255;
  }
  const grain = new T.DataTexture(pixels, 256, 256);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(3, 3);
  grain.magFilter = T.LinearFilter;
  grain.minFilter = T.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  const finish = (color: number, roughness: number, metalness = 0.0) =>
    new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      bumpMap: grain,
      bumpScale: 0.00055,
      emissive: color,
      emissiveIntensity: 0.0,
    });
  const palm = finish(0x16171b, 0.84, 0.0);
  // Apply crisp PBR micro-grain to imported Blender Driver.glb materials (no emissive glow!).
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material;
    if (!(m instanceof T.MeshStandardMaterial)) return;
    m.emissive.setHex(0x472718);
    m.emissiveIntensity = .085;
    m.bumpMap = grain;
    if (m.name === "GloveLeather") {
      m.bumpScale = 0.00085;
      m.roughness = 0.56;
    } else if (m.name === "GloveSuede" || m.name === "DriverJacket") {
      m.bumpScale = 0.0012;
      m.roughness = 0.90;
    } else if (m.name === "GloveKnuckle") {
      m.bumpScale = 0.00035;
      m.roughness = 0.34;
    } else {
      m.bumpScale = 0.00055;
    }
  });
  const gloveProto = model.getObjectByName("Glove");
  const sleeveProto = model.getObjectByName("Sleeve");
  if (!gloveProto || !sleeveProto) throw new Error("Missing Glove/Sleeve in Driver.glb");
  const root = new T.Group();
  const jeans = finish(0x272b37, 0.92);
  const legs = [-1, 1].map((side) => {
    const leg = new T.Mesh(
      sections(
        [
          [-623, 113, -827, 42, 32],
          [-605, 115, -804, 51, 41],
          [-582, 116, -764, 54, 53],
          [-567, 119, -753, 58, 50],
          [-559, 121, -731, 52, 57],
          [-520, 125, -691, 55, 62],
          [-488, 127, -651, 57, 70],
          [-462, 129, -620, 63, 73],
          [-434, 130, -600, 59, 68],
          [-411, 132, -585, 62, 72],
          [-378, 132, -573, 62, 75],
          [-347, 131, -572, 67, 71],
          [-313, 129, -578, 64, 68],
          [-294, 126, -586, 70, 73],
          [-264, 124, -596, 68, 70],
          [-219, 118, -610, 75, 79],
          [-172, 111, -616, 83, 86],
          [-151, 107, -618, 84, 80],
          [-130, 104, -618, 81, 82],
          [-97, 100, -619, 84, 92],
          [-24, 94, -622, 89, 95],
          [68, 90, -626, 94, 99],
          [94, 88, -630, 87, 82],
        ],
        true,
      ),
      jeans,
    );
    leg.scale.set(0.001 * side, 0.001, 0.001);
    const shoe = new T.Mesh(
      sections([
        [-757, 104, -812, 4, 5],
        [-735, 105, -813, 42, 32],
        [-697, 108, -835, 52, 46],
        [-623, 112, -847, 48, 52],
        [-582, 115, -850, 45, 46],
        [-542, 115, -855, 41, 43],
        [-527, 115, -856, 7, 9],
      ]),
      palm,
    );
    shoe.scale.copy(leg.scale);
    root.add(leg, shoe);
    return shoe;
  });

  rig.add(root);
  const wheel = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    -0.386,
  );
  const hub = new T.Vector3(0, -0.362, -0.493);
  const axis = new T.Vector3(0, 0, 1);
  const brakeRotation = new T.Quaternion().setFromEuler(new T.Euler(-1.12,.04,-.32));
  const gripRotation = new T.Quaternion();
  const target = new T.Vector3();
  const rotation = new T.Quaternion();
  const shiftRotation = new T.Quaternion().setFromEuler(
    new T.Euler(-1.12, .28, -.46),
  );
  const cycle=new GripCycle();
  const arms = [-1, 1].map((side,index) => {
    // Wrap cloned glTF nodes so Meshopt quantization scale/translation inside them is NEVER overwritten!
    const hand = new T.Group();
    hand.name=side<0?"DriverLeftGrip":"DriverRightGrip";
    hand.add(gloveProto.clone(true));
    const arm = new T.Group();
    arm.add(sleeveProto.clone(true));
    root.add(hand, arm);
    // Driver.glb is authored directly in metres for the right hand; mirror X for left hand.
    hand.scale.set(side, 1, 1);
    const elbow = new T.Vector3();
    return (turn: number, reach: number) => {
      const local = turn * side;
      const slip=cycle.offset(index);
      const angle=(.51+local-slip*1.93)*side;
      const lift=Math.sin(Math.abs(slip)*Math.PI)*(side===1?1-reach:1);
      hand.position
        .set(side * (0.178 + 0.037 * lift), 0, 0.058 * lift)
        .applyAxisAngle(axis, angle)
        .applyQuaternion(wheel)
        .add(hub);
      hand.quaternion
        .copy(wheel)
        .multiply(rotation.setFromAxisAngle(axis, angle));
      if (side < 0 && reach > 0) {
        hand.position.lerp(target, reach);
        hand.position.z += .065 * Math.sin(Math.PI * reach);
        hand.quaternion.slerp(gripRotation, reach);
      }
      arm.position
        .set(0.017 * side, -0.028, 0.075)
        .applyQuaternion(hand.quaternion)
        .add(hand.position);
      elbow.set(0.239 * side, -0.53, -0.031).sub(arm.position);
      arm.scale.set(1, 1, elbow.length() / 0.34);
      arm.quaternion.setFromUnitVectors(axis, elbow.normalize());
    };
  });
  let brake = 0;
  return (
    steer: number,
    enabled: boolean,
    shift: number,
    handbrake: boolean,
    gas: number,
    footBrake: number,
    grips: {selector:T.Vector3,brake:T.Vector3},
    dt: number,
    clutchPedal:number,
  ) => {
    root.visible = enabled;
    if (!enabled) return;
    legs[0].position.z=T.MathUtils.damp(legs[0].position.z,-.043*clutchPedal,14,dt);
    legs[1].position.x = T.MathUtils.lerp(
      legs[1].position.x,
      footBrake ? -0.114 : -0.02,
      1-Math.exp(-dt*16),
    );
    legs[1].position.z = -0.008 * (gas + footBrake);

    brake = T.MathUtils.damp(brake, handbrake ? 1 : 0, 13, dt);
    const phase = 1 - shift / shiftDuration;
    const travel = T.MathUtils.smoothstep(phase,0,.32)*(1-T.MathUtils.smoothstep(phase,.68,1));
    const reach=brake+travel*(1-brake);
    const bias=reach>.0001?brake/reach:0;
    target.copy(grips.selector).lerp(grips.brake,bias);
    target.y+=.009*(1-bias);
    gripRotation.copy(shiftRotation).slerp(brakeRotation,bias);
    cycle.step(steer,dt);
    for(const arm of arms)arm(wheelAngle(steer),reach);
  };
}
