class Biquad {
  state1 = 0;
  state2 = 0;

  constructor(type, frequency, q) {
    const angle = 2 * Math.PI * frequency / sampleRate;
    const cosine = Math.cos(angle);
    const alpha = Math.sin(angle) / (2 * q);
    this.a1 = -2 * cosine / (1 + alpha);
    this.a2 = (1 - alpha) / (1 + alpha);
    if (type === "highpass") {
      this.b0 = (1 + cosine) / (2 * (1 + alpha));
      this.b1 = -2 * this.b0;
      this.b2 = this.b0;
    } else {
      this.b0 = alpha / (1 + alpha);
      this.b1 = 0;
      this.b2 = -this.b0;
    }
  }

  step(sample) {
    const value = this.b0 * sample + this.state1;
    this.state1 = this.b1 * sample - this.a1 * value + this.state2;
    this.state2 = this.b2 * sample - this.a2 * value;
    return value;
  }
}

class MouthTransient extends AudioWorkletProcessor {
  input = new Biquad("highpass", 135, Math.SQRT1_2);
  bands = [
    new Biquad("bandpass", 380, .90),
    new Biquad("bandpass", 750, 1.45),
    new Biquad("bandpass", 1135, 2.75),
    new Biquad("bandpass", 1600, 2.10),
    new Biquad("bandpass", 2650, 1.05),
    new Biquad("highpass", 4200, Math.SQRT1_2)
  ];
  bandPower = new Float64Array(this.bands.length);
  noise = new Float64Array(this.bands.length).fill(.0009);
  frames = [];
  started = null;
  pending = null;
  reported = -Infinity;
  sensitivity = 50;

  constructor() {
    super();
    this.port.onmessage = ({ data }) => { this.sensitivity = data.sensitivity; };
  }

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples?.length) return true;
    this.bandPower.fill(0);
    let power = 0;
    for (const sample of samples) {
      const value = this.input.step(sample);
      power += value * value;
      for (let band = 0; band < this.bands.length; band++) {
        const output = this.bands[band].step(value);
        this.bandPower[band] += output * output;
      }
    }
    const level = Math.sqrt(power / samples.length);
    const now = currentTime;
    const blockTime = samples.length / sampleRate;
    this.started ??= now;
    const priming = now - this.started < .14;
    const amplitudes = Array.from(this.bandPower, (band) => Math.sqrt(band / samples.length));
    this.frames.push({ now, amplitudes, noise: Array.from(this.noise) });
    for (let band = 0; band < this.bands.length; band++) {
      const amplitude = amplitudes[band];
      const background = this.noise[band];
      const rate = amplitude < background ? .066 : priming ? .060 : .017;
      this.noise[band] = Math.max(.0004, background + (Math.min(amplitude, background * 2.5) - background) * rate);
    }

    const preFrames = Math.ceil(.032 / blockTime);
    const afterFrames = Math.ceil(.028 / blockTime);
    const limit = preFrames + afterFrames + 1;
    if (this.frames.length > limit) this.frames.shift();
    const peak = !priming && this.frames.length === limit ? this.findPeak(preFrames, blockTime) : null;
    const detected = this.pickAttack(peak, now);
    if (detected || now - this.reported >= .045) {
      this.port.postMessage({ level, ...detected });
      this.reported = now;
    }
    // Only analysis runs here. The worklet's output is intentionally silent.
    return true;
  }

  findPeak(index, blockTime) {
    const peak = this.frames[index];
    const centerWindow = Math.ceil(.011 / blockTime);
    const shoulders = Math.ceil(.016 / blockTime);
    const minimum = .010 * Math.pow(.08, this.sensitivity / 100);
    const contrast = 3.45 - this.sensitivity * .014;
    if (!peak.amplitudes.some((amplitude, band) => amplitude >= Math.max(minimum, peak.noise[band] * contrast))) {
      return null;
    }
    // Compare each band against both its adaptive floor and the sound just before the attack.
    const left = this.frames.slice(0, index - shoulders + 1);
    const right = this.frames.slice(index + shoulders);
    const neighborhood = this.frames.slice(index - centerWindow, index + centerWindow + 1);
    const before = this.bands.map((_, band) => left.reduce((total, frame) =>
      total + frame.amplitudes[band], 0) / left.length);
    const background = this.bands.map((_, band) => Math.max(peak.noise[band], before[band] * .82));
    let winner = -1;
    let strongest = 0;
    for (let band = 0; band < this.bands.length; band++) {
      const amplitude = peak.amplitudes[band];
      const floor = background[band];
      if (amplitude < Math.max(minimum, floor * contrast)) continue;
      if (neighborhood.some((frame) => frame.amplitudes[band] > amplitude)) continue;
      const tail = right.reduce((total, frame) => total + frame.amplitudes[band], 0) / right.length;
      if (tail > Math.max(floor * 1.6, amplitude * .66)) continue;
      const strength = amplitude / Math.max(floor, minimum * .65);
      if (strength > strongest) {
        strongest = strength;
        winner = band;
      }
    }
    if (winner === -1) return null;

    const shape = this.bands.map(() => 0);
    let energy = 0, maxPower = 0;
    for (const frame of this.frames) {
      const time = frame.now - peak.now;
      if (time < -.010 || time > .020) continue;
      let power = 0;
      for (let band = 0; band < shape.length; band++) {
        const excess = Math.max(0, frame.amplitudes[band] ** 2 - (background[band] * 1.36) ** 2);
        shape[band] += excess;
        power += excess;
      }
      maxPower = Math.max(maxPower, power);
      energy += power;
    }
    if (!maxPower || energy / maxPower * blockTime > .026) return null;
    const upper = (shape[3] + shape[4] + shape[5]) / energy;
    return {
      time: peak.now - .004,
      quality: Math.sqrt(maxPower * strongest) * (.72 + upper * .75),
      contrast: strongest,
      features: [...shape.map((value) => value / energy), Math.min(1, energy / maxPower * blockTime / .035)]
    };
  }

  pickAttack(peak, now) {
    // One mouth sound often peaks in several bands. Keep its strongest attack.
    let ready = null;
    if (peak) {
      if (!this.pending || peak.time - this.pending.from > .048) {
        ready = this.pending?.peak;
        this.pending = { from: peak.time, peak };
      } else if (peak.quality > this.pending.peak.quality) {
        this.pending.peak = peak;
      }
    }
    if (!ready && this.pending && now - this.pending.from >= .081) {
      ready = this.pending.peak;
      this.pending = null;
    }
    return ready;
  }
}

registerProcessor("mouth-transient", MouthTransient);
