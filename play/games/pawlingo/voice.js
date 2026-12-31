const modelUrl = new URL("./assets/voice/model.tar.gz", import.meta.url);
let modelPromise;
let libraryPromise;
let modelReady = false;

export function canCaptureVoice() {
  return window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.OfflineAudioContext);
}

export const isVoiceModelReady = () => modelReady;

function loadVosk() {
  libraryPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("./assets/voice/vosk.js", import.meta.url);
    script.onload = () => resolve(window.Vosk);
    script.onerror = () => {
      libraryPromise = undefined;
      script.remove();
      reject(new Error("无法加载本机语音组件。"));
    };
    document.head.append(script);
  });
  return libraryPromise;
}

function prepareVoice() {
  modelPromise ??= loadVosk().then(Vosk => new Promise((resolve, reject) => {
    const model = new Vosk.Model(modelUrl.href, -1);
    const timeout = setTimeout(() => fail("语音模型加载超时，请检查网络后再试。"), 90000);
    function fail(message) {
      clearTimeout(timeout);
      model.terminate();
      reject(new Error(message));
    }
    model.on("load", event => {
      if (!event.result) return fail("无法打开本机语音模型。");
      clearTimeout(timeout);
      modelReady = true;
      resolve(model);
    });
    model.on("error", () => fail("本机语音模型加载失败。"));
  })).catch(error => {
    modelPromise = undefined;
    modelReady = false;
    throw error;
  });
  return modelPromise;
}

function transcribe(model, audio) {
  const samples = audio.getChannelData(0);
  let peak = 0;
  let energy = 0;
  for (const sample of samples) {
    peak = Math.max(peak, Math.abs(sample));
    energy += sample * sample;
  }
  if (audio.duration < 0.32 || peak < 0.012 || Math.sqrt(energy / samples.length) < 0.0015) {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    const recognizer = new model.KaldiRecognizer(audio.sampleRate);
    const segments = [];
    const words = [];
    let replies = 0;
    const timer = setTimeout(() => {
      recognizer.remove();
      reject(new Error("语音识别超时，请再读一次。"));
    }, 15000);

    function onReply(event) {
      if (event.result.text) {
        segments.push(event.result.text);
        words.push(...(event.result.result ?? []));
      }
      // One reply for the submitted buffer, then the final result.
      if (++replies < 2) return;
      clearTimeout(timer);
      recognizer.remove();
      resolve(segments.length ? { text: segments.join(" ").trim(), words } : null);
    }
    recognizer.on("result", onReply);
    recognizer.on("partialresult", onReply);
    recognizer.setWords(true);
    recognizer.acceptWaveformFloat(samples, audio.sampleRate);
    recognizer.retrieveFinalResult();
  });
}

export async function beginCapture(onStop, signal) {
  if (!canCaptureVoice()) throw new Error("当前浏览器无法录音。");
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const closeMic = () => stream.getTracks().forEach(track => track.stop());
  if (signal.aborted) {
    closeMic();
    return;
  }
  try {
    const recorder = new MediaRecorder(stream);
    const model = prepareVoice();
    model.catch(() => {});
    const parts = [];
    const stop = () => {
      if (recorder.state === "recording") recorder.stop();
      closeMic();
    };
    const cancel = () => {
      clearTimeout(limit);
      stop();
    };
    recorder.ondataavailable = event => {
      if (event.data.size) parts.push(event.data);
    };
    recorder.onstop = () => {
      clearTimeout(limit);
      closeMic();
      signal.removeEventListener("abort", cancel);
      if (signal.aborted) return;
      onStop((async () => {
        if (!parts.length) return null;
        const decoder = new OfflineAudioContext(1, 1, 16000);
        const buffer = await new Blob(parts, { type: recorder.mimeType }).arrayBuffer();
        const audio = await decoder.decodeAudioData(buffer);
        const readyModel = await model;
        if (signal.aborted) return null;
        return transcribe(readyModel, audio);
      })());
    };
    recorder.onerror = () => stop();
    recorder.start();
    const limit = setTimeout(stop, 20000);
    signal.addEventListener("abort", cancel, { once: true });
    return stop;
  } catch (error) {
    closeMic();
    throw error;
  }
}

const numberWords = { "1": "one", "2": "two", "3": "three" };
function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9]+(?:['’][a-z]+)?/g) ?? [])
    .map(word => numberWords[word] ?? word.replace("’", "'"));
}

const alternateGroups = [
  ["sun", "son"], ["feet", "feat"], ["rain", "rein", "reign"], ["weather", "whether"],
  ["analyze", "analyse"], ["practice", "practise"], ["color", "colour"], ["gray", "grey"],
  ["center", "centre"], ["honor", "honour"], ["favorite", "favourite"],
  ["sea", "see"], ["flower", "flour"], ["right", "write", "rite"], ["hear", "here"],
  ["night", "knight"], ["new", "knew"], ["no", "know"], ["one", "won"],
  ["to", "two", "too"], ["wear", "where"], ["week", "weak"], ["hole", "whole"],
  ["pair", "pear", "pare"], ["tail", "tale"], ["sale", "sail"], ["meat", "meet"],
  ["blue", "blew"], ["buy", "by", "bye"], ["plane", "plain"], ["mail", "male"],
  ["peace", "piece"], ["break", "brake"], ["cell", "sell"], ["dear", "deer"],
  ["for", "four", "fore"], ["hour", "our"], ["eight", "ate"], ["board", "bored"],
  ["wood", "would"], ["wait", "weight"], ["their", "there", "they're"],
];
const alternateWordReadings = new Map(alternateGroups.flatMap(group => group.map(word => [word, group])));

export function gradeReading(expected, recognition, singleWord = false) {
  const target = tokenize(expected);
  const actual = tokenize(recognition?.text ?? "");
  if (!target.length || !actual.length) return null;
  const alternatives = singleWord ? alternateWordReadings.get(target[0]) ?? [] : [];
  const matches = (a, b) => a === b || alternatives.includes(b);
  // Prefer preserving matching words when several alignments have similar edits.
  const substitutionCost = (a, b) => matches(a, b) ? 0 : 1.25;
  const costs = Array.from({ length: target.length + 1 }, (_, i) => [i]);
  costs[0] = Array.from({ length: actual.length + 1 }, (_, j) => j);
  for (let i = 1; i <= target.length; i++) {
    for (let j = 1; j <= actual.length; j++) {
      costs[i][j] = Math.min(
        costs[i - 1][j] + 1,
        costs[i][j - 1] + 1,
        costs[i - 1][j - 1] + substitutionCost(target[i - 1], actual[j - 1]),
      );
    }
  }
  let i = target.length;
  let j = actual.length;
  let matched = 0;
  const confidence = [];
  const tokens = [];
  while (i || j) {
    if (i && j && costs[i][j] === costs[i - 1][j - 1] + substitutionCost(target[i - 1], actual[j - 1])) {
      const match = matches(target[i - 1], actual[j - 1]);
      tokens.push({ text: target[i - 1], kind: match ? "match" : "substitute" });
      if (match) {
        matched++;
        const detail = recognition.words?.[j - 1];
        if (detail && tokenize(detail.word ?? "")[0] === actual[j - 1] && Number.isFinite(detail.conf)) {
          confidence.push(Math.max(0, Math.min(1, detail.conf)));
        }
      }
      i--;
      j--;
    } else if (i && costs[i][j] === costs[i - 1][j] + 1) {
      tokens.push({ text: target[--i], kind: "missing" });
    } else {
      tokens.push({ text: actual[--j], kind: "extra" });
    }
  }
  const agreement = matched / Math.max(target.length, actual.length);
  const meanConfidence = confidence.length ? confidence.reduce((sum, value) => sum + value, 0) / confidence.length : 1;
  const score = Math.round(agreement * (85 + 15 * meanConfidence));
  return {
    heard: recognition.text, score, matched, total: target.length,
    correct: matched === target.length && matched === actual.length,
    alternate: singleWord && matched === 1 && actual.length === 1 && actual[0] !== target[0],
    tokens: tokens.reverse(),
  };
}
