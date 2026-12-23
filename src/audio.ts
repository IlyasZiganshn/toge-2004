import buckleWav from "./samples/buckle.wav?inline";
import {fields} from "./field-audio";
import type {Vehicle} from "./vehicle";
import type {PerspectiveCamera} from "three";
import {cabinSpace,runningGear} from "./acoustics";
import { motor } from "./motor";
import { speakers } from "./speakers";
/** Warm cabin-muffled four-cylinder engine, 5-band JDM stereo EQ, 6-channel mixer, panel rattle, and recorder tap. */
export type StereoSource = "off" | "fm" | "file";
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
  private stereoSource: StereoSource = "off";
  private stereoTimer?: number;
  private noise: AudioBuffer;
  private ctx = new AudioContext();
  private bus = this.ctx.createGain();
  // Named S16.1 buses routed into the cabin bus (and music directly into the limiter).
  readonly buses = {
    engine: this.ctx.createGain(),
    intake: this.ctx.createGain(),
    exhaust: this.ctx.createGain(),
    transmission: this.ctx.createGain(),
    tires: this.ctx.createGain(),
    suspension: this.ctx.createGain(),
    brakes: this.ctx.createGain(),
    wind: this.ctx.createGain(),
    cabin: this.ctx.createGain(),
    impacts: this.ctx.createGain(),
    weather: this.ctx.createGain(),
    environment: this.ctx.createGain(),
    music: this.ctx.createGain(),
  };
  private cabinFilter = this.ctx.createBiquadFilter();
  private recordDest = this.ctx.createMediaStreamDestination();
  readonly meter = this.ctx.createAnalyser();
  private musicBus = this.ctx.createGain();
  private music = this.ctx.createGain();
  private musicEQNodes: BiquadFilterNode[] = [];
  private subFilter = this.ctx.createBiquadFilter();
  private panner = this.ctx.createStereoPanner();
  private mediaAttached = false;
  private engineGain = this.ctx.createGain();
  private exhaust = this.ctx.createBiquadFilter();
  private exhaustGain = this.ctx.createGain();
  private recorded: ReturnType<typeof motor>;
  private intake: GainNode;
  private layers: { tone: OscillatorNode; level: GainNode; order: number }[] =
    [];
  private space= cabinSpace(this.ctx,this.bus);
  private field=fields(this.ctx,this.space.left,this.space.right);
  readonly ready: Promise<void>;
  private rolling: ReturnType<typeof runningGear>;
  private scrape: GainNode;
  private bump: GainNode;
  private rattle: GainNode;

  private drops: GainNode;
  private air: GainNode;
  private windowPos = 0;
  private windowTarget = 0;
  private windowMotor?: { osc: OscillatorNode; gain: GainNode };
  private hornNodes?: { a: OscillatorNode; b: OscillatorNode; gain: GainNode };
  private buckleBuffer?: AudioBuffer;
  private next = 0;
  private tick = 0;
  private cricketTimer = 0;
  constructor() {
    const c = this.ctx;
    this.resume();
    this.bus.gain.value = 0.001;
    // Gentle cabin lowpass so nothing sounds shrill or tinny.
    this.cabinFilter.type = "lowpass";
    this.cabinFilter.frequency.value = 10500;
    this.cabinFilter.Q.value = 0.45;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 4;
    this.bus.connect(this.cabinFilter).connect(limiter);
    limiter.connect(c.destination);
    limiter.connect(this.recordDest);
    for (const [name, node] of Object.entries(this.buses)) {
      if (name !== "music") node.connect(this.bus);
    }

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
    // Stereo may play while the drive is paused in the stereo panel.
    const stereoOutput = c.createGain();
    stereoOutput.gain.value = 0.64;
    head.connect(this.subFilter).connect(this.panner);
    this.meter.fftSize = 1024;
    stereoOutput.connect(this.meter);
    speakers(c, this.panner, stereoOutput);
    stereoOutput.connect(limiter);
    this.musicBus.gain.value = 0;
    this.music.gain.value = 0;
    this.music.connect(this.musicBus);

    // Warm two-stage lowpass engine synth (no harsh raw sawtooth buzz).
    this.exhaust.type = "lowpass";
    this.exhaust.frequency.value = 360;
    this.exhaust.Q.value = 0.8;
    this.engineGain.gain.value = 0.65;
    this.exhaustGain.gain.value = 0.85;
    this.exhaust.connect(this.exhaustGain).connect(this.space.tail);
    this.engineGain.connect(this.space.engine);
    this.recorded = motor(c,this.engineGain,this.exhaust,this.space.column);
    const buckleReady = c
      .decodeAudioData(Uint8Array.from(atob(buckleWav.split(",")[1]), ch => ch.charCodeAt(0)).buffer)
      .then(buf => { this.buckleBuffer = buf; })
      .catch(() => {});
    this.ready = Promise.all([this.recorded.loaded, this.field.loaded, buckleReady]).then(() => undefined);
    // Two firing events per crank revolution. Unequal pulses repeat over 720 degrees.
    const pulse = c.createPeriodicWave(new Float32Array(13),
      new Float32Array([0,.76,.61,.55,.44,.31,.27,.18,.14,.10,.07,.05,.03]));
    for (const order of [2, 1, 3.5, 4, 6, 8]) {
      const tone = c.createOscillator(), level = c.createGain();
      if (order === 2) tone.setPeriodicWave(pulse);
      else tone.type = order === 1 ? "triangle" : "sine";
      level.gain.value = 0;
      tone.connect(level).connect(order <= 2 ? this.exhaust : this.engineGain);
      tone.start();
      this.layers.push({ tone, level, order });
    }
    const noise = (this.noise = c.createBuffer(
      2,
      4 * c.sampleRate,
      c.sampleRate,
    ));
    // Soft pink-ish filtered noise buffer (much warmer than raw white noise).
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
    const wash = (type: BiquadFilterType, freq: number, q: number, target: AudioNode = this.bus) => {
      const source = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain();
      source.buffer = noise;
      source.loop = true;
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(target);
      source.start(0, Math.random() * 3);
      return gain;
    };
    this.intake = wash("bandpass", 420, 1.1, this.space.engine);
    this.rolling=runningGear(c,this.space,noise,this.buses);
    this.scrape = wash("bandpass", 920, 1.6, this.buses.impacts);
    this.bump = wash("lowpass", 120, 1.2, this.buses.impacts);
    this.rattle = wash("bandpass", 220, 3.2, this.buses.cabin);

    this.drops = wash("bandpass", 1450, 0.75, this.buses.weather);
    this.air = wash("lowpass", 480, 0.6, this.buses.wind);
  }
  get windowOpen() { return this.windowPos; }
  toggleWindow() {
    this.windowTarget = this.windowTarget > 0.5 ? 0 : 1;
    this.resume();
    if (!this.windowMotor) {
      const c = this.ctx, osc = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = 185;
      f.type = "lowpass";
      f.frequency.value = 620;
      g.gain.value = 0.0001;
      osc.connect(f).connect(g).connect(this.space.right);
      osc.start();
      this.windowMotor = { osc, gain: g };
    }
  }
  setHorn(active: boolean) {
    const c = this.ctx, t = c.currentTime;
    if (active) {
      this.resume();
      if (!this.hornNodes) {
        const a = c.createOscillator(), b = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
        a.type = "sawtooth"; b.type = "sawtooth";
        // Dual-tone 2004 Japanese passenger horn (approx. 410 Hz + 510 Hz).
        a.frequency.value = 410; b.frequency.value = 510;
        f.type = "bandpass"; f.frequency.value = 1150; f.Q.value = 1.1;
        g.gain.value = 0.0001;
        a.connect(f); b.connect(f); f.connect(g).connect(this.buses.cabin);
        a.start(); b.start();
        this.hornNodes = { a, b, gain: g };
      }
      this.hornNodes.gain.gain.setTargetAtTime(0.11, t, 0.012);
    } else if (this.hornNodes) {
      this.hornNodes.gain.gain.setTargetAtTime(0.0001, t, 0.018);
    }
  }
  playBuckle() {
    if (!this.buckleBuffer) return;
    this.resume();
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = this.buckleBuffer;
    g.gain.value = 0.34;
    src.connect(g).connect(this.buses.cabin);
    src.start(this.ctx.currentTime);
  }
  get recordStream() {
    return this.recordDest.stream;
  }
  suspend(){if(this.ctx.state==='running')void this.ctx.suspend();}
  resume() {
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
  }
  attachMedia(el: HTMLMediaElement) {
    if (this.mediaAttached) return true;
    try {
      this.ctx.createMediaElementSource(el).connect(this.musicBus);
      this.mediaAttached = true;
    } catch {
      // If Web Audio cannot capture the player, use direct element playback.
    }
    return this.mediaAttached;
  }
  setStereo(station: number, volume: number, source: StereoSource) {
    const t = this.ctx.currentTime;
    const changed = this.stereoSource !== source || this.tuned !== station;
    this.station = station;
    this.volume = volume;
    this.stereoSource = source;
    if (changed) {
      if (this.stereoTimer !== undefined) window.clearInterval(this.stereoTimer);
      this.stereoTimer = undefined;
      this.music.gain.setTargetAtTime(0, t, 0.025);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.musicBus);
      this.tuned = station;
      this.next = t + 0.035;
      this.tick = 0;
      if (source === "fm") {
        this.sequence();
        // Do not starve the music if a costly WebGL frame misses the audio lookahead.
        this.stereoTimer = window.setInterval(() => this.sequence(), 80);
      }
    }
    this.musicBus.gain.setTargetAtTime(
      source === "off" ? 0 : Math.max(0, Math.min(1, volume)) * this.mixer.music,
      t,
      0.045,
    );
    this.music.gain.setTargetAtTime(source === "fm" ? 1.65 : 0, t, 0.06);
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
    const c = this.ctx,
      o = c.createOscillator(),
      amp = c.createGain();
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
    const c = this.ctx,
      hit = c.createBufferSource(),
      eq = c.createBiquadFilter(),
      amp = c.createGain();
    const duration = snare ? 0.14 : open ? 0.09 : 0.04;
    hit.buffer = this.noise;
    eq.type = snare ? "bandpass" : "highpass";
    eq.frequency.value = snare ? 1200 : 4800;
    eq.Q.value = snare ? 0.9 : 0.6;
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(
      snare ? 0.09 : open ? 0.024 : 0.012,
      t + 0.005,
    );
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    hit.connect(eq).connect(amp).connect(this.music);
    hit.start(t, (this.tick % 16) * 0.17, duration);
  }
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
    const beat = 60 / 140,
      bar = Math.floor(this.tick / 16) % 8,
      n = this.tick % 16;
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
        this.next +=
          this.tuned === 1 ? this.lakeMist(this.next) : this.redline(this.next);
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
      const n = this.tick % 8,
        bar = Math.floor(this.tick / 8) % 8,
        t = this.next;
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
  update(car:Vehicle,camera:PerspectiveCamera,rain:number,wet:number,paused:boolean,
    night:boolean,tunnel:boolean,hand:boolean,phase:number,high:boolean){
    const {clutch,rail,impact}=car;
    const rpm=car.engine?car.rpm:0;
    const speedKmh=Math.hypot(car.v,car.lateral)*3.6;
    const gas=Math.max(car.engineLoad*.67,car.engineTorque/274);
    this.space.update(camera,car.s,tunnel);
    const t = this.ctx.currentTime;
    const movingWindow = !paused && Math.abs(this.windowTarget - this.windowPos) > 0.005;
    if (movingWindow) {
      const dir = Math.sign(this.windowTarget - this.windowPos);
      this.windowPos = Math.max(0, Math.min(1, this.windowPos + dir * 0.012));
    } else if (!paused) {
      this.windowPos = this.windowTarget;
    }
    if (this.windowMotor) {
      this.windowMotor.gain.gain.setTargetAtTime(movingWindow ? 0.022 : 0.0001, t, 0.03);
      this.windowMotor.osc.frequency.setTargetAtTime(this.windowTarget > this.windowPos ? 178 : 208, t, 0.04);
    }
    // Open driver window progressively opens cabin HF filtering & exterior bleed (W05/W06/A05).
    this.cabinFilter.frequency.setTargetAtTime(10500 + this.windowPos * 8500, t, 0.06);
    this.rolling(car,wet,hand,this.mixer.tires,this.mixer.engine,this.mixer.ambience,paused,phase,high,this.windowPos);
    const adjust = (p: AudioParam, value: number, lag = 0.07) =>
      p.setTargetAtTime(value, t, lag);
    adjust(this.bus.gain, paused ? 0 : 0.72);
    // Warm exhaust cutoff opens smoothly with RPM & throttle, thickens inside tunnels.
    const rev = Math.max(0, Math.min(1, rpm / 7500));
    const load = Math.max(0, Math.min(1, gas));
    const m = this.mixer;
    adjust(this.engineGain.gain, 0.78 * m.engine, 0.06);
    adjust(this.exhaustGain.gain, 0.95 * m.exhaust, 0.06);
    adjust(this.exhaust.frequency, (tunnel ? 520 : 250) + rev * 420 + load * 260, 0.08);
    adjust(this.exhaust.Q, tunnel ? 1.6 : 0.75, 0.14);

    const musicVol = this.volume * m.music;
    const speed = Math.abs(speedKmh);
    this.field(night,rain,tunnel,speed,m.ambience,m.rain);
    const idle = Math.max(0, 1 - rpm / 2200);
    const flutter = 1 + (.004 + .014 * idle) * Math.sin(t * 13) + .005 * Math.sin(t * 31);
    this.recorded.update(car,rpm * flutter, load,paused);
    const layerWeights = [
      .21 + .20 * load + .07 * rev,
      .036 + .035 * load,
      .023 + .018 * rev,
      .044 + .041 * load,
      .052 + .026 * load - .025 * rev,
      .026 + .024 * load + .031 * rev * load,
    ];
    const cut = car.revCut ? 0.14 : 1;
    this.layers.forEach(({ tone, level, order }, i) => {
      adjust(tone.frequency, Math.max(12, rpm * flutter * order / 60), .023);
      adjust(level.gain, rpm > 0 ? .42 * layerWeights[i] * cut : 0, car.revCut ? .007 : .034);
    });
    adjust(this.intake.gain, rpm > 0 ? (.019 + .108 * load * rev) * cut * m.engine : 0, car.revCut ? .008 : .05);
    adjust(this.bump.gain, impact * 0.95, 0.012);
    // Subtle 2004 cabin trim rattle driven by heavy bass, high RPM, or road impact.
    const bassRattle = this.stereoSource !== "off" && !paused ? Math.max(0, this.sub - 0.35) * musicVol * 0.035 : 0;
    const rpmRattle = rev > 0.68 ? (rev - 0.68) * 0.032 * m.exhaust : 0;
    adjust(this.rattle.gain, Math.min(0.08, bassRattle + rpmRattle + impact * 0.045 + (car.shiftTime>0?1-clutch:0)*.018*m.engine), 0.05);
    adjust(this.scrape.gain, rail ? Math.min(0.14, speed * 0.004) * m.tires : 0, 0.05);
    adjust(this.air.gain, ((tunnel ? 0.05 : 0.04) * rain + Math.min(0.07, speed ** 2 * 0.0000018)) * m.ambience, 0.08);
    // Steady cabin-muffled rain patter (no harsh per-frame Math.random crackling).
    adjust(this.drops.gain, tunnel ? 0 : rain * 0.034 * m.rain, 0.12);
    // Subtle musical evening cricket chirp only when parked/slow at night outside tunnels.
    if (!paused && night && !tunnel && rain < 0.2 && speed < 35 && m.ambience > 0.05 && t > this.cricketTimer) {
      this.cricketTimer = t + 2.4 + Math.random() * 2.2;
      for (let i = 0; i < 3; i++) {
        const start = t + i * 0.095;
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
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
  }
  passBy(speedKmh: number) {
    const t = this.ctx.currentTime,
      src = this.ctx.createBufferSource(),
      filter = this.ctx.createBiquadFilter(),
      gain = this.ctx.createGain();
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
    const t = this.ctx.currentTime,
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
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
