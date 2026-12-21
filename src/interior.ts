import * as T from "three";
import {asset} from "./assets"
import cabin from "../models/packed/Cabin.glb?url&inline";

export async function interior(rig: T.Group) {
  const scene=await asset(cabin);
  const selector = scene.getObjectByName("Selector")!,
    brake = scene.getObjectByName("Handbrake")!;
  rig.add(scene);
  const grain = new Uint8Array(256 * 256);
  let r = 75;
  for (let i = 0; i < grain.length; i++)
    grain[i] = (r = (r * 16807) % 2147483647) % 255;
  const texture = new T.DataTexture(grain, 256, 256, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.needsUpdate = true;
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const mat = obj.material as T.MeshStandardMaterial;
    mat.side = T.FrontSide;
    if (mat.metalness > 0.2) {
      mat.emissive.setHex(0x17191c);
      return;
    }
    const pos = obj.geometry.getAttribute("position");
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + pos.getY(i) * 0.62) * 3.25;
      uv[i * 2 + 1] = (pos.getZ(i) - pos.getY(i) * 0.71) * 3.25;
    }
    obj.geometry.setAttribute("uv", new T.BufferAttribute(uv, 2));
    mat.bumpMap = texture;
    mat.bumpScale = 0.00016;
  });
  return (dt: number, gear: number, shift: number, hand: boolean) => {
    const engaged = 1 - Math.sin((Math.PI * shift) / 0.21);
    selector.rotation.x = T.MathUtils.damp(
      selector.rotation.x,
      (gear % 2 ? -1 : 1) * 0.12 * engaged,
      22,
      dt,
    );
    selector.rotation.z = T.MathUtils.damp(
      selector.rotation.z,
      (1 - Math.floor((gear - 1) / 2)) * 0.116,
      16,
      dt,
    );
    brake.rotation.x = T.MathUtils.damp(
      brake.rotation.x,
      hand ? 0.31 : 0,
      14,
      dt,
    );
  };
}
