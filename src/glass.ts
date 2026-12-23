import {WaterFilm} from "./film";
import { Vector3, type Group, type PerspectiveCamera } from "three";
import { inBladeSweep, type Sweep } from "./wipers";
type Drop = { x: number; y: number; r: number; v: number; trail: number };
type Streak = { x: number; y: number; speed: number; length: number };
export function glass(canvas: HTMLCanvasElement, camera: PerspectiveCamera, rig: Group) {
  const c = canvas.getContext("2d")!;
  let drops: Drop[] = [],
    refresh = 1,
    wet = false;
  const film=new WaterFilm();
  const game = document.querySelector<HTMLCanvasElement>("#game")!;
  const projected = new Vector3();
  let haveBlades = false;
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
  b.strokeStyle = "rgba(232,243,255,.68)";
  b.lineCap = "round";
  b.lineWidth = 2.8;
  b.beginPath();
  b.arc(16, 16, 12, 1, 2.08);
  b.stroke();
  b.fillStyle = "rgba(248,251,255,.42)";
  b.beginPath();
  b.arc(10, 8, 2.1, 0, 7);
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
    speedKmh: number,
    steer: number,
    sheltered: boolean,
    blades: readonly {edge: Vector3[]; frames: Vector3[][]; steps:number}[],
    bladesMoved: boolean,
    dayLight = 0.5,
  ) => {
    const h = Math.min(1440, Math.round(innerHeight * devicePixelRatio)),
      width = Math.round((innerWidth * h) / innerHeight);
    if (canvas.height !== h || canvas.width !== width) {
      canvas.height = h;
      canvas.width = width;
    }
    const w = 1800;
    const f = 500 / Math.tan(((camera.fov) * Math.PI) / 360);
    const zoom = f / 800;
    const yaw = camera.rotation.y;
    const center = (width * 500) / h;
    // Project the glazing in driver coordinates, then crop the cabin trim.
    const sx = center + f * Math.tan(yaw);
    const sy = 500 + f * Math.tan(camera.rotation.x + 0.105);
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
      if (!wet && !haveBlades) for (let i = 0; i < 650 * rain; i++) spawn(w);
      for (
        let n = Math.floor(Math.random() + dt * rain * (102 + speedKmh));
        n > 0 && drops.length < 2100;
        n--
      )
        spawn(w);
    }
    wet = rain > 0 && !sheltered;
    // Both current and previous blade positions are projected using this frame's
    // camera, so a head turn does not falsely sweep water off the glass.
    const sweeps: Sweep[] = [];
    if (bladesMoved && haveBlades && drops.length) {
      camera.updateWorldMatrix(true, false);
      const project = (point: Vector3) => {
        projected.copy(point).applyMatrix4(rig.matrixWorld).project(camera);
        return { x: 900 + (center * (projected.x + 1) - sx) / zoom,
          y: 500 + (500 * (1 - projected.y) - sy) / zoom };
      };
      for(const {edge,frames,steps} of blades){
        if(!steps)continue;
        let last=frames[0].map(project);
        for(let i=1;i<=steps;i++){
          const next=(i===steps?edge:frames[i]).map(project);
          for(let j=1;j<next.length;j++)
            sweeps.push({segment:j-1,from:{root:last[j-1],tip:last[j]},to:{root:next[j-1],tip:next[j]}});
          last=next;
        }
      }
    }
    haveBlades = true;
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
    // Subtle grazing windshield reflection of the upper dash cowl in daylight only
    // so night sky stays clean and the windshield clip edge is never visible in the dark.
    const cowlAlpha = sheltered ? 0.004 : dayLight * 0.042;
    if (cowlAlpha > 0.006) {
      const glare = c.createLinearGradient(0, 595, 0, 390);
      glare.addColorStop(0, `rgba(182, 194, 210, ${cowlAlpha.toFixed(3)})`);
      glare.addColorStop(0.55, `rgba(176, 190, 208, ${(cowlAlpha * 0.34).toFixed(3)})`);
      glare.addColorStop(1, "rgba(176, 190, 208, 0)");
      c.fillStyle = glare;
      c.fillRect(-160, 390, 1490, 212);
    }
    film.step(dt,sweeps,sheltered?0:rain);
    film.paint(c);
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
      d.r -= dt * (sheltered ? .53 : rain ? 0.09 : 2.4);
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
      if (sweeps.some(sweep => inBladeSweep(sweep,d.x,d.y))) {
        d.r = 0;
        continue;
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
    c.restore();
  };
}
