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
  bass = new Biquad("bandpass", 410, .82);
  middle = new Biquad("bandpass", 1160, 1.52);
  treble = new Biquad("highpass", 2700, Math.SQRT1_2);
  envelope = 0;
  floor = .0015;
  started = null;
  pulse = null;
  lastStrongPeak = -Infinity;
  reported = -Infinity;
  sensitivity = 50;

  constructor() {
    super();
    this.port.onmessage = ({ data }) => { this.sensitivity = data.sensitivity; };
  }

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples?.length) return true;
    let power = 0, low = 0, mid = 0, high = 0;
    for (const sample of samples) {
      const value = this.input.step(sample);
      power += value * value;
      low += this.bass.step(value) ** 2;
      mid += this.middle.step(value) ** 2;
      high += this.treble.step(value) ** 2;
    }
    const level = Math.sqrt(power / samples.length);
    const now = currentTime;
    this.started ??= now;
    const priming = now - this.started < .16;
    const previousLevel = this.envelope;
    this.envelope += (level - this.envelope) * .19;
    const ratio = 3.35 - this.sensitivity * .016;
    const minimum = .017 * Math.pow(.08, this.sensitivity / 100);
    const threshold = Math.max(minimum, this.floor * ratio);
    let detected = null;

    if (!priming && !this.pulse && now - this.lastStrongPeak > .105 &&
        level > threshold && level > previousLevel * 1.42) {
      this.pulse = {
        began: now, peakTime: now, peakLevel: 0, threshold, floor: this.floor,
        power: 0, low: 0, mid: 0, high: 0, quietFor: 0
      };
    }
    const pulse = this.pulse;
    if (pulse) {
      const blockTime = samples.length / sampleRate;
      const age = now - pulse.began;
      if (level > pulse.peakLevel) {
        pulse.peakLevel = level;
        pulse.peakTime = now;
      }
      if (level > Math.max(pulse.floor * 1.45, pulse.peakLevel * .18)) {
        pulse.power += power;
        pulse.low += low;
        pulse.mid += mid;
        pulse.high += high;
      }
      if (level < Math.max(pulse.floor * 1.55, pulse.peakLevel * .29)) {
        pulse.quietFor += blockTime;
      } else {
        pulse.quietFor = 0;
      }
      const settled = age >= .050 && pulse.quietFor >= .010;
      const timedOut = age >= .096 && (now - pulse.peakTime >= .014 || age >= .118);
      if (settled || timedOut) {
        const decayed = settled || level < pulse.peakLevel * .37;
        const duration = pulse.power / (sampleRate * pulse.peakLevel ** 2);
        const strength = pulse.peakLevel / pulse.threshold;
        if (decayed && duration < .038 && strength >= 1.68) {
          if (strength >= 2.5) this.lastStrongPeak = pulse.peakTime;
          detected = {
            // Use the main attack for rhythm timing, even when a softer noise started the detection.
            time: Math.max(pulse.began, pulse.peakTime - .006),
            features: [Math.min(1, pulse.low / pulse.power), Math.min(1, pulse.mid / pulse.power),
              Math.min(1, pulse.high / pulse.power),
              Math.min(1, duration / .038)]
          };
        }
        this.pulse = null;
      }
    } else {
      const adaptation = level < this.floor ? .045 : priming ? .027 : .008;
      this.floor = Math.max(.0008, this.floor + (Math.min(level, this.floor * 2.5) - this.floor) * adaptation);
    }

    if (detected || now - this.reported >= .045) {
      this.port.postMessage({ level, ...detected });
      this.reported = now;
    }
    // Only analysis runs here. The worklet's output is intentionally silent.
    return true;
  }
}

registerProcessor("mouth-transient", MouthTransient);
