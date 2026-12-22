/** Real 3D cowl-anchored Japanese RHD windshield wipers mounted onto the vehicle rig. */
import * as T from "three";

export function createWipers3D(rig: T.Group) {
  // Windshield plane runs from cowl (y=-0.31, z=-1.16) up-and-back to header (y=+0.26, z=-0.68).
  // Rotating local +Y toward +Z by +0.70 rad aligns the sweep plane flush with the windshield rake.
  const GLASS_RAKE_RX = 0.70;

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

  function buildWiper(px: number, py: number, pz: number, armLen: number, bladeLen: number) {
    // Fixed cowl mount & motor shaft cap sitting right on the weatherstrip base.
    const mount = new T.Group();
    mount.position.set(px, py, pz);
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
    const blade = new T.Mesh(new T.BoxGeometry(bladeLen, 0.0065, 0.009), rubberMat);
    blade.position.set(-armLen - 0.03, 0.001, 0.002);
    pivot.add(blade);

    // Slight rest tuck so parked wipers sit seamlessly along the dark cowl base.
    pivot.rotation.z = -0.03;
    return pivot;
  }

  // RHD layout: right (driver) and left (passenger) cowl pivots just behind CowlTrim.
  const driverPivot = buildWiper(0.28, -0.326, -1.142, 0.34, 0.50);
  const passPivot = buildWiper(-0.24, -0.322, -1.148, 0.33, 0.48);

  let phase = 0;
  let lastAngle = 0;
  const state = { sweep: 0, prevSweep: 0, moving: false };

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
    const angle = phase > 0 ? eased * 1.46 : 0; // 0..~84 deg upward from -X cowl rest.

    // Negative rotation around local +Z lifts -X upward along +Y on the windshield plane.
    driverPivot.rotation.z = -0.03 - angle;
    passPivot.rotation.z = -0.03 - angle * 0.96;

    state.prevSweep = lastAngle;
    state.sweep = angle;
    state.moving = phase > 0;
    lastAngle = angle;
    return state;
  };
}
