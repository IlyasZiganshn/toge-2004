import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function cockpit(
  rig: T.Group,
  scene: T.Scene,
  renderer: T.WebGLRenderer,
) {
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
  // Fascia curves around the binnacle and reaches the side window
  box(base, vinyl, -0.37, -0.485, -0.977, 1.565, 0.38, 0.65, 0.097);
  box(base, rubber, -0.37, -0.555, -0.908, 1.55, 0.25, 0.59, 0.064);
  tube(
    base,
    hide,
    0.014,
    [-1.1, -0.289, -0.991],
    [-0.43, -0.291, -1.052],
    [0.32, -0.289, -0.997],
  );
  for (const s of [1, -1]) {
    const x = -0.37 + s * 0.773;
    tube(
      base,
      rubber,
      0.055,
      [x, -0.405, -1.063],
      [x - s * 0.025, -0.216, -0.863],
      [x - s * 0.08, 0.122, -0.445],
      [x - s * 0.13, 0.219, -0.297],
    );
    tube(
      base,
      vinyl,
      0.046,
      [x, -0.405, -1.039],
      [x - s * 0.025, -0.216, -0.829],
      [x - s * 0.08, 0.122, -0.412],
      [x - s * 0.13, 0.219, -0.264],
    );
    tube(
      base,
      hide,
      0.04,
      [x, -0.245, -0.983],
      [x, -0.221, -0.534],
      [x, -0.187, 0.65],
    );
    box(base, vinyl, x, -0.487, -0.06, 0.092, 0.553, 1.45, 0.04);
    box(base, hide, x - s * 0.03, -0.333, -0.11, 0.091, 0.165, 1.13, 0.04);
    box(base, trim, x - s * 0.048, -0.258, -0.229, 0.033, 0.011, 0.87);
  }
  box(base, hide, -0.37, 0.259, 0.28, 1.42, 0.122, 1.37, 0.05);
  box(base, rubber, -0.37, 0.186, -0.395, 1.24, 0.037, 0.084, 0.015);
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
  // Instrument hood
  const panel = mount(base, 0, -0.343, -0.699, -0.417);
  box(panel, rubber, 0, 0, 0, 0.463, 0.218, 0.145, 0.06);
  tube(
    panel,
    vinyl,
    0.032,
    [-0.235, -0.031, 0.073],
    [-0.194, 0.066, 0.067],
    [-0.135, 0.099, 0.061],
    [0, 0.111, 0.057],
    [0.135, 0.099, 0.061],
    [0.194, 0.066, 0.067],
    [0.235, -0.031, 0.073],
  );
  const faces: T.MeshBasicMaterial[] = [];
  function dial(x: number, r: number, max: number, num: number, name: string) {
    const texture = paint(512, 512, (c) => {
      c.translate(256, 256);
      const bg = c.createRadialGradient(0, 0, 0, 0, 0, 260);
      bg.addColorStop(0, "#26201d");
      bg.addColorStop(0.64, "#100e0e");
      bg.addColorStop(0.94, "#281a13");
      bg.addColorStop(1, "#08080b");
      c.fillStyle = bg;
      c.fillRect(-256, -256, 512, 512);
      c.font = "bold italic 37px Arial";
      c.textAlign = "center";
      c.textBaseline = "middle";
      for (let i = 0; i <= num * 5; i++) {
        const a = (-0.8 + (i / (num * 5)) * 1.6) * Math.PI;
        c.fillStyle = name === "x1000" && i >= 35 ? "#ff3111" : "#ffb96a";
        c.shadowColor = "#ff5600";
        c.shadowBlur = 12;
        c.save();
        c.rotate(a);
        c.fillRect(i % 5 ? -2 : -4, -236, i % 5 ? 4 : 8, i % 5 ? 13 : 32);
        c.restore();
        if (i % 5 === 0)
          c.fillText(
            String(Math.round((i * max) / (num * 5))),
            Math.sin(a) * 172,
            -Math.cos(a) * 172,
          );
      }
      c.fillStyle = "#ffa050";
      c.font = "bold 25px Arial";
      c.fillText(name, 0, 84);
      if (r > 0.05) {
        c.font = "26px monospace";
        c.fillText(x > 0 ? "048317" : "TURBO", 0, 156);
      }
    });
    ring(panel, trim, x, 0, 0.079, r + 0.002, 0.003);
    ring(panel, rubber, x, 0, 0.081, r, 0.002);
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
  // Side vents
  for (const x of [-0.642, 0.302]) {
    const vent = mount(base, x, -0.37, -0.661, -0.37);
    ring(vent, trim, 0, 0, 0.04, 0.052, 0.005);
    ring(vent, rubber, 0, 0, 0.038, 0.045, 0.005);
    mesh(vent, new T.CircleGeometry(0.044), rubber, 0, 0, 0.037);
    for (let j = -3; j <= 3; j++)
      box(
        vent,
        vinyl,
        0,
        j * 0.011,
        0.043,
        Math.sqrt(0.044 ** 2 - (j * 0.011) ** 2) * 2,
        0.004,
        0.013,
        0.001,
      );
  }
  const console = mount(base, -0.418, -0.405, -0.61, -0.341);
  console.rotation.y = 0.175;
  box(console, hide, 0, -0.103, -0.044, 0.295, 0.439, 0.165, 0.037);
  box(console, trim, 0, -0.1, 0.031, 0.259, 0.405, 0.024, 0.012);
  box(console, rubber, 0, -0.099, 0.041, 0.248, 0.393, 0.016);
  for (let sign of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      box(
        console,
        vinyl,
        sign * 0.061,
        0.028 + j * 0.013,
        0.055,
        0.109,
        0.006,
        0.019,
        0.001,
      );
    box(console, trim, sign * 0.061, 0.054, 0.065, 0.024, 0.009, 0.013);
  }
  box(console, vinyl, 0, -0.016, 0.052, 0.215, 0.039, 0.019);
  box(console, ember, 0.085, -0.016, 0.063, 0.012, 0.006, 0.003);
  const lcd = screen(
    console,
    paint(512, 128, () => {}),
    0,
    -0.016,
    0.063,
    0.136,
    0.032,
  );
  function knob(x: number, y: number, r: number) {
    ring(console, trim, x, y, 0.064, r, 0.003);
    mesh(
      console,
      new T.CylinderGeometry(r, r, 0.028, 32),
      hide,
      x,
      y,
      0.074,
    ).rotation.x = Math.PI / 2;
    box(console, ember, x, y + r * 0.72, 0.089, 0.002, 0.007, 0.002, 0);
  }
  knob(-0.089, -0.016, 0.016);
  for (let j = -3; j <= 3; j++) {
    box(console, vinyl, j * 0.03, -0.052, 0.06, 0.026, 0.016, 0.013, 0.002);
    box(console, ember, j * 0.03, -0.052, 0.067, 0.009, 0.001, 0.001, 0);
  }
  for (let j = -1; j <= 1; j++) knob(j * 0.076, -0.11, 0.027);
  let wasSource = "";
  let wasClock = "";
  let wasRadio: boolean | undefined;
  // Steering column, lever stalks, leather wheel with red inner stitching
  tube(
    base,
    rubber,
    0.037,
    [0, -0.458, -0.687],
    [0, -0.405, -0.578],
    [0, -0.37, -0.473],
  );
  for (const s of [-1, 1]) {
    tube(
      base,
      hide,
      0.009,
      [0, -0.372, -0.555],
      [s * 0.122, -0.351, -0.542],
      [s * 0.21, -0.335, -0.49],
    );
    tube(
      base,
      rubber,
      0.015,
      [s * 0.144, -0.348, -0.531],
      [s * 0.17, -0.343, -0.515],
      [s * 0.216, -0.334, -0.487],
    );
  }
  const wheel = mount(rig, 0, -0.362, -0.493, -0.386);
  ring(wheel, hide, 0, 0, 0, 0.178, 0.0167);
  ring(wheel, stitch, 0, 0, 0.009, 0.164, 0.0008);
  for (let i = 0; i < 3; i++) {
    const spoke = mount(wheel, 0, 0, 0);
    spoke.rotation.z = [-0.13, Math.PI + 0.13, -Math.PI / 2][i];
    box(spoke, hide, 0.099, 0, -0.01, 0.149, 0.052, 0.032, 0.014);
    box(spoke, trim, 0.115, 0, 0.005, 0.088, 0.036, 0.009, 0.004);
    for (let j = 0; j < 2; j++)
      mesh(
        spoke,
        new T.CircleGeometry(0.006 + j * 0.001, 16),
        rubber,
        0.105 + 0.023 * j,
        0,
        0.01,
      );
    box(spoke, hide, 0.174, 0, 0, 0.042, 0.074, 0.04, 0.018);
  }
  box(wheel, rubber, 0, 0, 0.003, 0.165, 0.134, 0.059, 0.029);
  box(wheel, hide, 0, 0, 0.026, 0.144, 0.115, 0.027, 0.013);
  ring(wheel, alloy, 0, 0.008, 0.041, 0.021, 0.0014);
  for (let s of [-1, 1])
    box(
      wheel,
      alloy,
      s * 0.007,
      0.008,
      0.042,
      0.005,
      0.026,
      0.003,
      0.001,
    ).rotation.z = s * 0.52;
  // Batch static pieces in local coordinates
  function batch(group: T.Group) {
    group.updateWorldMatrix(true, true);
    const inv = group.matrixWorld.clone().invert(),
      parts = new Map<T.Material, T.BufferGeometry[]>();
    group.traverse((a) => {
      if (!(a instanceof T.Mesh)) return;
      let geo = a.geometry.index ? a.geometry.toNonIndexed() : a.geometry;
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, a.matrixWorld));
      if (!parts.has(a.material)) parts.set(a.material, []);
      parts.get(a.material)!.push(geo);
    });
    group.clear();
    parts.forEach((g, m) => mesh(group, mergeGeometries(g), m));
  }
  batch(base);
  batch(wheel);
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
  ) => {
    if (frame++ % 3 === 0) {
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
    for (const m of faces) m.color.setScalar(brightness);
    gears.color.setScalar(brightness);
    lcd.color.setScalar(brightness);
    speed(kmh);
    tach(rpm / 1000);
    wheel.rotation.z = -steer * 2.42;
    if (last !== gear) {
      last = gear;
      gears.map!.dispose();
      gears.map = paint(64, 64, (c) => {
        c.fillStyle = "#140e0b";
        c.fillRect(0, 0, 64, 64);
        c.fillStyle = "#ff702b";
        c.font = "bold 52px monospace";
        c.textAlign = "center";
        c.fillText(gear < 0 ? "R" : gear === 0 ? "N" : String(gear), 32, 51);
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
      m.emissiveIntensity = night ? 0.17 : 0.045;
  };
}
