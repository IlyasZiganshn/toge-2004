import { it, expect } from "vitest";
import { route } from "./road";
it("keeps both edges continuous over 2 km", () => {
  const a = route(2004),
    b = route(2004);
  let min = 1,
    max = 1,
    error = 0;
  for (let i = 0; i < 2000; i++) {
    for (const x of [-3.5, 3.5]) {
      const p = a.point(i, x),
        len = p.distanceTo(a.point(i + 1, x));
      min = Math.min(min, len);
      max = Math.max(max, len);
      error = Math.max(error, p.distanceTo(b.point(i, x)));
    }
  }
  expect(min).toBeGreaterThan(0.87);
  expect(max).toBeLessThan(1.13);
  expect(error).toBe(0);
});
