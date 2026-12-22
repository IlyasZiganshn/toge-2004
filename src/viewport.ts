/** Resolve persisted scale (old saves may store a number instead of the select value). */
export function pickScale(
  value: unknown,
  options: readonly string[],
  fallback = "1",
): string {
  if ((typeof value !== "number" && typeof value !== "string") ||
      (typeof value === "string" && !value.trim())) return fallback;
  const scale = Number(value);
  return Number.isFinite(scale) && scale > 0
    ? options.find((option) => Number(option) === scale) ?? fallback
    : fallback;
}

export type Viewport = { width: number; height: number; scale: number };

/** Changing audio, seat position or UI settings must not recreate GPU buffers. */
export function viewportChanged(old: Viewport | undefined, next: Viewport) {
  return !old || old.width !== next.width || old.height !== next.height ||
    old.scale !== next.scale;
}

// The saved vertical angle is calibrated at 16:9. Limit aspect compensation
// so narrow screens keep the instruments and ultrawide displays keep the road.
export function driverFov(vertical:number,aspect:number,speed:number,expansion:number){
  const reference=16/9;
  const half=Math.PI/360;
  const ratio=Math.min(2.05,Math.max(1.48,aspect));
  const base=Math.atan(Math.tan(vertical*half)*reference/ratio)/half;
  const t=Math.min(1,Math.abs(speed)*3.6/160);
  return base+6.5*expansion*t*t*(3-2*t);
}
