/** Cached loader for Poly Haven CC0 photogrammetric PBR texture packs in public/textures/. */
import * as T from "three";

const loader = new T.TextureLoader();

export type PBRSet = {
  map: T.Texture;
  normalMap: T.Texture;
  roughnessMap: T.Texture;
  aoMap: T.Texture;
};

function loadTex(url: string, srgb: boolean, rx: number, ry: number): T.Texture {
  const sources=(globalThis as typeof globalThis & {togePortableTextures?:Record<string,string>}).togePortableTextures;
  const t = loader.load(sources?.[url] ?? url);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  return t;
}

export function loadPBR(
  prefix: "asphalt" | "bark" | "concrete" | "ground" | "leather",
  rx = 1,
  ry = 1,
): PBRSet {
  return {
    map: loadTex(`./textures/${prefix}_diff.jpg`, true, rx, ry),
    normalMap: loadTex(`./textures/${prefix}_nor.jpg`, false, rx, ry),
    roughnessMap: loadTex(`./textures/${prefix}_rough.jpg`, false, rx, ry),
    aoMap: loadTex(`./textures/${prefix}_ao.jpg`, false, rx, ry),
  };
}
