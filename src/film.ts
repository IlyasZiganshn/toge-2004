import { segments, type Blade2, type Sweep } from "./wipers";

type Residue = { blade: Sweep; age: number; amount: number };

function along(b: Blade2, t: number) {
  return {
    x: b.root.x + (b.tip.x - b.root.x) * t,
    y: b.root.y + (b.tip.y - b.root.y) * t,
  };
}

// Capture in windscreen coordinates. Fade each stroke independently of the frame rate.
export class WaterFilm {
  private marks: Residue[] = [];

  step(dt: number, sweeps: Sweep[], moisture: number) {
    for (const mark of this.marks) mark.age += dt;
    while (this.marks.length && this.marks[0].age > .52) this.marks.shift();
    if (moisture > 0) for (const blade of sweeps) {
      const { x, y } = blade.to.tip;
      if (Math.hypot(x - blade.from.tip.x, y - blade.from.tip.y) > .5) {
        this.marks.push({blade, age: 0, amount: moisture});
      }
    }
    if (this.marks.length > 144*segments) this.marks.splice(0, this.marks.length - 144*segments);
  }

  paint(c: CanvasRenderingContext2D) {
    if (!this.marks.length) return;
    c.save();
    c.fillStyle = "#b8d6ef";
    c.strokeStyle = "#e0eeff";
    for (const {blade: {from,to,segment},age,amount} of this.marks) {
      const fade = (1 - age / .52) ** 2 * amount;
      c.globalAlpha = fade * .034;
      c.beginPath();
      c.moveTo(from.root.x, from.root.y);
      c.lineTo(from.tip.x, from.tip.y);
      c.lineTo(to.tip.x, to.tip.y);
      c.lineTo(to.root.x, to.root.y);
      c.fill();
      c.globalAlpha = fade * .064;
      c.lineWidth = .85;
      c.beginPath();
      for (const position of [.015,.112,.401,.416,.812,.983,1]) {
        const f=segment===undefined?position:position*segments-segment;
        if(f<=0||f>1)continue;
        const a = along(from,f), b = along(to,f);
        c.moveTo(a.x,a.y);
        c.lineTo(b.x,b.y);
      }
      c.stroke();
    }
    c.restore();
  }
}
