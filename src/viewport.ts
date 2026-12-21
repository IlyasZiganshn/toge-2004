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
