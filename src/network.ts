import { PERIOD } from "./district-plan";

export type NodeId = "miyagawa" | "kurose" | "haruna" | "sugi";
export type BranchSide = "left" | "right";

export type PassNode = {
  id: NodeId;
  jp: string;
  ru: string;
  en: string;
  /** Graph coordinates in [0..1] for the corner minimap. */
  mapX: number;
  mapY: number;
  /** Characteristic road geometry for this pass segment. */
  amp1: number;
  amp2: number;
  amp3: number;
  freq1: number;
  freq2: number;
  freq3: number;
  grade: number;
  waveAmp: number;
  left: NodeId;
  right: NodeId;
};

/** 4 interconnected Gunma mountain pass districts forming an open night network. */
export const PASS_NODES: Record<NodeId, PassNode> = {
  miyagawa: {
    id: "miyagawa",
    jp: "宮川村",
    ru: "Миягава (Долина)",
    en: "Miyagawa Valley",
    mapX: 0.22,
    mapY: 0.72,
    amp1: 0.52,
    amp2: 0.26,
    amp3: 0.14,
    freq1: 1 / 84,
    freq2: 1 / 39,
    freq3: 1 / 23,
    grade: 0.0,
    waveAmp: 2.8,
    left: "kurose",
    right: "sugi",
  },
  kurose: {
    id: "kurose",
    jp: "黒瀬峠",
    ru: "Кюросэ (Подъём)",
    en: "Kurose Climb",
    mapX: 0.24,
    mapY: 0.22,
    amp1: 0.88,
    amp2: 0.42,
    amp3: 0.24,
    freq1: 1 / 62,
    freq2: 1 / 29,
    freq3: 1 / 17,
    grade: 0.048,
    waveAmp: 3.4,
    left: "sugi",
    right: "haruna",
  },
  sugi: {
    id: "sugi",
    jp: "杉並木",
    ru: "Суги (Хребет)",
    en: "Sugi Ridge",
    mapX: 0.78,
    mapY: 0.26,
    amp1: 0.68,
    amp2: 0.34,
    amp3: 0.18,
    freq1: 1 / 72,
    freq2: 1 / 34,
    freq3: 1 / 19,
    grade: -0.008,
    waveAmp: 4.2,
    left: "haruna",
    right: "kurose",
  },
  haruna: {
    id: "haruna",
    jp: "榛名下り",
    ru: "Харуна (Спуск)",
    en: "Haruna Descent",
    mapX: 0.76,
    mapY: 0.76,
    amp1: 0.82,
    amp2: 0.40,
    amp3: 0.22,
    freq1: 1 / 66,
    freq2: 1 / 31,
    freq3: 1 / 18,
    grade: -0.044,
    waveAmp: 3.1,
    left: "miyagawa",
    right: "sugi",
  },
};

/** Open-sky fork chainages within each 2,048 m cycle (clear of tunnels, village & forecourts). */
export const FORK_OFFSETS = [272, 912, 1568] as const;

/** Length over which heading & grade blend smoothly (C¹) into a newly chosen pass segment. */
export const BLEND_LEN = 96;

/** Signed angle offset added to the diverging branch over the visible Y-fork mouth. */
export const FORK_SPLIT_RAD = 0.42;

/** Distance before a fork where steering/blinker choice locks in cleanly. */
export const FORK_LOCK_DIST = 22;

const smooth = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

export type JunctionRecord = {
  index: number;
  s: number;
  from: NodeId;
  left: NodeId;
  right: NodeId;
  chosen: BranchSide;
  /** World-continuity base angle & height at exact junction point `s`. */
  baseAngle: number;
  baseHeight: number;
  baseSlope: number;
  locked: boolean;
};

/** Find the `n`-th fork position (0-indexed) strictly along `s >= 0`. */
export function forkPosition(index: number): number {
  const cycle = Math.floor(index / FORK_OFFSETS.length);
  const slot = ((index % FORK_OFFSETS.length) + FORK_OFFSETS.length) % FORK_OFFSETS.length;
  return cycle * PERIOD + FORK_OFFSETS[slot];
}

/** Raw curvature heading for a pass node around its segment origin. */
function nodeAngleDelta(node: PassNode, u: number, phase: number): number {
  return (
    node.amp1 * Math.sin(u * node.freq1 + phase) +
    node.amp2 * Math.sin(u * node.freq2 + phase * 0.5) +
    node.amp3 * Math.sin(u * node.freq3 + phase * 0.2) -
    (node.amp1 * Math.sin(phase) +
      node.amp2 * Math.sin(phase * 0.5) +
      node.amp3 * Math.sin(phase * 0.2))
  );
}

/** Raw elevation slope `dh/ds` for a pass node. */
function nodeSlope(node: PassNode, u: number, phase: number): number {
  return (
    node.grade +
    (node.waveAmp / 86) * Math.cos(u / 86 + phase * 0.7)
  );
}

export type PassNetwork = {
  enabled: boolean;
  seed: number;
  reset(seed: number, startNode?: NodeId): void;
  setEnabled(on: boolean): void;
  angle(s: number): number;
  height(s: number): number;
  /** Compute world-relative heading for the *non-selected* spur starting at `j.s`. */
  branchAngle(j: JunctionRecord, side: BranchSide, s: number): number;
  /** Compute world-relative height for either branch starting at `j.s`. */
  branchHeight(j: JunctionRecord, side: BranchSide, s: number): number;
  /** Current node the car is driving on at chainage `s`. */
  currentNode(s: number): PassNode;
  /** Nearest upcoming junction ahead of `s` (or null if disabled). */
  nextJunction(s: number): JunctionRecord | null;
  /** Closest junction within `maxDist` metres (either just ahead or just passed). */
  activeJunction(s: number, maxDist?: number): JunctionRecord | null;
  /** Update branch preview before `FORK_LOCK_DIST`, returning the invalidated minS if changed. */
  previewBranch(s: number, side: BranchSide): number | null;
  /** Advance lock state when crossing junctions. */
  update(s: number): void;
  /** All nodes & current edge for the corner minimap canvas. */
  minimap(s: number): {
    current: NodeId;
    next: JunctionRecord;
    dist: number;
    progress: number;
  } | null;
};

export function createPassNetwork(initialSeed = 2004): PassNetwork {
  let seed = initialSeed;
  let enabled = false;
  let phase = (seed % 97) / 17 + (seed - 2004) * 0.000071;
  let startNode: NodeId = "miyagawa";
  const junctions: JunctionRecord[] = [];
  /** Cached elevation integration anchors at 1 m intervals for fast O(1) lookup. */
  const hCache = new Map<number, number>();
  let hEnd = 0;

  function ensureJunctionsUpTo(targetS: number) {
    while (
      junctions.length === 0 ||
      junctions[junctions.length - 1].s < targetS + PERIOD
    ) {
      const idx = junctions.length;
      const s = forkPosition(idx);
      const from =
        idx === 0
          ? startNode
          : junctions[idx - 1].chosen === "left"
            ? junctions[idx - 1].left
            : junctions[idx - 1].right;
      const def = PASS_NODES[from];
      const baseAngle = rawAngle(s, idx - 1);
      const baseSlope = rawSlope(s, idx - 1);
      const rec: JunctionRecord = {
        index: idx,
        s,
        from,
        left: def.left,
        right: def.right,
        chosen: idx % 2 === 0 ? "left" : "right",
        baseAngle,
        baseSlope,
        baseHeight: 0,
        locked: false,
      };
      junctions.push(rec);
    }
  }

  function rawAngle(s: number, maxJIdx: number): number {
    if (s <= 0 || maxJIdx < 0) {
      const p = PASS_NODES[startNode];
      return Math.max(-1.32, Math.min(1.32, nodeAngleDelta(p, Math.max(0, s), phase)));
    }
    let j = junctions[0];
    for (let i = 0; i <= maxJIdx && i < junctions.length; i++) {
      if (s >= junctions[i].s) j = junctions[i];
      else break;
    }
    if (s < j.s) {
      const p = PASS_NODES[startNode];
      return Math.max(-1.32, Math.min(1.32, nodeAngleDelta(p, s, phase)));
    }
    const u = s - j.s;
    const targetId = j.chosen === "left" ? j.left : j.right;
    const target = PASS_NODES[targetId];
    const sign = j.chosen === "left" ? -1 : 1;
    const forkFlare = sign * FORK_SPLIT_RAD * smooth(u / 48) * (1 - 0.35 * smooth((u - 48) / 80));
    const blend = smooth(u / BLEND_LEN);
    const localCurve = nodeAngleDelta(target, u, phase + j.index * 1.31);
    const a = j.baseAngle + forkFlare * (1 - 0.45 * blend) + localCurve * blend;
    // Clamp below ±78° so forward progression along the pass stays well-conditioned.
    return Math.max(-1.32, Math.min(1.32, a));
  }

  function rawSlope(s: number, maxJIdx: number): number {
    if (s <= 0 || maxJIdx < 0) {
      return nodeSlope(PASS_NODES[startNode], Math.max(0, s), phase);
    }
    let j = junctions[0];
    for (let i = 0; i <= maxJIdx && i < junctions.length; i++) {
      if (s >= junctions[i].s) j = junctions[i];
      else break;
    }
    if (s < j.s) return nodeSlope(PASS_NODES[startNode], s, phase);
    const u = s - j.s;
    const target = PASS_NODES[j.chosen === "left" ? j.left : j.right];
    const blend = smooth(u / BLEND_LEN);
    return j.baseSlope * (1 - blend) + nodeSlope(target, u, phase + j.index * 1.31) * blend;
  }

  function branchAngle(j: JunctionRecord, side: BranchSide, s: number): number {
    const u = Math.max(0, s - j.s);
    const target = PASS_NODES[side === "left" ? j.left : j.right];
    const sign = side === "left" ? -1 : 1;
    const forkFlare = sign * FORK_SPLIT_RAD * smooth(u / 48) * (1 - 0.35 * smooth((u - 48) / 80));
    const blend = smooth(u / BLEND_LEN);
    const localCurve = nodeAngleDelta(target, u, phase + j.index * 1.31);
    return Math.max(-1.32, Math.min(1.32, j.baseAngle + forkFlare * (1 - 0.45 * blend) + localCurve * blend));
  }

  function branchHeight(j: JunctionRecord, side: BranchSide, s: number): number {
    const u = Math.max(0, s - j.s);
    const steps = Math.min(160, Math.ceil(u));
    const target = PASS_NODES[side === "left" ? j.left : j.right];
    let h = height(j.s);
    const du = steps > 0 ? u / steps : 0;
    for (let i = 0; i < steps; i++) {
      const mid = (i + 0.5) * du;
      const blend = smooth(mid / BLEND_LEN);
      const sl = j.baseSlope * (1 - blend) + nodeSlope(target, mid, phase + j.index * 1.31) * blend;
      h += sl * du;
    }
    return h;
  }

  function angle(s: number): number {
    ensureJunctionsUpTo(Math.max(0, s));
    let maxIdx = -1;
    for (let i = 0; i < junctions.length; i++) {
      if (s >= junctions[i].s) maxIdx = i;
      else break;
    }
    return rawAngle(s, maxIdx);
  }

  function height(s: number): number {
    if (s <= 0) return 0;
    ensureJunctionsUpTo(s);
    const target = Math.floor(s);
    if (!hCache.has(0)) hCache.set(0, 0);
    while (hEnd < target) {
      const prev = hCache.get(hEnd) ?? 0;
      let maxIdx = -1;
      for (let i = 0; i < junctions.length; i++) {
        if (hEnd + 0.5 >= junctions[i].s) maxIdx = i;
        else break;
      }
      const next = prev + rawSlope(hEnd + 0.5, maxIdx);
      hEnd++;
      hCache.set(hEnd, next);
    }
    const h0 = hCache.get(target) ?? 0;
    let maxIdx = -1;
    for (let i = 0; i < junctions.length; i++) {
      if (s >= junctions[i].s) maxIdx = i;
      else break;
    }
    return h0 + rawSlope(target + 0.5, maxIdx) * (s - target);
  }

  function clearHeightFrom(minS: number) {
    const k = Math.max(0, Math.floor(minS));
    for (const key of hCache.keys()) {
      if (key > k) hCache.delete(key);
    }
    hEnd = Math.min(hEnd, k);
  }

  function recomputeFrom(startIdx: number) {
    const base = junctions[startIdx];
    const chosenId = base.chosen === "left" ? base.left : base.right;
    let prevOut = chosenId;
    for (let i = startIdx + 1; i < junctions.length; i++) {
      const j = junctions[i];
      j.from = prevOut;
      const def = PASS_NODES[j.from];
      j.left = def.left;
      j.right = def.right;
      j.baseAngle = rawAngle(j.s, i - 1);
      j.baseSlope = rawSlope(j.s, i - 1);
      j.locked = false;
      prevOut = j.chosen === "left" ? j.left : j.right;
    }
    clearHeightFrom(base.s);
  }

  function currentNode(s: number): PassNode {
    ensureJunctionsUpTo(Math.max(0, s));
    let id: NodeId = startNode;
    for (const j of junctions) {
      if (s >= j.s) id = j.chosen === "left" ? j.left : j.right;
      else break;
    }
    return PASS_NODES[id];
  }

  function nextJunction(s: number): JunctionRecord | null {
    if (!enabled) return null;
    ensureJunctionsUpTo(Math.max(0, s));
    for (const j of junctions) {
      if (j.s >= s - 12) return j;
    }
    return null;
  }

  function activeJunction(s: number, maxDist = 260): JunctionRecord | null {
    if (!enabled) return null;
    ensureJunctionsUpTo(Math.max(0, s));
    let best: JunctionRecord | null = null;
    let bestD = Infinity;
    for (const j of junctions) {
      const d = Math.abs(j.s - s);
      if (d <= maxDist && d < bestD) {
        bestD = d;
        best = j;
      }
    }
    return best;
  }

  function previewBranch(s: number, side: BranchSide): number | null {
    if (!enabled) return null;
    const j = nextJunction(s);
    if (!j || j.locked) return null;
    // Only allow switching before the gore lock window.
    if (j.s - s < FORK_LOCK_DIST) return null;
    if (j.chosen === side) return null;
    j.chosen = side;
    recomputeFrom(j.index);
    return j.s;
  }

  function update(s: number) {
    if (!enabled) return;
    ensureJunctionsUpTo(Math.max(0, s));
    for (const j of junctions) {
      if (!j.locked && s >= j.s - FORK_LOCK_DIST) {
        j.locked = true;
      }
    }
  }

  function minimap(s: number) {
    if (!enabled) return null;
    const next = nextJunction(s);
    if (!next) return null;
    const prevS = next.index === 0 ? 0 : junctions[next.index - 1].s;
    const dist = Math.max(0, next.s - s);
    const span = Math.max(1, next.s - prevS);
    return {
      current: currentNode(s).id,
      next,
      dist,
      progress: Math.max(0, Math.min(1, (s - prevS) / span)),
    };
  }

  function reset(nextSeed: number, initial: NodeId = "miyagawa") {
    seed = nextSeed;
    phase = (seed % 97) / 17 + (seed - 2004) * 0.000071;
    startNode = initial;
    junctions.length = 0;
    hCache.clear();
    hCache.set(0, 0);
    hEnd = 0;
    ensureJunctionsUpTo(PERIOD);
  }

  reset(initialSeed, "miyagawa");

  return {
    get enabled() {
      return enabled;
    },
    get seed() {
      return seed;
    },
    reset,
    setEnabled(on: boolean) {
      enabled = on;
      if (on) ensureJunctionsUpTo(PERIOD);
    },
    angle,
    height,
    branchAngle,
    branchHeight,
    currentNode,
    nextJunction,
    activeJunction,
    previewBranch,
    update,
    minimap,
  };
}
