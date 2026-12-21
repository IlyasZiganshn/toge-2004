import * as T from "three";
import { asset } from "./assets";
import drinksUrl from "../models/packed/Drinks.glb?url&inline";
import ramenUrl from "../models/packed/Ramen.glb?url&inline";
import houseUrl from "../models/packed/House.glb?url&inline";
import konbiniUrl from "../models/packed/Konbini.glb?url&inline";
type Context = CanvasRenderingContext2D;
function rng(n: number) {
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) | 0;
    return (n >>> 0) / 4294967296;
  };
}
function paint(width: number, height: number, draw: (c: Context) => void) {
  const a = document.createElement("canvas");
  a.width = width;
  a.height = height;
  draw(a.getContext("2d")!);
  const tex = new T.CanvasTexture(a);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
// Branch to twig to leaf. Darker leaves at the bottom of each cluster.
function crown(kind: number) {
  const r = rng(217 + kind);
  return paint(512, 768, (c) => {
    const cedar = kind === 0;
    c.translate(256, 768);
    c.scale(cedar ? 0.84 : 0.72, cedar ? 0.96 : 0.88);
    c.translate(-256, -768);
    function branch(
      x: number,
      y: number,
      angle: number,
      length: number,
      depth: number,
    ) {
      const u = x + Math.sin(angle) * length,
        v = y - Math.cos(angle) * length;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.lineWidth = depth * depth * 0.63;
      c.strokeStyle = depth > 3 ? "#493d32" : "#31311e";
      c.stroke();
      if (depth > 1) {
        const a = cedar ? 0.6 : 1.05;
        for (let j = -1; j <= 1; j++) {
          branch(
            u,
            v,
            angle * 0.77 + a * (j * 0.74 + r() * 0.5 - 0.25),
            length * (0.52 + 0.31 * r()),
            depth - 1,
          );
        }
      } else {
        const w = cedar ? 28 : 42;
        for (let i = 0; i < 108; i++) {
          const t = r() * Math.PI * 2,
            s = Math.sqrt(r()),
            dy = Math.cos(t) * s;
          const hue = cedar ? 122 + r() * 24 : 84 + r() * 36;
          const sat = cedar ? 18 + r() * 20 : 20 + r() * 22;
          const litVal = 11 + 11 * r() + (1 - dy) * 7 - v * 0.009;
          c.fillStyle = "hsl(" + hue + ", " + sat + "%, " + litVal + "%)";
          c.beginPath();
          c.ellipse(
            u + Math.sin(t) * w * s,
            v + dy * w * 0.79,
            3 + r() * 9,
            2 + r() * 3,
            r() * Math.PI,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
      }
    }
    if (cedar) {
      c.fillStyle = "#3e3128";
      c.beginPath();
      c.moveTo(240, 768);
      c.lineTo(255, 38);
      c.lineTo(273, 768);
      c.fill();
      c.strokeStyle = "#2b211a";
      c.lineWidth = 2;
      for (let k = 0; k < 6; k++) {
        c.beginPath();
        c.moveTo(246 + k * 4, 768);
        c.lineTo(255 + (k - 2.5) * 0.4, 90);
        c.stroke();
      }
      for (let i = 0; i < 40; i++) {
        const y = 535 - i * 12;
        branch(256, y, (i % 2 ? 1 : -1) * (1 + r() * 0.96), 9 + y * 0.13, 3);
      }
    } else {
      branch(256, 770, 0, 218, 5);
      for (let j = 0; j < 6; j++)
        branch(256, 518 - r() * 180, r() * 1.7 - 0.85, 89, 4);
    }
  });
}
export async function world(
  scene: T.Scene,
  point: (s: number, x: number) => T.Vector3,
) {
  const [drinksBase, ramen, houseBase, konbini] = await Promise.all([
    asset(drinksUrl),
    asset(ramenUrl),
    asset(houseUrl),
    asset(konbiniUrl),
  ]);
  const emissive: { mat: T.MeshStandardMaterial; day: number; night: number }[] =
    [];
  const seen = new Set<T.Material>();
  const registerEmissive = (root: T.Object3D, day: number, night: number) => {
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (
          !(m instanceof T.MeshStandardMaterial) ||
          seen.has(m) ||
          (m.emissive.r === 0 && m.emissive.g === 0 && m.emissive.b === 0)
        )
          continue;
        seen.add(m);
        emissive.push({ mat: m, day, night });
      }
    });
  };
  registerEmissive(drinksBase, 0.08, 1.05);
  registerEmissive(ramen, 0.1, 1.15);
  registerEmissive(houseBase, 0.02, 1.05);
  registerEmissive(konbini, 0.1, 0.85);
  // Tone down flat white interior box so the detailed storefront texture leads.
  konbini.traverse((o) => {
    if (
      o instanceof T.Mesh &&
      o.material instanceof T.MeshStandardMaterial &&
      o.material.name === "Konbini Interior"
    ) {
      o.material.emissiveIntensity = 0.04;
      o.material.color.setHex(0x283038);
    }
  });
  // Runtime lettering plane matching models/ramen.py comment (0, 3.22, 2.252), 4.80 x 0.74.
  const ramenSignTex = paint(1024, 160, (c) => {
    c.fillStyle = "#fff1cf";
    c.fillRect(0, 0, 1024, 160);
    c.strokeStyle = "#3a2518";
    c.lineWidth = 10;
    c.strokeRect(5, 5, 1014, 150);
    c.fillStyle = "#b8231c";
    c.fillRect(884, 24, 110, 112);
    c.fillStyle = "#fff4df";
    c.font = '700 44px "Zen Kaku Gothic New", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("営", 939, 55);
    c.fillText("業", 939, 106);
    c.fillStyle = "#1d1815";
    c.font = '700 52px "Zen Kaku Gothic New", sans-serif';
    c.textAlign = "left";
    c.fillText("手打ち中華そば", 44, 62);
    c.fillStyle = "#b8231c";
    c.font = '700 42px "Zen Kaku Gothic New", sans-serif';
    c.fillText("らーめん食堂", 46, 119);
  });
  const ramenSignMat = new T.MeshStandardMaterial({
    map: ramenSignTex,
    emissive: new T.Color(0xfff0cc),
    emissiveMap: ramenSignTex,
    emissiveIntensity: 0.08,
    roughness: 0.45,
  });
  const ramenSign = new T.Mesh(
    new T.PlaneGeometry(4.8, 0.74),
    ramenSignMat,
  );
  ramenSign.position.set(0, 3.22, 2.252);
  ramen.add(ramenSign);
  emissive.push({ mat: ramenSignMat, day: 0.08, night: 0.85 });
  // Runtime lettering plane matching models/konbini.py (0, 3.06, 2.575), 8.2 x 0.72.
  const konbiniSignTex = paint(1024, 96, (c) => {
    c.fillStyle = "#fffdf7";
    c.fillRect(0, 0, 1024, 96);
    c.fillStyle = "#1c8658";
    c.fillRect(0, 0, 1024, 12);
    c.fillStyle = "#e07022";
    c.fillRect(0, 84, 1024, 12);
    c.fillStyle = "#166844";
    c.font = '700 48px "Zen Kaku Gothic New", sans-serif';
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillText("榛名マート", 38, 49);
    c.fillStyle = "#d85f14";
    c.font = '700 36px "Zen Kaku Gothic New", sans-serif';
    c.textAlign = "right";
    c.fillText("24時間営業", 986, 49);
  });
  const konbiniSignMat = new T.MeshStandardMaterial({
    map: konbiniSignTex,
    emissive: new T.Color(0xfffaf0),
    emissiveMap: konbiniSignTex,
    emissiveIntensity: 0.14,
    roughness: 0.4,
  });
  const konbiniSign = new T.Mesh(
    new T.PlaneGeometry(8.2, 0.72),
    konbiniSignMat,
  );
  konbiniSign.position.set(0, 3.06, 2.608);
  konbini.add(konbiniSign);
  emissive.push({ mat: konbiniSignMat, day: 0.12, night: 0.9 });
  // Detailed 2004 Japanese konbini storefront interior (coolers, shelves, magazines, counter).
  const konbiniInnerTex = paint(1024, 256, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, "#eef5ea");
    bg.addColorStop(0.22, "#c8d0c4");
    bg.addColorStop(0.65, "#8f8d82");
    bg.addColorStop(1, "#4e504c");
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, 256);
    // Overhead fluorescent strips.
    c.fillStyle = "#f9fff6";
    for (let x = 40; x < 980; x += 210) c.fillRect(x, 12, 145, 11);
    // Multi-tier illuminated beverage coolers along back wall.
    for (let bay = 0; bay < 5; bay++) {
      const bx = 34 + bay * 124;
      c.fillStyle = "#34424c";
      c.fillRect(bx, 48, 112, 148);
      const glow = c.createLinearGradient(0, 52, 0, 190);
      glow.addColorStop(0, "#d9f3ff");
      glow.addColorStop(1, "#9cc9da");
      c.fillStyle = glow;
      c.fillRect(bx + 5, 54, 102, 136);
      const palette = ["#d83d32", "#2680b8", "#35a468", "#f0b636", "#f2ece0", "#684436"];
      for (let row = 0; row < 4; row++) {
        const ry = 66 + row * 31;
        c.fillStyle = "#48545c";
        c.fillRect(bx + 5, ry + 20, 102, 3);
        for (let col = 0; col < 9; col++) {
          c.fillStyle = palette[(bay * 3 + row * 5 + col) % palette.length];
          c.fillRect(bx + 9 + col * 11, ry + 3, 7, 17);
        }
      }
    }
    // Warm checkout register & oden counter on right bay.
    c.fillStyle = "#e8d2b0";
    c.fillRect(676, 132, 312, 124);
    c.fillStyle = "#3d332c";
    c.fillRect(676, 132, 312, 10);
    c.fillStyle = "#d9c298";
    c.fillRect(720, 96, 86, 36); // warm food warmer case
    c.fillStyle = "#ffdf9e";
    c.fillRect(728, 103, 70, 22);
    c.fillStyle = "#2b3036";
    c.fillRect(838, 102, 46, 30); // POS register
    // Low magazine rack against left storefront glass.
    c.fillStyle = "#d4d0c4";
    c.fillRect(24, 178, 368, 78);
    const covers = ["#d6412d", "#2c68b2", "#f0c848", "#2d8f58", "#e8842c", "#c8467a", "#f2efe4"];
    for (let m = 0; m < 13; m++) {
      c.fillStyle = covers[m % covers.length];
      c.fillRect(34 + m * 27, 186, 21, 32);
      c.fillStyle = covers[(m + 3) % covers.length];
      c.fillRect(34 + m * 27, 224, 21, 26);
    }
    // Mid-aisle snack gondola silhouette.
    c.fillStyle = "#ece7db";
    c.fillRect(420, 146, 220, 110);
    for (let s = 0; s < 3; s++) {
      for (let p = 0; p < 12; p++) {
        c.fillStyle = covers[(s * 4 + p) % covers.length];
        c.fillRect(428 + p * 17, 156 + s * 28, 13, 20);
      }
    }
    // Subtle vertical glass sheen / reflection.
    const sheen = c.createLinearGradient(0, 0, 1024, 256);
    sheen.addColorStop(0, "rgba(255,255,255,0.08)");
    sheen.addColorStop(0.35, "rgba(180,210,235,0.03)");
    sheen.addColorStop(0.7, "rgba(255,244,216,0.10)");
    sheen.addColorStop(1, "rgba(180,210,235,0.05)");
    c.fillStyle = sheen;
    c.fillRect(0, 0, 1024, 256);
  });
  const konbiniInnerMat = new T.MeshStandardMaterial({
    color: new T.Color(0x5a6066),
    map: konbiniInnerTex,
    emissive: new T.Color(0xfff4df),
    emissiveMap: konbiniInnerTex,
    emissiveIntensity: 0.48,
    roughness: 0.65,
    metalness: 0.05,
  });
  const konbiniInner = new T.Mesh(
    new T.PlaneGeometry(8.62, 2.24),
    konbiniInnerMat,
  );
  konbiniInner.position.set(0, 1.32, 2.305);
  konbini.add(konbiniInner);
  emissive.push({ mat: konbiniInnerMat, day: 0.16, night: 0.56 });
  ramen.visible = false;
  konbini.visible = false;
  scene.add(ramen, konbini);
  const housePool = Array.from({ length: 4 }, () => {
    const g = houseBase.clone(true);
    g.visible = false;
    scene.add(g);
    return g;
  });
  const drinksPool = Array.from({ length: 4 }, () => {
    const g = drinksBase.clone(true);
    g.visible = false;
    scene.add(g);
    return g;
  });
  const tile = new T.PlaneGeometry(),
    cube = new T.BoxGeometry();
  const obj = new T.Object3D(),
    color = new T.Color();
  const batches: T.InstancedMesh[] = [];
  const batch = (geo: T.BufferGeometry, material: T.Material, max = 1200) => {
    const mesh = new T.InstancedMesh(geo, material, max);
    mesh.frustumCulled = false;
    batches.push(mesh);
    scene.add(mesh);
    return (
      p: T.Vector3,
      w: number,
      h: number,
      d: number,
      yaw: number,
      shade = 0xffffff,
      roll = 0,
      pitch = 0,
    ) => {
      if (mesh.count >= max) return;
      obj.position.copy(p);
      obj.scale.set(w, h, d);
      obj.rotation.set(pitch, yaw, roll, "YXZ");
      obj.updateMatrix();
      mesh.setMatrixAt(mesh.count, obj.matrix);
      mesh.setColorAt(mesh.count++, color.setHex(shade));
    };
  };
  const solid = batch(cube, new T.MeshLambertMaterial(), 4800);
  const lit = batch(cube, new T.MeshBasicMaterial(), 1400);
  const forest = [0, 1].map((k) =>
    batch(
      tile,
      new T.MeshLambertMaterial({
        map: crown(k),
        side: T.DoubleSide,
        alphaTest: 0.44,
      }),
      2400,
    ),
  );
  const grass = batch(
    tile,
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      alphaTest: 0.42,
      map: paint(512, 128, (c) => {
        const r = rng(1);
        for (let i = 0; i < 640; i++) {
          const x = r() * 512,
            y = r() * 112;
          c.fillStyle =
            "hsl(" + (72 + r() * 48) + ",40%," + (17 + r() * 25) + "%)";
          c.beginPath();
          c.moveTo(x, 128);
          c.lineTo(x + r() * 90 - 45, y);
          c.lineTo(x + 7, 128);
          c.fill();
        }
      }),
    }),
  );
  const panel = (map: T.Texture) =>
    batch(tile, new T.MeshBasicMaterial({ map, alphaTest: 0.45 }), 64);
  const sign = panel(
    paint(1024, 448, (c) => {
      c.fillStyle = "#124799";
      c.fillRect(0, 0, 1024, 448);
      c.strokeStyle = c.fillStyle = "white";
      c.lineWidth = 7;
      c.strokeRect(10, 10, 1004, 428);
      c.textAlign = "center";
      c.font = 'bold 82px "Zen Kaku Gothic New",sans-serif';
      c.fillText("榛名湖", 505, 104);
      c.fillText("高 崎", 196, 275);
      c.fillText("渋 川", 828, 275);
      c.font = "bold 41px Arial";
      c.fillText("Lake Haruna", 505, 157);
      c.fillText("Takasaki", 196, 339);
      c.fillText("Shibukawa", 828, 339);
      c.lineWidth = 18;
      c.beginPath();
      c.moveTo(505, 412);
      c.lineTo(505, 192);
      c.moveTo(470, 229);
      c.lineTo(505, 192);
      c.lineTo(540, 229);
      c.moveTo(343, 292);
      c.lineTo(666, 292);
      c.moveTo(380, 255);
      c.lineTo(343, 292);
      c.lineTo(380, 329);
      c.moveTo(629, 255);
      c.lineTo(666, 292);
      c.lineTo(629, 329);
      c.stroke();
    }),
  );
  const limit = panel(
    paint(256, 256, (c) => {
      c.fillStyle = "#dc301e";
      c.beginPath();
      c.arc(128, 128, 126, 0, 7);
      c.fill();
      c.fillStyle = "white";
      c.beginPath();
      c.arc(128, 128, 104, 0, 7);
      c.fill();
      c.fillStyle = "#104591";
      c.textAlign = "center";
      c.font = "bold 137px Arial";
      c.fillText("40", 128, 175);
    }),
  );
  const curve = panel(
    paint(128, 160, (c) => {
      c.fillStyle = "#ffb211";
      c.fillRect(0, 0, 128, 160);
      c.fillStyle = "#1b1812";
      c.beginPath();
      c.moveTo(0, 12);
      c.lineTo(55, 12);
      c.lineTo(126, 80);
      c.lineTo(55, 148);
      c.lineTo(0, 148);
      c.lineTo(69, 80);
      c.fill();
    }),
  );
  const mirror = panel(
    paint(256, 256, (c) => {
      c.fillStyle = "#f56612";
      c.beginPath();
      c.arc(128, 128, 127, 0, 7);
      c.fill();
      const g = c.createRadialGradient(113, 115, 10, 129, 126, 123);
      g.addColorStop(0, "#bfc6cf");
      g.addColorStop(0.48, "#5b6b78");
      g.addColorStop(0.86, "#333735");
      g.addColorStop(1, "#070609");
      c.fillStyle = g;
      c.beginPath();
      c.arc(128, 128, 111, 0, 7);
      c.fill();
      c.fillStyle = "#ffffff80";
      c.beginPath();
      c.ellipse(81, 70, 38, 9, -0.63, 0, 7);
      c.fill();
    }),
  );
  const glow = batch(
    tile,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      map: paint(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, "#ffffffee");
        g.addColorStop(0.12, "#ffdf9960");
        g.addColorStop(0.48, "#ffc87919");
        g.addColorStop(1, "#ffab6d00");
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
    }),
    64,
  );

  // Diamond masonry, drainage ports, water stains and algae in shaded joints.
  const masonry = paint(1024, 512, (c) => {
    const random = rng(743);
    const img = c.createImageData(1024, 512);
    for (let x = 0; x < 1024; x++) {
      const streak = Math.max(
        0,
        Math.sin(x * 0.079) + 0.4 * Math.cos(x * 0.147) + random() * 0.37,
      );
      for (let y = 0; y < 512; y++) {
        const a = (x + y) % 128,
          b = (x - y + 512) % 128;
        const edge = Math.min(a, b, 128 - a, 128 - b);
        const bevel =
          edge < 4 ? -55 : edge < 10 ? (a < 10 || b > 118 ? 30 : -32) : 0;
        const block = Math.sin(
          Math.floor((x + y) / 128) * 16 + Math.floor((x - y) / 128) * 13,
        );
        const growth = Math.max(
          0,
          0.7 -
            Math.min(y, 512 - y) / 136 +
            random() * 0.26 +
            0.18 * Math.sin(x * 0.067 + y * 0.02),
        );
        const value =
          123 +
          bevel +
          random() * 49 -
          24 +
          block * 10 -
          growth * 51 -
          streak * 19 -
          22 * Math.pow(y / 512, 3);
        img.data.set(
          [
            value - 6 * growth,
            value + 9 * growth,
            value - 23 * growth - 5,
            255,
          ],
          (y * 1024 + x) * 4,
        );
      }
    }
    c.putImageData(img, 0, 0);
    for (let x = 64; x < 1024; x += 256) {
      const y = x % 512 === 64 ? 192 : 320;
      const run = c.createLinearGradient(x, y, x, 512);
      run.addColorStop(0, "#2c341da6");
      run.addColorStop(1, "#25301920");
      c.fillStyle = run;
      c.fillRect(x - 9, y, 18, 512 - y);
      c.fillStyle = "#aba89f";
      c.beginPath();
      c.arc(x, y, 9, 0, 7);
      c.fill();
      c.fillStyle = "#212220";
      c.beginPath();
      c.arc(x, y - 1, 7, 0, 7);
      c.fill();
    }
  });
  masonry.wrapS = T.RepeatWrapping;
  // Pool vertices for a continuous embankment swept along the route.
  const wallGeometry = new T.BufferGeometry();
  const wallPoints = new T.BufferAttribute(new Float32Array(8190 * 3), 3);
  const wallUV = new T.BufferAttribute(new Float32Array(8190 * 2), 2);
  wallGeometry.setAttribute("position", wallPoints);
  wallGeometry.setAttribute("uv", wallUV);
  const wall = new T.Mesh(
    wallGeometry,
    new T.MeshLambertMaterial({ map: masonry, side: T.DoubleSide }),
  );
  wall.frustumCulled = false;
  scene.add(wall);
  const shrub = batch(
    tile,
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      alphaTest: 0.41,
      map: paint(512, 256, (c) => {
        const r = rng(100);
        for (let j = 0; j < 85; j++) {
          const x = 69 + r() * 374,
            y = 196 - j * 1.74 + Math.abs(256 - x) * 0.37 + r() * 22;
          c.fillStyle = "#273a1c";
          c.beginPath();
          c.ellipse(x, y + 18, 45, 31, 0, 0, Math.PI * 2);
          c.fill();
          for (let l = 0; l < 120; l++) {
            const angle = r() * Math.PI * 2,
              rad = Math.sqrt(r());
            const dy = Math.cos(angle) * rad,
              dx = Math.sin(angle) * rad;
            c.fillStyle =
              "hsl(" +
              (80 + r() * 44) +
              " " +
              (19 + r() * 20) +
              "% " +
              (14 + 10 * r() - dy * 10 + (256 - y) * 0.032) +
              "%)";
            c.beginPath();
            c.ellipse(
              x + dx * 55,
              y + dy * 37,
              6 + r() * 8,
              2 + r() * 2,
              dx * 0.9 + r() * 0.6,
              0,
              Math.PI * 2,
            );
            c.fill();
          }
        }
      }),
    }),
    1900,
  );
  let last = -Infinity,
    dark = false;
  return (s: number, night: boolean,reset=false) => {
    const start = Math.floor(s / 32);
    if (!reset && start === last && dark === night) return;
    dark = night;
    last = start;
    for (const m of batches) m.count = 0;
    for (const item of emissive)
      item.mat.emissiveIntensity = night ? item.night : item.day;
    let drinksUsed = 0;
    let housesUsed = 0;
    for (const g of drinksPool) g.visible = false;
    for (const g of housePool) g.visible = false;
    ramen.visible = false;
    konbini.visible = false;
    const placeDrinks = (p: T.Vector3, rotY: number) => {
      const g = drinksPool[drinksUsed++];
      if (!g) return;
      g.position.copy(p);
      g.rotation.set(0, rotY, 0);
      g.visible = true;
    };
    const placeHouse = (p: T.Vector3, rotY: number) => {
      const g = housePool[housesUsed++];
      if (!g) return;
      g.position.copy(p);
      g.rotation.set(0, rotY, 0);
      g.visible = true;
    };
    const pos = (a: number, x: number, y: number) => {
      const v = point(a, x);
      v.y += y;
      return v;
    };
    let cursor = 0;
    const top = (s: number) =>
      3.7 + 0.64 * Math.sin(s * 0.062) + 0.47 * Math.sin(s * 0.094);
    const vertex = (s: number, x: number, h: number, v: number) => {
      const p = pos(s, x, h);
      wallPoints.setXYZ(cursor, p.x, p.y, p.z);
      wallUV.setXY(cursor++, s / 8, v);
    };
    for (let i = start - 2; i <= start + 8; i++) {
      const k = ((i % 20) + 20) % 20,
        r = rng(i * 7919),
        a = i * 32;
      const tangent = point(a, 1).sub(point(a, 0)),
        yaw = Math.atan2(-tangent.z, tangent.x);
      if (k >= 14 && k <= 17) continue;
      const town = k >= 10 && k <= 12,
        valley = k >= 4 && k <= 7;

      const retaining = k <= 2 || (k >= 5 && k <= 8) || k === 13 || k >= 18;
      const q = rng(i * 7901 + 122);
      if (retaining) {
        for (let b = a; b < a + 32; b += 2) {
          const h = top(b),
            end = top(b + 2);
          const profile = [
            [5.42, -0.22, 0],
            [6.66, h, 1],
            [7.08, h, 0.96],
            [14.6, 3.18, 0.32],
          ];
          for (let j = 1; j < profile.length; j++) {
            const [x, y, t] = profile[j - 1],
              [u, v, z] = profile[j];
            const y2 = j === 1 ? y : end,
              v2 = j === 3 ? v : end;
            vertex(b, x, y, t);
            vertex(b + 2, x, y2, t);
            vertex(b, u, v, z);
            vertex(b, u, v, z);
            vertex(b + 2, x, y2, t);
            vertex(b + 2, u, v2, z);
          }
          const capA = pos(b, 6.6, h),
            capB = pos(b + 2, 6.6, end),
            d = capA.clone().sub(capB);
          solid(
            capA.lerp(capB, 0.5),
            0.52,
            0.18,
            d.length() + 0.07,
            Math.atan2(d.x, d.z),
            0x717365,
            0,
            -Math.asin(d.y / d.length()),
          );
          shrub(
            pos(b, 6.42 + q() * 0.68, h + 0.33),
            3 + q() * 2,
            1.2 + q() * 1.38,
            1,
            yaw + 1.15 + q() * 0.7,
            q() > 0.5 ? 0xb4b985 : 0xffffff,
          );
          if (q() < 0.53)
            shrub(
              pos(b, 5.18, 0.24),
              2 + q(),
              0.7 + q() * 0.85,
              1,
              yaw + 1.5 + q() * 0.41,
              0x9baf87,
            );
        }
      }
      for (const side of [-1, 1]) {
        if (!town && !(side < 0 && valley)) {
          for (let j = 0; j < 23; j++) {
            const b = a + (j * 32) / 23,
              dist = side > 0 && retaining ? 7.6 + q() * 4 : 6.01 + q() * 2.21;
            const base = side > 0 && retaining ? top(b) : 0;
            shrub(
              pos(b, dist * side, base + 0.49),
              3 + q() * 2.2,
              1.68 + q() * 1.75,
              1,
              yaw + q() * 2.4,
              q() > 0.41 ? 0xb9c68d : 0x87a098,
            );
          }
        }
        if (town && side > 0) {
          // Fill the upper embankment behind village houses so the hillside stays wooded.
          for (let j = 0; j < 18; j++) {
            const x = 12.6 + r() * 12.5,
              h = (j % 4 === 0 ? 4.5 : 10.5) * (1 + r() * 0.7),
              p = pos(a + r() * 32, x, h * 0.5 - 1.2 + Math.max(0, x - 8) * 0.6);
            if (i - start > 3 && j % 2) continue;
            const tree = forest[h < 7 || r() < 0.4 ? 1 : 0],
              ang = yaw + r() * 1.5,
              width = h * (0.48 + r() * 0.34),
              shade = r() < 0.35 ? 0xc9d1be : 0xffffff;
            tree(p, width, h, 1, ang, shade);
            if (i - start <= 2) tree(p, width, h, 1, ang - Math.PI / 2, shade);
          }
          for (let j = 0; j < 10; j++) {
            const x = 11.4 + q() * 5.2;
            shrub(
              pos(a + (j * 32) / 10, x, Math.max(0, x - 8) * 0.6 + 0.5),
              4.2 + q() * 2.2,
              2.2 + q() * 1.6,
              1,
              yaw + q() * 2,
              q() > 0.45 ? 0xb1be86 : 0x7e998c,
            );
          }
        }
        if (side < 0 && valley)
          for (let j = 0; j < 18; j++) {
            const d = 11 + q() * 8;
            shrub(
              pos(a + (j * 32) / 18, -d, -(d - 8) * 0.6 + 0.7),
              5 + q() * 3,
              2 + q() * 3,
              1,
              yaw + q() * 2,
              0x93b38a,
            );
          }

        if (!town)
          for (let j = 0; j < 62; j++) {
            const x =
              retaining && side > 0 ? 7.3 + r() * 17 : side * (5.3 + r() * 19);
            if (side < 0 && valley) continue;
            const h = (j % 4 === 0 ? 2.2 : 10) * (1 + r()),
              p = pos(
                a + r() * 32,
                x,
                h * 0.5 - 1.2 + side * Math.max(0, Math.abs(x) - 8) * 0.6,
              );
            const tree = forest[h < 6 || r() < 0.39 ? 1 : 0],
              angle = yaw + r() * 1.5;
            const width = h * (0.43 + r() * 0.36),
              shade = r() < 0.35 ? 0xc9d1be : 0xffffff;
            if (i - start > 3 && j % 2) continue;
            tree(p, width, h, 1, angle, shade);
            if (i - start <= 2)
              tree(p, width, h, 1, angle - Math.PI / 2, shade);
          }
        for (let j = 0; j < 18; j++) {
          const b = a + (j * 32) / 18;
          if (!town && !(side < 0 && (k === 6 || k === 7)))
            grass(
              pos(b, side * (4.9 + r()), 0.26),
              3,
              0.6 + r() * 0.53,
              1,
              yaw + 1.5 + r() * 0.64,
            );
          if (j % 6 === 0 && !(side < 0 && (k === 6 || k === 7))) {
            const p = pos(b, side * 4.55, 0.51);
            solid(p, 0.083, 1.02, 0.083, yaw, 0xe5e2da);
            lit(
              p.add(new T.Vector3(0, 0.42, 0)),
              0.107,
              0.12,
              0.103,
              yaw,
              side > 0 ? 0xff9433 : 0xfffada,
            );
          }
        }
      }
      const poleX = (n: number) => (n >= 6 && n <= 8 ? -8.2 : -5.45);
      const pole = (b: number, y: number) => pos(b, poleX(k), y);
      solid(pole(a, 4.5), 0.22, 9, 0.22, yaw, 0x726e63);
      solid(pole(a, 0.77), 0.24, 1.2, 0.24, yaw, 0x1b1c22);
      for (let j = 0; j < 4; j++)
        solid(pole(a, 0.27 + j * 0.31), 0.25, 0.12, 0.25, yaw, 0xf6a722);
      for (const y of [6.9, 8.5])
        solid(pole(a, y), 2.5, 0.095, 0.11, yaw, 0x393632);
      for (const off of [-1, 0, 1, 2]) {
        const x = poleX(k) + (off === 2 ? -0.7 : off),
          y = off === 2 ? 6.9 : 8.64;
        const u = pos(a, x, y),
          v = pos(a + 32, x + poleX(k + 1) - poleX(k), y);
        if (off !== 2) solid(u, 0.12, 0.24, 0.12, yaw, 0xc2c0af);
        let before = u;
        for (let j = 1; j <= 6; j++) {
          const after = u.clone().lerp(v, j / 6);
          after.y -= Math.sin((j * Math.PI) / 6) * (off === 2 ? 1.2 : 0.78);
          const delta = before.clone().sub(after);
          solid(
            before.clone().lerp(after, 0.5),
            0.034,
            0.034,
            delta.length() + 0.01,
            Math.atan2(delta.x, delta.z),
            0x171516,
            0,
            -Math.asin(delta.y / delta.length()),
          );
          before = after;
        }
      }
      if (i % 2 === 0 || town) {
        solid(pos(a, poleX(k) + 0.83, 5.9), 1.7, 0.1, 0.13, yaw, 0x5a574d);
        lit(pos(a, poleX(k) + 1.44, 5.81), 0.81, 0.12, 0.32, yaw, 0xffeba4);
        if (night) glow(pos(a - 0.1, poleX(k) + 1.43, 5.79), 6, 6, 1, yaw);
      }
      if (k === 6) {
        const axis = point(a + 9, 1).sub(point(a + 9, 0)),
          yaw = Math.atan2(-axis.z, axis.x);
        const corner = (x: number, y: number, z: number) =>
          pos(a + 9 - z, -7.6 + x, y);
        placeDrinks(corner(0, 0, 0), yaw + Math.PI / 2);
        for (const z of [-3, 3]) {
          for (const dz of [-0.77, 0.77])
            solid(corner(0, 0.2, z + dz), 0.5, 0.5, 0.09, yaw, 0x483727);
          for (const dx of [-0.2, 0, 0.2])
            solid(corner(dx, 0.48, z), 0.17, 0.08, 1.94, yaw, 0xa16e44);
        }
      }
      if (k === 0) {
        const dir = point(a + 24, 1).sub(point(a + 24, 0)),
          yaw = Math.atan2(-dir.z, dir.x);

        solid(pos(a + 24, -4.78, 3.15), 0.19, 6.3, 0.19, yaw, 0x878986);
        for (const y of [5.23, 6.28])
          solid(pos(a + 24, -2.4, y), 4.83, 0.12, 0.12, yaw, 0x878986);
        sign(
          pos(a + 23.84, -2.12, 5.82),
          4.3,
          1.88,
          1,
          yaw,
          night ? 0xb7c8da : 0xffffff,
        );
      }
      if (k % 4 === 0) {
        solid(pos(a + 10, -4.66, 1.35), 0.075, 2.7, 0.075, yaw, 0xb3b5ba);
        limit(pos(a + 9.91, -4.66, 2.5), 0.78, 0.78, 1, yaw);
        solid(pos(a + 17, 4.72, 1.52), 0.087, 3.04, 0.087, yaw, 0xff6010);
        mirror(
          pos(a + 16.86, 4.72, 2.93),
          0.96,
          0.96,
          1,
          yaw - 0.32,
          night ? 0xcaa58c : 0xffffff,
        );
      }
      const bend = point(a + 16, 0)
        .sub(point(a, 0))
        .normalize()
        .dot(tangent);
      if (!town && Math.abs(bend) > 0.118)
        for (let j = 0; j < 4; j++) {
          const side = bend > 0 ? -1 : 1,
            b = a + j * 8;
          if (j % 2 || (side < 0 && (k === 6 || k === 7))) continue;
          solid(pos(b, 4.68 * side, 0.74), 0.06, 1.48, 0.06, yaw, 0x999999);
          curve(
            pos(b - 0.08, 4.68 * side, 1.52),
            0.6,
            0.78,
            1,
            yaw,
            night ? 0xdbba92 : 0xffffff,
            side > 0 ? Math.PI : 0,
          );
        }
      if (valley || town) {
        const valleyRng = rng(i * 301 + 2);
        for (let j = 0; j < 24; j++) {
          const d = 14 + valleyRng() * 11;
          const h = 3 + (d - 14) * 0.44 + valleyRng() * 2;
          const where = pos(a + (j * 32) / 24, -d, -(d - 8) * 0.6 + h * 0.42);
          forest[1](
            where,
            h * 0.8,
            h,
            1,
            yaw + 1.1 + valleyRng() * 0.7,
            0x799780,
          );
        }
      }
      if (valley && night)
        for (let j = 0; j < 110; j++) {
          const x = 22 + r() * 85;
          lit(
            pos(a + r() * 32, -x, 2 - (x - 8) * 0.55),
            0.48 + r(),
            0.45,
            0.62,
            yaw,
            r() < 0.59 ? 0xffb054 : 0xffedba,
          );
        }
      if (town) {
        for (let j = 0; j < 2; j++) {
          const b = a + 8 + j * 16;
          const axis = point(b, 1).sub(point(b, 0));
          const roadYaw = Math.atan2(-axis.z, axis.x);
          if (k === 11 && j === 0) {
            const dinerYaw = roadYaw + Math.PI / 2;
            ramen.position.copy(pos(b, -8.8, 0));
            ramen.rotation.set(0, dinerYaw, 0);
            ramen.visible = true;
            // Deeper plinth footing so the storefront never overhangs the valley slope.
            solid(pos(b, -8.8, -1.1), 7.6, 2.24, 4.1, dinerYaw, 0x5c5852);
            continue;
          }
          if (k === 10 && j === 1) {
            konbini.position.copy(pos(b, 9.0, 0));
            konbini.rotation.set(0, roadYaw - Math.PI / 2, 0);
            konbini.visible = true;
            continue;
          }
          const side = j === 0 ? -1 : 1;
          placeHouse(pos(b, side * 9.0, 0), roadYaw - (side * Math.PI) / 2);
          continue;
        }
        placeDrinks(pos(a + (k === 11 ? 2.8 : 2.2), -6.15, 0), yaw + 1);
      }
    }
    wallGeometry.setDrawRange(0, cursor);
    wallPoints.needsUpdate = wallUV.needsUpdate = true;
    wallGeometry.computeVertexNormals();
    for (const m of batches) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
}
