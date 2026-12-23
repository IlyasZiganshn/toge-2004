import { shiftDuration } from "./vehicle";
import * as T from "three";
import {asset} from "./assets"
import cabin from "../models/packed/Cabin.glb?url&inline";

export async function interior(rig: T.Group) {
  const scene=await asset(cabin);
  const seat=scene.getObjectByName("DriverSeat")!;
  const selector = scene.getObjectByName("Selector")!,
    brake = scene.getObjectByName("Handbrake")!;
  rig.add(scene);
  const makeInteriorMap = (kind: "cloth" | "leather" | "nickel") => {
    const size = 128;
    const data = new Uint8Array(size * size * 4);
    let rng = 75;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        rng = (rng * 16807) % 2147483647;
        const turbulence = (rng % 251) / 250 - .5;
        const fiberX = Math.cos((x + .34 * Math.sin(y * .19635)) * Math.PI / 4);
        const fiberY = Math.cos(y * Math.PI / 4);
        const interlace = ((x >> 2) + (y >> 2)) % 2 === 0;
        const structure = kind === "cloth"
          ? (interlace ? fiberX * .92 + fiberY * .48 : fiberX * .48 + fiberY * .92)
          : kind === "nickel"
            ? fiberY * .48 + Math.sin(y * Math.PI * .21875) * .32
            : Math.cos(x * Math.PI / 8 + Math.sin(y * Math.PI / 16)) * fiberY * .43;
        const value = Math.round(128 + structure * 39 + turbulence * 29);
        const i = (y * size + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = value;
        data[i + 3] = 255;
      }
    }
    const map = new T.DataTexture(data, size, size);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  };
  const textile = makeInteriorMap("cloth");
  const leather = makeInteriorMap("leather");
  const brushed = makeInteriorMap("nickel");
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof T.MeshStandardMaterial)) return;
    mat.side = T.FrontSide;
    const isCloth = mat.name === "Indigo suede" || mat.name === "Charcoal rib";
    const isMetal = mat.metalness > 0.2;
    if (!isMetal && mat.name !== "Ink leather" && !isCloth) return;

    const pos = obj.geometry.getAttribute("position");
    const uv = new Float32Array(pos.count * 2);
    // Meter-scaled local projection keeps repeated detail consistent across trim pieces.
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + pos.getY(i) * 0.62) * 3.25;
      uv[i * 2 + 1] = (pos.getZ(i) - pos.getY(i) * 0.71) * 3.25;
    }
    obj.geometry.setAttribute("uv", new T.BufferAttribute(uv, 2));
    mat.bumpMap = isMetal ? brushed : isCloth ? textile : leather;
    mat.bumpScale = isMetal ? .00024 : isCloth ? .00125 : .00072;
    mat.roughness = isMetal ? .39 : isCloth ? .91 : .7;
  });
  const grips = {selector:new T.Vector3(),brake:new T.Vector3()};

  return (dt: number, gear: number, shift: number, hand: boolean, oldGear: number, seatZ:number, seatY:number) => {
    seat.position.set(0,seatY,seatZ);
    const phase = 1 - shift / shiftDuration;
    const fore = (g:number) => g<0?0:(g % 2 ? -1 : 1)*.12;
    const gate = (g:number) => g<0?0:(1 - Math.floor((g-1)/2))*.116;
    selector.rotation.x = fore(oldGear)*(1-T.MathUtils.smoothstep(phase,.32,.49))
      + fore(gear)*T.MathUtils.smoothstep(phase,.51,.68);
    selector.rotation.z = T.MathUtils.lerp(gate(oldGear),gate(gear),T.MathUtils.smoothstep(phase,.42,.58));
    brake.rotation.x = T.MathUtils.damp(
      brake.rotation.x,
      hand ? 0.31 : 0,
      14,
      dt,
    );
    grips.selector.set(0,.213,0).applyQuaternion(selector.quaternion).add(selector.position);
    grips.brake.set(0,.073,-.18).applyQuaternion(brake.quaternion).add(brake.position);
    return grips;
  };
}
