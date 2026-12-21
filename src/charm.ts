/** Swinging Japanese Omamori lucky charm hanging beneath the rearview mirror. */
import * as T from "three";

function charmTexture() {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 192;
  const c = cv.getContext("2d")!;
  // Rich crimson Gunma silk brocade pouch
  const g = c.createLinearGradient(0, 0, 128, 192);
  g.addColorStop(0, "#9e1c1a");
  g.addColorStop(0.5, "#7e1513");
  g.addColorStop(1, "#5c0e0c");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 192);
  // Subtle gold woven border
  c.strokeStyle = "#d9ad52";
  c.lineWidth = 6;
  c.strokeRect(10, 12, 108, 168);
  c.strokeStyle = "#f2cf78";
  c.lineWidth = 2;
  c.strokeRect(18, 20, 92, 152);
  // Vertical Japanese "traffic safety" calligraphy (交通安全)
  c.fillStyle = "#f4d382";
  c.textAlign = "center";
  c.font = 'bold 28px "Zen Kaku Gothic New", sans-serif';
  ["交", "通", "安", "全"].forEach((ch, i) => {
    c.fillText(ch, 64, 58 + i * 32);
  });
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createCharm(rig: T.Group) {
  // Anchored cleanly to the bottom of the rearview mirror housing (-0.346, 0.082, -0.642)
  const pivot = new T.Group();
  pivot.position.set(-0.346, 0.078, -0.640);
  rig.add(pivot);

  const cordMat = new T.MeshStandardMaterial({
    color: 0xd4a448,
    roughness: 0.55,
    metalness: 0.25,
  });
  const cord = new T.Mesh(new T.CylinderGeometry(0.0014, 0.0014, 0.048, 8), cordMat);
  cord.position.y = -0.024;
  pivot.add(cord);

  const knot = new T.Mesh(new T.TorusGeometry(0.0045, 0.0018, 6, 12), cordMat);
  knot.position.y = -0.048;
  pivot.add(knot);

  const tex = charmTexture();
  const sideMat = new T.MeshStandardMaterial({
    color: 0x761513,
    roughness: 0.82,
    metalness: 0.05,
  });
  const faceMat = new T.MeshStandardMaterial({
    map: tex,
    roughness: 0.72,
    metalness: 0.10,
  });
  const pouch = new T.Mesh(
    new T.BoxGeometry(0.036, 0.056, 0.009),
    [sideMat, sideMat, sideMat, sideMat, faceMat, faceMat],
  );
  pouch.position.y = -0.079;
  pivot.add(pouch);

  let ax = 0, vx = 0, az = 0, vz = 0;
  let yaw = 0, vyaw = 0;
  return (dt: number, latG: number, longG: number, impact: number, steer: number) => {
    const step = Math.min(dt, 0.05);
    // Damped 2D pendulum responding to cornering, braking/accel & bumps
    const targetZ = T.MathUtils.clamp(latG * 0.068, -0.65, 0.65);
    const targetX = T.MathUtils.clamp(-longG * 0.045, -0.45, 0.45);
    vz += ((targetZ - az) * 32 - vz * 3.8 + impact * 1.4) * step;
    vx += ((targetX - ax) * 30 - vx * 3.6 + impact * 1.1) * step;
    az += vz * step;
    ax += vx * step;
    const targetYaw = steer * 0.25 + Math.sin(performance.now() * 0.0015) * 0.04;
    vyaw += ((targetYaw - yaw) * 8 - vyaw * 2.5) * step;
    yaw += vyaw * step;
    pivot.rotation.set(ax, yaw, az);
  };
}
