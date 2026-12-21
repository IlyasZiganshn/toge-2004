import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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

export function driver(rig: T.Group) {
  const pixels = new Uint8Array(256 * 256 * 4);
  let n = 731;
  for (let i = 0; i < pixels.length; i += 4) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = n >>> 24;
    pixels[i + 3] = 255;
  }
  const grain = new T.DataTexture(pixels, 256, 256);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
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
  const leather = finish(0x232429, 0.62, 0.04),
    palm = finish(0x16171b, 0.84, 0.0),
    accent = finish(0x7e231d, 0.64, 0.02),
    thread = finish(0x9a8c70, 0.78, 0.0),
    jacket = finish(0x1f242c, 0.92, 0.0);
  const sheets = new Map<T.Material, T.BufferGeometry[]>();
  function patch(m: T.Material, g: T.BufferGeometry) {
    if (!sheets.has(m)) sheets.set(m, []);
    sheets.get(m)!.push(g);
  }
  patch(
    leather,
    sections([
      [-8, 27, -1, 1, 28],
      [-2, 29, -1, 7, 39],
      [10, 32, -3, 11, 46],
      [22, 26, -5, 17, 46],
      [36, 19, -8, 23, 44],
      [54, 15, -14, 25, 41],
      [69, 16, -22, 25, 39],
      [82, 17, -28, 25, 36],
      [96, 17, -34, 25, 35],
    ]),
  );
  // Separate flexed phalanges curl over and behind the rim.
  for (let i = 0; i < 4; i++) {
    const y = 33 - i * 22;
    const start = 28 - i * 1.6;
    const bend = i === 3 ? 6 : 0;
    const r = [11.4, 11.6, 10.7, 9.8][i];
    patch(
      leather,
      sweep(
        [
          [start, y - 6, 33],
          [30, y - 2, 13],
          [26, y, -4],
          [18, y, -19],
          [-2, y, -26],
          [-20 + bend, y, -20],
          [-27 + bend, y, -8],
          [-26 + bend, y, -4],
        ],
        r,
        [0.81, 0.97, 1, 0.95, 0.99, 0.91, 0.85, 0.78, 0.04],
      ),
    );
    patch(
      palm,
      sweep(
        [
          [start + 3, y - 5, 29],
          [36, y - 2, 10],
          [32, y, -7],
          [25, y, -17],
        ],
        r * 0.54,
        [0.04, 1, 0.98, 0.08],
      ),
    );
    if (i < 3)
      patch(
        accent,
        sweep(
          [
            [35, y - 11, 19],
            [31, y - 11, -1],
            [25, y - 11, -14],
          ],
          0.95,
        ),
      );
  }
  // Thenar pad and thumb with reinforced inside seam.
  patch(
    palm,
    sweep(
      [
        [18, -16, 63],
        [4, -6, 46],
        [-10, 8, 31],
        [-17, 19, 23],
        [-22, 30, 15],
        [-24, 37, 4],
        [-24, 38, -1],
      ],
      15,
      [0.6, 1.45, 1.38, 1.22, 1.02, 0.94, 0.82, 0.025],
    ),
  );
  patch(
    leather,
    sweep(
      [
        [5, 9, 52],
        [-10, 22, 36],
        [-19, 27, 27],
        [-22, 35, 14],
        [-26, 38, 3],
      ],
      9,
      [0.14, 1, 1.11, 0.98, 0.08],
    ),
  );
  patch(
    thread,
    sweep(
      [
        [-17, 7, 44],
        [-24, 17, 36],
        [-31, 26, 24],
        [-32, 34, 13],
      ],
      0.74,
    ),
  );
  patch(
    accent,
    sweep(
      [
        [30, 35, 16],
        [26, 34, 31],
        [22, 26, 52],
        [21, 13, 72],
        [21, 3, 88],
      ],
      2.5,
    ),
  );
  patch(
    thread,
    sweep(
      [
        [36, 32, 17],
        [30, 32, 33],
        [27, 23, 53],
        [27, 11, 71],
        [27, 1, 88],
      ],
      0.79,
    ),
  );
  // Gathered cuff, glove fastening and woven edge.
  patch(
    palm,
    sections([
      [74, 16, -24, 24, 36],
      [77, 16, -25, 29, 41],
      [87, 17, -30, 29, 41],
      [99, 18, -35, 31, 41],
      [106, 18, -39, 29, 39],
    ]),
  );
  patch(
    accent,
    sections([
      [78, 16, -25, 29.5, 41.5],
      [82, 16, -27, 29.5, 41.5],
    ]),
  );
  patch(
    thread,
    sections([
      [85, 17, -29, 29.5, 41.5],
      [86, 17, -29, 29.5, 41.5],
    ]),
  );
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
  const glove = new T.Group();
  sheets.forEach((gs, mat) => glove.add(new T.Mesh(mergeGeometries(gs), mat)));
  const sleeve = sections(
    [
      [0, 0, 0, 27, 29],
      [14, 0, 0, 37, 41],
      [22, 0, 0, 36, 40],
      [28, 0, 0, 44, 48],
      [42, 0, 0, 43, 46],
      [48, 0, 0, 48, 49],
      [63, 0, 0, 47, 49],
      [73, 0, 0, 53, 53],
      [86, 0, 0, 51, 54],
      [114, 0, 0, 53, 55],
      [122, 0, 0, 56, 59],
      [148, 0, 0, 53, 56],
      [176, 0, 0, 57, 57],
      [212, 0, 0, 54, 57],
      [232, 0, 0, 61, 62],
      [268, 0, 0, 53, 56],
      [300, 0, 0, 56, 55],
      [338, 0, 0, 55, 54],
    ],
    true,
  );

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
  const arms = [-1, 1].map((side) => {
    const hand = glove.clone();
    const arm = new T.Mesh(sleeve, jacket);
    root.add(hand, arm);
    hand.scale.set(0.001 * side, 0.001, 0.001);
    const elbow = new T.Vector3();
    return (turn: number, reach: number, brake: boolean) => {
      const local = turn * side;
      // Release the trailing hand, lift over the rim and grip again on large turns.
      const slip = T.MathUtils.smoothstep(Math.abs(turn), 1.04, 1.95);
      const angle = (0.235 + local - Math.sign(local) * slip * 1.93) * side;
      const lift = Math.sin(slip * Math.PI);
      hand.position
        .set(side * (0.178 + 0.037 * lift), 0, 0.058 * lift)
        .applyAxisAngle(axis, angle)
        .applyQuaternion(wheel)
        .add(hub);
      hand.quaternion
        .copy(wheel)
        .multiply(rotation.setFromAxisAngle(axis, angle));
      if (side < 0 && reach > 0) {
        target.set(
          brake ? -0.265 : -0.359,
          brake ? -0.63 : -0.503,
          brake ? -0.155 : -0.31,
        );
        hand.position.lerp(target, reach);
        hand.quaternion.slerp(shiftRotation, reach);
      }
      arm.position
        .set(0.017 * side, -0.028, 0.075)
        .applyQuaternion(hand.quaternion)
        .add(hand.position);
      elbow.set(0.239 * side, -0.53, -0.031).sub(arm.position);
      arm.scale.set(0.001, 0.001, elbow.length() / 338);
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
  ) => {
    root.visible = enabled;
    if (!enabled) return;
    legs[1].position.x = T.MathUtils.lerp(
      legs[1].position.x,
      footBrake ? -0.114 : -0.02,
      0.23,
    );
    legs[1].position.z = -0.008 * (gas + footBrake);
    brake = T.MathUtils.lerp(brake, handbrake ? 1 : 0, 0.2);
    const travel = Math.sin(Math.PI * T.MathUtils.clamp(shift / 0.21, 0, 1));
    for (const arm of arms)
      arm(-2.42 * steer, Math.max(travel, brake), brake > 0.1);
  };
}
