type Drop = { x: number; y: number; r: number; v: number; trail: number };
export function glass(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d")!;
  let drops: Drop[] = [],
    phase = 0,
    old = -0.075,
    time = 0,
    wet = false;
  const bead = document.createElement("canvas");
  bead.width = bead.height = 32;
  const b = bead.getContext("2d")!;
  const shine = b.createRadialGradient(16, 15, 2, 16, 16, 15);
  shine.addColorStop(0, "rgba(147,175,205,.04)");
  shine.addColorStop(0.68, "rgba(34,42,55,.27)");
  shine.addColorStop(0.9, "rgba(0,0,8,.55)");
  shine.addColorStop(1, "rgba(95,126,157,.2)");
  b.fillStyle = shine;
  b.beginPath();
  b.arc(16, 16, 15, 0, 7);
  b.fill();
  b.strokeStyle = "rgba(216,239,255,.81)";
  b.lineCap = "round";
  b.lineWidth = 2.8;
  b.beginPath();
  b.arc(16, 16, 12, 1, 2.08);
  b.stroke();
  b.fillStyle = "#fff7";
  b.beginPath();
  b.arc(10, 8, 2, 0, 7);
  b.fill();
  function spawn(w: number) {
    drops.push({
      x: Math.random() * w,
      y: Math.random() * 655,
      r: 0.8 + Math.random() ** 3 * 5,
      v: 0,
      trail: 0,
    });
  }
  return (
    dt: number,
    rain: boolean,
    wiper: number,
    speedKmh: number,
    steer: number,
  ) => {
    const h = Math.min(1440, Math.round(innerHeight * devicePixelRatio)),
      width = Math.round((innerWidth * h) / innerHeight);
    if (canvas.height !== h || canvas.width !== width) {
      canvas.height = h;
      canvas.width = width;
    }
    const w = (1000 * width) / h;
    c.setTransform(h / 1000, 0, 0, h / 1000, 0, 0);
    c.clearRect(0, 0, w, 1000);
    dt = Math.min(dt, 0.12);
    time += dt;
    if (rain) {
      if (!wet) for (let i = 0; i < 650; i++) spawn(w);
      for (
        let n = Math.floor(Math.random() + dt * (102 + speedKmh));
        n > 0 && drops.length < 2100;
        n--
      )
        spawn(w);
    }
    wet = rain;
    phase += dt * (wiper === 2 ? 7 : 4.2);
    if (phase >= Math.PI * 2) phase -= Math.PI * 2;
    if (!wiper && phase < dt * 4.2 + 0.00001) phase = 0;
    const angle = -0.075 + 0.825 * (1 - Math.cos(phase));
    const pivots = [w * 0.49, w * 0.91];
    c.save();
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    c.lineTo(w, 650);
    c.quadraticCurveTo(w * 0.45, 582, 0, 655);
    c.closePath();
    c.clip();
    const bins = new Map<number, Drop>();
    for (const d of drops) {
      const wind = speedKmh * 0.004;
      d.r -= dt * (rain ? 0.09 : 2.4);
      if (d.r < 0.45) continue;
      d.v += dt * (Math.max(0, d.r - 4.4) * 64 * (1 - wind) - d.v * 4);
      d.y += dt * d.v;
      d.x +=
        dt *
        (d.v * (steer * wind + Math.sin(d.y * 0.045 + d.x) * 0.14) +
          wind * (d.x / w - 0.5) * 8);
      if (d.y > 660) {
        d.r = 0;
        continue;
      }
      const key = Math.floor(d.x / 6) + Math.floor(d.y / 6) * 10000;
      const other = bins.get(key);
      if (
        other &&
        Math.hypot(other.x - d.x, other.y - d.y) < (d.r + other.r) * 0.74
      ) {
        other.r = Math.min(9, Math.hypot(d.r, other.r));
        d.r = 0;
        continue;
      }
      bins.set(key, d);
      for (const pivot of pivots) {
        const x = pivot - d.x,
          y = 674 - d.y,
          a = Math.atan2(y, x),
          r = Math.hypot(x, y);
        if (
          r > 137 &&
          r < 626 &&
          a >= Math.min(old, angle) - 0.009 &&
          a <= Math.max(old, angle) + 0.009
        ) {
          if (d.r > 3.4) {
            d.r *= 0.69;
            d.x = pivot - 628 * Math.cos(a);
            d.y = 674 - 628 * Math.sin(a);
          } else d.r = 0;
        }
      }
      if (d.r <= 0) continue;
      d.trail = Math.min(62, d.trail + d.v * dt);
      if (d.trail > 1) {
        c.strokeStyle = "rgba(171,205,228,.12)";
        c.lineWidth = d.r * 0.48;
        c.beginPath();
        c.moveTo(d.x, d.y);
        c.lineTo(d.x - d.trail * steer * wind, d.y - d.trail);
        c.stroke();
      }
      const r = d.r;
      c.drawImage(
        bead,
        d.x - r,
        d.y - r,
        r * 2,
        r * (2 + Math.min(0.8, d.v * 0.012)),
      );
    }
    drops = drops.filter((d) => d.r > 0.45);
    c.restore();
    old = angle;
    if (!phase) return;
    for (const x of pivots) {
      c.save();
      c.translate(x, 674);
      c.rotate(angle);
      c.lineCap = "round";
      c.lineJoin = "round";
      for (let i = 0; i < 2; i++) {
        c.strokeStyle = i ? "#343841" : "#08090c";
        c.lineWidth = i ? 2 : 11;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-187, 21);
        c.lineTo(-380, 6);
        c.stroke();
        c.lineWidth = i ? 1 : 7;
        c.beginPath();
        c.moveTo(-137, 0);
        c.lineTo(-626, 0);
        c.stroke();
        c.lineWidth = i ? 1 : 5;
        c.beginPath();
        c.moveTo(-216, 0);
        c.lineTo(-376, 9);
        c.lineTo(-553, 0);
        c.stroke();
        c.translate(0, -2);
      }
      c.restore();
    }
  };
}
