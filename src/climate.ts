// Night-only atmosphere: preset 0 = Rainy night (23:47), preset 1 = Clear night (23:47).
// Endless mode gently cycles clouds/rain showers while staying strictly at night.
const startMinutes = [1427, 1427];
function smooth(a: number, b: number, n: number) {
  const t = Math.max(0, Math.min(1, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
export function climate(
  preset: number,
  elapsed: number,
  seed: number,
  endless: boolean,
) {
  const p = preset === 1 ? 1 : 0;
  const t = endless ? Math.max(elapsed, 0) : 0;
  const minute = (startMinutes[p] + t) % 1440;
  const mix = smooth(35, 110, t);
  const clouds =
    Math.sin((t + (seed % 127)) / 63) + 0.48 * Math.sin((t + (seed % 47)) / 29);
  const rain =
    (1 - mix) * Number(p === 0) + mix * smooth(0.28, 1.18, clouds);
  const clock =
    String(Math.floor(minute / 60)).padStart(2, "0") +
    ":" +
    String(Math.floor(minute % 60)).padStart(2, "0");
  return { light: 0, dusk: 0, rain, mist: 0, clock, night: true };
}
