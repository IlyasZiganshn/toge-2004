import type { PerspectiveCamera } from "three";
type Drop = { x: number; y: number; r: number; v: number; trail: number };
export function glass(canvas: HTMLCanvasElement, camera?: PerspectiveCamera) {
  const c = canvas.getContext("2d")!;
  let drops: Drop[] = [],
    phase = 0,
    old = -0.075,
    refresh = 1,
    wet = false;
  const game = document.querySelector<HTMLCanvasElement>("#game")!;
  const sample = document.createElement("canvas");
  const lens = sample.getContext("2d", { alpha: false })!;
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
    rain: number,
    wiper: number,
    speedKmh: number,
    steer: number,
    sheltered = false,
    lampLevel = 0,
    lampColor = 0xffb466,
    night = false,
    dashBright = 1,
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
    const sx = center - f * Math.tan(yaw) * -1;
    const offset = 900 + (center - sx) / zoom;
    c.setTransform(h / 1000, 0, 0, h / 1000, 0, 0);
    c.clearRect(0, 0, center * 2, 1000);
    c.translate(sx, 500 + f * Math.tan((camera?.rotation.x ?? -0.105) + 0.105));
    c.scale(zoom, zoom);
    c.translate(-900, -500);
    refresh += dt;
    if ((drops.length || rain) && refresh >= 1 / 16) {
      refresh = 0;
      const sw = Math.round(2 * center * 0.28);
      if (sample.width !== sw) {
        sample.width = sw;
        sample.height = 280;
      }
      // Capture the current WebGL backbuffer once, inverted like a short-focus lens.
      lens.setTransform(-1, 0, 0, -1, sw, 280);
      lens.drawImage(game, 0, 0, sw, 280);
    }
    dt = Math.min(dt, 0.12);

    if (rain && !sheltered) {
      if (!wet) for (let i = 0; i < 620 * rain; i++) spawn(w);
      for (
        let n = Math.floor(Math.random() + dt * rain * (96 + speedKmh));
        n > 0 && drops.length < 1900;
        n--
      )
        spawn(w);
    }
    wet = rain > 0 && !sheltered;
    if (wiper) {
      phase += dt * (wiper === 2 ? 6.8 : 4.1);
      if (phase >= Math.PI * 2) phase -= Math.PI * 2;
    } else if (phase > 0.001) {
      phase = Math.min(Math.PI * 2, phase + dt * 4.4);
      if (phase >= Math.PI * 2 - 0.001) phase = 0;
    }
    const angle = phase > 0 ? -0.025 + 0.88 * (1 - Math.cos(phase)) : -0.025;
    // Pivots anchored mechanically down behind the dashboard top edge (zero floating gap).
    const pivotY = 720;
    const pivots = [505, 1110];
    c.save();
    c.beginPath();
    c.moveTo(-260, 40);
    c.lineTo(1680, 40);
    c.quadraticCurveTo(1560, 340, 1420, 626);
    c.lineTo(-260, 626);
    c.closePath();
    // Snug cutout covering rearview mirror housing, upper button mount, and lower day/night tab.
    c.moveTo(202, 166);
    c.lineTo(652, 198);
    c.lineTo(652, 330);
    c.lineTo(202, 310);
    c.closePath();
    c.clip("evenodd");

    // Subtle 2004 JDM green-smoke top sunstrip band spanning past both A-pillars.
    const strip = c.createLinearGradient(0, 40, 0, 185);
    strip.addColorStop(0, night ? "rgba(5,9,11,0.28)" : "rgba(16,34,30,0.16)");
    strip.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = strip;
    c.fillRect(-260, 40, 1940, 150);

    // Seamless elliptical amber dashboard reflection along lower glass edge at night (no box seam).
    if (night && dashBright > 0.1) {
      c.save();
      c.translate(840, 635);
      c.scale(2.8, 0.85);
      const ref = c.createRadialGradient(0, 0, 12, 0, 0, 110);
      ref.addColorStop(0, `rgba(255,108,34,${Math.min(0.052, 0.036 * dashBright * (1 + rain * 0.35))})`);
      ref.addColorStop(1, "rgba(255,108,34,0)");
      c.fillStyle = ref;
      c.beginPath();
      c.arc(0, 0, 110, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // Soft speed-reactive falling rain streaks strictly on the glazing (never over mirror or dash).
    if (rain > 0.05 && !sheltered) {
      c.save();
      const litAlpha = 0.04 + rain * 0.09 + lampLevel * 0.12;
      const lr = (lampColor >> 16) & 255, lg = (lampColor >> 8) & 255, lb = lampColor & 255;
      c.strokeStyle = lampLevel > 0.08
        ? `rgba(${lr},${lg},${lb},${Math.min(0.22, litAlpha)})`
        : `rgba(186,200,218,${Math.min(0.14, litAlpha)})`;
      c.lineWidth = 0.9;
      const count = Math.round(22 + rain * 36);
      const streak = 14 + speedKmh * 0.42;
      for (let i = 0; i < count; i++) {
        const sx0 = Math.random() * 1600 - 80;
        const sy0 = Math.random() * 610;
        const dx = steer * -4 - (sx0 - 900) * (0.01 + speedKmh * 0.0005);
        c.beginPath();
        c.moveTo(sx0, sy0);
        c.lineTo(sx0 + dx, sy0 + streak);
        c.stroke();
      }
      c.restore();
    }
    const bins = new Map<number, Drop>();
    const dropAlpha = night ? Math.min(1, 0.56 + lampLevel * 0.48) : 0.88;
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
      if (d.y > 616) {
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
          y = pivotY - d.y,
          a = Math.atan2(y, x),
          r = Math.hypot(x, y);
        if (
          r > 130 &&
          r < 682 &&
          a >= Math.min(old, angle) - 0.01 &&
          a <= Math.max(old, angle) + 0.01
        ) {
          if (d.r > 3.4) {
            d.r *= 0.69;
            d.x = pivot - 688 * Math.cos(a);
            d.y = pivotY - 686 * Math.sin(a);
          } else d.r = 0;
        }
      }
      if (d.r <= 0 || d.y > 622 || d.x > 1420 || d.x < 0) continue;
      d.trail = Math.min(62, d.trail + d.v * dt);
      if (d.trail > 1) {
        c.strokeStyle = `rgba(171,205,228,${0.10 * dropAlpha})`;
        c.lineWidth = d.r * 0.48;
        c.beginPath();
        c.moveTo(d.x, d.y);
        c.lineTo(d.x - d.trail * steer * wind, d.y - d.trail);
        c.stroke();
      }
      const r = d.r;
      if (r > 2.4) {
        const x = sample.width - (center + (d.x - offset) * zoom) * 0.28;
        const y = 280 - (500 + (d.y - 500) * zoom) * 0.28;
        const size = r * 3.6;
        c.save();
        c.globalAlpha = 0.78 * dropAlpha;
        c.beginPath();
        c.arc(d.x, d.y, r * 0.94, 0, Math.PI * 2);
        c.clip();
        c.drawImage(
          sample,
          x - size / 2,
          y - size / 2,
          size,
          size,
          d.x - r,
          d.y - r,
          2 * r,
          2 * r,
        );
        c.restore();
      }
      c.save();
      c.globalAlpha = dropAlpha;
      c.drawImage(
        bead,
        d.x - r,
        d.y - r,
        r * 2,
        r * (2 + Math.min(0.8, d.v * 0.012)),
      );
      if (lampLevel > 0.14 && r > 1.8) {
        const lr = (lampColor >> 16) & 255, lg = (lampColor >> 8) & 255, lb = lampColor & 255;
        c.fillStyle = `rgba(${lr},${lg},${lb},${Math.min(0.55, lampLevel * 0.5)})`;
        c.beginPath();
        c.arc(d.x - r * 0.28, d.y - r * 0.3, r * 0.32, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
    drops = drops.filter((d) => d.r > 0.45);
    const prevAngle = old;
    old = angle;
    // Mechanically anchored wipers rising from cowl pivots at y=678 (zero floating arms).
    if (phase > 0)
      for (const pivot of pivots) {
        c.save();
        c.translate(pivot, pivotY);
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
        line("#090a0c", 7, 130, 0, 680, 0);
        line("#484f58", 1, 132, -2, 678, -2);
        for (const mid of [256, 558]) {
          line(
            "#0b0b0f",
            5,
            mid - 82,
            1,
            mid - 24,
            9,
            mid + 24,
            9,
            mid + 82,
            1,
          );
          line(
            "#41444a",
            1,
            mid - 82,
            0,
            mid - 24,
            7,
            mid + 24,
            7,
            mid + 82,
            0,
          );
        }
        line("#09090d", 7, 252, 8, 330, 18, 456, 18, 560, 8);
        line("#35363c", 1.3, 252, 6, 330, 16, 456, 16, 560, 6);
        // Solid arm connected straight to the pivot cap at (0, 0).
        line("#07070a", 13, 0, 0, 185, 32, 396, 17);
        line("#16171b", 6, 0, -2, 185, 30, 396, 15);
        line("#313339", 1, 0, -5, 185, 27, 396, 12);
        line("#131419", 18, 366, 15, 412, 15);
        c.fillStyle = "#484a52";
        c.beginPath();
        c.arc(-392, 15, 3.6, 0, Math.PI * 2);
        c.fill();
        if (rain && !sheltered) {
          // Soft translucent water film left behind the sweeping rubber lip.
          const film = Math.max(-0.22, Math.min(0.22, (angle - prevAngle) * 3.4));
          if (Math.abs(film) > 0.01) {
            c.strokeStyle = `rgba(195,216,238,${Math.min(0.085, Math.abs(film) * 0.35)})`;
            c.lineWidth = 44;
            c.beginPath();
            c.arc(0, 0, 445, Math.PI, Math.PI - film * 1.15, film > 0);
            c.stroke();
            c.strokeStyle = "rgba(216,232,248,.11)";
            c.lineWidth = 2;
            c.beginPath();
            c.arc(0, 0, 680, Math.PI, Math.PI - film * 1.35, film > 0);
            c.stroke();
          }
        }
        c.restore();
      }
    c.restore();
    // Subtle micro-droplets on the right side mirror face during rain (locked to forward mirror projection).
    if (rain > 0.08 && !sheltered && Math.abs(yaw) < 0.12) {
      c.save();
      const mr = (lampColor >> 16) & 255, mg = (lampColor >> 8) & 255, mb = lampColor & 255;
      c.beginPath();
      c.roundRect(1435, 515, 285, 130, 12);
      c.clip();
      const mAlpha = night ? Math.min(0.46, 0.18 + lampLevel * 0.28) : 0.34;
      c.fillStyle = lampLevel > 0.1
        ? `rgba(${mr},${mg},${mb},${mAlpha})`
        : `rgba(195,214,232,${mAlpha * 0.68})`;
      const tick = Math.floor(performance.now() / 1600);
      for (let i = 0; i < 20; i++) {
        const s = Math.sin(i * 12.9898 + tick * 0.17) * 43758.5453;
        const u = s - Math.floor(s);
        const s2 = Math.sin(i * 78.233 + tick * 0.09) * 19341.13;
        const v = s2 - Math.floor(s2);
        const dr = 1.0 + u * v * 2.4;
        c.beginPath();
        c.arc(1450 + u * 255, 526 + v * 108, dr, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
  };
}
