import { expect, it } from "vitest";
import { climate } from "./climate";
it("holds night presets (0 rain, 1 clear) including in long sprints", () => {
  expect(climate(0, 270, 123, false)).toEqual(climate(0, 0, 123, true));
  expect(climate(0, 270, 123, false).rain).toBe(1);
  expect(climate(0, 270, 123, false).night).toBe(true);
  expect(climate(1, 3600, 123, false).rain).toBe(0);
  expect(climate(1, 3600, 123, false).light).toBe(0);
  expect(climate(1, 3600, 123, false).night).toBe(true);
});
it("wraps the clock smoothly and stays at night with smooth rain transitions", () => {
  expect(climate(0, 13, 123, true).clock).toBe("00:00");
  const cycle = Array.from({ length: 1441 }, (_, i) => climate(0, i, 123, true));
  for (let i = 1; i < cycle.length; i++) {
    expect(cycle[i].night).toBe(true);
    expect(cycle[i].light).toBe(0);
    expect(Math.abs(cycle[i].rain - cycle[i - 1].rain)).toBeLessThan(0.08);
  }
  expect(cycle[1440].night).toBe(true);
});
