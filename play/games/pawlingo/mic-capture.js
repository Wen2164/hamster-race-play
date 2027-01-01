const AudioContextClass = globalThis.AudioContext ?? globalThis.webkitAudioContext;
const OfflineContextClass = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
const workletUrl = new URL("./mic-worklet.js", import.meta.url);
workletUrl.search = new URL(import.meta.url).search;
const workletAvailable = Boolean(AudioContextClass && globalThis.AudioWorkletNode);
const scriptProcessorAvailable = Boolean(AudioContextClass?.prototype?.createScriptProcessor);
const recorderAvailable = Boolean(globalThis.MediaRecorder && OfflineContextClass);

export function canCaptureMicrophone() {
  return window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia) && (workletAvailable || scriptProcessorAvailable || recorderAvailable);
}

function withTimeout(promise, milliseconds, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), milliseconds);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function rms(samples) {
  let energy = 0;
  for (const value of samples) energy += value * value;
  return Math.sqrt(energy / samples.length);
}

function closeContext(context) {
  if (context && context.state !== "closed") context.close().catch(() => {});
}

function audioContextFromTap() {
  if (!AudioContextClass) return null;
  try {
    const context = new AudioContextClass();
    context.resume().catch(() => {});
    return context;
  } catch {
    return null;
  }
}

async function startPcm(context, stream, onLevel) {
  if (!context?.audioWorklet || !workletAvailable) throw new Error("浏览器无法直接采集音频。");
  await withTimeout(context.audioWorklet.addModule(workletUrl.href), 3500, "音频采集组件加载超时。");
  await withTimeout(context.resume(), 1200, "浏览器未能唤醒麦克风。");
  const node = new AudioWorkletNode(context, "pawlingo-input", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
  const source = context.createMediaStreamSource(stream);
  source.connect(node);
  // The worklet sends samples and leaves its output silent.
  node.connect(context.destination);

  const buffers = [];
  let frameCount = 0;
  let acknowledge;
  node.port.onmessage = ({ data }) => {
    if (data.complete) {
      acknowledge?.();
      return;
    }
    if (!data.samples) return;
    buffers.push(data.samples);
    frameCount += data.samples.length;
    onLevel(rms(data.samples));
  };
  return {
    meter: true,
    async finish() {
      // Let the audio thread flush its remaining samples before closing the device.
      const acknowledged = new Promise(resolve => { acknowledge = resolve; });
      node.port.postMessage("flush");
      await withTimeout(acknowledged, 500, "音频采集未结束。").catch(() => {});
      const samples = new Float32Array(frameCount);
      let offset = 0;
      for (const block of buffers) {
        samples.set(block, offset);
        offset += block.length;
      }
      return { samples, sampleRate: context.sampleRate };
    },
    dispose() {
      node.port.onmessage = null;
      node.port.close();
      source.disconnect();
      node.disconnect();
    },
  };
}

async function startScriptProcessor(context, stream, onLevel) {
  if (!context?.createScriptProcessor) throw new Error("浏览器无法采集麦克风音频。");
  await withTimeout(context.resume(), 1200, "浏览器未能唤醒麦克风。");
  const source = context.createMediaStreamSource(stream);
  const processor = context.createScriptProcessor(2048, 1, 1);
  const silent = context.createGain();
  silent.gain.value = 0;
  const buffers = [];
  let frameCount = 0;
  processor.onaudioprocess = event => {
    const samples = new Float32Array(event.inputBuffer.getChannelData(0));
    buffers.push(samples);
    frameCount += samples.length;
    onLevel(rms(samples));
  };
  source.connect(processor);
  processor.connect(silent);
  silent.connect(context.destination);
  return {
    meter: true,
    async finish() {
      // Let the final audio callback arrive before disconnecting the graph.
      await new Promise(resolve => setTimeout(resolve, 80));
      const samples = new Float32Array(frameCount);
      let offset = 0;
      for (const block of buffers) {
        samples.set(block, offset);
        offset += block.length;
      }
      return { samples, sampleRate: context.sampleRate };
    },
    dispose() {
      processor.onaudioprocess = null;
      source.disconnect();
      processor.disconnect();
      silent.disconnect();
    },
  };
}

function recorderMeter(context, stream, onLevel) {
  if (context?.state !== "running") return null;
  const source = context.createMediaStreamSource(stream);
  const meter = context.createAnalyser();
  const silent = context.createGain();
  silent.gain.value = 0;
  source.connect(meter);
  meter.connect(silent);
  silent.connect(context.destination);
  const samples = new Float32Array(meter.fftSize);
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(samples);
    onLevel(rms(samples));
  }, 65);
  return () => {
    clearInterval(timer);
    source.disconnect();
    meter.disconnect();
    silent.disconnect();
  };
}

function startRecorder(context, stream, onLevel) {
  if (!recorderAvailable) throw new Error("这个浏览器无法录音，请用系统浏览器打开。");
  const recorder = new MediaRecorder(stream);
  const buffers = [];
  const recording = new Promise((resolve, reject) => {
    recorder.ondataavailable = event => { if (event.data.size) buffers.push(event.data); };
    recorder.onstop = () => resolve({ blob: new Blob(buffers, { type: recorder.mimeType }) });
    recorder.onerror = () => reject(new Error("浏览器未能保存这次录音，请再读一次。"));
  });
  recording.catch(() => {});
  let disconnectMeter;
  try {
    disconnectMeter = recorderMeter(context, stream, onLevel);
  } catch {
    // A recorder can still work in a browser that cannot show live levels.
  }
  try {
    recorder.start();
  } catch (error) {
    disconnectMeter?.();
    throw error;
  }
  return {
    meter: Boolean(disconnectMeter),
    finish() {
      if (recorder.state !== "inactive") recorder.stop();
      return recording;
    },
    dispose() {
      disconnectMeter?.();
      if (recorder.state !== "inactive") recorder.stop();
    },
  };
}

export async function captureMicrophone(onFinish, signal, onLevel) {
  if (!canCaptureMicrophone()) throw new Error("当前浏览器无法录音。");
  const context = audioContextFromTap();
  let stream;
  let capture;
  let timer;
  let stopped = false;
  const release = () => {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
    const activeCapture = capture;
    capture = undefined;
    activeCapture?.dispose();
    stream?.getTracks().forEach(track => track.stop());
    closeContext(context);
  };
  const cancel = () => {
    stopped = true;
    release();
  };
  const stop = reason => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    const activeCapture = capture;
    onFinish((reason ? Promise.reject(reason) : Promise.resolve().then(() => activeCapture.finish())).finally(release));
  };

  signal.addEventListener("abort", cancel, { once: true });
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (signal.aborted) return release();

    try {
      capture = await startPcm(context, stream, onLevel);
    } catch (workletError) {
      if (signal.aborted) return release();
      try {
        capture = await startScriptProcessor(context, stream, onLevel);
      } catch (processorError) {
        if (signal.aborted) return release();
        if (!recorderAvailable) throw processorError;
        capture = startRecorder(context, stream, onLevel);
      }
    }
    if (signal.aborted) return release();

    timer = setTimeout(() => stop(), 20000);
    stream.getAudioTracks().forEach(track => track.addEventListener("ended", () => stop(new Error("麦克风连接中断了。请检查浏览器的麦克风权限后重试。")), { once: true }));
    return { stop: () => stop(), meter: capture.meter };
  } catch (error) {
    release();
    throw error;
  }
}

export async function readPcm(captured) {
  const outputRate = 16000;
  if (captured.samples) {
    if (captured.sampleRate === outputRate || !captured.samples.length) return captured.samples;
    if (!OfflineContextClass) {
      const ratio = captured.sampleRate / outputRate;
      const resized = new Float32Array(Math.floor(captured.samples.length / ratio));
      for (let i = 0; i < resized.length; i++) {
        const start = Math.floor(i * ratio);
        const end = Math.max(start + 1, Math.floor((i + 1) * ratio));
        let sum = 0;
        for (let j = start; j < end; j++) sum += captured.samples[j];
        resized[i] = sum / (end - start);
      }
      return resized;
    }
    const renderer = new OfflineContextClass(1, Math.ceil(captured.samples.length * outputRate / captured.sampleRate), outputRate);
    const input = renderer.createBuffer(1, captured.samples.length, captured.sampleRate);
    input.copyToChannel(captured.samples, 0);
    const source = renderer.createBufferSource();
    source.buffer = input;
    source.connect(renderer.destination);
    source.start();
    return (await renderer.startRendering()).getChannelData(0);
  }

  if (!captured.blob?.size) return new Float32Array();
  try {
    const decoder = new OfflineContextClass(1, 1, outputRate);
    const audio = await decoder.decodeAudioData(await captured.blob.arrayBuffer());
    return audio.getChannelData(0);
  } catch {
    throw new Error("已录音，但这个浏览器无法读取录音格式。请用 Safari、Chrome 或 Edge 打开再试。");
  }
}
