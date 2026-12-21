import type { PerspectiveCamera } from "three";
type Drop = { x: number; y: number; r: number; v: number; trail: number };
type Streak = { x: number; y: number; speed: number; length: number };
export function glass(canvas: HTMLCanvasElement, camera?: PerspectiveCamera) {
  const c = canvas.getContext("2d")!;
  let drops: Drop[] = [],
    phase = 0,
    old = -0.075,
    refresh = 1,
    wet = false;
  const game = document.querySelector<HTMLCanvasElement>("#game")!;
  const streaks: Streak[] = Array.from({ length: 72 }, () => ({
    x: Math.random() * 1640 - 95,
    y: Math.random() * 680 - 40,
    speed: 0.55 + Math.random() * 0.85,
    length: 0.5 + Math.random() * 0.9,
  }));
  const sample = document.createElement("canvas");
  const lens = sample.getContext("2d", { alpha: false })!;
  const bead = document.createElement("canvas");
  bead.width = bead.height = 32;
  const b = bead.getContext("2d")!;
  const shine = b.createRadialGradient(16, 15, 2, 16, 16, 15);
  shine.addColorStop(0, "rgba(147,175,205,.04)");
  shine.addColorStop(0.68, "rgba(34,42,55,.16)");
  shine.addColorStop(0.9, "rgba(0,0,8,.39)");
  shine.addColorStop(1, "rgba(95,126,157,.2)");
  b.fillStyle = shine;
  b.beginPath();
  b.arc(16, 16, 15, 0, 7);
  b.fill();
  b.strokeStyle = "rgba(216,231,241,.52)";
  b.lineCap = "round";
  b.lineWidth = 2.8;
  b.beginPath();
  b.arc(16, 16, 12, 1, 2.08);
  b.stroke();
  b.fillStyle = "rgba(241,245,249,.25)";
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
    rain: number,
    wiper: number,
    speedKmh: number,
    steer: number,
    sheltered = false,
  ) => {
    const h = Math.min(1440, Math.round(innerHeight * devicePixelRatio)),
      width = Math.round((innerWidth * h) / innerHeight);
    if (canvas.height !== h || canvas.width !== width) {
      canvas.height = h;
      canvas.width = width;
    }
    const w = 1800;
    const f = 500 / Math.tan(((camera?.fov ?? 64) * Math.PI) / 360);
    const zoom = f / 800;
    const yaw = camera?.rotation.y ?? 0;
    const center = (width * 500) / h;
    // Project the glazing in driver coordinates, then crop the cabin trim.
    const sx = center + f * Math.tan(yaw);
    const sy = 500 + f * Math.tan((camera?.rotation.x ?? -0.105) + 0.105);
    c.setTransform(h / 1000, 0, 0, h / 1000, 0, 0);
    c.clearRect(0, 0, center * 2, 1000);
    c.translate(sx, sy);
    c.scale(zoom, zoom);
    c.translate(-900, -500);
    refresh += dt;
    if ((drops.length || rain) && refresh >= 1 / 16) {
      refresh = 0;
      const sw = Math.max(1, Math.round(2 * center * 0.28));
      if (sample.width !== sw || sample.height !== 280) {
        sample.width = sw;
        sample.height = 280;
      }
      // Cache once per update. Invert about the bead locally, not the full viewport.
      lens.drawImage(game, 0, 0, sw, 280);
    }
    dt = Math.min(dt, 0.12);

    if (rain && !sheltered) {
      if (!wet) for (let i = 0; i < 650 * rain; i++) spawn(w);
      for (
        let n = Math.floor(Math.random() + dt * rain * (102 + speedKmh));
        n > 0 && drops.length < 2100;
        n--
      )
        spawn(w);
    }
    wet = rain > 0 && !sheltered;
    if (wiper || phase > 0) {
      phase += dt * (wiper === 2 ? 7 : 4.2);
      if (phase >= Math.PI * 2) phase = wiper ? phase - Math.PI * 2 : 0;
    }
    const angle = -0.06 + 0.88 * (1 - Math.cos(phase));
    const pivots = [543, 1140];
    c.save();
    c.beginPath();
    c.moveTo(-90, 89);
    c.lineTo(1412, 89);
    c.quadraticCurveTo(1300, 303, 1164, 600);
    c.lineTo(-160, 600);
    c.closePath();
    // Snug cutout covering rearview mirror housing, upper button mount, and lower day/night tab.
    c.moveTo(202, 166);
    c.lineTo(652, 198);
    c.lineTo(652, 330);
    c.lineTo(202, 310);
    c.closePath();
    c.clip("evenodd");
    // Subtle angled 3D-feel falling rain streaks strictly on the glazing (never over mirror or dash).
    if (rain > 0.05 && !sheltered) {
      c.save();
      c.strokeStyle = `rgba(210, 226, 244, ${Math.min(0.24, 0.08 + rain * 0.14)})`;
      c.lineWidth = 0.85;
      const count = Math.round(19 + rain * 47);
      for (let i = 0; i < count; i++) {
        const { speed, length } = streaks[i];
        const streak = streaks[i];
        const fall = 520 + speedKmh * 5;
        const drift = (streak.x - 900) * (0.38 + speedKmh * 0.007) + steer * 145;
        streak.y += fall * speed * dt;
        streak.x += drift * dt;
        if (streak.y > 630 || streak.x < -160 || streak.x > 1510) {
          streak.y = -28;
          streak.x = Math.random() * 1580 - 100;
        }
        const tail = (19 + speedKmh * 0.38) * length;
        c.beginPath();
        c.moveTo(streak.x, streak.y);
        c.lineTo(streak.x - drift * tail / fall, streak.y - tail);
        c.stroke();
      }
      c.restore();
    }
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
          y = 621 - d.y,
          a = Math.atan2(y, x),
          r = Math.hypot(x, y);
        if (
          angle !== old &&
          r > 94 &&
          r < 623 &&
          a >= Math.min(old, angle) - 0.009 &&
          a <= Math.max(old, angle) + 0.009
        ) {
          if (d.r > 3.4) {
            d.r *= 0.69;
            d.x = pivot - 628 * Math.cos(a);
            d.y = 621 - 626 * Math.sin(a);
          } else d.r = 0;
        }
      }
      if (d.r <= 0 || d.y > 614 || d.x > 1420 || d.x < 0) continue;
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
      if (r > 2.55) {
        const x = (sx + (d.x - 900) * zoom) * 0.28;
        const y = (sy + (d.y - 500) * zoom) * 0.28;
        const size = Math.min(r * 1.65, sample.width, sample.height);
        if (x >= 0 && y >= 0 && x < sample.width && y < sample.height) {
          const left = Math.max(0, Math.min(sample.width - size, x - size / 2));
          const top = Math.max(0, Math.min(sample.height - size, y - size / 2));
          c.save();
          c.translate(d.x, d.y);
          c.beginPath();
          c.ellipse(0, 0, r * 0.94, r * (0.94 + Math.min(0.35, d.v * 0.004)), 0, 0, Math.PI * 2);
          c.clip();
          c.scale(-1, -1);
          c.globalAlpha = 0.65;
          c.drawImage(sample, left, top, size, size, -r, -r, 2 * r, 2 * r);
          c.restore();
        }
      }
      c.drawImage(
        bead,
        d.x - r,
        d.y - r,
        r * 2,
        r * (2 + Math.min(0.8, d.v * 0.012)),
      );
    }
    drops = drops.filter((d) => d.r > 0.45);
    const prevAngle = old;
    old = angle;
    // Clip wipers strictly below the rearview mirror when sweeping across.
    if (phase)
      for (const pivot of pivots) {
        c.save();
        c.translate(pivot, 621);
        c.rotate(angle);
        c.lineCap = "round";
        c.lineJoin = "round";
        function line(color: string, size: number, ...points: number[]) {
          c.beginPath();
          c.moveTo(-points[0], points[1]);
          for (let i = 2; i < points.length; i += 2)
            c.lineTo(-points[i], points[i + 1]);
          c.lineWidth = size;
          c.strokeStyle = color;
          c.stroke();
        }
        // Flexible rubber lip, sprung frame and four pressure points.
        line("#0b0c0e", 7, 94, 0, 622, 0);
        line("#606873", 1, 96, -2, 620, -2);
        for (const mid of [220, 508]) {
          line(
            "#0c0c10",
            5,
            mid - 79,
            1,
            mid - 23,
            9,
            mid + 24,
            9,
            mid + 79,
            1,
          );
          line(
            "#52555a",
            1,
            mid - 79,
            0,
            mid - 23,
            7,
            mid + 24,
            7,
            mid + 79,
            0,
          );
        }
        line("#0a0a10", 7, 217, 8, 290, 18, 410, 18, 510, 8);
        line("#404147", 1.4, 217, 6, 290, 16, 410, 16, 510, 6);
        line("#09090d", 13, 0, 0, 152, 32, 357, 17);
        line("#232429", 6, 0, -2, 152, 30, 357, 15);
        line("#55565d", 1, 0, -5, 152, 27, 357, 12);
        line("#15161b", 18, 325, 15, 371, 15);
        line("#67676c", 1.7, 325, 8, 371, 8);
        c.fillStyle = "#51535a";
        c.beginPath();
        c.arc(-354, 15, 3.7, 0, Math.PI * 2);
        c.fill();
        if (rain && !sheltered) {
          // Soft translucent water film left behind the sweeping rubber lip.
          const film = Math.max(-0.22, Math.min(0.22, (angle - prevAngle) * 3.4));
          if (Math.abs(film) > 0.01) {
            c.strokeStyle = `rgba(195,216,238,${Math.min(0.085, Math.abs(film) * 0.35)})`;
            c.lineWidth = 44;
            c.beginPath();
            c.arc(0, 0, 410, Math.PI, Math.PI - film * 1.15, film > 0);
            c.stroke();
            c.strokeStyle = "rgba(216,232,248,.11)";
            c.lineWidth = 2;
            c.beginPath();
            c.arc(0, 0, 622, Math.PI, Math.PI - film * 1.35, film > 0);
            c.stroke();
          }
        }
        c.restore();
      }
    c.restore();
  };
}
