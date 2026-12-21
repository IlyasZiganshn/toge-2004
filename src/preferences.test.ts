import { it, expect } from "vitest";
import { readPreferences } from "./preferences";
it("loads valid preferences and rejects malformed data and non-objects", () => {
  expect(readPreferences('{"radio":false,"quality":0.65}')).toEqual({radio:false,quality:0.65});
  for (const bad of [undefined, null, "[", "null", "false", '"oops"', "[]"])
    expect(readPreferences(bad)).toEqual({});
});
