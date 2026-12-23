/** Persistent rebindable keyboard mapping for TŌGE 2004. */
export type Action =
  | "gas"
  | "brake"
  | "left"
  | "right"
  | "handbrake"
  | "neutral"
  | "clutch"
  | "gearbox"
  | "shiftDown"
  | "shiftUp"
  | "engine"
  | "lights"
  | "fog"
  | "turnL"
  | "hazards"
  | "turnR"
  | "wipers"
  | "window"
  | "horn"
  | "radio"
  | "hud";

export const DEFAULT_BINDS: Record<Action, string> = {
  gas: "KeyW",
  brake: "KeyS",
  left: "KeyA",
  right: "KeyD",
  handbrake: "Space",
  neutral: "KeyN",
  clutch: "ShiftLeft",
  gearbox: "KeyT",
  shiftDown: "KeyQ",
  shiftUp: "KeyE",
  engine: "KeyI",
  lights: "KeyL",
  fog: "KeyF",
  turnL: "KeyZ",
  hazards: "KeyX",
  turnR: "KeyC",
  wipers: "KeyV",
  window: "KeyG",
  horn: "KeyB",
  radio: "KeyM",
  hud: "KeyH",
};

const ALT_BINDS: Partial<Record<Action, string>> = {
  gas: "ArrowUp",
  brake: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
};

export function loadBinds(): Record<Action, string> {
  try {
    const saved = JSON.parse(localStorage.togeKeys || "{}");
    return { ...DEFAULT_BINDS, ...saved };
  } catch {
    return { ...DEFAULT_BINDS };
  }
}

export function saveBinds(binds: Record<Action, string>) {
  localStorage.togeKeys = JSON.stringify(binds);
}

export function isActionDown(
  keys: Set<string>,
  binds: Record<Action, string>,
  action: Action,
): boolean {
  return keys.has(binds[action]) || (!!ALT_BINDS[action] && keys.has(ALT_BINDS[action]!));
}

export function prettyKey(code: string): string {
  return code
    .replace(/^Key/, "")
    .replace(/^Digit/, "")
    .replace(/^Arrow/, "↑↓←→ ".includes(code) ? "" : "Arrow ")
    .replace("Space", "SPACE")
    .replace("BracketLeft", "[")
    .replace("BracketRight", "]");
}
