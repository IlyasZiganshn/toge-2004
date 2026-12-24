/** Real 3D cowl-anchored Japanese RHD windshield wipers mounted onto the vehicle rig. */
import * as T from "three";

import {onPane,lipMounts,lipEdge, paneDepth} from "./pane-contact";
export function createWipers3D(rig: T.Group) {
  // Windshield plane runs from cowl (y=-0.31, z=-1.16) up-and-back to header (y=+0.26, z=-0.68).
  // Rotating local +Y toward +Z by +0.70 rad aligns the sweep plane flush with the windshield rake.
  const GLASS_RAKE_RX = Math.atan2(.44,.72);

  const armMat = new T.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.42,
    metalness: 0.68,
  });
  const rubberMat = new T.MeshStandardMaterial({
    color: 0x0c0d10,
    roughness: 0.88,
    metalness: 0.02,
  });
  const capMat = new T.MeshStandardMaterial({
    color: 0x1f2228,
    roughness: 0.55,
    metalness: 0.35,
  });

  function buildWiper(m: typeof lipMounts[number]) {
    const {x:px,y:py,arm:armLen,length:bladeLen}=m;
    // Fixed cowl mount & motor shaft cap sitting right on the weatherstrip base.
    const mount = new T.Group();
    mount.position.set(px, py, paneDepth(px,py)-.003);
    mount.rotation.x = GLASS_RAKE_RX;
    rig.add(mount);

    const boss = new T.Mesh(new T.CylinderGeometry(0.017, 0.022, 0.024, 14), capMat);
    boss.rotation.x = Math.PI / 2;
    boss.position.z = -0.008;
    mount.add(boss);

    const pivot = new T.Group();
    mount.add(pivot);

    // Tapered metallic wiper arm sweeping left along -X when parked.
    const armCurve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0, -0.004),
      new T.Vector3(-armLen * 0.25, 0.014, -0.012),
      new T.Vector3(-armLen * 0.78, 0.018, -0.011),
      new T.Vector3(-armLen, 0.010, -0.004),
    ]);
    const armGeo = new T.TubeGeometry(armCurve, 12, 0.0062, 6, false);
    const armMesh = new T.Mesh(armGeo, armMat);
    pivot.add(armMesh);

    // Hook adapter clip joining arm to blade bridge.
    const clip = new T.Mesh(new T.BoxGeometry(0.036, 0.016, 0.016), capMat);
    clip.position.set(-armLen, 0.010, -0.004);
    pivot.add(clip);

    // Main aerodynamic bridge & secondary pressure yokes.
    const bridge = new T.Mesh(new T.BoxGeometry(bladeLen * 0.62, 0.011, 0.011), armMat);
    bridge.position.set(-armLen - 0.03, 0.012, -0.004);
    pivot.add(bridge);

    for (const off of [-bladeLen * 0.28, bladeLen * 0.28]) {
      const yoke = new T.Mesh(new T.BoxGeometry(bladeLen * 0.24, 0.008, 0.008), armMat);
      yoke.position.set(-armLen - 0.03 + off, 0.007, -0.002);
      pivot.add(yoke);
    }

    // Flexible rubber squeegee lip resting flush against the curved glass.
    const blade = new T.Mesh(new T.BoxGeometry(bladeLen, 0.0065, 0.009, 10, 1, 1), rubberMat);
    blade.position.set(-armLen - 0.03, 0.001, 0.002);
    pivot.add(blade);

    // Slight rest tuck so parked wipers sit seamlessly along the dark cowl base.
    pivot.rotation.z = -0.03;
    // Keep the original steel arm and yoke shapes but fit each to the curved glass,
    // rather than rotating every part in a flat plane that cuts through the pane.
    const parts = pivot.children.slice().map(item=>{
      const mesh=item as T.Mesh<T.BufferGeometry>;
      mesh.updateMatrix();mesh.geometry.applyMatrix4(mesh.matrix);
      mesh.position.set(0,0,0);mesh.rotation.set(0,0,0);mesh.scale.set(1,1,1);
      rig.add(mesh);mesh.frustumCulled=false;
      const attr=mesh.geometry.getAttribute("position") as T.BufferAttribute;
      const raw=new Float32Array(attr.array);attr.setUsage(T.DynamicDrawUsage);
      return {mesh,attr,raw};
    });
    let previous=-1;
    return (sweep:number)=>{
      if(sweep===previous)return;
      previous=sweep;
      for(const {mesh,attr,raw} of parts){
        for(let i=0;i<attr.count;i++){
          const j=i*3,p=onPane(m,sweep,raw[j],raw[j+1],raw[j+2]);
          attr.setXYZ(i,p.x,p.y,p.z);
        }
        attr.needsUpdate=true;mesh.geometry.computeVertexNormals();
      }
    };
  }

  // RHD layout: right (driver) and left (passenger) cowl pivots just behind CowlTrim.
  const driverPivot = buildWiper(lipMounts[0]);
  const passPivot = buildWiper(lipMounts[1]);

  let phase = 0;
  let lastAngle = 0;
  const state = { sweep: 0, prevSweep: 0, moving: false, strokes:lipMounts.map(m=>({from:lipEdge(m,0),to:lipEdge(m,0)})) };

  return (dt: number, mode: number) => {
    const safeDt = Math.min(dt, 0.12);
    if (mode > 0) {
      phase += safeDt * (mode === 2 ? 6.6 : 4.0);
      if (phase >= Math.PI * 2) phase -= Math.PI * 2;
    } else if (phase > 0.001) {
      phase = Math.min(Math.PI * 2, phase + safeDt * 4.5);
      if (phase >= Math.PI * 2 - 0.002) phase = 0;
    }
    // Natural eased crank-rocker acceleration & deceleration (dwells gently at top/bottom).
    const u = 0.5 * (1 - Math.cos(phase));
    const eased = u * u * (3 - 2 * u);
    const angle = phase > 0 ? eased * 1.38 : 0; // 0..~79 deg smooth RHD arc from -X cowl rest.

    // Negative rotation around local +Z lifts -X upward along +Y on the windshield plane.
    driverPivot(angle);passPivot(angle);
    if(angle!==lastAngle)state.strokes=lipMounts.map(m=>({from:lipEdge(m,lastAngle),to:lipEdge(m,angle)}));

    state.prevSweep = lastAngle;
    state.sweep = angle;
    state.moving = lastAngle !== angle;
    lastAngle = angle;
    return state;
  };
}
