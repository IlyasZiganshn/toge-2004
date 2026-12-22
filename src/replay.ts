import * as T from "three";
import { get, set } from "idb-keyval";
type Sample = [number, number, number];
export async function replay(
  scene: T.Scene,
  key: string,
  point: (s: number, x: number) => T.Vector3,
  angle: (s: number) => number,
) {
  let best: Sample[] = (await get(key).catch(() => [])) || [],
    trace: Sample[] = [];
  const g = new T.Group(),
    mat = new T.MeshBasicMaterial({
      color: 0x90ebff,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
  g.name="Personal best ghost";
  const shape = new T.Shape();
  shape.moveTo(-2, 0.18);
  shape.lineTo(-2, 0.7);
  shape.lineTo(-1, 0.81);
  shape.lineTo(-0.3, 1.28);
  shape.lineTo(0.76, 1.26);
  shape.lineTo(1.4, 0.85);
  shape.lineTo(2, 0.75);
  shape.lineTo(2, 0.18);
  let shell = new T.Mesh(
    new T.ExtrudeGeometry(shape, {
      depth: 1.48,
      bevelSize: 0.09,
      bevelThickness: 0.09,
    }),
    mat,
  );
  shell.rotation.y = -Math.PI / 2;
  shell.position.x = 0.74;
  g.add(shell);
  scene.add(g);
  g.visible = false;
  return {
    select(next:string){
      if(next===key)return
      key=next
      best=[]
      void get<Sample[]>(next).then(data=>{if(key===next)best=data||[]}).catch(()=>{})
    },
    snapshot() {
      return trace;
    },
    restore(value: Sample[]) {
      trace = value;
    },
    reset() {
      trace = [];
      g.visible = false;
    },
    sample(time: number, s: number, x: number, yaw: number) {
      if (time < 0) return;
      const i = Math.floor(time * 10);
      if (i < 18000 && i === trace.length) trace.push([s, x, yaw]);
      g.visible = !!best[i + 1] && best[i][0] - s > 4 && best[i][0] - s < 140;
      if (!g.visible) return;
      const [d, l, h] = best[i].map((v, j) =>
        T.MathUtils.lerp(v, best[i + 1][j], time * 10 - i),
      );
      g.position.copy(point(d, l));
      g.rotation.y = -angle(d) - h;
    },
    finish() {
      if (trace.length && trace.length < 18000) {
        best = trace;
        void set(key, best).catch(() => {});
      }
      g.visible = false;
    },
  };
}
