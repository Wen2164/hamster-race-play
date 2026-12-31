class MouthTransient extends AudioWorkletProcessor {
  bass = 0;
  lowPass = 0;
  bassStep = 1 - Math.exp(-2 * Math.PI * 740 / sampleRate);
  lowPassStep = 1 - Math.exp(-2 * Math.PI * 2300 / sampleRate);
  envelope = 0;
  floor = .0015;
  candidate = null;
  latest = -Infinity;
  reported = -Infinity;
  sensitivity = 50;
  waitingForQuiet = false;

  constructor() {
    super();
    this.port.onmessage = ({ data }) => { this.sensitivity = data.sensitivity; };
  }

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (!samples?.length) return true;
    let power = 0;
    let highPower = 0;
    let bassPower = 0;
    let peak = 0;

    for (const sample of samples) {
      this.bass += (sample - this.bass) * this.bassStep;
      this.lowPass += (sample - this.lowPass) * this.lowPassStep;
      peak = Math.max(peak, Math.abs(sample));
      power += sample * sample;
      highPower += (sample - this.lowPass) ** 2;
      bassPower += this.bass * this.bass;
    }
    const level = Math.sqrt(power / samples.length);
    const now = currentTime;
    const threshold = Math.max(.024 * Math.pow(.105, this.sensitivity / 100), this.floor * 3.6);
    const oldEnvelope = this.envelope;
    this.envelope = this.envelope * .83 + level * .17;
    let completed = null;

    if (level < threshold * .7) this.waitingForQuiet = false;
    if (!this.candidate && !this.waitingForQuiet && now - this.latest > .105 &&
        level > threshold && level > oldEnvelope * 2.0 && peak > threshold * 1.6) {
      this.candidate = { time: now, total: 0, high: 0, low: 0, tail: 0, max: 0, quietBlocks: 0 };
      this.waitingForQuiet = true;
    }

    if (this.candidate) {
      const pulse = this.candidate;
      const age = now - pulse.time;
      pulse.total += power;
      pulse.high += highPower;
      pulse.low += bassPower;
      pulse.max = Math.max(pulse.max, power);
      if (age > .008) pulse.tail += power;
      pulse.quietBlocks = power < Math.max(threshold ** 2 * samples.length * .36, pulse.max * .045)
        ? pulse.quietBlocks + 1 : 0;
      if (age > .061) {
        this.candidate = null;
      } else if (pulse.quietBlocks >= 2) {
        const high = pulse.high / pulse.total;
        if (high >= .012) {
          const duration = pulse.total / pulse.max * samples.length / sampleRate;
          completed = {
            time: pulse.time,
            features: [Math.min(1, high), Math.min(1, pulse.low / pulse.total),
              Math.min(1, duration / .026), Math.min(1, pulse.tail / pulse.total)]
          };
          this.latest = now;
        }
        this.candidate = null;
      }
    }

    if (!this.candidate && level < threshold * .85) {
      this.floor = Math.max(.001, this.floor * .995 + level * .005);
    }
    if (completed || now - this.reported > .045) {
      this.port.postMessage({ level, ...completed });
      this.reported = now;
    }
    // The processor deliberately leaves its output silent.
    return true;
  }
}

registerProcessor("mouth-transient", MouthTransient);
