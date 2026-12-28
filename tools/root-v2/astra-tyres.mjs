// Calibrated road-compound model for the v2 control car; not manufacturer tyre data.
// The existing contact solver supplies actual per-wheel forces, slip and load.
// Temperature is Celsius; wear is consumed tread fraction [0, 1]. Inputs use SI.
const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const AMBIENT_C = 25;
const CAPACITY_J_PER_K = 4300;   // effective tread layer, not the entire wheel
const LIFE_M = 40_000_000;        // nominal unladen road-distance wear scale
const SLIDE_WORK_J = 175_000_000; // effective slip work to consume one tread

export function treadGrip(w, wet, speed) {
  // Cap effects rather than abruptly detaching a slick tyre from the road.
  const cold = clip((52 - w.treadC) / 45, 0, 1);
  const hot = clip((w.treadC - 76) / 52, 0, 1);
  const pavement = w.surface === 'asphalt' || w.surface === 'paint';
  const film = pavement && w.grounded ? clip((wet - .48) / .52, 0, 1) : 0;
  // Proxy for loss of drainage on saturated pavement: worn grooves reach
  // partial hydroplaning earlier. This is not a fluid or tyre-pressure solver.
  const waterSpeed = clip((Math.abs(speed) - (25 - 7 * w.treadWear)) / 16, 0, 1);
  w.waterLift = film * waterSpeed * waterSpeed * (.14 + .25 * w.treadWear);
  return (1 - .034 * cold * cold - .18 * hot * hot) *
    (1 - w.treadWear * (.07 + .15 * film)) * (1 - w.waterLift);
}

export function stepTread(w, dt, vx, vy, radius, wet) {
  const speed = Math.abs(vx), onRoad = w.grounded && w.load > 0;
  // Force does positive work on the chassis; remaining slip work heats rubber.
  // Independent clamping keeps sign conventions consistent in both directions.
  const slipW = onRoad ? Math.max(0, w.longitudinalForce * ((w.omega ?? 0) * radius - vx)) +
    Math.max(0, -w.corneringForce * vy) : 0;
  const flexW = onRoad ? .011 * w.load * speed : 0;
  const film = onRoad ? clip(wet, 0, 1) : 0;
  const cooling = 7 + .47 * speed + film * (9 + .73 * speed);
  const heatW = (.40 - .10 * film) * slipW + .69 * flexW;
  const heatCapacity = CAPACITY_J_PER_K * (1 - .18 * w.treadWear);
  // Backward Euler cooling remains monotone even across a long paused step.
  const a = dt / heatCapacity;
  w.treadC = clip((w.treadC + a * (heatW + cooling * AMBIENT_C)) / (1 + a * cooling), -25, 170);
  if (onRoad) {
    const abrasion = w.surface === 'gravel' ? 1.22 : w.surface === 'grass' || w.surface === 'mud' ? .72 : 1;
    w.treadWear = clip(w.treadWear + dt * abrasion *
      (speed / LIFE_M * clip(w.load / 2850, 0, 2.5) +
        slipW / SLIDE_WORK_J * (1 + .45 * clip((w.treadC - 85) / 55, 0, 1))), 0, 1);
  }
}

export function parkedTread(w, dt) {
  // Ignition/parking does not freeze the thermal state or warm the tyre from stale forces.
  w.treadC += (AMBIENT_C - w.treadC) * (dt / (dt + CAPACITY_J_PER_K / 7));
  w.waterLift = 0;
}

// Save only persistent condition, never forces or a previous frame's contact patch.
export function saveTreads(wheels) {
  return wheels.map(w => [w.treadC, w.treadWear]);
}
export function loadTreads(wheels, data) {
  if (!Array.isArray(data) || data.length !== wheels.length) return;
  for (let i = 0; i < wheels.length; i++) {
    const v = data[i];
    if (!Array.isArray(v) || !Number.isFinite(v[0]) || !Number.isFinite(v[1])) continue;
    wheels[i].treadC = clip(v[0], -25, 170);
    wheels[i].treadWear = clip(v[1], 0, 1);
  }
}

// Rolling-bed gains follow the supporting tyre loads. No contact = no road
// hiss/crunch. Grass/mud keep less high-frequency crunch than loose gravel.
export function roadNoise(wheels, mix) {
  let load = 0, hard = 0, loose = 0;
  for (const w of wheels) {
    if (!w.grounded || !(w.load > 0)) continue;
    load += w.load;
    if (w.surface === 'gravel') loose += w.load;
    else if (w.surface === 'grass') loose += w.load * .33;
    else if (w.surface === 'mud') loose += w.load * .19;
    else hard += w.load;
  }
  mix.hard = load > 0 ? hard / load : 0;
  mix.loose = load > 0 ? loose / load : 0;
  return mix;
}


// At a stop the brake is a constraint, not a thrust source. The dynamic slip
// solver otherwise develops a large backwards force while holding a stationary
// wheel on a flat road (v2-11: -8.62 m/s² with pedal, despite zero velocity).
// Use a one-tick stop impulse + the slope reaction. Split by available brake
// torque; never exceed line pressure or the residual contact friction budget.
export function settleBrakes(w, dt, v, lateral, yawRate, grade, drive, totalBrake, mass, gravity, vx, radius) {
  if (!w.grounded || v > .15 || Math.abs(lateral) > .07 || Math.abs(yawRate) > .035 ||
      Math.abs(drive) > 40 || totalBrake <= 1 || dt <= 0) return;
  const capacity = w.brakeTorque / radius;
  const target = mass * (gravity * grade - v / dt) * capacity / totalBrake;
  const limit = Math.min(capacity, Math.sqrt(Math.max(0, w.gripLimit*w.gripLimit - w.corneringForce*w.corneringForce)));
  w.longitudinalForce = clip(target, -limit, limit);
  if (capacity === 0 || v < .002) {
    w.omega = Math.max(0, vx / radius);
    w.slipRatio = 0;
  }
}
