// Right-hand seat. Near door arrives first, far door crosses the dashboard.
export function speakers(c: AudioContext, input: AudioNode, output: AudioNode) {
  const band = (type: BiquadFilterType, hz: number, db = 0) => {
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.gain.value = db;
    f.Q.value = .85;
    return f;
  };
  const split = c.createChannelSplitter(2);
  input.connect(band("highpass", 43)).connect(band("peaking", 125, 2.6))
    .connect(band("peaking", 2450, -1.7)).connect(band("lowpass", 11300)).connect(split);
  function path(side: number, pan: number, ms: number, gain: number, hz: number) {
    const delay = c.createDelay(.05), p = c.createStereoPanner(), level = c.createGain();
    delay.delayTime.value = ms / 1000;
    p.pan.value = pan;
    level.gain.value = gain;
    split.connect(delay, side).connect(band("lowpass", hz)).connect(level).connect(p).connect(output);
  }
  path(0, -.76, 2.48, .82, 8900);
  path(1, .69, 2.1, .85, 10300);
  // Windscreen bounce and softer reflections from the rear shelf.
  path(0, .26, 6.3, .16, 5000);
  path(1, -.34, 5.2, .15, 4600);
  path(0, -.48, 13.2, .09, 2800);
  path(1, .56, 15.7, .08, 3100);
}
