/** Persistent rebindable keyboard mapping for TŌGE 2004. */
export type Action =
  | "gas"
  | "brake"
  | "left"
  | "right"
  | "handbrake"
  | "gearbox"
  | "direction"
  | "neutral"
  | "clutch"
  | "shiftDown"
  | "shiftUp"
  | "engine"
  | "lights"
  | "fog"
  | "turnL"
  | "hazards"
  | "turnR"
  | "wipers"
  | "radio"
  | "hud" | "lowBeam" | "previousSong" | "nextSong";

export const DEFAULT_BINDS: Record<Action, string> = {
  gas: "KeyW",
  brake: "KeyS",
  left: "KeyA",
  right: "KeyD",
  handbrake: "Space",
  gearbox: "KeyT",
  direction: "Digit1",
  neutral: "KeyN",
  clutch: "ShiftLeft",
  shiftDown: "KeyQ",
  shiftUp: "KeyE",
  engine: "KeyI",
  lights: "KeyL",
  fog: "KeyF",
  turnL: "KeyZ",
  hazards: "KeyX",
  turnR: "KeyC",
  wipers: "KeyV",
  radio: "KeyM",
  hud: "KeyH",lowBeam:"KeyO",previousSong:"BracketLeft",nextSong:"BracketRight",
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
    if(!saved||typeof saved!=="object")return {...DEFAULT_BINDS};
    const next={...DEFAULT_BINDS};const actions=Object.keys(DEFAULT_BINDS) as Action[];
    // Validate the whole layout so even a saved rotation of multiple default keys survives reload.
    for(const a of actions)if(allowed(saved[a]))next[a]=saved[a];
    if(new Set(Object.values(next)).size!==actions.length)return {...DEFAULT_BINDS};return next;
  } catch {
    return { ...DEFAULT_BINDS };
  }
}

export function allowed(code:unknown):code is string{return typeof code==="string" && /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(Left|Right|Up|Down)|Space|Bracket(Left|Right)|Comma|Period|Semicolon|Quote|Slash|Minus|Equal|Backquote|Shift(Left|Right))$/.test(code)}
export function bindProblem(binds:Record<Action,string>, action:Action, code:string){
 if(!allowed(code))return 'reserved';
 return (Object.keys(binds) as Action[]).some(a=>a!==action&&(binds[a]===code||(binds[a]===DEFAULT_BINDS[a]&&ALT_BINDS[a]===code)))?'duplicate':null;
}
export function saveBinds(binds: Record<Action, string>) {
  localStorage.togeKeys = JSON.stringify(binds);
}

export function isActionDown(
  keys: Set<string>,
  binds: Record<Action, string>,
  action: Action,
): boolean {
  return keys.has(binds[action]) || (binds[action]===DEFAULT_BINDS[action]&&!!ALT_BINDS[action] && keys.has(ALT_BINDS[action]!));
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
