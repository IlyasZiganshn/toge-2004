const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Treat dark rain differently without tinting the whole image or changing daytime. */
export function wetNightWeight(light: number, rain: number) {
  const daylight = clamp01((light - 0.04) / 0.38);
  return (1 - daylight * daylight * (3 - 2 * daylight)) * clamp01(rain);
}

/** Alternating lamp families in the existing 20-cell village/forest cycle. */
export function poleLightColor(cell: number) {
  const k = ((cell % 20) + 20) % 20;
  return k === 11 || Math.floor(k / 2) % 2 === 0 ? 0xffc086 : 0xc7defb;
}

/** A localized optical halo, independent of the actual dipped-beam projector. */
export function trafficLampGlow(distance: number) {
  const far = clamp01((Math.abs(distance) - 12) / 32);
  return 0.28 + 0.22 * far * far * (3 - 2 * far);
}
