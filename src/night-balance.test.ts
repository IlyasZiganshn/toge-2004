import { expect, it } from "vitest";
import { poleLightColor, wetNightWeight, trafficLampGlow } from "./night-balance";

it("makes wet-night adjustments fade away in daylight and stay bounded", () => {
  expect(wetNightWeight(0, 1)).toBe(1);
  expect(wetNightWeight(0, 0)).toBe(0);
  expect(wetNightWeight(0.5, 1)).toBe(0);
  expect(wetNightWeight(0.2, 1)).toBeGreaterThan(wetNightWeight(0.3, 1));
  expect(wetNightWeight(-10, 99)).toBe(1);
});
it("alternates energy colors on actual even lamp cells and repeats with the world cycle", () => {
  expect(poleLightColor(0)).not.toBe(poleLightColor(2));
  expect(poleLightColor(2)).not.toBe(poleLightColor(4));
  expect(poleLightColor(-18)).toBe(poleLightColor(22));
});

it("keeps the passing traffic halo compact without losing distant visibility", () => {
  expect(trafficLampGlow(0)).toBeCloseTo(0.28);
  expect(trafficLampGlow(12)).toBeCloseTo(0.28);
  expect(trafficLampGlow(28)).toBeCloseTo(0.39);
  expect(trafficLampGlow(44)).toBeCloseTo(0.50);
  expect(trafficLampGlow(-100)).toBeCloseTo(0.50);
});
