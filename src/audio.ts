import{warmPlates,toBuffer}from'./sound-plates';
import {chamberMotor} from "./motor-bank";
import {motor as recordedMotor} from "./motor";
import {fields as fieldRecordings} from "./field-audio";
import buckleUrl from "./samples/buckle.wav?inline";
import type {Vehicle} from "./vehicle";
import {CabinAcoustics,noContacts,type AcousticContacts} from "./cabin-acoustics";
import {coupeSpeakers} from "./stereo-field";
/** Realistic muffled in-cabin 4-cyl combustion-pulse engine, 5-band JDM stereo EQ, 6-ch mixer & recorder tap. */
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

/**
 * Generates a seamlessly looping 4-cylinder 4-stroke combustion pulse buffer
 * recorded at reference 2200 RPM (f0 = 73.333 Hz firing frequency = 2 pulses/rev).
 * Using overlapped soft-damped exhaust pulses instead of raw sawtooth oscillators
 * yields a natural warm mechanical purr with zero synth buzz or tinnitus whine.
 */
function buildCombustionBuffer(ctx: AudioContext, loadLayer: boolean): AudioBuffer {
  const sr = ctx.sampleRate;
  const refRpm = 2200;
  const firingHz = (refRpm / 60) * 2; // 73.333 Hz
  // Exact integer number of 4-cylinder full cycles (16 pulses = 4 engine cycles) for click-free loop!
  const pulses = 16;
  const duration = pulses / firingHz;
  const len = Math.max(1024, Math.round(sr * duration));
  const buf = ctx.createBuffer(1, len, sr);
  const data = buf.getChannelData(0);

  // Subtle uneven cylinder-to-cylinder exhaust runner signature (real header feel).
  const cylAmp = [1.0, 0.90, 1.07, 0.94];
  const period = len / pulses;

  for (let p = 0; p < pulses; p++) {
    const start = p * period;
    const amp = cylAmp[p % 4];
    const widthMs = loadLayer ? 6.5 : 10.5;
    const pulseSamples = Math.min(len, Math.round((widthMs / 1000) * sr));
    for (let k = 0; k < pulseSamples; k++) {
      const t = k / sr;
      const env = Math.exp(-t / (loadLayer ? 0.0022 : 0.0038)) * (1 - Math.exp(-t / 0.00045));
      // Soft damped exhaust thump + subtle mid throat resonance (no harsh high-freq buzz).
      const body = loadLayer
        ? Math.sin(2 * Math.PI * (240 + 180 * Math.exp(-t * 240)) * t) * 0.72 +
          Math.sin(2 * Math.PI * 118 * t) * 0.28
        : Math.sin(2 * Math.PI * (128 + 85 * Math.exp(-t * 160)) * t) * 0.78 +
          Math.sin(2 * Math.PI * 64 * t) * 0.34;
      // Tiny mechanical combustion puff texture.
      const puff = (Math.random() * 2 - 1) * (loadLayer ? 0.14 : 0.06) * Math.exp(-t / 0.0016);
      const idx = Math.floor(start + k) % len;
      data[idx] += amp * env * (body + puff);
    }
  }

  // Soft-normalize & remove DC offset so playback loops seamlessly at any RPM.
  let mean = 0;
  for (let i = 0; i < len; i++) mean += data[i];
  mean /= len;
  let peak = 0.0001;
  for (let i = 0; i < len; i++) {
    data[i] -= mean;
    const a = Math.abs(data[i]);
    if (a > peak) peak = a;
  }
  const scale = 0.72 / peak;
  for (let i = 0; i < len; i++) data[i] *= scale;
  return buf;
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
  private space:CabinAcoustics;
  private chambers:ReturnType<typeof chamberMotor>;
  private recorded:ReturnType<typeof recordedMotor>;
  private recordedReady=false;
  private recordedOut:GainNode;
  private recordedTail:GainNode;
  private field:ReturnType<typeof fieldRecordings>;
  private fieldReady=false;
  private buckleBuf:AudioBuffer|null=null;
  private bucklePlayed=false;
  private fallbackBlock:GainNode;
  private lastWetness=0;private passMix=0;
  get acousticEngine(){return this.recordedReady?"recorded S2000 9-band WAV":this.chambers.ready?"continuous four chambers":"native buffer fallback";}
  private fmTimer=0;private wantsFM=false;
  private tuned = 0;
  private noise: AudioBuffer;
  private static pending:AudioContext|null=null;
  private ctx:AudioContext = Sound.pending ?? new AudioContext();
  static fromContext(ctx:AudioContext){Sound.pending=ctx;try{return new Sound()}finally{Sound.pending=null}}
  private bus = this.ctx.createGain();
  private cabinFilter = this.ctx.createBiquadFilter();
  private recordDest:MediaStreamAudioDestinationNode|null = null;
  private recordBus:AudioNode|null=null;
  private musicBus = this.ctx.createGain();
  private music = this.ctx.createGain();
  private musicEQNodes: BiquadFilterNode[] = [];
  private subFilter = this.ctx.createBiquadFilter();
  private panner = this.ctx.createStereoPanner();
  private setFader:(x:number,smooth?:boolean)=>void;
  private mediaAttached = false;

  // Dual-layer real combustion-pulse engine synth (warm idle/cruise + load throat layer).
  private idleSrc: AudioBufferSourceNode;
  private loadSrc: AudioBufferSourceNode;
  private idleGain = this.ctx.createGain();
  private loadGain = this.ctx.createGain();
  private exhaustRes = this.ctx.createBiquadFilter();
  private exhaustLP = this.ctx.createBiquadFilter();
  private engineGain = this.ctx.createGain();
  private intakeFilter: BiquadFilterNode;
  private intake: GainNode;
  private squealFilter: BiquadFilterNode;
  private squeal: GainNode;
  private prevGas = 0;
  private prevGear = 1;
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
    void c.resume().catch(()=>{});
    this.bus.gain.value = 0.001;
    this.cabinFilter.type = "lowpass";
    this.cabinFilter.frequency.value = 9800;
    this.cabinFilter.Q.value = 0.45;
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 14;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.005;
    limiter.release.value = 0.1;
    const subsonic=c.createBiquadFilter();subsonic.type='highpass';subsonic.frequency.value=27;subsonic.Q.value=.66;
    this.bus.connect(subsonic).connect(this.cabinFilter).connect(limiter);
    limiter.connect(c.destination);
    this.recordBus=limiter;
    this.space=new CabinAcoustics(c,this.bus);this.chambers=chamberMotor(c,this.space.ext);
    this.recordedOut=c.createGain();this.recordedOut.gain.value=.58;this.recordedOut.connect(this.space.ext);
    this.recordedTail=c.createGain();this.recordedTail.gain.value=.46;this.recordedTail.connect(this.space.ext);
    this.recorded=recordedMotor(c,this.recordedOut,this.recordedTail,this.bus);
    void this.recorded.loaded.then(()=>{this.recordedReady=true;}).catch(()=>{});
    const fieldL=c.createStereoPanner(),fieldR=c.createStereoPanner();
    fieldL.pan.value=-.65;fieldR.pan.value=.65;
    fieldL.connect(this.bus);fieldR.connect(this.bus);
    this.field=fieldRecordings(c,fieldL,fieldR);
    void this.field.loaded.then(()=>{this.fieldReady=true;}).catch(()=>{});
    void c.decodeAudioData(Uint8Array.from(atob(buckleUrl.split(",")[1]),ch=>ch.charCodeAt(0)).buffer)
      .then(buf=>{this.buckleBuf=buf;}).catch(()=>{});
    this.fallbackBlock=c.createGain();this.fallbackBlock.gain.value=0;

    // AOZORA 2004 stereo bus -> 5-band graphic EQ -> sub shelf -> L/R balance -> cabin bus.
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
    head.connect(this.subFilter).connect(this.panner);this.setFader=coupeSpeakers(c,this.panner,this.bus);this.setFader(-.18,false);
    this.music.gain.value = 0;
    this.music.connect(this.musicBus);

    // Dual-layer seamless combustion loops pitch-shifted directly by RPM / 2200.
    this.idleSrc = c.createBufferSource();
    this.idleSrc.buffer = buildCombustionBuffer(c, false);
    this.idleSrc.loop = true;
    this.loadSrc = c.createBufferSource();
    this.loadSrc.buffer = buildCombustionBuffer(c, true);
    this.loadSrc.loop = true;

    this.exhaustRes.type = "peaking";
    this.exhaustRes.frequency.value = 135;
    this.exhaustRes.Q.value = 1.6;
    this.exhaustRes.gain.value = 4.5;

    this.exhaustLP.type = "lowpass";
    this.exhaustLP.frequency.value = 280;
    this.exhaustLP.Q.value = 0.65;

    this.idleGain.gain.value = 0;
    this.loadGain.gain.value = 0;
    this.engineGain.gain.value = 0;

    this.idleSrc.connect(this.idleGain).connect(this.exhaustRes);
    this.loadSrc.connect(this.loadGain).connect(this.exhaustRes);
    this.exhaustRes.connect(this.exhaustLP).connect(this.engineGain).connect(this.space.ext);
    const mechanicalHP=c.createBiquadFilter();mechanicalHP.type="highpass";mechanicalHP.frequency.value=210;mechanicalHP.Q.value=.64;
    this.idleGain.connect(mechanicalHP);this.loadGain.connect(mechanicalHP);mechanicalHP.connect(this.fallbackBlock).connect(this.space.ext);
    this.idleSrc.start();
    this.loadSrc.start();

    const plates=warmPlates();const noise=(this.noise=plates?toBuffer(c,plates.noise,plates.sr):c.createBuffer(2,4*Math.min(32000,c.sampleRate),Math.min(32000,c.sampleRate)));
    // Soft pink-filtered noise buffer.
    for (let i = 0; !plates && i < 2; i++) {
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
    const intakeNode = wash("bandpass", 560, 1.0);
    this.intakeFilter = intakeNode.filter;
    this.intake = intakeNode.gain;
    const squealNode = wash("bandpass", 1320, 4.8);
    this.squealFilter = squealNode.filter;
    this.squeal = squealNode.gain;
    this.scrape = wash("bandpass", 880, 1.5).gain;
    this.bump = wash("lowpass", 120, 1.1).gain;
    this.rattle = wash("bandpass", 210, 3.0).gain;
    this.road = wash("lowpass", 220, 0.7).gain;
    this.drops = wash("bandpass", 1420, 0.75).gain;
    this.air = wash("lowpass", 460, 0.6).gain;
    // Music must continue between expensive GPU frames; UI can mute it instantly.
    this.fmTimer=window.setInterval(()=>{if(!this.wantsFM||c.state!=="running")return;this.sequence();},110);
  }

  get recordStream() {
    if(!this.recordDest&&this.recordBus){try{this.recordDest=this.ctx.createMediaStreamDestination();this.recordBus.connect(this.recordDest)}catch{return null}}
    return this.recordDest?.stream??null;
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
  applyEQ(bands: number[], sub: number, balance: number,fader=-.18) {
    this.eq = bands.slice(0, 5);
    this.sub = Math.max(0, Math.min(1, sub));
    this.balance = Math.max(-1, Math.min(1, balance));
    const t = this.ctx.currentTime;
    this.musicEQNodes.forEach((node, i) => {
      node.gain.setTargetAtTime(Math.max(-10, Math.min(10, this.eq[i] || 0)), t, 0.04);
    });
    this.subFilter.gain.setTargetAtTime(this.sub * 7.5, t, 0.05);
    this.panner.pan.setTargetAtTime(this.balance, t, 0.04);this.setFader(fader);
  }

  // Gentle pneumatic air release (no harsh synthetic bang).
  private blowOff(boost: number) {
    const t = this.ctx.currentTime;
    if (t - this.lastBov < 0.45) return;
    this.lastBov = t;
    const src = this.ctx.createBufferSource();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    src.buffer = this.noise;
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1950 + boost * 800, t);
    bp.frequency.exponentialRampToValueAtTime(980, t + 0.19);
    bp.Q.value = 1.6;
    const amp = Math.min(0.055, 0.025 + boost * 0.03) * this.mixer.engine;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
    src.connect(bp).connect(g).connect(this.bus);
    src.start(t, Math.random() * 2, 0.24);
  }

  private radioWaves=new Map<string,PeriodicWave>();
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
    const band=midi<51?"bass":wave==="triangle"?"keys":midi>70?"lead":"pad";
    let timbre=this.radioWaves.get(band);
    if(!timbre){const partials=band==="bass"?[0,1,.32,.13,.06,.024]:band==="keys"?[0,1,.24,.21,.045,.060,.02]:band==="lead"?[0,1,.19,.085,.047,.021,.013]:[0,1,.11,.075,.039,.02];timbre=c.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials));this.radioWaves.set(band,timbre);}
    o.setPeriodicWave(timbre);
    const hz = 440 * 2 ** ((midi - 69) / 12);
    o.frequency.setValueAtTime(hz, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(hz * slide, t + duration);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(volume, t + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    const tone=c.createBiquadFilter();tone.type="lowpass";tone.Q.value=.57;
    tone.frequency.setValueAtTime(band==="bass"?780:band==="keys"?3300:band==="pad"?1190:2600,t);
    tone.frequency.exponentialRampToValueAtTime(band==="bass"?275:band==="keys"?690:band==="pad"?770:1190,t+duration);
    o.connect(tone).connect(amp);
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
    const horizon=this.ctx.currentTime+.3;let budget=12;
    if (this.tuned !== 0) {
      this.next = Math.max(this.next, this.ctx.currentTime + 0.005);
      while (budget-->0 && this.next < horizon) {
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
    while (budget-->0 && this.next < horizon) {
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
    contacts:AcousticContacts=noContacts,
    carState?:Vehicle,
  ) {
    const c = this.ctx;
    const active = !paused || (preview && radioOn);
    if (active && c.state === "suspended") void c.resume().catch(() => {});
    const t = c.currentTime;
    const adjust = (p: AudioParam, value: number, lag = 0.06) =>
      p.setTargetAtTime(value, t, lag);
    const driving = !paused;
    adjust(this.bus.gain, active ? 0.88 : 0);

    const rev = Math.max(0, Math.min(1, rpm / 7500));
    const load = Math.max(0, Math.min(1, gas));
    const b = Math.max(0, Math.min(1, boost));
    const m = this.mixer;this.passMix=driving?m.ambience:0;this.lastWetness=rain;
    this.space.update(contacts,speedKmh,rain,slip,impact,gear,driving,rpm>50,night,tunnel,m);

    // Brief smooth upshift dip + quiet pneumatic air puff on boost lift.
    if (driving && gear > this.prevGear && this.prevGear >= 1 && rpm > 2600) {
      this.shiftDipUntil = t + 0.1;
      if (b > 0.35) this.blowOff(b);
    }
    this.prevGear = gear;

    if (driving && this.prevGas > 0.5 && load < 0.15 && b > 0.35) {
      this.blowOff(b);
    }
    this.prevGas = load;

    const shiftDip = t < this.shiftDipUntil ? 0.42 : 1.0;
    const engineRunning = driving && rpm > 50;

    // Reference buffer was rendered at 2200 RPM -> natural continuous pitch shift across whole tach!
    const rate = Math.max(0.32, Math.min(3.5, rpm / 2200));
    adjust(this.idleSrc.playbackRate, rate, 0.035);
    adjust(this.loadSrc.playbackRate, rate, 0.035);

    // Cross-fade warm idle rumble -> load throat smoothly as throttle & RPM rise.
    adjust(this.idleGain.gain, engineRunning ? (0.85 - 0.35 * load) : 0, 0.05);
    adjust(this.loadGain.gain, engineRunning ? (0.12 + 0.85 * load * (0.35 + 0.65 * rev)) : 0, 0.05);

    // Prefer real recorded Honda S2000 9-band WAV bank + PDSounds ignition samples!
    // Mute synthetic worklet & pulse buffer once recorded WAV bank finishes decoding.
    const useRec=this.recordedReady&&!!carState;
    const synthFallback=useRec?0:1;
    const fallback=this.chambers.ready||useRec?0:1;
    if(carState){
      const effLoad=Math.max(load,carState.engineLoad);
      this.recordedOut.gain.setTargetAtTime(useRec?0.58*m.engine:0,t,0.04);
      this.recordedTail.gain.setTargetAtTime(useRec?0.46*m.exhaust:0,t,0.04);
      this.recorded.update(carState,rpm,effLoad,paused);
    }else{
      this.recordedOut.gain.setTargetAtTime(0,t,0.04);
      this.recordedTail.gain.setTargetAtTime(0,t,0.04);
    }
    this.chambers.update(rpm,load,b,engineRunning&&!useRec,m.engine*shiftDip*synthFallback,m.exhaust*shiftDip*synthFallback);
    const bodyVol=engineRunning?(0.19+.23*load+.11*rev)*shiftDip*m.exhaust*fallback:0;
    adjust(this.fallbackBlock.gain,engineRunning?(.13+.16*load+.09*rev)*shiftDip*m.engine*fallback:0,.06);
    adjust(this.engineGain.gain, bodyVol, 0.05);
    adjust(this.exhaustLP.frequency, (tunnel ? 420 : 260) + rev * 420 + load * 280, 0.07);
    adjust(this.exhaustLP.Q, tunnel ? 1.25 : 0.65, 0.12);
    adjust(this.exhaustRes.frequency, tunnel ? 165 : 128 + rev * 48, 0.09);
    adjust(this.exhaustRes.gain, tunnel ? 7.5 : 4.2 + load * 2.0, 0.09);

    // Subtle air intake rush (NO screaming continuous sine oscillator!).
    adjust(this.intakeFilter.frequency, 520 + rev * 680 + load * 220, 0.08);
    adjust(this.intake.gain, engineRunning ? (0.005 + 0.026 * load * (0.3 + 0.7 * rev)) * m.engine : 0, 0.06);

    // Music stereo station switching & comfortable balance alongside engine.
    if (this.tuned !== this.station) {
      const outgoing=this.music;outgoing.gain.setTargetAtTime(0,t,.025);setTimeout(()=>{outgoing.disconnect()},400);
      this.music = c.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.musicBus);
      this.tuned = this.station;
      this.next = t + 0.04;
      this.tick = 0;
    }
    const musicVol = Math.max(0, Math.min(1, this.volume)) * m.music;
    adjust(this.musicBus.gain, radioOn && active ? musicVol : 0, 0.06);
    // Matched broadcast trims: the sustained Lake Mist chord and Redline kit
    // measured 8–10 dB above After Rain at the same knob setting.
    const stationTrim=[3.62,1.45,1.84][this.tuned]??2;
    adjust(this.music.gain,synthOn&&active?stationTrim:0,.08);

    const speed = Math.abs(speedKmh);
    const slipLevel = Math.max(0, Math.min(1, (slip - 0.13) / 0.25));
    adjust(this.squealFilter.frequency, 1180 + slipLevel * 480 + Math.min(350, speed * 2.2), 0.05);
    adjust(this.squeal.gain, driving && speed > 18 ? slipLevel * (rain > 0.2 ? 0.016 : 0.046) * m.tires : 0, 0.05);

    adjust(this.bump.gain, driving ? impact * 0.20 * m.tires : 0, 0.012);
    const bassRattle = radioOn && driving ? Math.max(0, this.sub - 0.35) * musicVol * 0.024 : 0;
    const rpmRattle = driving && rev > 0.72 ? (rev - 0.72) * 0.018 * m.exhaust : 0;
    adjust(this.rattle.gain, driving ? Math.min(0.05, bassRattle + rpmRattle + impact * 0.018 * m.tires) : 0, 0.05);
    adjust(this.scrape.gain, driving && rail ? Math.min(0.11, speed * 0.003) * m.tires : 0, 0.05);
    adjust(this.road.gain, driving ? Math.min(0.10, speed * 0.0009) * (1 + 0.18 * rain) * m.tires : 0, 0.08);
    adjust(this.air.gain, driving ? ((tunnel ? 0.03 : 0.02) * rain + Math.min(0.044, speed ** 2 * 0.0000012)) * m.ambience : 0, 0.08);
    // Real field recordings: PDSounds rain shower + Cory higurashi Japanese evening cicadas.
    this.field(night,rain,tunnel,speed,driving?m.ambience:0,driving?m.rain:0);
    adjust(this.drops.gain, driving && !tunnel && !this.fieldReady ? rain * 0.012 * m.rain : 0, 0.12);
    // Keep synthetic cricket sine oscillators muted whenever real higurashi field recording is ready.
    if (!this.fieldReady && driving && night && !tunnel && rain < 0.2 && speed < 35 && m.ambience > 0.05 && t > this.cricketTimer) {
      this.cricketTimer = t + 2.4 + Math.random() * 2.2;
      for (let i = 0; i < 3; i++) {
        const start = t + i * 0.095;
        const o = c.createOscillator(), g = c.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(3850, start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.004 * m.ambience, start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.065);
        o.connect(g).connect(this.bus);
        o.start(start);
        o.stop(start + 0.07);
      }
    }
    this.wantsFM=synthOn&&active;if(this.wantsFM)this.sequence();
  }

  playBuckle(){
    if(this.bucklePlayed||!this.buckleBuf)return;
    this.bucklePlayed=true;
    const src=this.ctx.createBufferSource(),g=this.ctx.createGain();
    src.buffer=this.buckleBuf;g.gain.value=.34*this.mixer.ambience;
    src.connect(g).connect(this.bus);src.start();
  }
  passBy(speedKmh:number){this.space.pass(Math.abs(speedKmh),this.lastWetness,this.passMix);}
  indicator(on:boolean){this.space.indicator(on);}
  dispose() {
    clearInterval(this.fmTimer);void this.ctx.close();
  }
}
