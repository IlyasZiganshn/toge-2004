import { expect, it } from "vitest";
import { climate } from "./climate";
it("holds a selected preset, including in a long sprint", () => {
  expect(climate(0, 270, 123, false)).toEqual(climate(0, 0, 123, true));
  expect(climate(0, 270, 123, false).rain).toBe(1);
  expect(climate(1, 3600, 123, false).light).toBe(1);
});
it("wraps the clock and crosses dawn without a jump", () => {
  expect(climate(0, 13, 123, true).clock).toBe("00:00");
  const day = Array.from({ length: 1441 }, (_, i) => climate(0, i, 123, true));
  for (let i = 1; i < day.length; i++) {
    expect(Math.abs(day[i].light - day[i - 1].light)).toBeLessThan(0.02);
    expect(Math.abs(day[i].rain - day[i - 1].rain)).toBeLessThan(0.08);
  }
  expect(day[700].light).toBe(1);
  expect(day[1440].night).toBe(true);
});
