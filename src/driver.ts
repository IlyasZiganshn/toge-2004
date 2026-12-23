import {knitCuff} from "./knit-cuff";
import { twoBones,gripPose } from "./arm-ik";
import * as T from "three";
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
  // Directional woven twill, generated once in linear-intensity space on a tiling 96px repeat.
  const weave=new Uint8Array(96*96*4);
  for(let y=0;y<96;y++)for(let x=0;x<96;x++){const i=(x+y*96)*4;
    const warp=(x%4)<2,weft=(y%4)<2,diagonal=(Math.floor(x/4)+Math.floor(y/4))%3;
    const v=diagonal===0?(weft?248:194):(warp?240:189);weave[i]=weave[i+1]=weave[i+2]=v;weave[i+3]=255;}
  const twill=new T.DataTexture(weave,96,96);twill.wrapS=twill.wrapT=T.RepeatWrapping;twill.repeat.set(4,7);
  twill.magFilter=T.LinearFilter;twill.minFilter=T.LinearMipmapLinearFilter;twill.generateMipmaps=true;twill.needsUpdate=true;
  // Micrometre-scale epidermal furrows. The shape/vascular variation is baked
  // in the actual hand's linear vertex colours, not painted over as noise.
  const skinTile=new Uint8Array(128*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){const a=x*Math.PI/64,b=y*Math.PI/64;
    const p=Math.sin(a*7+b*3+.52*Math.sin(b*3))+.42*Math.sin(b*9-a*4)+.17*Math.cos(a*18+b*11);
    const j=(x+y*128)*4,v=Math.max(0,Math.min(255,144+36*p));skinTile[j]=skinTile[j+1]=skinTile[j+2]=v;skinTile[j+3]=255;}
  const epidermis=new T.DataTexture(skinTile,128,128);epidermis.wrapS=epidermis.wrapT=T.RepeatWrapping;epidermis.repeat.set(5,5);
  epidermis.minFilter=T.LinearMipmapLinearFilter;epidermis.magFilter=T.LinearFilter;epidermis.generateMipmaps=true;epidermis.needsUpdate=true;
  const palm = finish(0x16171b, 0.84, 0.0);
  // Apply crisp PBR micro-grain to imported Blender Driver.glb materials (no emissive glow!).
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material;
    if (!(m instanceof T.MeshStandardMaterial)) return;
    m.emissive.setHex(0x000000);
    m.emissiveIntensity = 0;
    m.bumpMap = grain;
    if(m.name==="Tenohira skin"){m.vertexColors=true;m.color.setRGB(.95,.91,.87);m.bumpMap=epidermis;m.bumpScale=.000055;m.roughness=.67;m.metalness=0;m.side=T.FrontSide;return;}
    if(m.name==="Translucent nail bed"||m.name==="Nail free margin"){m.bumpMap=null;m.roughness=m.name==="Nail free margin"?.56:.39;m.metalness=0;return;}
    if(m.name==="DriverJacket"||m.name==="SleeveCuff"){m.map=twill;m.bumpMap=twill;m.bumpScale=.00024;m.roughness=.94;return}
    if(m.name==="ExposedSkin"){m.bumpScale=.00012;m.roughness=.69;return;}
    if(m.name==="NaturalNail"){m.bumpScale=.00002;m.roughness=.41;return;}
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
  const root = new T.Group();root.name="Driver articulated body";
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
  const target = new T.Vector3();
  const rotation = new T.Quaternion();
  const shiftRotation = new T.Quaternion().setFromEuler(
    new T.Euler(0.38, -0.18, -0.58),
  );
  let selector:T.Object3D|undefined,brakeLever:T.Object3D|undefined;
  const worldContact=new T.Vector3(),wristOffset=new T.Vector3();
  const palmTwist=new T.Quaternion(), twistAxis=new T.Vector3(1,0,.28).normalize();
  const upperMat=finish(0x444b49,.93);upperMat.map=twill;upperMat.bumpMap=twill;upperMat.bumpScale=.00024;
  const binding=finish(0x363d3d,.91);binding.map=twill;binding.bumpMap=twill;binding.bumpScale=.00015;
  const arms = [-1, 1].map((side) => {
    // Wrap cloned glTF nodes so Meshopt quantization scale/translation inside them is NEVER overwritten!
    const hand = new T.Group();
    hand.add(gloveProto.clone(true));
    const arm = new T.Group();
    arm.add(sleeveProto.clone(true));
    root.add(hand, arm);
    // Driver.glb is authored directly in metres for the right hand; mirror X for left hand.
    hand.scale.set(side, 1, 1);
    hand.name="Driver grip "+side;arm.name="Driver forearm "+side;
    const upper=new T.Mesh(sections([[0,0,0,53,50],[14,0,0,57,55],[95,0,-1,63,61],[166,1,0,65,60],[238,0,0,63,59],[294,0,0,59,57]],true),upperMat);
    upper.scale.setScalar(.001);upper.name="Driver upper sleeve "+side;root.add(upper);
    const shoulder=new T.Vector3(side*.187,-.316,.062),pole=new T.Vector3(side*.37,-.65,.09);
    const elbow=new T.Vector3(),wrist=new T.Vector3(),requested=new T.Vector3(),direction=new T.Vector3();
    const morphs:{inf:number[];index:number}[]=[];hand.traverse(o=>{if(o instanceof T.Mesh&&o.morphTargetInfluences&&o.morphTargetDictionary&&o.morphTargetDictionary.Release!==undefined)morphs.push({inf:o.morphTargetInfluences,index:o.morphTargetDictionary.Release});});

    const bendCuff=knitCuff(root,side,upperMat,binding);
    return (turn: number, reach: number, brake: boolean) => {
      const {angle,lift,release}=gripPose(turn,side,side>0?T.MathUtils.smoothstep(reach,0,.26):0,side>0&&reach>.010);
      // Clear the upper wheel rim cleanly during hand-over-wheel transfers (ANI-003).
      hand.position
        .set(side * (0.178 + 0.028 * lift), -.001 + 0.014 * lift, -.003 + 0.052 * lift)
        .applyAxisAngle(axis, angle)
        .applyQuaternion(wheel)
        .add(hub);
      hand.quaternion
        .copy(wheel)
        .multiply(rotation.setFromAxisAngle(axis, angle))
        .multiply(palmTwist.setFromAxisAngle(twistAxis,side*(lift*.23+Math.sin(angle-.235*side)*.034)));
      if (side < 0 && reach > 0) {
        selector??=rig.getObjectByName("Selector");brakeLever??=rig.getObjectByName("Handbrake");
        const object=brake?brakeLever:selector;
        target.set(
          brake ? -0.265 : -0.359,
          brake ? -0.63 : -0.503,
          brake ? -0.155 : -0.31,
        );
        if(object){worldContact.set(0,brake?.076:.211,brake?-.177:0);object.localToWorld(worldContact);rig.worldToLocal(worldContact);target.copy(worldContact);}
        hand.position.lerp(target, reach);hand.position.y+=Math.sin(Math.PI*reach)*.040;
        hand.quaternion.slerp(shiftRotation, reach);
      }
      // Distal fingers loosen during transfer, then close around the actual lever.
      const open=Math.max(release,side<0?Math.sin(Math.PI*reach)*.95:0);
      for(const m of morphs)m.inf[m.index]=open;
      wristOffset.set(.018*side,-.034,.098).applyQuaternion(hand.quaternion);
      requested.copy(hand.position).add(wristOffset);
      twoBones(shoulder,requested,pole,.308,.285,elbow,wrist);
      if(wrist.distanceToSquared(requested)>1e-8)hand.position.add(direction.subVectors(wrist,requested));
      bendCuff(hand,wrist,elbow);direction.subVectors(elbow,wrist).normalize();arm.position.copy(wrist).addScaledVector(direction,.035);arm.scale.set(1,1,(.285-.035)/.34);arm.quaternion.setFromUnitVectors(axis,direction);
      upper.position.copy(elbow);upper.scale.set(.001,.001,.308/294);upper.quaternion.setFromUnitVectors(axis,direction.subVectors(shoulder,elbow).normalize());
    };
  });
  let brake=0,shiftPhase=1,previousShift=0;
  return (
    steer: number,
    enabled: boolean,
    shift: number,
    handbrake: boolean,
    gas: number,
    footBrake: number,
    dt:number,
  ) => {
    root.visible = enabled;
    if (!enabled) return;
    legs[1].position.x = T.MathUtils.lerp(
      legs[1].position.x,
      footBrake ? -0.114 : -0.02,
      0.23,
    );
    legs[1].position.z = -0.008 * (gas + footBrake);
    brake=T.MathUtils.damp(brake,handbrake?1:0,14,dt);
    if(shift>previousShift+.035)shiftPhase=0;
    previousShift=shift;shiftPhase=Math.min(1,shiftPhase+dt/.48);
    const travel=T.MathUtils.smoothstep(shiftPhase,0,.32)*(1-T.MathUtils.smoothstep(shiftPhase,.61,1));
    for(const arm of arms)arm(-2.42*steer,Math.max(travel,brake),brake>travel);
  };
}
