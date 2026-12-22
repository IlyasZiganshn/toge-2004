import * as T from "three";

export type Point2 = { x: number; y: number };
export type Blade2 = { root: Point2; tip: Point2 };
export type Sweep = { segment?: number; from: Blade2; to: Blade2 };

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

// Developable screen fitted through both spindle locations. Lengths are
// measured on the unrolled glass, so the rubber flexes without stretching.
const [left,right]=WIPER_MOUNTS;
const radiusGlass=4.6;
const depth=(m:typeof left|typeof right)=>m.y*glassNormal.y+m.z*glassNormal.z;
const dx=right.x-left.x, dz=depth(right)-depth(left);
const offset=Math.sqrt(radiusGlass**2/(dx*dx+dz*dz)-.25);
const cx=(left.x+right.x)*.5+offset*dz;
const cz=(depth(left)+depth(right))*.5-offset*dx;
export function glassGap(p:T.Vector3){
  return Math.hypot(p.x-cx,p.dot(glassNormal)-cz)-radiusGlass;
}
export function wiperTip(mount: (typeof WIPER_MOUNTS)[number], phase: number, radius: number, target: T.Vector3) {
  const angle = park + (0.5 - Math.cos(phase) * 0.5) * sweepAngle;
  const u = Math.asin((mount.x-cx)/radiusGlass)-Math.cos(angle)*radius/radiusGlass;
  const rise = mount.y*glassRise.y+mount.z*glassRise.z+Math.sin(angle)*radius;
  return target.copy(glassRise).multiplyScalar(rise)
    .addScaledVector(glassNormal,cz+radiusGlass*Math.cos(u)).setX(cx+radiusGlass*Math.sin(u));
}
export const segments=8;
function curve(){return Array.from({length:segments+1},()=>new T.Vector3())}
function sample(m:typeof left|typeof right,phase:number,line:T.Vector3[]){
  line.forEach((p,i)=>wiperTip(m,phase,m.inner+(m.outer-m.inner)*i/segments,p));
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
  if(x<Math.min(a.x,b.x,c.x,d.x)||x>Math.max(a.x,b.x,c.x,d.x)||
     y<Math.min(a.y,b.y,c.y,d.y)||y>Math.max(a.y,b.y,c.y,d.y)) return false;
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
    const members = [coated, coated, coated, coated, ...Array(segments).fill(rubber)].map(material => {
      const part = new T.Mesh(beam, material); group.add(part); return part;
    });
    const edge=curve();
    const frames=Array.from({length:12},curve);
    return {mount,members,root:edge[0],tip:edge[segments],edge,frames,steps:0};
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
      const end=phase<old?phase+full:phase;
      for (const blade of blades) {
        const {mount,members,edge,frames}=blade;
        blade.steps=Math.ceil((end-old)/.085);
        for(let i=0;i<blade.steps;i++)
          sample(mount,old+(end-old)*i/blade.steps,frames[i]);
        sample(mount,phase,edge);
        base.set(mount.x,mount.y,mount.z);
        joint.copy(edge[4]).addScaledVector(glassNormal,.018);
        elbow.copy(base).lerp(joint,.37).addScaledVector(glassNormal,.014);
        fit(members[0],base,elbow,.014,.012);
        fit(members[1],elbow,joint,.010,.009);
        fit(members[2],edge[1],joint,.009,.008);
        fit(members[3],edge[7],joint,.009,.008);
        for(let i=0;i<segments;i++){
          fit(members[4+i],edge[i],edge[i+1],.006,.006);
          members[4+i].position.addScaledVector(glassNormal,.0028);
        }
      }
      return old !== phase;
    },
  };
}
