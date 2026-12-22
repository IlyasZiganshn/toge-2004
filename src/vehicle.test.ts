import { route } from "./road";
import { it, expect } from "vitest";
import { Vehicle, maxSteerAngle } from "./vehicle";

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
  expect(v.x).toBeCloseTo(-2.0);
  expect(v.gear).toBeGreaterThan(1);
  expect(v.wheels.reduce((a, w) => a + w.load, 0)).toBeCloseTo(1320 * 9.81);
});
it("brakes to rest and takes longer in rain", () => {
  const dry = run(new Vehicle(), 6);
  const wet = run(new Vehicle(), 6);
  run(dry, 6, 0, 1);
  run(wet, 6, 0, 1, 0, 1);
  expect(dry.v).toBeLessThanOrEqual(0);
  expect(wet.v).toBeLessThanOrEqual(0);
  expect(wet.s).toBeGreaterThan(dry.s + 3);
});
it("engages reverse when holding brake at rest and returns to 1st on gas", () => {
  const car = new Vehicle();
  run(car, 2.0, 0, 1);
  expect(car.gear).toBe(0);
  expect(car.v).toBeLessThan(-1);
  run(car, 2.0, 1, 0);
  expect(car.gear).toBe(1);
  expect(car.v).toBeGreaterThan(0);
});
it("steers right, loads left tires and rebounds off the rail", () => {
  const car = run(new Vehicle(), 4);
  run(car, 0.55, 1, 0, 1);
  expect(car.x).toBeGreaterThan(-2.0);
  expect(car.wheels[0].load).toBeGreaterThan(car.wheels[1].load);
  run(car, 2.8, 1, 0, 1);
  expect(car.hits).toBeGreaterThan(0);
  expect(Math.abs(car.x)).toBeLessThanOrEqual(3.55);
});
it("keeps finite state on an extended winding route", () => {
  const car = new Vehicle();
  for (let i = 0; i < 1800 * 120; i++) {
    const k = 0.012 * Math.cos(i / 600);
    const input =
      (2.9 * k -
        0.065 * (car.x + 2.0) -
        0.72 * car.yaw -
        0.105 * (car.yawRate - car.v * k)) /
      maxSteerAngle(car.v);
    car.step(
      1 / 120,
      Math.max(0, Math.min(1, 0.12 + 0.4 * (12.5 - car.v))),
      0,
      input,
      false,
      0.8,
      k,
      0,
    );
  }
  expect(car.hits).toBe(0);
  expect(car.s).toBeGreaterThan(10000);
  expect(Math.abs(car.x)).toBeLessThanOrEqual(3.55);
});

it("cannot finish the rainy Gunma sprint on throttle alone", () => {
  const car = new Vehicle(),
    { angle, height } = route(2004);
  for (let i = 0; i < 180 * 120; i++) {
    const s = car.s;
    car.step(
      1 / 120,
      1,
      0,
      0,
      false,
      1,
      angle(s + 0.5) - angle(s - 0.5),
      height(s + 0.5) - height(s - 0.5),
    );
  }
  expect(car.s).toBeLessThan(2000);
  expect(car.v).toBe(0);
  const stop = car.s;
  run(car, 1);
  expect(car.s).toBeCloseTo(stop);
  const side = car.rail;
  run(car, 3, 1, 0, -side, 1);
  expect(car.s).toBeGreaterThan(stop + 2);
  expect(car.rail).not.toBe(side);
});
it("allows pull-off and ignition only at rest", () => {
  const car = new Vehicle();
  car.s = 220;
  car.x = -5.25;
  car.toggleEngine();
  run(car, 2);
  expect(car.rpm).toBe(0);
  expect(car.s).toBe(220);
  car.toggleEngine();
  run(car, 1);
  car.toggleEngine();
  expect(car.engine).toBe(true);
  expect(car.v).toBeGreaterThan(1);
  expect(car.hits).toBe(0);
});

it("updates fuel and coolant with engine state", () => {
  const car = new Vehicle(),
    fuel = car.fuel,
    temp = car.temp;
  run(car, 120, 0);
  expect(car.fuel).toBeLessThan(fuel);
  expect(car.temp).toBeGreaterThan(temp);
  car.toggleEngine();
  const hot = car.temp,
    parked = car.fuel;
  run(car, 120, 0);
  expect(car.temp).toBeLessThan(hot);
  expect(car.fuel).toBe(parked);
});

it("carves mountain switchback curvature at road speed", () => {
  const car = new Vehicle();
  car.v = 16; // 58 km/h
  car.gear = 3;
  car.rpm = 3800;
  car.x = -3.0;
  let peakK = 0;
  for (let i = 0; i < 72; i++) {
    car.step(1 / 120, 0.2, 0, 1, false, 1, 0, 0);
    if (car.rail) break;
    peakK = Math.max(peakK, car.yawRate / Math.max(1, car.v));
  }
  // route(2004) max curvature is ~0.0304 rad/m; wet cornering must comfortably exceed it at 58 km/h.
  expect(peakK).toBeGreaterThan(0.031);
});
