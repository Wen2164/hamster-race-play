// Six band-energy fractions from low to high, followed by effective attack duration.
const weights = [1.1, .85, 1.35, 1.2, .85, .97, 1.0];
const kinds = ["lip", "click"];
const referenceShapes = {
  lip: [
    [.460, .250, .075, .075, .073, .065, .290],
    [.156, .257, .291, .145, .109, .041, .225],
    [.190, .320, .170, .120, .095, .105, .282],
    [.121, .105, .059, .083, .211, .425, .290],
    [.105, .210, .425, .177, .082, .006, .142],
    [.097, .060, .043, .053, .180, .567, .250],
    [.077, .210, .116, .138, .210, .249, .425]
  ],
  click: [
    [.070, .191, .400, .172, .103, .064, .209],
    [.018, .056, .098, .365, .274, .189, .143],
    [.033, .035, .038, .139, .201, .550, .150],
    [.020, .124, .129, .196, .217, .314, .180],
    [.078, .201, .447, .166, .102, .006, .220],
    [.181, .010, .015, .027, .082, .685, .181]
  ]
};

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
  const overlap = samples.lip.some((lip) => samples.click.some((click) => distance(lip, click) < .080));
  return overlap ? null : { lip: samples.lip.slice(), click: samples.click.slice() };
}

function closestShape(features, shapes) {
  return Math.min(...shapes.map((shape) => distance(features, shape)));
}

export function classifySound(features, profile, contrast, sensitivity = 50) {
  if (!validFeatures(features) || !Number.isFinite(contrast)) return null;
  const contrastAdjustment = (50 - sensitivity) * .024;
  if (profile) {
    const lip = closestShape(features, profile.lip);
    const click = closestShape(features, profile.click);
    if (Math.min(lip, click) <= .165 && Math.abs(lip - click) >= .060 && contrast >= 3.35 + contrastAdjustment) {
      return lip < click ? "lip" : "click";
    }
  }
  const lip = closestShape(features, referenceShapes.lip);
  const click = closestShape(features, referenceShapes.click);
  const minimumContrast = lip < click ? 4.05 + Math.min(2.15, lip * 11) : 3.05;
  if (Math.min(lip, click) > .29 || contrast < minimumContrast + contrastAdjustment) return null;
  return lip < click ? "lip" : "click";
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
      this.workletModule ||= audio.audioWorklet.addModule(new URL("transient-worklet.js?v=8", import.meta.url))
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
          const { features, contrast, time } = data;
          let lane = classifySound(features, this.profile, contrast, this.sensitivity);
          if (lane && time - (this.lastHit[lane] ?? -Infinity) > .18) this.lastHit[lane] = time;
          else lane = null;
          const calibratable = contrast >= 3.6 && features[6] < .62;
          this.callbacks.sound(features, lane, at, calibratable);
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
