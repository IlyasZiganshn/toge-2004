/** Synthesized four-cylinder coupe, filtered road noise and original sequenced music. */
export class Sound {
  static readonly stations = ["After Rain", "Lake Mist", "Redline"] as const;
  station = 0;
  volume = 0.75;
  private tuned = 0;
  private noise: AudioBuffer;
  private ctx = new AudioContext();
  private bus = this.ctx.createGain();
  private music = this.ctx.createGain();
  private layers: { tone: OscillatorNode; level: GainNode; order: number }[] =
    [];
  private scrape: GainNode;
  private bump: GainNode;
  private road: GainNode;
  private drops: GainNode;
  private air: GainNode;
  private cicada: GainNode;
  private cricket: GainNode;
  private exhaust: BiquadFilterNode;
  private next = 0;
  private tick = 0;
  constructor() {
    const c = this.ctx;
    void c.resume();
    this.bus.gain.value = 0.001;
    this.music.gain.value = 0;
    this.music.connect(this.bus);
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 5;
    this.bus.connect(limiter).connect(c.destination);
    const exhaust = (this.exhaust = c.createBiquadFilter());
    exhaust.frequency.value = 540;
    exhaust.Q.value = 0.45;
    exhaust.connect(this.bus);
    for (const order of [1, 2, 2.012, 4, 12]) {
      const tone = c.createOscillator(),
        level = c.createGain();
      tone.type = order === 2 ? "sawtooth" : order === 1 ? "triangle" : "sine";
      level.gain.value = 0;
      tone.connect(level).connect(order === 12 ? this.bus : exhaust);
      tone.start();
      this.layers.push({ tone, level, order });
    }
    const noise = (this.noise = c.createBuffer(
      2,
      4 * c.sampleRate,
      c.sampleRate,
    ));
    for (let i = 0; i < 2; i++) {
      const channel = noise.getChannelData(i);
      for (let j = 0; j < channel.length; j++)
        channel[j] = Math.random() * 2 - 1;
    }
    const wash = (freq: number, q: number) => {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain();
      source.buffer = noise;
      source.loop = true;
      filter.type = "bandpass";
      filter.frequency.value = freq;
      filter.Q.value = q;
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(this.bus);
      source.start(0, Math.random() * 3);
      return gain;
    };
    this.scrape = wash(1550, 2.4);
    this.bump = wash(95, 1.5);
    this.road = wash(160, 0.65);
    this.drops = wash(3100, 1.2);
    this.air = wash(720, 0.7);
    this.cicada = wash(5600, 4.5);
    this.cricket = wash(4300, 14);
  }
  private note(
    midi: number,
    t: number,
    duration: number,
    volume: number,
    wave: OscillatorType = "sine",
    slide = 1,
    attack = 0.009,
    pan = 0,
  ) {
    const c = this.ctx,
      o = c.createOscillator(),
      amp = c.createGain();
    o.type = wave;
    const hz = 440 * 2 ** ((midi - 69) / 12);
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(hz * slide, t + duration);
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
    const c = this.ctx,
      hit = c.createBufferSource(),
      eq = c.createBiquadFilter(),
      amp = c.createGain();
    const duration = snare ? 0.19 : open ? 0.13 : 0.05;
    hit.buffer = this.noise;
    eq.type = snare ? "bandpass" : "highpass";
    eq.frequency.value = snare ? 2200 : 7300;
    eq.Q.value = snare ? 0.82 : 0.6;
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(
      snare ? 0.23 : open ? 0.048 : 0.024,
      t + 0.003,
    );
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    hit.connect(eq).connect(amp).connect(this.music);
    hit.start(t, (this.tick % 16) * 0.17, duration);
  }
  // Lake Mist. Slow, slightly detuned stereo chords and a glass mallet motif.
  private lakeMist(t: number) {
    const beat = 60 / 66;
    const chords = [
      [38, 54, 57, 61, 64],
      [37, 52, 57, 59, 64],
      [35, 54, 57, 62, 64],
      [33, 52, 56, 59, 61],
      [31, 50, 54, 57, 59],
      [38, 52, 54, 57, 61],
      [40, 55, 59, 62, 66],
      [33, 52, 57, 59, 64],
    ];
    const bar = Math.floor(this.tick / 8) % 8,
      n = this.tick % 8,
      chord = chords[bar];
    if (n === 0) {
      chord.forEach((key, i) => {
        const pan = i === 0 ? 0 : i % 2 ? 0.55 : -0.55;
        this.note(
          key,
          t + 0.04 * i,
          beat * 9,
          i === 0 ? 0.19 : 0.072,
          "sine",
          1,
          1.25,
          pan,
        );
        if (i)
          this.note(
            key + 0.055,
            t + 0.06 * i,
            beat * 8,
            0.052,
            "triangle",
            1,
            1.6,
            -pan,
          );
      });
    }
    if (n === 1 || n === 4 || (bar % 2 === 1 && n === 6)) {
      const melody = [
        [76, 81, 78],
        [76, 73, 71],
        [74, 78, 76],
        [73, 71, 69],
        [71, 74, 78],
        [76, 73, 69],
        [71, 74, 78],
        [76, 71, 69],
      ];
      const key = melody[bar][n === 1 ? 0 : n === 4 ? 1 : 2];
      this.note(key, t, 3.5, 0.104, "sine", 1, 0.022, -0.2);
      this.note(key + 19.08, t, 0.6, 0.018);
      this.note(key, t + 0.75 * beat, 2.8, 0.044, "sine", 1, 0.05, 0.54);
      this.note(key, t + 1.5 * beat, 2.3, 0.022, "sine", 1, 0.09, -0.64);
    }
    return beat / 2;
  }
  // Redline. Offbeat octave bass, gated chord stabs and alternating lead phrases.
  private redline(t: number) {
    const beat = 60 / 148,
      bar = Math.floor(this.tick / 16) % 8,
      n = this.tick % 16;
    const chords = [
      [38, 57, 62, 65],
      [34, 58, 62, 65],
      [41, 57, 60, 65],
      [36, 55, 60, 64],
      [38, 57, 62, 65],
      [34, 58, 62, 65],
      [36, 55, 60, 64],
      [33, 57, 61, 64],
    ];
    const chord = chords[bar];
    if (n % 4 === 0) {
      this.note(51, t, 0.29, 0.33, "sine", 0.27, 0.003);
      this.note(65, t, 0.065, 0.093, "triangle", 0.16, 0.002);
    }
    if (n % 8 === 4 || (bar === 7 && n >= 14)) {
      this.percussion(t, true);
      this.note(56, t, 0.18, 0.084, "sine", 0.63);
    }
    if (n % 2 === 0) this.percussion(t, false, n % 4 === 2);
    if (n % 4 !== 0) {
      const bass = chord[0] + (n % 4 === 2 ? 12 : 0);
      this.note(bass, t, 0.23, 0.16, "triangle");
      this.note(bass + 12, t, 0.13, 0.046, "triangle");
    }
    if ([2, 6, 10, 13].includes(n)) {
      chord
        .slice(1)
        .forEach((key, i) =>
          this.note(key, t, 0.36, 0.056, "triangle", 1, 0.014, (i - 1) * 0.56),
        );
    }
    const slot = [0, 3, 6, 8, 10, 14].indexOf(n);
    if (slot >= 0) {
      const lines = [
        [81, 77, 74, 76, 77, 81],
        [82, 81, 77, 74, 77, 79],
        [81, 84, 81, 79, 77, 76],
        [79, 76, 72, 74, 76, 79],
        [81, 77, 74, 76, 77, 84],
        [82, 81, 77, 74, 77, 82],
        [84, 79, 76, 79, 84, 86],
        [85, 81, 76, 73, 76, 81],
      ];
      const key = lines[bar][slot];
      this.note(key, t, 0.38, 0.093, "triangle", 1, 0.009, -0.23);
      this.note(key - 0.08, t, 0.32, 0.052, "triangle", 1, 0.009, 0.32);
      this.note(key - 12, t, 0.29, 0.024, "sawtooth", 1, 0.012);
      this.note(key, t + 0.75 * beat, 0.26, 0.026, "sine", 1, 0.012, 0.57);
    }
    return beat / 4;
  }
  private sequence() {
    if (this.tuned !== 0) {
      this.next = Math.max(this.next, this.ctx.currentTime + 0.005);
      while (this.next < this.ctx.currentTime + 0.3) {
        this.next +=
          this.tuned === 1 ? this.lakeMist(this.next) : this.redline(this.next);
        this.tick++;
      }
      return;
    }
    const chords = [
      [41, 57, 60, 64, 67],
      [40, 55, 59, 62, 67],
      [38, 53, 57, 60, 64],
      [43, 53, 59, 62, 69],
      [41, 57, 60, 64, 67],
      [40, 55, 59, 62, 67],
      [45, 55, 60, 64, 71],
      [43, 53, 59, 62, 69],
    ];
    const hook = [
      76, 79, 83, 81, 79, 76, 74, 71, 72, 76, 79, 77, 76, 74, 71, 69,
    ];
    const beat = 60 / 92;
    this.next = Math.max(this.next, this.ctx.currentTime + 0.005);
    while (this.next < this.ctx.currentTime + 0.3) {
      const n = this.tick % 8,
        bar = Math.floor(this.tick / 8) % 8,
        t = this.next;
      const chord = chords[bar];
      if (n === 0 || n === 5)
        chord.slice(1).forEach((key, k) => {
          this.note(key, t + k * 0.012, 2.25, 0.061, "triangle");
          this.note(key + 12, t + k * 0.012, 0.34, 0.015);
        });
      if ([0, 3, 5, 7].includes(n))
        this.note(chord[0] + (n === 3 ? 12 : n === 7 ? 7 : 0), t, 0.86, 0.14);
      if (n === 0 || n === 4) this.note(48, t, 0.24, 0.16, "sine", 0.25);
      if (n === 2 || n === 6) this.note(61, t, 0.16, 0.035, "triangle", 0.52);
      if (n === 1 || n === 4 || n === 6) {
        const key = hook[(bar * 2 + (n === 1 ? 0 : 1)) % 16];
        this.note(key, t, 0.98, n === 6 ? 0.029 : 0.084);
        this.note(key, t + 0.49, 0.7, 0.021);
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
    radio: boolean,
    paused: boolean,
    impact: number,
    rail: boolean,
    night = true,
    tunnel = false,
  ) {
    const t = this.ctx.currentTime;
    const adjust = (p: AudioParam, value: number, lag = 0.065) =>
      p.setTargetAtTime(value, t, lag);
    adjust(this.bus.gain, paused ? 0 : 0.72);
    adjust(this.exhaust.frequency, tunnel ? 880 : 540, 0.14);
    adjust(this.exhaust.Q, tunnel ? 1.35 : 0.45, 0.14);

    if (this.tuned !== this.station) {
      // Leave the old notes connected to a fading bus until their scheduled stops.
      this.music.gain.setTargetAtTime(0, t, 0.022);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.bus);
      this.tuned = this.station;
      this.next = t + 0.035;
      this.tick = 0;
    }
    adjust(
      this.music.gain,
      radio && !paused ? 1.17 * Math.max(0, Math.min(1, this.volume)) : 0,
      0.07,
    );
    const rev = rpm / 7500,
      load = Math.max(0, gas);
    this.layers.forEach(({ tone, level, order }, i) => {
      adjust(
        tone.frequency,
        Math.max(12, (rpm / 60) * order * (1 + 0.002 * Math.sin(t * 16))),
        0.028,
      );
      adjust(
        level.gain,
        rpm > 0
          ? [
              0.105,
              0.095 + 0.11 * load,
              0.065,
              0.026 + 0.032 * rev,
              0.012 * load * rev,
            ][i]
          : 0,
      );
    });
    adjust(this.bump.gain, impact * 3, 0.009);
    adjust(this.scrape.gain, rail ? Math.min(0.26, speedKmh * 0.008) : 0, 0.04);
    adjust(this.road.gain, Math.min(0.8, speedKmh * 0.004) * (1 + 0.3 * rain));
    adjust(
      this.air.gain,
      0.12 * rain + Math.min(0.34, speedKmh ** 2 * 0.000009),
    );
    adjust(this.drops.gain, rain * (0.065 + 0.032 * Math.random()), 0.03);
    // Subtle Japanese summer ambience: daytime cicadas, nighttime crickets, hushed in rain/tunnels.
    const outdoor = tunnel ? 0.08 : Math.max(0.15, 1 - rain * 0.9);
    const quietCar = Math.max(0.18, 1 - speedKmh / 110);
    const cicadaPulse = 0.55 + 0.45 * Math.sin(t * 2.1);
    const cricketPulse = Math.max(0, Math.sin(t * 14.5)) * (Math.sin(t * 1.4) > 0.15 ? 1 : 0.08);
    adjust(this.cicada.gain, night ? 0 : 0.011 * outdoor * quietCar * cicadaPulse, 0.08);
    adjust(this.cricket.gain, night ? 0.016 * outdoor * quietCar * cricketPulse : 0, 0.06);
    if (radio && !paused) this.sequence();
  }
  passBy(speedKmh: number) {
    const t = this.ctx.currentTime,
      src = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain();
    src.buffer = this.noise;
    filter.type = "bandpass";
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(1150, t);
    filter.frequency.exponentialRampToValueAtTime(290, t + 0.65);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(Math.min(0.24, 0.09 + speedKmh * 0.0014), t + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    src.connect(filter).connect(gain).connect(this.bus);
    src.start(t, Math.random() * 2, 0.75);
  }
  indicator(on: boolean) {
    const t = this.ctx.currentTime,
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(on ? 1400 : 980, t);
    o.frequency.exponentialRampToValueAtTime(290, t + 0.027);
    g.gain.setValueAtTime(0.17, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.046);
  }
  dispose() {
    void this.ctx.close();
  }
}
