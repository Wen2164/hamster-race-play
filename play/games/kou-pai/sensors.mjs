const weights = [1.3, 1.0, .42, .35];
const kinds = ["lip", "click"];

function distance(a, b) {
  return Math.sqrt(a.reduce((total, value, index) =>
    total + weights[index] * (value - b[index]) ** 2, 0));
}

export function fitSoundProfile(samples) {
  if (!kinds.every((kind) => samples[kind].length === 3)) return null;
  const profile = {};
  for (const kind of kinds) {
    const center = weights.map((_, i) => samples[kind].map((features) => features[i]).sort((a, b) => a - b)[1]);
    const spread = Math.max(...samples[kind].map((features) => distance(center, features)));
    profile[kind] = { center, spread };
  }
  const separation = distance(profile.lip.center, profile.click.center);
  if (separation < Math.max(.10, Math.max(profile.lip.spread, profile.click.spread) * 1.35)) return null;
  return profile;
}

export function isSoundProfile(profile) {
  return kinds.every((kind) => {
    const entry = profile?.[kind];
    return Array.isArray(entry?.center) &&
      entry.center.length === weights.length &&
      entry.center.every((value) => Number.isFinite(value) && value >= 0 && value <= 1) &&
      Number.isFinite(entry.spread) && entry.spread >= 0 && entry.spread <= 2;
  });
}

function classify(features, profile) {
  if (!profile) {
    const [bright, bass, duration] = features;
    return bright * 1.4 - bass * .82 - duration * .15 > .11 ? "click" : "lip";
  }
  const lipDistance = distance(features, profile.lip.center);
  const clickDistance = distance(features, profile.click.center);
  const kind = lipDistance < clickDistance ? "lip" : "click";
  const separation = distance(profile.lip.center, profile.click.center);
  const limit = Math.max(.20, profile[kind].spread * 2.5, separation * .53);
  return Math.min(lipDistance, clickDistance) <= limit ? kind : null;
}

export class MouthSensors {
  stream = null;
  sensitivity = 50;
  profile = null;
  generation = 0;

  constructor(callbacks) {
    this.callbacks = callbacks;
  }

  async enable(audio) {
    if (!navigator.mediaDevices?.getUserMedia || !audio.audioWorklet) {
      throw new DOMException("Microphone processing unavailable", "NotSupportedError");
    }
    const generation = ++this.generation;
    const resumed = audio.resume().then(() => true, () => false);
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: false, autoGainControl: false }
    });
    try {
      if (!await resumed) throw new Error("无法启动浏览器音频");
      this.workletModule ||= audio.audioWorklet.addModule(new URL("transient-worklet.js?v=3", import.meta.url))
        .catch((error) => { this.workletModule = null; throw error; });
      await this.workletModule;
      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      this.worklet = new AudioWorkletNode(audio, "mouth-transient", { outputChannelCount: [1] });
      this.micSource = audio.createMediaStreamSource(stream);
      this.worklet.port.onmessage = ({ data }) => {
        if (this.stream !== stream) return;
        this.callbacks.level(data.level);
        if (data.features) {
          const at = performance.now() + (data.time - audio.currentTime) * 1000;
          const lane = classify(data.features, this.profile);
          this.callbacks.sound(data.features, lane, at);
        }
      };
      this.setSensitivity(this.sensitivity);
      this.micSource.connect(this.worklet).connect(audio.destination);
      stream.getTracks().forEach((track) => track.addEventListener("ended", () => {
        if (this.stream !== stream) return;
        this.stop();
        this.callbacks.ended();
      }, { once: true }));
    } catch (error) {
      if (this.stream === stream) this.stop();
      else stream.getTracks().forEach((track) => track.stop());
      throw error;
    }
  }

  setSensitivity(value) {
    this.sensitivity = value;
    this.worklet?.port.postMessage({ sensitivity: value });
  }

  stop() {
    this.generation++;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.micSource?.disconnect();
    this.worklet?.disconnect();
    this.worklet?.port.close();
    this.worklet = null;
    this.micSource = null;
    this.callbacks.level(0);
  }
}
