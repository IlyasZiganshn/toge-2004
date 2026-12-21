/** Synthesized four-cylinder coupe, filtered road noise and original sequenced music. */
export class Sound {
  private ctx = new AudioContext();
  private bus = this.ctx.createGain();
  private music = this.ctx.createGain();
  private layers: { tone: OscillatorNode; level: GainNode; order: number }[] =
    [];
  private road: GainNode;
  private drops: GainNode;
  private air: GainNode;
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
    const exhaust = c.createBiquadFilter();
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
    const noise = c.createBuffer(2, 4 * c.sampleRate, c.sampleRate);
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
    this.road = wash(160, 0.65);
    this.drops = wash(3100, 1.2);
    this.air = wash(720, 0.7);
  }
  private note(
    midi: number,
    t: number,
    duration: number,
    volume: number,
    wave: OscillatorType = "sine",
    slide = 1,
  ) {
    const c = this.ctx,
      o = c.createOscillator(),
      amp = c.createGain();
    o.type = wave;
    const hz = 440 * 2 ** ((midi - 69) / 12);
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(hz * slide, t + duration);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(volume, t + 0.009);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(amp).connect(this.music);
    o.start(t);
    o.stop(t + duration + 0.01);
  }
  private sequence() {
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
    rain: boolean,
    radio: boolean,
    paused: boolean,
  ) {
    const t = this.ctx.currentTime;
    const adjust = (p: AudioParam, value: number, lag = 0.065) =>
      p.setTargetAtTime(value, t, lag);
    adjust(this.bus.gain, paused ? 0 : 0.72);
    adjust(this.music.gain, radio ? 0.88 : 0, 0.16);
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
    adjust(this.road.gain, Math.min(0.8, speedKmh * 0.004) * (rain ? 1.3 : 1));
    adjust(
      this.air.gain,
      (rain ? 0.12 : 0) + Math.min(0.34, speedKmh ** 2 * 0.000009),
    );
    adjust(this.drops.gain, rain ? 0.065 + 0.032 * Math.random() : 0, 0.03);
    if (radio && !paused) this.sequence();
  }
  dispose() {
    void this.ctx.close();
  }
}
