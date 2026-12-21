import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { asset } from "./assets";
import cockpitUrl from "../models/packed/Cockpit.glb?url&inline";

export async function cockpit(
  rig: T.Group,
  scene: T.Scene,
  renderer: T.WebGLRenderer,
) {
  const model = await asset(cockpitUrl);
  const mount = (p: T.Object3D, x: number, y: number, z: number, rx = 0) => {
    const m = new T.Group();
    p.add(m);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    return m;
  };
  const base = mount(rig, 0, 0, 0);
  const mesh = (
    p: T.Object3D,
    g: T.BufferGeometry,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const a = new T.Mesh(g, m);
    a.position.set(x, y, z);
    p.add(a);
    return a;
  };
  function paint(
    w: number,
    h: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) {
    let a = document.createElement("canvas");
    a.width = w;
    a.height = h;
    draw(a.getContext("2d")!);
    const t = new T.CanvasTexture(a);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const grain = paint(512, 512, (c) => {
    let seed = 41;
    const d = c.createImageData(512, 512);
    for (let i = 0; i < d.data.length; i += 4) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = seed >>> 24;
      d.data[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
  });
  grain.colorSpace = T.NoColorSpace;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(3, 2);
  function finish(
    color: number,
    roughness = 0.65,
    metalness = 0.02,
    depth = 0.00035,
  ) {
    return new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      bumpMap: depth ? grain : null,
      bumpScale: depth,
      emissive: color,
      emissiveIntensity: 0.0,
    });
  }
  const vinyl = finish(0x22252b, 0.74, 0.02, 0.0011),
    rubber = finish(0x101216, 0.84, 0.0, 0.00055),
    hide = finish(0x191b20, 0.56, 0.06, 0.00072),
    trim = finish(0x4b4f58, 0.30, 0.68, 0.0),
    alloy = finish(0xa8acb2, 0.24, 0.82, 0.0);
  const lit = (color: number) =>
    new T.MeshBasicMaterial({ color, toneMapped: false });
  const ember = lit(0xff6324),
    marker = lit(0xb6a58d),
    stitch = finish(0xaa3222);
  function box(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.004,
  ) {
    return mesh(
      p,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
    );
  }
  function ring(
    p: T.Object3D,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
  ) {
    return mesh(p, new T.TorusGeometry(r, t, 12, 80), m, x, y, z);
  }
  function tube(
    p: T.Object3D,
    m: T.Material,
    r: number,
    ...points: number[][]
  ) {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    mesh(p, new T.TubeGeometry(curve, points.length * 5, r, 12), m);
  }
  const screen = (
    p: T.Object3D,
    t: T.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) => {
    const material = new T.MeshBasicMaterial({ map: t, toneMapped: false });
    mesh(p, new T.PlaneGeometry(w, h), material, x, y, z);
    return material;
  };
  // Procedural seamless PBR micro-textures for authentic automotive vinyl, leather, perforated grip & brushed alloy.
  const makeTile = (size: number, draw: (d: Uint8ClampedArray, size: number) => void, rx: number, ry: number) => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const ctx = cv.getContext("2d")!;
    const img = ctx.createImageData(size, size);
    draw(img.data, size);
    ctx.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.NoColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 4;
    return t;
  };
  const hash2 = (x: number, y: number, seed: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // Fine pebble automotive soft-touch dash vinyl (smooth organic bumps, matte valleys / slightly satin crowns)
  const vinylBump = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const cx = x >> 2, cy = y >> 2;
        const fx = (x & 3) / 4 - 0.5, fy = (y & 3) / 4 - 0.5;
        const cell = hash2(cx, cy, 17);
        const fine = hash2(x, y, 31) * 0.25;
        const dome = Math.max(0, 1 - Math.hypot(fx + (cell - 0.5) * 0.35, fy + (hash2(cx, cy, 43) - 0.5) * 0.35) * 2.1);
        const v = Math.round(92 + dome * 120 + fine * 42);
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = Math.min(255, v);
        d[o + 3] = 255;
      }
    }
  }, 40, 40);
  const vinylRough = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = hash2(x >> 2, y >> 2, 17) * 0.5 + hash2(x >> 4, y >> 4, 89) * 0.5;
        const v = Math.round(178 + n * 48); // ~0.70..0.89 matte vinyl variation
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v;
        d[o + 3] = 255;
      }
    }
  }, 40, 40);
  // Supple leather grain with natural subtle wear creases
  const leatherBump = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const wave = Math.sin(x * 0.19 + Math.sin(y * 0.11) * 2.2) * 0.5 + 0.5;
        const cell = hash2(x >> 1, y >> 1, 53);
        const v = Math.round(80 + wave * 68 + cell * 85);
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = Math.min(255, v);
        d[o + 3] = 255;
      }
    }
  }, 32, 32);
  const leatherRough = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const sheen = hash2(x >> 3, y >> 3, 71);
        const fine = hash2(x, y, 101);
        const v = Math.round(126 + sheen * 44 + fine * 18); // ~0.49..0.74 supple leather
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v;
        d[o + 3] = 255;
      }
    }
  }, 18, 18);
  // Dimpled perforated steering wheel leather
  const perfBump = makeTile(128, (d, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const px = ((x + (y & 8 ? 4 : 0)) % 8) - 4;
        const py = (y % 8) - 4;
        const dist = Math.hypot(px, py);
        const dimple = dist < 2.1 ? dist / 2.1 : 1.0;
        const v = Math.round(dimple * (185 + hash2(x, y, 29) * 45));
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = Math.min(255, v);
        d[o + 3] = 255;
      }
    }
  }, 48, 48);
  // Brushed satin aluminum hairline streaks
  const brushedBump = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      const row = hash2(0, y, 131);
      for (let x = 0; x < s; x++) {
        const v = Math.round(108 + row * 92 + hash2(x >> 3, y, 149) * 32);
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = Math.min(255, v);
        d[o + 3] = 255;
      }
    }
  }, 24, 24);
  const brushedRough = makeTile(256, (d, s) => {
    for (let y = 0; y < s; y++) {
      const row = hash2(0, y, 163);
      for (let x = 0; x < s; x++) {
        const v = Math.round(58 + row * 48); // ~0.23..0.42 brushed satin metal
        const o = (y * s + x) * 4;
        d[o] = d[o + 1] = d[o + 2] = v;
        d[o + 3] = 255;
      }
    }
  }, 24, 24);

  // Mount sculpted Blender Cockpit.glb (dashboard, cowl, binnacle, console, vents, pillars, stalks, Wheel).
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const m = o.material;
    if (!(m instanceof T.MeshStandardMaterial)) return;
    m.emissive.setHex(0x000000);
    m.emissiveIntensity = 0;
    if (m.name === "DashVinyl" || m.name === "DashUpper") {
      m.bumpMap = vinylBump;
      m.bumpScale = m.name === "DashVinyl" ? 0.0014 : 0.0011;
      m.roughnessMap = vinylRough;
      m.roughness = m.name === "DashVinyl" ? 0.96 : 1.0;
    } else if (m.name === "SportLeather") {
      m.bumpMap = leatherBump;
      m.bumpScale = 0.0013;
      m.roughnessMap = leatherRough;
      m.roughness = 0.95;
    } else if (m.name === "PerfLeather") {
      m.bumpMap = perfBump;
      m.bumpScale = 0.0022;
      m.roughnessMap = leatherRough;
      m.roughness = 1.0;
    } else if (m.name === "SoftRubber") {
      m.bumpMap = vinylBump;
      m.bumpScale = 0.00075;
      m.roughness = 0.88;
    } else if (m.name === "BrushedAlloy" || m.name === "SatinTrim") {
      m.bumpMap = brushedBump;
      m.bumpScale = 0.00055;
      m.roughnessMap = brushedRough;
      m.roughness = 1.0;
    }
  });
  const wheelNode = model.getObjectByName("Wheel")!;
  if (!wheelNode) throw new Error("Missing Wheel pivot in Cockpit.glb");
  const wheelBaseQ = wheelNode.quaternion.clone();
  const wheelTurnQ = new T.Quaternion();
  const wheelAxis = new T.Vector3(0, 0, 1);
  // Keep Wheel outside `base` hide toggle? Actually keep `model` inside `base` so rear mirror render hides dash cleanly!
  base.add(model);
  // Side mirror and central rearview
  const target = new T.WebGLRenderTarget(512, 144);
  const view = new T.PerspectiveCamera(29, 512 / 144, 0.2, 360);
  view.position.set(-0.19, 0.03, 1.43);
  view.rotation.set(-0.068, Math.PI + 0.18, 0, "YXZ");
  rig.add(view);
  let frame = 0;
  const glass = new T.MeshBasicMaterial({
    map: target.texture,
    color: 0xaab8be,
    toneMapped: true,
    fog: false,
  });
  // One rear panorama with separate mirrored UV windows.
  function mirror(
    parent: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    u: number,
    span: number,
  ) {
    const plane = new T.PlaneGeometry(w, h);
    const uv = plane.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        u - uv.getX(i) * span,
        0.5 + ((uv.getY(i) - 0.5) * span * 512 * h) / (144 * w),
      );
    return mesh(parent, plane, glass, x, y, z);
  }
  // Sculpted right side mirror housing, sail mount stalk and recessed glass plane.
  const sideMir = mount(base, 0.476, -0.156, -0.574, 0);
  sideMir.rotation.y = -0.31;
  box(sideMir, hide, 0, 0, 0, 0.228, 0.126, 0.095, 0.028);
  box(sideMir, rubber, 0, 0, 0.041, 0.214, 0.112, 0.022, 0.014);
  mirror(sideMir, 0, 0, 0.053, 0.192, 0.090, 0.49, 0.47);
  // Mirror mounting stalk anchoring housing cleanly into the right door sail panel.
  box(base, rubber, 0.375, -0.205, -0.605, 0.105, 0.058, 0.088, 0.018).rotation.set(0.15, -0.28, -0.32);
  box(base, hide, 0.36, -0.218, -0.655, 0.055, 0.095, 0.125, 0.014).rotation.y = -0.18;
  // Interior rearview mirror with recessed frame, lower day/night tab and windshield button mount.
  const rear = mount(base, -0.346, 0.124, -0.64, -0.066);
  rear.rotation.y = 0.21;
  box(rear, hide, 0, 0, -0.008, 0.286, 0.092, 0.036, 0.014);
  box(rear, rubber, 0, 0, 0.010, 0.278, 0.084, 0.016, 0.010);
  mirror(rear, 0, 0, 0.0195, 0.260, 0.068, 0.98, 0.76);
  box(rear, hide, 0, -0.047, 0.006, 0.036, 0.014, 0.018, 0.004);
  tube(rear, rubber, 0.010, [0, 0.008, -0.018], [0, 0.042, -0.072], [0, 0.092, -0.128]);
  box(rear, rubber, 0, 0.096, -0.132, 0.046, 0.026, 0.032, 0.006);
  // Instrument gauge mount (hood & backing come from sculpted Cockpit.glb)
  const panel = mount(base, 0, -0.343, -0.699, -0.417);
  // Physical separation between the molded dashboard, the anti-glare surround,
  // and the two recessed instrument faces. Only the markings are backlit.
  const clusterSurround = finish(0x1c2125, 0.83, 0, 0.00026);
  const gaugeBezel = finish(0x3b3b3d, 0.67, 0.15, 0);
  const gaugeSeat = finish(0x111416, 0.95, 0, 0);
  const panelTrim = box(panel, clusterSurround, 0, -0.008, 0.064, 0.453, 0.165, 0.020, 0.010);
  panelTrim.name = "Instrument cassette surround";
  const faces: T.MeshBasicMaterial[] = [];
  const dayInk = new T.Color(0xecf0eb);
  const nightInk = new T.Color(0xffa45d);
  const lensTexture = paint(256, 256, (c) => {
    const curtain = c.createLinearGradient(40, 25, 172, 218);
    curtain.addColorStop(0, "rgba(186,213,231,.36)");
    curtain.addColorStop(.33, "rgba(198,221,235,.03)");
    curtain.addColorStop(.56, "rgba(198,221,235,0)");
    c.fillStyle = curtain;
    c.fillRect(0, 0, 256, 256);
    c.beginPath();
    c.ellipse(128, 128, 116, 116, -0.2, 3.25, 5.33);
    c.strokeStyle = "rgba(230,239,244,.18)";
    c.lineWidth = 2.6;
    c.stroke();
  });
  const dialLens = new T.MeshBasicMaterial({
    map: lensTexture, transparent: true, depthWrite: false, opacity: 0.4,
  });
  let odometer = 48317;
  let speedFace: T.CanvasTexture;
  function dial(x: number, r: number, max: number, num: number, name: string) {
    const texture = paint(512, 512, (c) => {
      c.translate(256, 256);
      const bg = c.createRadialGradient(0, 0, 24, 0, 0, 256);
      bg.addColorStop(0, "#151717");
      bg.addColorStop(.76, "#101111");
      bg.addColorStop(1, "#080909");
      c.fillStyle = bg;
      c.fillRect(-256, -256, 512, 512);
      const tachometer = name === "x1000";
      const auxiliary = max === 1;
      const count = auxiliary ? 10 : num * 5;
      const angle = (i: number) => (-0.8 + (i / count) * 1.6) * Math.PI;
      c.beginPath();
      c.arc(0, 0, 231, angle(0) - Math.PI / 2, angle(count) - Math.PI / 2);
      c.strokeStyle = "#5e6464";
      c.lineWidth = 2;
      c.stroke();
      if (tachometer) {
        c.beginPath();
        c.arc(0, 0, 218, angle(35) - Math.PI / 2, angle(count) - Math.PI / 2);
        c.strokeStyle = "#bb4a35";
        c.lineWidth = 15;
        c.stroke();
      }
      c.font = auxiliary ? "bold 55px Arial" : "bold 35px Arial";
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (let i = 0; i <= count; i++) {
        const a = angle(i);
        const major = i % 5 === 0;
        c.fillStyle = tachometer && i >= 35 ? "#f77b6a" : major ? "#f3f0e3" : "#a7a9a3";
        c.save();
        c.rotate(a);
        c.fillRect(major ? -4 : -2, -231, major ? 8 : 4, major ? 32 : 15);
        c.restore();
        if ((!auxiliary && major) || (auxiliary && (i === 0 || i === count))) {
          const labels = name === "FUEL" ? ["E", "F"] : ["C", "H"];
          c.fillText(auxiliary ? labels[i === 0 ? 0 : 1] : String((i * max) / count),
            Math.sin(a) * 169, -Math.cos(a) * 169);
        }
      }
      c.fillStyle = "#d9d8cd";
      c.font = auxiliary ? "bold 46px Arial" : "bold 25px Arial";
      c.fillText(tachometer ? "×1000 r/min" : name, 0, auxiliary ? 84 : 85);
      if (name === "km/h") {
        c.fillStyle = "#383b33";
        c.fillRect(-69, 131, 138, 46);
        c.fillStyle = "#151713";
        c.fillRect(-64, 136, 128, 36);
        c.fillStyle = "#dedccb";
        c.font = "26px monospace";
        c.fillText("048317", 0, 154);
      }
    });
    if (name==="km/h") speedFace = texture;
    ring(panel, gaugeBezel, x, 0, 0.077, r + 0.003, 0.003);
    ring(panel, gaugeSeat, x, 0, 0.081, r, 0.0022);
    mesh(
      panel,
      new T.CircleGeometry(r, 64),
      (faces[faces.length] = new T.MeshBasicMaterial({
        map: texture,
        toneMapped: false,
      })),
      x,
      0,
      0.079,
    );
    mesh(panel, new T.CircleGeometry(r * 0.98, 48), dialLens, x, 0, 0.087);
    const n = mount(rig, 0, 0, 0);
    n.position
      .set(x, 0, 0.083)
      .applyMatrix4(
        new T.Matrix4().compose(panel.position, panel.quaternion, panel.scale),
      );
    n.rotation.order = "XYZ";
    n.rotation.x = panel.rotation.x;
    box(n, ember, 0, r * 0.36, 0, 0.002, r * 1.03, 0.001, 0);
    mesh(n, new T.CircleGeometry(r * 0.137, 24), hide, 0, 0, 0.001);
    return (value: number) => {
      n.rotation.z = (0.8 - Math.min(1, Math.abs(value) / max) * 1.6) * Math.PI;
    };
  }
  const tach = dial(-0.084, 0.066, 9, 9, "x1000"),
    speed = dial(0.084, 0.066, 200, 10, "km/h");
  const fuelGauge = dial(-0.187, 0.032, 1, 1, "FUEL");
  const temperature = dial(0.187, 0.032, 1, 1, "TEMP");
  const telltales = mount(rig, 0, -0.343, -0.699, -0.417);
  const lamps = [0x419eff, 0x74efa2].map((color, i) =>
    mesh(
      telltales,
      new T.CircleGeometry(0.0038, 14),
      new T.MeshBasicMaterial({ color }),
      i ? 0.008 : -0.008,
      0.044,
      0.082,
    ),
  );

  const arrows = [-1, 1].map((side) => {
    const sign = new T.Shape();
    sign.moveTo(-0.009, -0.0025);
    sign.lineTo(0, -0.0025);
    sign.lineTo(0, -0.006);
    sign.lineTo(0.009, 0);
    sign.lineTo(0, 0.006);
    sign.lineTo(0, 0.0025);
    sign.lineTo(-0.009, 0.0025);
    const a = mesh(
      telltales,
      new T.ShapeGeometry(sign),
      new T.MeshBasicMaterial({ color: 0x65ff91 }),
      side * 0.029,
      0.058,
      0.084,
    );
    if (side < 0) a.rotation.z = Math.PI;
    return a;
  });
  const gears = screen(
    panel,
    paint(64, 64, () => {}),
    0,
    0.01,
    0.081,
    0.029,
    0.029,
  );
  let last = -99;
  // Center console runtime overlays (shell, vents, bezels & buttons come from sculpted Cockpit.glb)
  const console = mount(base, -0.418, -0.405, -0.61, -0.341);
  console.rotation.y = 0.175;
  const radioBezel = finish(0x292b2d, 0.54, 0.12, 0.0003);
  box(console, radioBezel, 0, -0.026, 0.051, 0.217, 0.074, 0.018, 0.006);
  box(console, gaugeSeat, 0.001, -0.016, 0.060, 0.142, 0.040, 0.003, 0.002);
  box(console, ember, 0.085, -0.016, 0.065, 0.009, 0.004, 0.002);
  const lcd = screen(
    console,
    paint(512, 128, () => {}),
    0,
    -0.016,
    0.063,
    0.136,
    0.032,
  );
  // Original period console: a split air outlet, a safely recessed switch, and
  // separate DIN audio / manual HVAC bays. These are cockpit trim, not UI controls.
  const controlPlastic = finish(0x282a30, .69, .03, .00042);
  const controlGrip = finish(0x323137, .61, .04, .00026);
  const bezelEdge = finish(0x424147, .57, .12, .00018);
  box(console, gaugeSeat, 0, .053, .060, .009, .062, .012, .002);
  // Flat decal lies ahead of the hazard cap at Z=.062 without covering the LCD.
  const hazardDecal = paint(96, 48, (c) => {
    c.beginPath();
    c.moveTo(48, 6); c.lineTo(69, 37); c.lineTo(27, 37); c.closePath();
    c.strokeStyle = "#efb6a0";
    c.lineWidth = 4;
    c.stroke();
  });
  const faceInk = paint(768, 240, (c) => {
    const centers = [132, 384, 636];
    c.lineWidth = 4;
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const [j, cx] of centers.entries()) {
      const cy = 130;
      for (let i = 0; i <= 12; i++) {
        const a = .78 * Math.PI + (i / 12) * 1.44 * Math.PI;
        const major = i % 3 === 0;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * (major ? 100 : 103), cy + Math.sin(a) * (major ? 86 : 89));
        c.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 97);
        c.strokeStyle = j === 0 && i < 4 ? "#90a6c0" : j === 0 && i > 8 ? "#ca8266" : "#c4c2ae";
        c.stroke();
      }
      c.fillStyle = "#c9c5b3";
      c.font = "bold 20px Arial";
      c.fillText(["TEMP", "FAN", "MODE"][j], cx, 226);
    }
  });
  function decal(t: T.Texture, x: number, y: number, z: number, w: number, h: number) {
    const ink = new T.MeshBasicMaterial({
      map: t, transparent: true, alphaTest: .08, depthWrite: false, toneMapped: false,
    });
    mesh(console, new T.PlaneGeometry(w, h), ink, x, y, z);
    return ink;
  }
  const switchInk = decal(hazardDecal, 0, .010, .0638, .019, .010);
  const climateInk = decal(faceInk, 0, -.103, .0656, .231, .091);
  function knob(x: number, y: number, r: number, audio = false) {
    ring(console, bezelEdge, x, y, .064, r, .0022);
    mesh(console, new T.CylinderGeometry(r * .923, r, .020, 28), controlPlastic,
      x, y, .072).rotation.x = Math.PI / 2;
    mesh(console, new T.CircleGeometry(r * .74, 28), controlGrip, x, y, .0826);
    // Grip flutes are recessed visually between two shoulders, not flat artwork.
    for (let i = 0; i < (audio ? 14 : 20); i++) {
      const a = i * Math.PI * 2 / (audio ? 14 : 20);
      const flute = box(console, controlGrip, x + Math.cos(a) * r * .906,
        y + Math.sin(a) * r * .906, .074, r * .12, r * .13, .013, 0);
      flute.rotation.z = a;
    }
    box(console, audio ? ember : marker, x, y + r * .56, .0838,
      .0018, r * .33, .001, 0);
  }
  knob(-.089, -.016, .016, true);
  for (let j = -3; j <= 3; j++) {
    box(console, ember, j * .029, -.054, .065, .009, .001, .001, 0);
  }
  for (let j = -1; j <= 1; j++) knob(j * .076, -.11, .026);
  let wasSource = "";
  let wasClock = "";
  let wasRadio: boolean | undefined;
  // Batch only runtime procedural mirror/knob/vent meshes (NOT the imported GLB!).
  function batch(group: T.Group) {
    group.updateWorldMatrix(true, true);
    const inv = group.matrixWorld.clone().invert(),
      parts = new Map<T.Material, T.BufferGeometry[]>();
    const toRemove: T.Object3D[] = [];
    group.traverse((a) => {
      if (!(a instanceof T.Mesh)) return;
      // Leave imported Cockpit.glb subtree untouched (preserves Wheel pivot & PBR materials).
      let cur: T.Object3D | null = a;
      while (cur) {
        if (cur === model) return;
        cur = cur.parent;
      }
      let geo = a.geometry.index ? a.geometry.toNonIndexed() : a.geometry;
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, a.matrixWorld));
      if (!parts.has(a.material)) parts.set(a.material, []);
      parts.get(a.material)!.push(geo);
      toRemove.push(a);
    });
    for (const o of toRemove) o.removeFromParent();
    parts.forEach((g, m) => mesh(group, mergeGeometries(g), m));
  }
  batch(base);
  return (
    kmh: number,
    rpm: number,
    gear: number,
    steer: number,
    night: boolean,
    radio: boolean,
    clock: string,
    source: string,
    title: string,
    fuel: number,
    temp: number,
    brightness: number,
    high: boolean,
    fog: boolean,
    signal: number,
    mirrorsOn = true,
    distance = 0,
  ) => {
    if (mirrorsOn && frame++ % 3 === 0) {
      const saved = renderer.getRenderTarget();
      base.visible = false;
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, view);
      } finally {
        renderer.setRenderTarget(saved);
        base.visible = true;
      }
    }
    fuelGauge(fuel);
    temperature(temp);
    arrows[0].visible = signal === -1 || signal === 2;
    arrows[1].visible = signal > 0;
    lamps[0].visible = high;
    lamps[1].visible = fog;
    dialLens.opacity = night ? .17 : .45;
    for (const m of faces) m.color.copy(night ? nightInk : dayInk).multiplyScalar(brightness);
    gears.color.setScalar(brightness);
    lcd.color.setScalar(brightness);
    climateInk.color.setScalar(night ? .32 * brightness : .81);
    switchInk.color.setScalar(night ? .58 * brightness : .87);
    const reading = 48317+Math.floor(distance/1000);
    if (reading!==odometer) {
      odometer=reading;
      const c=(speedFace.image as HTMLCanvasElement).getContext("2d")!;
      c.save();
      c.setTransform(1,0,0,1,256,256);
      c.fillStyle="#151713";
      c.fillRect(-64,136,128,36);
      c.fillStyle="#dedccb";
      c.font="26px monospace";
      c.textAlign="center";
      c.textBaseline="middle";
      c.fillText(String(reading%1000000).padStart(6,"0"),0,154);
      c.restore();
      speedFace.needsUpdate=true;
    }
    speed(kmh);
    tach(rpm / 1000);
    wheelNode.quaternion
      .copy(wheelBaseQ)
      .multiply(wheelTurnQ.setFromAxisAngle(wheelAxis, -steer * 2.42));
    if (last !== gear) {
      last = gear;
      gears.map!.dispose();
      gears.map = paint(64, 64, (c) => {
        c.fillStyle = "#140e0b";
        c.fillRect(0, 0, 64, 64);
        c.fillStyle = "#ff702b";
        c.font = "bold 52px monospace";
        c.textAlign = "center";
        c.fillText(gear === 0 ? "R" : String(gear), 32, 51);
      });
    }
    if (
      radio !== wasRadio ||
      clock !== wasClock ||
      source + title !== wasSource
    ) {
      wasSource = source + title;
      wasClock = clock;
      wasRadio = radio;
      lcd.map!.dispose();
      lcd.map = paint(512, 128, (c) => {
        c.fillStyle = "#231109";
        c.fillRect(0, 0, 512, 128);
        c.fillStyle = "#ffb34a";
        c.shadowBlur = 8;
        c.shadowColor = "#ff5a00";
        c.font = "bold 63px monospace";
        c.fillText(clock, 300, 86);
        c.font = "bold 44px monospace";
        c.fillText(radio ? source : "STANDBY", 19, 63);
        c.font = "24px monospace";
        c.fillText(
          radio ? title.slice(0, 17) : "STEREO   EQ  01",
          17,
          100,
          262,
        );
      });
    }
    for (const m of [hide, trim, vinyl, rubber])
      m.emissiveIntensity = night ? 0.02 : 0.0;
  };
}
