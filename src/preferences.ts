/** Persisted browser values are user data, not a prerequisite for starting a new ride. */
export function readPreferences(raw: string | null | undefined): Record<string, any> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (value && typeof value === "object" && !Array.isArray(value))
      return value as Record<string, any>;
  } catch { /* Keep the game usable if a browser preference was corrupted. */ }
  return {};
}
