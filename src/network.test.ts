import { describe, it, expect } from "vitest";
import {
  createPassNetwork,
  FORK_LOCK_DIST,
  FORK_OFFSETS,
  PASS_NODES,
} from "./network";

describe("open mountain pass network", () => {
  it("keeps heading and elevation C1-continuous across every junction", () => {
    const net = createPassNetwork(2004);
    net.setEnabled(true);
    const j0 = net.nextJunction(0)!;
    expect(j0.s).toBe(FORK_OFFSETS[0]);
    const aBefore = net.angle(j0.s - 0.05);
    const aAfter = net.angle(j0.s + 0.05);
    expect(Math.abs(aAfter - aBefore)).toBeLessThan(0.02);

    const hBefore = net.height(j0.s - 0.1);
    const hAfter = net.height(j0.s + 0.1);
    expect(Math.abs(hAfter - hBefore)).toBeLessThan(0.05);
  });

  it("allows switching outgoing branch before lock distance and locks at gore", () => {
    const net = createPassNetwork(2004);
    net.setEnabled(true);
    const j0 = net.nextJunction(0)!;
    const alt = j0.chosen === "left" ? "right" : "left";
    const invS = net.previewBranch(j0.s - 100, alt);
    expect(invS).toBe(j0.s);
    expect(net.nextJunction(0)!.chosen).toBe(alt);
    // Expected next node after crossing fork matches the newly chosen side.
    const expectedNext = alt === "left" ? j0.left : j0.right;
    expect(net.currentNode(j0.s + 10).id).toBe(expectedNext);
    // Crossing inside lock distance locks the fork.
    net.update(j0.s - FORK_LOCK_DIST + 1);
    const invLocked = net.previewBranch(j0.s - FORK_LOCK_DIST + 2, alt === "left" ? "right" : "left");
    expect(invLocked).toBeNull();
  });

  it("keeps diverging spur angles distinct and bounded inside ±78 deg", () => {
    const net = createPassNetwork(2004);
    net.setEnabled(true);
    const j0 = net.nextJunction(0)!;
    const leftA = net.branchAngle(j0, "left", j0.s + 60);
    const rightA = net.branchAngle(j0, "right", j0.s + 60);
    expect(rightA - leftA).toBeGreaterThan(0.35);
    for (let s = 0; s < 2500; s += 25) {
      expect(Math.abs(net.angle(s))).toBeLessThanOrEqual(1.33);
    }
    expect(Object.keys(PASS_NODES).length).toBe(4);
  });

  it("advances cleanly through multiple forks across the 4-node graph", () => {
    const net = createPassNetwork(2004);
    net.setEnabled(true);
    const visited = new Set<string>();
    for (let s = 0; s <= 2000; s += 200) {
      visited.add(net.currentNode(s).id);
    }
    expect(visited.size).toBeGreaterThanOrEqual(2);
    const mm = net.minimap(100);
    expect(mm).not.toBeNull();
    expect(mm!.dist).toBeGreaterThan(0);
    expect(mm!.progress).toBeGreaterThanOrEqual(0);
    expect(mm!.progress).toBeLessThanOrEqual(1);
  });
});
