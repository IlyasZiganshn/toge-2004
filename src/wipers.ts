import * as T from "three";

export type Point2 = { x: number; y: number };
export type Blade2 = { root: Point2; tip: Point2 };
export type Sweep = { from: Blade2; to: Blade2 };

const full = 2 * Math.PI;
const park = -0.085;
const sweepAngle = 1.73;
const glassRise = new T.Vector3(0, 0.70, 0.714).normalize();
const glassNormal = new T.Vector3(0, glassRise.z, -glassRise.y);
const up = new T.Vector3(0, 1, 0);

// Cab-local mounts follow the actual CowlTrim in models/cockpit.py, not HUD pixels.
export const WIPER_MOUNTS = [
  { x: -0.421, y: -0.300, z: -1.150, inner: 0.245, outer: 0.705 },
  { x: 0.270, y: -0.306, z: -1.110, inner: 0.263, outer: 0.764 },
] as const;

export function advanceWipers(phase: number, mode: number, dt: number) {
  if (!mode && phase === 0) return 0;
  const next = phase + Math.max(0, Math.min(dt, 0.12)) * (mode === 2 ? 7 : 4.2);
  return next < full ? next : mode ? next % full : 0;
}

export function wiperTip(mount: (typeof WIPER_MOUNTS)[number], phase: number, radius: number, target: T.Vector3) {
  const angle = park + (0.5 - Math.cos(phase) * 0.5) * sweepAngle;
  const rise = Math.sin(angle) * radius;
  return target.set(mount.x - Math.cos(angle) * radius,
    mount.y + glassRise.y * rise,
    mount.z + glassRise.z * rise);
}

const turn = (a: Point2, b: Point2, x: number, y: number) =>
  (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);

function inside(a: Point2, b: Point2, c: Point2, x: number, y: number) {
  if (Math.abs(turn(a, b, c.x, c.y)) < 0.01) return false;
  const ab = turn(a, b, x, y), bc = turn(b, c, x, y), ca = turn(c, a, x, y);
  return (ab >= 0 && bc >= 0 && ca >= 0) || (ab <= 0 && bc <= 0 && ca <= 0);
}

export function inBladeSweep(sweep: Sweep, x: number, y: number) {
  const a = sweep.from.root, b = sweep.from.tip, c = sweep.to.tip, d = sweep.to.root;
  return inside(a, b, c, x, y) || inside(a, c, d, x, y);
}

export function mountWipers(rig: T.Group) {
  const group = new T.Group();
  group.name = "WindscreenWiperAssembly";
  rig.add(group);
  const coated = new T.MeshStandardMaterial({color: 0x191d22, roughness: 0.66, metalness: 0.34});
  const rubber = new T.MeshStandardMaterial({color: 0x090c10, roughness: 0.93});
  const caps = new T.CylinderGeometry(0.019, 0.023, 0.019, 12);
  const beam = new T.BoxGeometry(1, 1, 1);
  const delta = new T.Vector3(), joint = new T.Vector3(), base = new T.Vector3(), elbow = new T.Vector3();
  const blades = WIPER_MOUNTS.map(mount => {
    const pivot = new T.Mesh(caps, coated);
    pivot.name = "WiperSpindle";
    pivot.quaternion.setFromUnitVectors(up, glassNormal);
    pivot.position.set(mount.x, mount.y, mount.z).addScaledVector(glassNormal, -0.007);
    group.add(pivot);
    const members = [coated, coated, coated, rubber].map(material => {
      const part = new T.Mesh(beam, material); group.add(part); return part;
    });
    return { mount, members, root: new T.Vector3(), tip: new T.Vector3() };
  });
  function fit(mesh: T.Mesh, a: T.Vector3, b: T.Vector3, width: number, thickness: number) {
    delta.subVectors(b, a);
    const len = delta.length();
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.quaternion.setFromUnitVectors(up, delta.multiplyScalar(1 / Math.max(0.00001, len)));
    mesh.scale.set(width, len + 0.003, thickness);
  }
  let phase = 0;
  return {
    blades,
    get phase() { return phase; },
    step(dt: number, mode: number) {
      const old = phase;
      phase = advanceWipers(phase, mode, dt);
      for (const {mount, members, root, tip} of blades) {
        base.set(mount.x, mount.y, mount.z);
        wiperTip(mount, phase, mount.inner, root);
        wiperTip(mount, phase, mount.outer, tip);
        joint.copy(root).lerp(tip, 0.47).addScaledVector(glassNormal, 0.012);
        elbow.copy(base).lerp(joint, 0.37).addScaledVector(glassNormal, 0.009);
        fit(members[0], base, elbow, 0.014, 0.012);
        fit(members[1], elbow, joint, 0.010, 0.009);
        fit(members[2], root, tip, 0.012, 0.009);
        root.addScaledVector(glassNormal, -0.005);
        tip.addScaledVector(glassNormal, -0.005);
        fit(members[3], root, tip, 0.008, 0.007);
      }
      return old !== phase;
    },
  };
}
