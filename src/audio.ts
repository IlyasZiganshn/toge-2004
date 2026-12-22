/** Warm JDM 4-cylinder turbo engine synth, BOV/overrun pops, tire slip, 5-band EQ, 6-ch mixer, rattle & recorder tap. */
export type EQPreset = "flat" | "bass" | "club" | "night" | "vocal" | "cabin";
export const EQ_BANDS = [60, 230, 910, 3600, 14000] as const;
export const EQ_PRESETS: Record<EQPreset, number[]> = {
  flat: [0, 0, 0, 0, 0],
  bass: [6, 3.5, 0, 0.5, 1.5],
  club: [4.5, 2, -1, 2.5, 4],
  night: [3, 1.5, -1.5, 1, 2],
  vocal: [-1.5, 0, 3.5, 3, 1],
  cabin: [2, 1, 0, -2, -3.5],
};
export type AudioMixer = {
  engine: number;
  exhaust: number;
  tires: number;
  rain: number;
  ambience: number;
  music: number;
};

function makeSaturationCurve(drive: number, n = 256): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(n) as Float32Array<ArrayBuffer>;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

export class Sound {
  static readonly stations = ["After Rain", "Lake Mist", "Redline"] as const;
  station = 0;
  volume = 0.65;
  sub = 0.35;
  balance = 0;
  eq: number[] = [0, 0, 0, 0, 0];
  mixer: AudioMixer = {
    engine: 0.85,
    exhaust: 0.85,
    tires: 0.8,
    rain: 0.85,
    ambience: 0.8,
    music: 0.9,
  };
  private tuned = 0;
  private noise: AudioBuffer;
  private ctx = new AudioContext();
  private bus = this.ctx.createGain();
  private cabinFilter = this.ctx.createBiquadFilter();
  private recordDest = this.ctx.createMediaStreamDestination();
  private musicBus = this.ctx.createGain();
  private music = this.ctx.createGain();
  private musicEQNodes: BiquadFilterNode[] = [];
  private subFilter = this.ctx.createBiquadFilter();
  private panner = this.ctx.createStereoPanner();
  private mediaAttached = false;

  // JDM I4 turbocharged engine bus: harmonic firing orders -> manifold saturation -> exhaust resonator -> cabin.
  private enginePre = this.ctx.createGain();
  private shaper = this.ctx.createWaveShaper();
  private exhaustRes = this.ctx.createBiquadFilter();
  private exhaust = this.ctx.createBiquadFilter();
  private engineGain = this.ctx.createGain();
  private exhaustGain = this.ctx.createGain();
  private intakeFilter: BiquadFilterNode;
  private intake: GainNode;
  private turboOsc = this.ctx.createOscillator();
  private turboFilter = this.ctx.createBiquadFilter();
  private turboGain = this.ctx.createGain();
  private squealFilter: BiquadFilterNode;
  private squeal: GainNode;
  private layers: { tone: OscillatorNode; level: GainNode; order: number; base: number }[] = [];
  private prevGas = 0;
  private prevGear = 1;
  private lastPop = 0;
  private lastBov = 0;
  private shiftDipUntil = 0;

  private scrape: GainNode;
  private bump: GainNode;
  private rattle: GainNode;
  private road: GainNode;
  private drops: GainNode;
  private air: GainNode;
  private next = 0;
  private tick = 0;
  private cricketTimer = 0;

  constructor() {
    const c = this.ctx;
    void c.resume();
    this.bus.gain.value = 0.001;
    // Wide warm cabin lowpass so engine harmonics & turbo hiss remain clear on laptop speakers.
    this.cabinFilter.type = "lowpass";
    this.cabinFilter.frequency.value = 12500;
    this.cabinFilter.Q.value = 0.45;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -7;
    limiter.knee.value = 12;
    limiter.ratio.value = 5;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.09;
    this.bus.connect(this.cabinFilter).connect(limiter);
    limiter.connect(c.destination);
    limiter.connect(this.recordDest);

    // AOZORA 2004 stereo bus: synth + custom files -> 5-band graphic EQ -> sub shelf -> L/R balance -> cabin bus.
    let head: AudioNode = this.musicBus;
    for (let i = 0; i < EQ_BANDS.length; i++) {
      const f = c.createBiquadFilter();
      f.type = i === 0 ? "lowshelf" : i === EQ_BANDS.length - 1 ? "highshelf" : "peaking";
      f.frequency.value = EQ_BANDS[i];
      f.Q.value = i === 0 || i === EQ_BANDS.length - 1 ? 0.7 : 1.1;
      f.gain.value = 0;
      head.connect(f);
      head = f;
      this.musicEQNodes.push(f);
    }
    this.subFilter.type = "lowshelf";
    this.subFilter.frequency.value = 85;
    this.subFilter.gain.value = this.sub * 7;
    head.connect(this.subFilter).connect(this.panner).connect(this.bus);
    this.music.gain.value = 0;
    this.music.connect(this.musicBus);

    // --- Engine harmonic generator (4-cylinder firing order: f0 = RPM / 60 * 2) ---
    // Combines sub chest thump, twin detuned sawtooth pulses, and audible mid harmonics (1.5x..4x)
    // so even 860 RPM idle clearly purrs on small laptop speakers and roars at 7500 RPM.
    this.enginePre.gain.value = 1.0;
    this.shaper.curve = makeSaturationCurve(2.4);
    this.shaper.oversample = "2x";
    this.exhaustRes.type = "peaking";
    this.exhaustRes.frequency.value = 148;
    this.exhaustRes.Q.value = 2.0;
    this.exhaustRes.gain.value = 6.5;
    this.exhaust.type = "lowpass";
    this.exhaust.frequency.value = 560;
    this.exhaust.Q.value = 1.05;
    this.engineGain.gain.value = 0.0;
    this.exhaustGain.gain.value = 0.85;

    // Parallel paths: dry core block presence (engineGain) + resonant exhaust bark (exhaustGain) -> bus.
    this.enginePre.connect(this.shaper).connect(this.exhaustRes).connect(this.exhaust);
    this.exhaust.connect(this.exhaustGain).connect(this.engineGain).connect(this.bus);

    const oscDefs: [number, OscillatorType, number][] = [
      [0.5, "sine", 0.34],       // low crankcase thump
      [1.0, "sawtooth", 0.30],   // primary firing pulse
      [1.007, "triangle", 0.22], // twin slight detune for organic uneven burble
      [1.5, "triangle", 0.16],   // warm odd exhaust body
      [2.0, "sawtooth", 0.22],   // 2nd firing harmonic (laptop-speaker clarity!)
      [3.0, "triangle", 0.14],   // intake/cam rasp
      [4.0, "sine", 0.08],       // top-end scream
    ];
    for (const [order, wave, base] of oscDefs) {
      const tone = c.createOscillator();
      const level = c.createGain();
      tone.type = wave;
      level.gain.value = 0;
      tone.connect(level).connect(this.enginePre);
      tone.start();
      this.layers.push({ tone, level, order, base });
    }

    // Turbocharger spool whine (high-freq narrow bandpass sine).
    this.turboOsc.type = "sine";
    this.turboOsc.frequency.value = 1900;
    this.turboFilter.type = "bandpass";
    this.turboFilter.frequency.value = 2400;
    this.turboFilter.Q.value = 1.8;
    this.turboGain.gain.value = 0;
    this.turboOsc.connect(this.turboFilter).connect(this.turboGain).connect(this.bus);
    this.turboOsc.start();

    const noise = (this.noise = c.createBuffer(2, 4 * c.sampleRate, c.sampleRate));
    // Warm pink-filtered noise buffer.
    for (let i = 0; i < 2; i++) {
      const channel = noise.getChannelData(i);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let j = 0; j < channel.length; j++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        channel[j] = (b0 + b1 + b2 + w * 0.06) * 2.2;
      }
    }
    const wash = (type: BiquadFilterType, freq: number, q: number) => {
      const source = c.createBufferSource();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      source.buffer = noise;
      source.loop = true;
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(this.bus);
      source.start(0, Math.random() * 3);
      return { filter, gain };
    };
    const intakeNode = wash("bandpass", 460, 1.3);
    this.intakeFilter = intakeNode.filter;
    this.intake = intakeNode.gain;
    const squealNode = wash("bandpass", 1350, 5.2);
    this.squealFilter = squealNode.filter;
    this.squeal = squealNode.gain;
    this.scrape = wash("bandpass", 920, 1.6).gain;
    this.bump = wash("lowpass", 125, 1.2).gain;
    this.rattle = wash("bandpass", 220, 3.2).gain;
    this.road = wash("lowpass", 230, 0.7).gain;
    this.drops = wash("bandpass", 1450, 0.75).gain;
    this.air = wash("lowpass", 480, 0.6).gain;
  }

  get recordStream() {
    return this.recordDest.stream;
  }
  get isMediaAttached() {
    return this.mediaAttached;
  }
  resume() {
    if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
  }
  attachMedia(el: HTMLMediaElement) {
    if (this.mediaAttached) return;
    try {
      const src = this.ctx.createMediaElementSource(el);
      src.connect(this.musicBus);
      this.mediaAttached = true;
    } catch {
      // Fallback: element continues playing directly if already captured.
    }
  }
  applyEQ(bands: number[], sub: number, balance: number) {
    this.eq = bands.slice(0, 5);
    this.sub = Math.max(0, Math.min(1, sub));
    this.balance = Math.max(-1, Math.min(1, balance));
    const t = this.ctx.currentTime;
    this.musicEQNodes.forEach((node, i) => {
      node.gain.setTargetAtTime(Math.max(-10, Math.min(10, this.eq[i] || 0)), t, 0.04);
    });
    this.subFilter.gain.setTargetAtTime(this.sub * 7.5, t, 0.05);
    this.panner.pan.setTargetAtTime(this.balance, t, 0.04);
  }

  private blowOff(boost: number, speed = 1) {
    const t = this.ctx.currentTime;
    if (t - this.lastBov < 0.32) return;
    this.lastBov = t;
    const src = this.ctx.createBufferSource();
    const hp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    src.buffer = this.noise;
    hp.type = "bandpass";
    hp.frequency.setValueAtTime(2900 + boost * 1300, t);
    hp.frequency.exponentialRampToValueAtTime(1400, t + 0.24 / speed);
    hp.Q.value = 1.8;
    const amp = Math.min(0.16, 0.06 + boost * 0.09) * this.mixer.engine;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26 / speed);
    src.connect(hp).connect(g).connect(this.bus);
    src.start(t, Math.random() * 2, 0.32);
  }

  private exhaustPop(intensity: number) {
    const t = this.ctx.currentTime;
    if (t - this.lastPop < 0.085) return;
    this.lastPop = t;
    const src = this.ctx.createBufferSource();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    src.buffer = this.noise;
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(620 + Math.random() * 480, t);
    lp.frequency.exponentialRampToValueAtTime(140, t + 0.09);
    const amp = Math.min(0.15, intensity * 0.11) * this.mixer.exhaust;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
    src.connect(lp).connect(g).connect(this.bus);
    src.start(t, Math.random() * 2, 0.12);
  }

  private note(
    midi: number,
    t: number,
    duration: number,
    volume: number,
    wave: OscillatorType = "sine",
    slide = 1,
    attack = 0.014,
    pan = 0,
  ) {
    const c = this.ctx;
    const o = c.createOscillator();
    const amp = c.createGain();
    o.type = wave === "sawtooth" ? "triangle" : wave;
    const hz = 440 * 2 ** ((midi - 69) / 12);
    o.frequency.setValueAtTime(hz, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(hz * slide, t + duration);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(volume, t + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(amp);
    if (pan) {
      const stereo = c.createStereoPanner();
      stereo.pan.value = pan;
      amp.connect(stereo).connect(this.music);
    } else amp.connect(this.music);
    o.start(t);
    o.stop(t + duration + 0.01);
  }

  private percussion(t: number, snare: boolean, open = false) {
    const c = this.ctx;
    const hit = c.createBufferSource();
    const eq = c.createBiquadFilter();
    const amp = c.createGain();
    const duration = snare ? 0.14 : open ? 0.09 : 0.04;
    hit.buffer = this.noise;
    eq.type = snare ? "bandpass" : "highpass";
    eq.frequency.value = snare ? 1200 : 4800;
    eq.Q.value = snare ? 0.9 : 0.6;
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(snare ? 0.09 : open ? 0.024 : 0.012, t + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    hit.connect(eq).connect(amp).connect(this.music);
    hit.start(t, (this.tick % 16) * 0.17, duration);
  }

  private lakeMist(t: number) {
    const beat = 60 / 66;
    const chords = [
      [38, 54, 57, 61, 64], [37, 52, 57, 59, 64], [35, 54, 57, 62, 64], [33, 52, 56, 59, 61],
      [31, 50, 54, 57, 59], [38, 52, 54, 57, 61], [40, 55, 59, 62, 66], [33, 52, 57, 59, 64],
    ];
    const bar = Math.floor(this.tick / 8) % 8, n = this.tick % 8, chord = chords[bar];
    if (n === 0) {
      chord.forEach((key, i) => {
        const pan = i === 0 ? 0 : i % 2 ? 0.5 : -0.5;
        this.note(key, t + 0.04 * i, beat * 9, i === 0 ? 0.14 : 0.048, "sine", 1, 1.3, pan);
      });
    }
    if (n === 1 || n === 4 || (bar % 2 === 1 && n === 6)) {
      const melody = [
        [76, 81, 78], [76, 73, 71], [74, 78, 76], [73, 71, 69],
        [71, 74, 78], [76, 73, 69], [71, 74, 78], [76, 71, 69],
      ];
      const key = melody[bar][n === 1 ? 0 : n === 4 ? 1 : 2];
      this.note(key, t, 3.2, 0.072, "sine", 1, 0.03, -0.2);
      this.note(key, t + 0.75 * beat, 2.6, 0.028, "sine", 1, 0.06, 0.5);
    }
    return beat / 2;
  }

  private redline(t: number) {
    const beat = 60 / 140, bar = Math.floor(this.tick / 16) % 8, n = this.tick % 16;
    const chords = [
      [38, 57, 62, 65], [34, 58, 62, 65], [41, 57, 60, 65], [36, 55, 60, 64],
      [38, 57, 62, 65], [34, 58, 62, 65], [36, 55, 60, 64], [33, 57, 61, 64],
    ];
    const chord = chords[bar];
    if (n % 4 === 0) this.note(48, t, 0.24, 0.2, "sine", 0.32, 0.006);
    if (n % 8 === 4) this.percussion(t, true);
    if (n % 2 === 0) this.percussion(t, false, n % 4 === 2);
    if (n % 4 !== 0) this.note(chord[0] + (n % 4 === 2 ? 12 : 0), t, 0.22, 0.09, "triangle");
    if ([2, 6, 10, 13].includes(n))
      chord.slice(1).forEach((key, i) =>
        this.note(key, t, 0.34, 0.036, "triangle", 1, 0.018, (i - 1) * 0.5),
      );
    const slot = [0, 3, 6, 8, 10, 14].indexOf(n);
    if (slot >= 0) {
      const lines = [
        [81, 77, 74, 76, 77, 81], [82, 81, 77, 74, 77, 79],
        [81, 84, 81, 79, 77, 76], [79, 76, 72, 74, 76, 79],
        [81, 77, 74, 76, 77, 84], [82, 81, 77, 74, 77, 82],
        [84, 79, 76, 79, 84, 86], [85, 81, 76, 73, 76, 81],
      ];
      const key = lines[bar][slot];
      this.note(key - 12, t, 0.34, 0.056, "triangle", 1, 0.015, -0.2);
      this.note(key, t, 0.30, 0.022, "sine", 1, 0.018, 0.28);
    }
    return beat / 4;
  }

  private sequence() {
    if (this.tuned !== 0) {
      this.next = Math.max(this.next, this.ctx.currentTime + 0.005);
      while (this.next < this.ctx.currentTime + 0.3) {
        this.next += this.tuned === 1 ? this.lakeMist(this.next) : this.redline(this.next);
        this.tick++;
      }
      return;
    }
    const chords = [
      [41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 53, 57, 60, 64], [43, 53, 59, 62, 69],
      [41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [45, 55, 60, 64, 71], [43, 53, 59, 62, 69],
    ];
    const hook = [76, 79, 83, 81, 79, 76, 74, 71, 72, 76, 79, 77, 76, 74, 71, 69];
    const beat = 60 / 92;
    this.next = Math.max(this.next, this.ctx.currentTime + 0.005);
    while (this.next < this.ctx.currentTime + 0.3) {
      const n = this.tick % 8, bar = Math.floor(this.tick / 8) % 8, t = this.next;
      const chord = chords[bar];
      if (n === 0 || n === 5)
        chord.slice(1).forEach((key, k) =>
          this.note(key, t + k * 0.015, 2.2, 0.042, "sine", 1, 0.03),
        );
      if ([0, 3, 5, 7].includes(n))
        this.note(chord[0] + (n === 3 ? 12 : n === 7 ? 7 : 0), t, 0.85, 0.095, "sine", 1, 0.02);
      if (n === 0 || n === 4) this.note(46, t, 0.22, 0.11, "sine", 0.35, 0.008);
      if (n === 1 || n === 4 || n === 6) {
        const key = hook[(bar * 2 + (n === 1 ? 0 : 1)) % 16];
        this.note(key, t, 0.95, n === 6 ? 0.02 : 0.055, "sine", 1, 0.025);
      }
      this.tick++;
      this.next += beat * (n % 2 ? 0.46 : 0.54);
    }
  }

  update(
    rpm: number,
    speedKmh: number,
    gas: number,
    rain: number,
    synthOn: boolean,
    paused: boolean,
    impact: number,
    rail: boolean,
    night = true,
    tunnel = false,
    preview = false,
    radioOn = synthOn,
    boost = 0,
    slip = 0,
    gear = 1,
  ) {
    const c = this.ctx;
    const active = !paused || (preview && radioOn);
    if (active && c.state === "suspended") void c.resume().catch(() => {});
    const t = c.currentTime;
    const adjust = (p: AudioParam, value: number, lag = 0.055) =>
      p.setTargetAtTime(value, t, lag);
    const driving = !paused;
    adjust(this.bus.gain, active ? 0.9 : 0);

    const rev = Math.max(0, Math.min(1, rpm / 7500));
    const load = Math.max(0, Math.min(1, gas));
    const b = Math.max(0, Math.min(1, boost));
    const m = this.mixer;

    // Upshift exhaust cut + turbo blow-off chirp.
    if (driving && gear > this.prevGear && this.prevGear >= 1 && rpm > 2600) {
      this.shiftDipUntil = t + 0.11;
      if (b > 0.25) this.blowOff(b, 1.25);
      else this.exhaustPop(0.55);
    }
    this.prevGear = gear;

    // Throttle lift-off blow-off valve & overrun exhaust crackle.
    if (driving && this.prevGas > 0.45 && load < 0.15) {
      if (b > 0.28) this.blowOff(b);
      if (rpm > 3100) this.exhaustPop(rev);
    } else if (driving && load < 0.08 && rpm > 3800 && Math.random() < 0.045) {
      this.exhaustPop(rev * 0.65);
    }
    this.prevGas = load;

    const shiftDip = t < this.shiftDipUntil ? 0.35 : 1.0;
    const engineRunning = driving && rpm > 50;

    // Proper gain staging: idle purrs warmly (~0.09-0.11 RMS), WOT roars (~0.20-0.25 RMS) without clipping.
    const bodyVol = engineRunning ? (0.20 + 0.19 * load + 0.12 * rev) * shiftDip * m.engine : 0;
    adjust(this.engineGain.gain, bodyVol, 0.045);
    adjust(this.exhaustGain.gain, engineRunning ? (0.68 + 0.32 * m.exhaust) : 0, 0.05);
    adjust(this.exhaust.frequency, (tunnel ? 780 : 480) + rev * 1450 + load * 620, 0.05);
    adjust(this.exhaust.Q, tunnel ? 1.85 : 1.05, 0.1);
    adjust(this.exhaustRes.frequency, tunnel ? 190 : 148 + rev * 55, 0.08);
    adjust(this.exhaustRes.gain, tunnel ? 10 : 6.0 + load * 2.5, 0.08);

    // 4-cylinder 4-stroke firing frequency: 2 combustion pulses per revolution!
    const f0 = Math.max(22, (rpm / 60) * 2);
    this.layers.forEach(({ tone, level, order, base }, i) => {
      // Subtle organic jitter on idle pulse
      const jitter = i === 1 && rev < 0.2 ? Math.sin(t * 24) * 0.35 : 0;
      adjust(tone.frequency, Math.max(16, f0 * order + jitter), 0.025);
      const dyn =
        i === 0 ? 1.0 :
        i === 1 ? 0.85 + 0.45 * load :
        i === 4 ? 0.72 + 0.65 * load :
        0.70 + 0.55 * rev * (0.4 + 0.6 * load);
      adjust(level.gain, engineRunning ? base * dyn : 0, 0.04);
    });

    // Turbocharger spool whine & intake induction roar.
    adjust(this.turboOsc.frequency, 1850 + b * 2400 + rev * 900, 0.06);
    adjust(this.turboFilter.frequency, 2100 + b * 2500, 0.08);
    adjust(this.turboGain.gain, engineRunning ? b * (0.04 + 0.055 * load) * m.engine : 0, 0.07);
    adjust(this.intakeFilter.frequency, 380 + rev * 1150 + load * 260, 0.06);
    adjust(this.intake.gain, engineRunning ? (0.032 + 0.13 * load * (0.35 + 0.65 * rev)) * m.engine : 0, 0.05);

    // Music stereo station switching & balance (FM clearly audible without drowning engine).
    if (this.tuned !== this.station) {
      this.music.gain.setTargetAtTime(0, t, 0.025);
      this.music = c.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.musicBus);
      this.tuned = this.station;
      this.next = t + 0.04;
      this.tick = 0;
    }
    const musicVol = Math.max(0, Math.min(1, this.volume)) * m.music;
    adjust(this.musicBus.gain, radioOn && active ? musicVol : 0, 0.06);
    adjust(this.music.gain, synthOn && active ? 1.85 : 0, 0.08);

    const speed = Math.abs(speedKmh);
    const slipLevel = Math.max(0, Math.min(1, (slip - 0.11) / 0.22));
    adjust(this.squealFilter.frequency, 1180 + slipLevel * 580 + Math.min(400, speed * 2.5), 0.05);
    adjust(this.squeal.gain, driving && speed > 16 ? slipLevel * (rain > 0.2 ? 0.095 : 0.16) * m.tires : 0, 0.05);

    adjust(this.bump.gain, driving ? impact * 0.95 : 0, 0.012);
    const bassRattle = radioOn && driving ? Math.max(0, this.sub - 0.35) * musicVol * 0.03 : 0;
    const rpmRattle = driving && rev > 0.68 ? (rev - 0.68) * 0.028 * m.exhaust : 0;
    adjust(this.rattle.gain, driving ? Math.min(0.07, bassRattle + rpmRattle + impact * 0.04) : 0, 0.05);
    adjust(this.scrape.gain, driving && rail ? Math.min(0.14, speed * 0.004) * m.tires : 0, 0.05);
    adjust(this.road.gain, driving ? Math.min(0.22, speed * 0.0017) * (1 + 0.2 * rain) * m.tires : 0, 0.08);
    adjust(this.air.gain, driving ? ((tunnel ? 0.04 : 0.028) * rain + Math.min(0.14, speed ** 2 * 0.0000035)) * m.ambience : 0, 0.08);
    adjust(this.drops.gain, driving && !tunnel ? rain * 0.045 * m.rain : 0, 0.12);

    if (driving && night && !tunnel && rain < 0.2 && speed < 35 && m.ambience > 0.05 && t > this.cricketTimer) {
      this.cricketTimer = t + 2.4 + Math.random() * 2.2;
      for (let i = 0; i < 3; i++) {
        const start = t + i * 0.095;
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(3850, start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.0045 * m.ambience, start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.065);
        o.connect(g).connect(this.bus);
        o.start(start);
        o.stop(start + 0.07);
      }
    }
    if (synthOn && active) this.sequence();
  }

  passBy(speedKmh: number) {
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    src.buffer = this.noise;
    filter.type = "bandpass";
    filter.Q.value = 0.85;
    filter.frequency.setValueAtTime(720, t);
    filter.frequency.exponentialRampToValueAtTime(210, t + 0.65);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(Math.min(0.16, 0.06 + Math.abs(speedKmh) * 0.001), t + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    src.connect(filter).connect(gain).connect(this.bus);
    src.start(t, Math.random() * 2, 0.75);
  }

  indicator(on: boolean) {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(on ? 920 : 720, t);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.022);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.04);
  }

  dispose() {
    void this.ctx.close();
  }
}
