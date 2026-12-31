const weights = [1.0, 1.4, .8, .34];
const kinds = ["lip", "click"];

function distance(a, b) {
  return Math.sqrt(a.reduce((total, value, index) =>
    total + weights[index] * (value - b[index]) ** 2, 0));
}

function validFeatures(features) {
  return Array.isArray(features) && features.length === weights.length &&
    features.every((value) => Number.isFinite(value) && value >= 0 && value <= 1);
}

export function isSoundProfile(profile) {
  return kinds.every((kind) =>
    Array.isArray(profile?.[kind]) && profile[kind].length === 3 && profile[kind].every(validFeatures));
}

export function fitSoundProfile(samples) {
  if (!isSoundProfile(samples)) return null;
  const overlap = samples.lip.some((lip) => samples.click.some((click) => distance(lip, click) < .10));
  return overlap ? null : { lip: samples.lip.slice(), click: samples.click.slice() };
}

function defaultLane([bass, middle, treble, duration]) {
  if (duration > .62 && middle < .22 && treble < .24) return null;
  if (middle + treble < .11 && duration > .22) return null;
  // Tongue clicks can have a strong middle-frequency resonance or a very short bright attack.
  if ((middle >= .34 && middle > bass * 1.68) ||
      (treble >= .42 && bass < .127) || (treble >= .49 && duration < .187)) return "click";
  if (bass >= .33 || treble >= .30) return "lip";
  return null;
}

export function classifySound(features, profile = null) {
  const lane = defaultLane(features);
  if (!profile || !lane) return lane;
  const lipDistance = Math.min(...profile.lip.map((sample) => distance(features, sample)));
  const clickDistance = Math.min(...profile.click.map((sample) => distance(features, sample)));
  if (Math.min(lipDistance, clickDistance) <= .20 && Math.abs(lipDistance - clickDistance) >= .064) {
    return lipDistance < clickDistance ? "lip" : "click";
  }
  // A clearly shaped sound may vary from the three samples. Keep weak unmatched bursts silent.
  const [bass, middle, treble, duration] = features;
  const distinctive = lane === "click"
    ? middle >= .35 || treble >= .50
    : (bass >= .41 && (middle >= .085 || treble >= .09)) || (treble >= .40 && duration <= .56);
  return distinctive ? lane : null;
}

export class MouthSensors {
  stream = null;
  sensitivity = 50;
  profile = null;
  generation = 0;
  lastHit = {};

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
      this.workletModule ||= audio.audioWorklet.addModule(new URL("transient-worklet.js?v=4", import.meta.url))
        .catch((error) => { this.workletModule = null; throw error; });
      await this.workletModule;
      if (generation !== this.generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      this.lastHit = {};
      this.worklet = new AudioWorkletNode(audio, "mouth-transient", { outputChannelCount: [1] });
      this.micSource = audio.createMediaStreamSource(stream);
      this.worklet.port.onmessage = ({ data }) => {
        if (this.stream !== stream) return;
        this.callbacks.level(data.level);
        if (data.features) {
          const at = performance.now() + (data.time - audio.currentTime) * 1000;
          let lane = classifySound(data.features, this.profile);
          if (lane && data.time - (this.lastHit[lane] ?? -Infinity) > .105) this.lastHit[lane] = data.time;
          else lane = null;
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
