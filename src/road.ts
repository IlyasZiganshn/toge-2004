import * as T from "three";
const { sin, cos } = Math;
export function route(seed: number) {
  const phase = (seed % 97) / 17 + (seed - 2004) * 0.000071;
  function angle(s: number) {
    return (
      0.66 * sin(s / 74 + phase) +
      0.36 * sin(s / 33) +
      0.21 * sin(s / 19 + phase * 0.2)
    );
  }
  function height(s: number) {
    return 4 * sin(s / 86) + 2 * cos(s / 49 + phase);
  }
  // Ring buffer with enough margin for the rear camera and streamed chunks.
  const pts = Array.from({ length: 2048 }, () => new T.Vector3());
  let end = 0;
  function point(s: number, x = 0) {
    const j = Math.floor(s) + 512;
    if (j <= end - pts.length) {
      end = 0;
      pts[0].set(0, 0, 0);
    }
    while (end <= j) {
      const a = angle(end - 511.5),
        prev = pts[end % 2048];
      pts[++end % 2048].set(prev.x + sin(a), 0, prev.z - cos(a));
    }
    const a = angle(s),
      p = pts[j % 2048].clone().lerp(pts[(j + 1) % 2048], s - Math.floor(s));
    return p.add(new T.Vector3(x * cos(a), height(s), x * sin(a)));
  }
  return { angle, height, point };
}
export function road(scene: T.Scene, point: ReturnType<typeof route>["point"]) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d")!,
    data = ctx.createImageData(512, 1024);
  let r = 42;
  function rnd() {
    return (r = (r * 16807) % 2147483647) / 2147483647;
  }
  for (let i = 0; i < data.data.length; i += 4) {
    let x = (i / 4) % 512,
      y = Math.floor(i / 2048),
      n =
        54 +
        rnd() * 52 +
        7 * sin(x * 0.23 + sin(y * 0.013)) +
        6 * cos(y * 0.06 + x * 0.012) -
        14 * cos((x * Math.PI) / 64);
    if (Math.abs(x - 256) < 4) n = 174 + rnd() * 65;
    let line = Math.abs(x - 256) < 4;
    if (Math.abs(Math.abs(x - 256) - 224) < 5) n += 130;
    data.data.set([n, line ? n * 0.65 : n + 2, line ? 35 : n + 4, 255], i);
  }
  ctx.putImageData(data, 0, 0);
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    let x = rnd() * 512,
      y = rnd() * 1024;
    ctx.moveTo(x, y);
    for (let j = 0; j < 15; j++)
      ctx.lineTo((x += rnd() * 10 - 4), (y += rnd() * 8));
    ctx.strokeStyle = "#14151a60";
    ctx.stroke();
  }
  let map = new T.CanvasTexture(c);
  map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  let asphalt = new T.MeshStandardMaterial({ map }),
    earth = new T.MeshStandardMaterial({ color: 0x39402b, side: T.DoubleSide }),
    rail = new T.MeshStandardMaterial({ color: 0xd4d5cb, side: T.DoubleSide }),
    amber = new T.MeshBasicMaterial({ color: 0xffad44 });
  const bayMap = map.clone();
  bayMap.repeat.x = 0.26;
  bayMap.offset.x = 0.12;
  const bay = new T.MeshStandardMaterial({ map: bayMap });
  const chunks = new Map<number, T.Group>();
  function chunk(k: number) {
    let g = new T.Group();
    function strip(profile: number[][], mat: T.Material, step = 2) {
      const pos: number[] = [],
        uv: number[] = [],
        ix: number[] = [];
      for (let i = 0; i <= 64; i += step)
        profile.forEach(([x, h], j) => {
          let p = point(k * 64 + i, x),
            n = pos.length / 3,
            m = profile.length;
          pos.push(p.x, p.y + h, p.z);
          uv.push(j, i / 16);
          if (i && j) ix.push(n - m - 1, n - m, n, n - m - 1, n, n - 1);
        });
      let a = new T.BufferGeometry();
      a.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      a.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      a.setIndex(ix);
      a.computeVertexNormals();
      g.add(new T.Mesh(a, mat));
    }
    strip(
      [
        [-3.5, 0],
        [3.5, 0],
      ],
      asphalt,
    );
    strip(
      [
        [-27, -11.45],
        [-8, -0.05],
        [8, -0.05],
        [26, 10.75],
      ],
      earth,
    );
    if (k % 10 === 7 || k % 10 === 8) {
      const arch = Array.from({ length: 21 }, (_, i) => [
        -4.45 * Math.cos((i * Math.PI) / 20),
        2.6 + 3.55 * Math.sin((i * Math.PI) / 20),
      ]);
      strip([[-4.45, 0], ...arch, [4.45, 0]], rail);
      strip(
        [
          [-4.6, 0],
          [-5, 7.2],
          [5, 7.2],
          [4.6, 0],
        ],
        earth,
      );
      for (const d of [-1, 1]) {
        strip(
          [
            [4.41 * d, 0.9],
            [4.41 * d, 1.07],
          ],
          amber,
        );
        strip(
          [
            [3.19 * d, 4.95],
            [2.98 * d, 5.11],
          ],
          amber,
        );
        if (d === 1)
          for (let i = 0; i < 64; i += 8) {
            const ring = new T.Mesh(
              new T.TubeGeometry(
                new T.CatmullRomCurve3(
                  arch.map(([x, h]) =>
                    point(64 * k + i, x).add(new T.Vector3(0, h, 0)),
                  ),
                ),
                28,
                0.075,
                5,
              ),
              earth,
            );
            g.add(ring);
          }
      }
    }
    for (let d of [-1, 1]) {
      if (d < 0 && k % 10 === 3) {
        strip(
          [
            [-8, -0.02],
            [-3.5, 0],
          ],
          bay,
        );
        for (const h of [0.42, 0.78])
          strip(
            [
              [-8.04, h - 0.04],
              [-7.97, h + 0.04],
            ],
            rail,
          );
        const posts = new T.InstancedMesh(
          new T.BoxGeometry(0.09, 0.9, 0.09),
          rail,
          32,
        );
        for (let i = 0; i < 32; i++) {
          const p = point(k * 64 + 2 * i, -8.04);
          p.y += 0.38;
          posts.setMatrixAt(i, new T.Matrix4().setPosition(p));
        }
        g.add(posts);
        continue;
      }
      strip(
        [
          [3.8, 0.43],
          [3.74, 0.49],
          [3.8, 0.58],
          [3.74, 0.68],
          [3.8, 0.76],
        ].map(([x, h]) => [x * d, h]),
        rail,
      );
      for (let n = 0; n < 2; n++) {
        let a = new T.InstancedMesh(
          new T.BoxGeometry(0.105, n ? 0.09 : 0.83, 0.12),
          n ? amber : rail,
          16,
        );
        for (let i = 0; i < 16; i++) {
          let p = point(k * 64 + i * 4, d * (n ? 3.74 : 3.85));
          p.y += n ? 0.83 : 0.4;
          a.setMatrixAt(i, new T.Matrix4().setPosition(p));
        }
        g.add(a);
      }
    }
    scene.add(g);
    chunks.set(k, g);
  }
  return (s: number, wet: number) => {
    bay.roughness = asphalt.roughness = 0.93 - 0.69 * wet;
    let k = Math.floor(s / 64);
    for (let [j, g] of chunks)
      if (j < k - 2 || j > k + 4) {
        scene.remove(g);
        g.children.forEach((a) => {
          (a as T.Mesh).geometry.dispose();
          if (a instanceof T.InstancedMesh) a.dispose();
        });
        chunks.delete(j);
      }
    for (let i = k - 2; i <= k + 4; i++) if (!chunks.has(i)) chunk(i);
  };
}
