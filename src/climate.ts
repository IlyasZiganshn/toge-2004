// One simulated minute per real second in Endless. Other modes retain fixed conditions.
const startMinutes = [1427, 750, 1125, 1427, 365];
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
  const t = endless ? Math.max(elapsed, 0) : 0;
  const minute = (startMinutes[preset] + t) % 1440;
  const light = smooth(285, 405, minute) * (1 - smooth(1095, 1200, minute));
  const dusk = 4 * light * (1 - light);
  const mix = smooth(35, 110, t);
  const clouds =
    Math.sin((t + (seed % 127)) / 63) + 0.48 * Math.sin((t + (seed % 47)) / 29);
  const rain =
    (1 - mix) * Number(preset === 0) + mix * smooth(0.34, 1.24, clouds);
  const mist =
    (1 - mix) * Number(preset === 4) +
    mix * smooth(280, 340, minute) * (1 - smooth(385, 480, minute));
  const clock =
    String(Math.floor(minute / 60)).padStart(2, "0") +
    ":" +
    String(Math.floor(minute % 60)).padStart(2, "0");
  return { light, dusk, rain, mist, clock, night: light < 0.35 };
}
