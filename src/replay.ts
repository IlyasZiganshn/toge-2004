import * as T from "three";
import { get, set } from "idb-keyval";
import {asset} from "./assets";
import coupeURL from "../models/packed/CoupeFar.glb?url&inline";
type Sample = [number, number, number];
export async function replay(
  scene: T.Scene,
  key: string,
  point: (s: number, x: number) => T.Vector3,
  angle: (s: number) => number,
) {
  let best: Sample[] = (await get(key).catch(() => [])) || [],
    trace: Sample[] = [];
  const g=new T.Group();g.name="Personal best ghost";
  // Same authored coupe as the road fleet, oriented in the player's negative-Z
  // direction. Preserve wheel openings, roof, running gear and actual lamps.
  // Clone materials, never recolour live traffic or write ghost depth into the glass.
  const shell=(await asset(coupeURL)).clone(true);shell.rotation.y=Math.PI;
  const cache=new Map<string,T.MeshBasicMaterial>();
  shell.traverse(o=>{if(!(o instanceof T.Mesh))return;const original=o.material as T.MeshStandardMaterial;
    let ghostMat=cache.get(original.name);
    if(!ghostMat){const dark=/Trim|sidewall|iron|enclosure/.test(original.name),light=/Head|Tail|Amber/.test(original.name),body=/Paint|Glass/.test(original.name);
      ghostMat=new T.MeshBasicMaterial({color:light?0x96cad6:body?0x5295a5:dark?0x22343b:0x5b7478,transparent:true,opacity:light?.37:body?.24:.21,depthWrite:false});cache.set(original.name,ghostMat);}
    o.material=ghostMat;o.castShadow=false;o.receiveShadow=false;});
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
