import { it, expect } from "vitest";
import { Vehicle } from "./vehicle";

function run(
  car: Vehicle,
  seconds: number,
  gas = 1,
  brake = 0,
  right = 0,
  wet = 0,
  hand = false,
  curve = 0,
) {
  for (let i = 0; i < seconds * 120; i++)
    car.step(1 / 120, gas, brake, right, hand, wet, curve, 0);
  return car;
}
it("shifts up and holds a straight line", () => {
  const v = run(new Vehicle(), 10);
  expect(v.v).toBeGreaterThan(25);
  expect(v.x).toBeCloseTo(-1.65);
  expect(v.gear).toBeGreaterThan(1);
  expect(v.wheels.reduce((a, w) => a + w.load, 0)).toBeCloseTo(1320 * 9.81);
});
it("brakes to rest and takes longer in rain", () => {
  const dry = run(new Vehicle(), 6);
  const wet = run(new Vehicle(), 6);
  run(dry, 6, 0, 1);
  run(wet, 6, 0, 1, 0, 1);
  expect(dry.v).toBe(0);
  expect(wet.v).toBe(0);
  expect(wet.s).toBeGreaterThan(dry.s + 3);
});
it("steers right, loads left tires and rebounds off the rail", () => {
  const car = run(new Vehicle(), 4);
  run(car, 0.55, 1, 0, 1);
  expect(car.x).toBeGreaterThan(-1.65);
  expect(car.wheels[0].load).toBeGreaterThan(car.wheels[1].load);
  run(car, 2, 1, 0, 1);
  expect(car.hits).toBeGreaterThan(0);
  expect(Math.abs(car.x)).toBeLessThanOrEqual(3.05);
});
it("keeps finite state on an extended winding route", () => {
  const car = new Vehicle();
  for (let i = 0; i < 180; i++)
    run(car, 10, 1, 0, Math.sin(i), 0.8, i % 7 === 0, 0.02 * Math.cos(i));
  expect(car.s).toBeGreaterThan(10000);
  expect(Math.abs(car.x)).toBeLessThanOrEqual(3.05);
});
