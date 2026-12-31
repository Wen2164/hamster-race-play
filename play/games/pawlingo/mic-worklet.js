class PawlingoInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(2048);
    this.used = 0;
    this.finished = false;
    this.port.onmessage = () => {
      this.finished = true;
      this.send();
      this.port.postMessage({ complete: true });
    };
  }

  send() {
    if (!this.used) return;
    const samples = this.buffer.slice(0, this.used);
    this.used = 0;
    this.port.postMessage({ samples }, [samples.buffer]);
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel || this.finished) return !this.finished;
    for (let offset = 0; offset < channel.length;) {
      const length = Math.min(this.buffer.length - this.used, channel.length - offset);
      this.buffer.set(channel.subarray(offset, offset + length), this.used);
      this.used += length;
      offset += length;
      if (this.used === this.buffer.length) this.send();
    }
    return true;
  }
}

registerProcessor("pawlingo-input", PawlingoInput);
