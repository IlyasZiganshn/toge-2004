import { describe, expect, it } from "vitest";
import * as T from "three";
import { glassGap, advanceWipers, inBladeSweep, WIPER_MOUNTS, wiperTip, mountWipers } from "./wipers";

describe("mounted windscreen wipers", () => {
  it("stays parked with power off and parks after completing the current sweep", () => {
    expect(advanceWipers(0, 0, 0.12)).toBe(0);
    expect(advanceWipers(Math.PI, 0, 0.1)).toBeGreaterThan(Math.PI);
    expect(advanceWipers(2 * Math.PI - 0.03, 0, 0.03)).toBe(0);
  });
  it("has two physical stationary spindles and rigid blade lengths through the cycle", () => {
    const rig = new T.Group();
    const mechanism = mountWipers(rig);
    const pivots = rig.children[0].children.filter(o => o.name === "WiperSpindle");
    expect(pivots).toHaveLength(2);
    const initial = pivots.map(o=>o.position.clone());
    for (let i=0;i<40;i++) {
      mechanism.step(1/45,2);
      for (const [n,b] of mechanism.blades.entries()) {
        expect(pivots[n].position.distanceTo(initial[n])).toBe(0);
        let length=0;
        for(const [j,p] of b.edge.entries()){
          expect(Math.abs(glassGap(p))).toBeLessThan(1e-8);
          if(j)length+=p.distanceTo(b.edge[j-1]);
        }
        expect(length).toBeCloseTo(b.mount.outer-b.mount.inner,5);
        expect(b.steps).toBeGreaterThan(1);
      }
    }
    for (const m of WIPER_MOUNTS) {
      expect(wiperTip(m, Math.PI, m.outer, new T.Vector3()).y).toBeGreaterThan(m.y + 0.35);
      expect(wiperTip(m, 0, m.outer, new T.Vector3()).y).toBeLessThan(m.y);
    }
  });
  it("only clears the region that the rubber blades physically sweep", () => {
    const from={root:{x:0,y:0},tip:{x:6,y:0}};
    const to={root:{x:0,y:2},tip:{x:6,y:2}};
    expect(inBladeSweep({from,to},3,1)).toBe(true);
    expect(inBladeSweep({from,to},7,1)).toBe(false);
    expect(inBladeSweep({from,to:from},3,0)).toBe(false);
  });
});
