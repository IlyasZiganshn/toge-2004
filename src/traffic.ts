import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function coupe() {
  const group = new T.Group();
  const body = new T.MeshStandardMaterial({
    color: 0x8c9bad,
    roughness: 0.31,
    metalness: 0.37,
  });
  const glass = new T.MeshStandardMaterial({
    color: 0x15212d,
    roughness: 0.15,
  });
  const rubber = new T.MeshLambertMaterial({ color: 0x121213 });
  const chrome = new T.MeshStandardMaterial({
    color: 0xb7bac0,
    metalness: 0.3,
  });
  const head = new T.MeshBasicMaterial({ color: 0xfff7d9 });
  const tail = new T.MeshBasicMaterial({ color: 0xf52d1a });
  const blink = new T.MeshBasicMaterial({ color: 0xffa428 });
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  function part(m: T.Material, g: T.BufferGeometry) {
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m)!.push(g.index ? g.toNonIndexed() : g);
  }
  function box(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
  ) {
    part(m, new T.BoxGeometry(w, h, d).rotateZ(roll).translate(x, y, z));
  }
  function loft(m: T.Material, rows: number[][]) {
    const vertices: number[] = [];
    for (const [z, w, b, y, r] of rows) {
      for (const [u, v] of [
        [-w, b],
        [-w, y - r],
        [-w + r, y],
        [0, y + 0.025],
        [w - r, y],
        [w, y - r],
        [w, b],
      ])
        vertices.push(u, v, z);
    }
    const ix: number[] = [];
    for (let i = 7; i < vertices.length / 3; i++)
      if (i % 7 !== 0) ix.push(i - 8, i - 7, i, i - 8, i, i - 1);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(ix.reverse());
    g.computeVertexNormals();
    part(m, g);
  }
  loft(body, [
    [-2.14, 0.764, 0.27, 0.82, 0.08],
    [-1.85, 0.854, 0.2, 0.89, 0.066],
    [-1.23, 0.875, 0.2, 0.87, 0.08],
    [0, 0.84, 0.2, 0.823, 0.05],
    [1.3, 0.87, 0.2, 0.789, 0.06],
    [1.9, 0.84, 0.22, 0.74, 0.065],
    [2.13, 0.74, 0.25, 0.66, 0.07],
  ]);
  loft(glass, [
    [-1.62, 0.77, 0.78, 0.86, 0.07],
    [-0.8, 0.697, 0.8, 1.31, 0.09],
    [-0.53, 0.69, 0.8, 1.37, 0.09],
    [0.22, 0.689, 0.78, 1.34, 0.089],
    [1.01, 0.77, 0.75, 0.795, 0.04],
  ]);
  loft(body, [
    [-0.81, 0.711, 1.29, 1.33, 0.035],
    [-0.55, 0.708, 1.35, 1.394, 0.035],
    [0.2, 0.702, 1.319, 1.36, 0.038],
    [0.32, 0.684, 1.273, 1.287, 0.01],
  ]);
  box(body, 0, 0.49, 2.12, 1.49, 0.36, 0.06);
  box(body, 0, 0.55, -2.13, 1.52, 0.56, 0.04);
  box(body, 0, 0.315, 2.121, 1.52, 0.19, 0.11);
  box(rubber, 0, 0.31, 2.183, 1.25, 0.12, 0.02);
  box(rubber, 0, 0.593, 2.162, 0.621, 0.12, 0.03);
  box(chrome, 0, 0.423, 2.19, 0.339, 0.17, 0.028);
  for (let j = 0; j < 4; j++)
    box(glass, j * 0.063 - 0.098, 0.405, 2.207, 0.033, 0.058, 0.01);
  for (const d of [-1, 1]) {
    box(head, 0.519 * d, 0.59, 2.163, 0.38, 0.13, 0.042, 0.058 * d);
    box(blink, 0.728 * d, 0.61, 2.16, 0.056, 0.117, 0.041);
    box(tail, 0.53 * d, 0.68, -2.157, 0.414, 0.166, 0.057);
    box(body, 0.88 * d, 0.918, 0.626, 0.227, 0.109, 0.169);
    box(body, 0.69 * d, 1.064, -0.406, 0.045, 0.544, 0.064, -0.07 * d);
    box(chrome, 0.851 * d, 0.731, -0.473, 0.038, 0.036, 0.18);
    for (const z of [-1.38, 1.369]) {
      for (const [mat, r, x] of [
        [rubber, 0.324, 0.818],
        [chrome, 0.221, 0.919],
        [glass, 0.165, 0.925],
        [chrome, 0.06, 0.94],
      ] as const)
        part(
          mat,
          new T.CylinderGeometry(r, r, mat === rubber ? 0.195 : 0.021, 24)
            .rotateZ(Math.PI / 2)
            .translate(x * d, 0.321, z),
        );
      for (let i = 0; i < 5; i++)
        part(
          chrome,
          new T.BoxGeometry(0.021, 0.39, 0.028)
            .rotateX((i * Math.PI) / 5)
            .translate(0.94 * d, 0.321, z),
        );
    }
  }
  for (const [mat, arr] of parts) {
    arr.forEach((g) => g.deleteAttribute("uv"));
    const merged = mergeGeometries(arr);
    if (merged) group.add(new T.Mesh(merged, mat));
  }
  const lamp = new T.SpotLight(0xfff2d3, 230, 44, 0.48, 0.77, 1.47);
  lamp.position.set(0, 0.62, 2.36);
  lamp.target.position.set(0, -0.44, 14);
  group.add(lamp, lamp.target);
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
  const haze = new T.SpriteMaterial({
    map: new T.CanvasTexture(c),
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  });
  for (const side of [-1, 1]) {
    const halo = new T.Sprite(haze);
    halo.position.set(side * 0.548, 0.61, 2.24);
    halo.scale.set(4, 2.7, 1);
    group.add(halo);
  }
  return { group, body, haze, lamp, head };
}

export function traffic(
  scene: T.Scene,
  point: (s: number, x: number) => T.Vector3,
  angle: (s: number) => number,
) {
  const { group, body, haze, lamp, head } = coupe();
  scene.add(group);
  let position = 90,
    hit = false,
    index = 0,
    prev = 0;
  return (s: number, x: number, dt: number, night: boolean) => {
    if (s < prev - 15) {
      position = s + 90;
      hit = false;
    }
    prev = s;
    const old = position - s;
    position -= dt * (night ? 11.3 : 14.6);
    if (position < s - 68 || position > s + 430) {
      index++;
      body.color.setHex([0x87281e, 0x375962, 0x847568, 0xbdbdb6][index % 4]);
      position = s + 215 + (index % 4) * 32;
      hit = false;
    }
    const lane = 1.63;
    group.position.copy(point(position, lane));
    const slope = point(position - 1, lane).sub(point(position + 1, lane));
    group.rotation.set(
      -Math.atan2(slope.y, Math.hypot(slope.x, slope.z)),
      -angle(position),
      0,
      "YXZ",
    );
    lamp.intensity = night ? 230 : 0;
    haze.opacity = night ? 1 : 0;
    head.color.setHex(night ? 0xfff7db : 0x919495);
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
