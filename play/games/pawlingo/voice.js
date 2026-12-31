import { canCaptureMicrophone, captureMicrophone, readPcm } from "./mic-capture.js?v=8a7876128f29";

const modelUrl = new URL("./assets/voice/model.tar.gz", import.meta.url);
let modelPromise;
let libraryPromise;
let modelReady = false;

export const canCaptureVoice = canCaptureMicrophone;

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

export function prepareVoiceSamples(input) {
  const block = 320;
  let first = -1;
  let last = -1;
  let audibleBlocks = 0;
  let peak = 0;
  let strongest = 0;
  for (let start = 0; start < input.length; start += block) {
    const end = Math.min(start + block, input.length);
    let energy = 0;
    for (let i = start; i < end; i++) {
      const sample = input[i];
      energy += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    const level = Math.sqrt(energy / (end - start));
    strongest = Math.max(strongest, level);
    if (level < .00075) continue;
    if (first < 0) first = start;
    last = end;
    audibleBlocks++;
  }
  if (audibleBlocks < 3 || peak < .002) return null;

  // Keep context around quiet consonants and pad the end for very short words.
  const start = Math.max(0, first - 2400);
  const end = Math.min(input.length, last + 3200);
  const gain = Math.max(1, Math.min(16, .75 / peak, .12 / strongest));
  const output = new Float32Array(end - start + 5760);
  for (let i = start; i < end; i++) output[1280 + i - start] = input[i] * gain;
  return output;
}

function transcribe(model, samples) {
  return new Promise((resolve, reject) => {
    const recognizer = new model.KaldiRecognizer(16000);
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
    recognizer.acceptWaveformFloat(samples, 16000);
    recognizer.retrieveFinalResult();
  });
}

export async function beginCapture(onStop, signal, onLevel) {
  let model;
  const capture = await captureMicrophone(captured => {
    onStop((async () => {
      const samples = prepareVoiceSamples(await readPcm(await captured));
      if (!samples || signal.aborted) return { audible: false, recognition: null };
      const readyModel = await (model ??= prepareVoice());
      if (signal.aborted) return { audible: true, recognition: null };
      return { audible: true, recognition: await transcribe(readyModel, samples) };
    })());
  }, signal, onLevel);
  if (capture && !signal.aborted) {
    model ??= prepareVoice();
    model.catch(() => {});
  }
  return capture;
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
