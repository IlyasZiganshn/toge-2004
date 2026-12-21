import { expect, it } from "vitest";
import { pickScale, viewportChanged } from "./viewport";
const scales = [".65", ".85", "1", "1.25"];

it("restores legacy decimal scale preferences without selecting an empty option", () => {
  expect(pickScale(0.65, scales)).toBe(".65");
  expect(pickScale("0.85", scales)).toBe(".85");
  expect(pickScale(".65", scales)).toBe(".65");
});

it("falls back for invalid or unsupported scales", () => {
  for (const value of [undefined, null, "", 0, "0", -1, 0.7, NaN, Infinity, {}, "abc"])
    expect(pickScale(value, scales)).toBe("1");
});

it("only asks to resize GPU targets when dimensions or scale change", () => {
  const v = { width: 1280, height: 720, scale: 0.65 };
  expect(viewportChanged(undefined, v)).toBe(true);
  expect(viewportChanged(v, { ...v })).toBe(false);
  expect(viewportChanged(v, { ...v, scale: 1 })).toBe(true);
  expect(viewportChanged(v, { ...v, width: 720 })).toBe(true);
  expect(viewportChanged(v, { ...v, height: 1280 })).toBe(true);
});
