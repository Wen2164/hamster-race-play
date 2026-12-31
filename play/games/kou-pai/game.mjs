import { countIn, roundDuration, tracks } from "./track.mjs?v=7";
import { MouthSensors, fitSoundProfile, isSoundProfile } from "./sensors.mjs?v=8";
import { addScore, isScoreStorageKey, scoresFor } from "./leaderboard.mjs?v=7";

const $ = (id) => document.getElementById(id);
const board = $("board");
const notesLayer = $("notes");
const judgement = $("judgement");
const controls = Object.fromEntries(
  Array.from(document.querySelectorAll("[data-input]"), (button) => [button.dataset.input, button])
);
const lanes = Object.fromEntries(Object.keys(controls).map((lane) => [lane, board.querySelector(".lane." + lane)]));
const labels = { lip: "张合嘴", click: "弹舌" };
const keyLanes = { KeyF: "lip", KeyJ: "click" };
const trackChoiceKey = "koupai.trackChoice";
const soundProfileKey = "koupai.soundProfile.v8";
const inWechat = /MicroMessenger/i.test(navigator.userAgent);
const AudioEngine = window.AudioContext || window.webkitAudioContext;
const trackAudio = $("track-audio");
const goodWindow = .155;
const perfectWindow = .078;
const missWindow = goodWindow + .17;
const scoreText = (value) => String(value).padStart(6, "0");

function readNumber(key, fallback, min, max) {
  try {
    const value = localStorage.getItem("koupai." + key);
    if (value !== null && Number.isFinite(Number(value))) return Math.max(min, Math.min(max, Number(value)));
  } catch {
    // The game can still run with storage disabled.
  }
  return fallback;
}

function saveNumber(key, value) {
  try { localStorage.setItem("koupai." + key, String(value)); } catch { /* optional storage */ }
}

const songDialog = $("song-dialog");
const songButtons = new Map();
const scoreDate = new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
let currentTrack = tracks[0];
try {
  const remembered = localStorage.getItem(trackChoiceKey);
  currentTrack = tracks.find((track) => track.id === remembered) || currentTrack;
} catch { /* selecting a track does not require storage */ }
let menuTrack = currentTrack;
let resumeOnSongClose = false;
let best = scoresFor(currentTrack)[0]?.score ?? 0;
let sensitivity = readNumber("sensitivity", 50, 0, 100);
let offset = readNumber("offset", 0, -150, 150);
let muted = Boolean(readNumber("muted", 0, 0, 1));
let mode = "idle";
let session = null;
let audio, trackGain, source, trackBuffer;
let origin = 0;
let elapsedAtPause = 0;
let resuming = null;
let launch = 0;
let frame = 0;
let lastProgress = 0;
let lastSecond = -1;
const flashes = {};

function initAudio() {
  if (!audio) {
    if (!AudioEngine) throw new DOMException("Web Audio unavailable", "NotSupportedError");
    audio = new AudioEngine({ latencyHint: "interactive" });
    trackGain = audio.createGain();
    trackGain.gain.value = muted ? 0 : .72;
    trackGain.connect(audio.destination);
  }
  return audio;
}

function getTrack(track) {
  if (trackBuffer?.id === track.id) return trackBuffer.promise;
  const entry = {
    id: track.id,
    promise: loadTrack(track).catch((error) => {
      if (trackBuffer === entry) trackBuffer = null;
      throw error;
    })
  };
  trackBuffer = entry;
  return entry.promise;
}

async function loadTrack(track) {
  const response = await fetch(track.file);
  if (!response.ok) throw new Error("配乐读取失败");
  return audio.decodeAudioData(await response.arrayBuffer());
}

function audibleClock(performanceTime = performance.now()) {
  const timestamp = audio.getOutputTimestamp?.();
  if (timestamp?.performanceTime > 0 && Number.isFinite(timestamp.contextTime)) {
    return timestamp.contextTime + (performanceTime - timestamp.performanceTime) / 1000;
  }
  return audio.currentTime - (audio.outputLatency || audio.baseLatency || 0) +
    (performanceTime - performance.now()) / 1000;
}

function songElapsed(performanceTime = performance.now()) {
  if (!session.native) return audibleClock(performanceTime) - origin;
  const elapsed = trackAudio.currentTime - countIn;
  if (trackAudio.paused || trackAudio.seeking || trackAudio.readyState < 3) return elapsed;
  return elapsed + (performanceTime - performance.now()) * trackAudio.playbackRate / 1000;
}

function playTrackAudio() {
  // Call play in the tap handler, before waiting for the network or the audio clock.
  const playing = trackAudio.play();
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("配乐载入超时")), 12000);
  });
  return Promise.race([playing, limit]).finally(() => clearTimeout(timer));
}

function stopSource() {
  if (!source) return;
  source.stop();
  source.disconnect();
  source = null;
}

function stopPlayback() {
  if (!trackAudio.paused) trackAudio.pause();
  stopSource();
}

function scheduleTrack(buffer, from) {
  stopSource();
  const availableAt = audio.currentTime + .045;
  origin = availableAt - from;
  const offsetInFile = Math.max(0, from + countIn);
  if (offsetInFile >= buffer.duration) return;
  source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(trackGain);
  source.start(availableAt, offsetInFile);
}

function setMode(next) {
  mode = next;
  board.dataset.mode = next;
  $("idle-actions").hidden = next !== "idle";
  $("pause-actions").hidden = next !== "paused";
  $("results").hidden = next !== "results";
  $("pause").hidden = !["running", "countdown"].includes(next);
  $("exit-practice").hidden = next !== "practice";
  $("board-message").hidden = !["practice", "loading", "paused", "countdown"].includes(next);
  if (next === "practice") $("board-message").textContent = "发一声「啵」或「嗒」试试";
  if (next === "loading") $("board-message").textContent = "载入中…";
  if (next === "paused") $("board-message").textContent = "已暂停";
  $("calibrate").disabled = ["running", "countdown", "loading"].includes(next);
  $("round-time").hidden = !["countdown", "running", "paused"].includes(next);
}

function noteElement(lane) {
  const note = document.createElement("div");
  note.className = "note " + lane;
  const glyph = document.createElement("span");
  glyph.className = "glyph " + lane + "-glyph";
  if (lane === "click") glyph.append(document.createElement("i"));
  note.append(glyph);
  return note;
}

function showIdle({ focusStart = true } = {}) {
  launch++;
  stopPlayback();
  cancelAnimationFrame(frame);
  session = null;
  setMode("idle");
  notesLayer.replaceChildren();
  for (const [lane, top] of [["click", 22], ["click", 34], ["lip", 53], ["lip", 65]]) {
    const note = noteElement(lane);
    note.classList.add("sample");
    note.style.top = top + "%";
    notesLayer.append(note);
  }
  updateStats();
  updateProgress(0);
  if (focusStart) $("start").focus({ preventScroll: true });
}

function updateTrackDetails() {
  $("track-name").textContent = currentTrack.title + " · " + currentTrack.bpm + " BPM";
  $("track-gap").textContent = "换动作约 " + currentTrack.switchGap.toFixed(1).replace(/\.0$/, "") + " 秒";
}

function updateStats() {
  $("score").textContent = scoreText(session?.score || 0);
  $("combo").firstChild.nodeValue = String(session?.combo || 0);
  $("best-score").textContent = scoreText(best);
}

function updateProgress(progress) {
  const value = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  if (lastProgress === value) return;
  lastProgress = value;
  $("progress-fill").style.width = value + "%";
  $("progress-fill").parentElement.setAttribute("aria-valuenow", value);
}

function updateRoundTime(remaining) {
  const seconds = Math.max(0, Math.ceil(remaining));
  if (seconds === lastSecond) return;
  lastSecond = seconds;
  $("round-time").textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function say(message) {
  $("announcement").textContent = message;
}

function reportPlayback(message = "") {
  const notice = $("playback-notice");
  notice.textContent = message;
  notice.hidden = !message;
}

async function startGame() {
  if (["loading", "countdown", "running", "paused"].includes(mode)) return;
  const track = currentTrack;
  const native = inWechat || !AudioEngine;
  const request = ++launch;
  reportPlayback();
  notesLayer.replaceChildren();
  setMode("loading");
  let buffer, duration;
  try {
    if (native) {
      trackAudio.src = track.file;
      trackAudio.muted = muted;
      await playTrackAudio();
      duration = trackAudio.duration - countIn;
    } else {
      const context = initAudio();
      await context.resume();
      buffer = await getTrack(track);
      duration = buffer.duration - countIn;
    }
    if (!Number.isFinite(duration) || duration < roundDuration) throw new Error("配乐时长不足");
  } catch (error) {
    if (request !== launch) return;
    showIdle();
    const message = native
      ? "配乐未能播放。请再点一次开始游戏，或从菜单在浏览器打开。"
      : "配乐载入失败。请检查连接后，再点开始游戏。";
    reportPlayback(message);
    return;
  }
  if (request !== launch) return;
  session = {
    track, native, duration: roundDuration,
    notes: track.chart.map((note) => ({ ...note, result: null, element: null })),
    buffer, score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0
  };
  updateStats();
  updateProgress(0);
  updateRoundTime(roundDuration);
  if (!native) scheduleTrack(buffer, -countIn);
  setMode("countdown");
  $("board-message").textContent = String(countIn);
  if (document.hidden) {
    pauseGame();
    return;
  }
  frame = requestAnimationFrame(tick);
}

function pauseGame() {
  if (!["running", "countdown"].includes(mode)) return;
  elapsedAtPause = Math.max(-countIn, songElapsed());
  cancelAnimationFrame(frame);
  setMode("paused");
  stopPlayback();
  say("已暂停");
  $("resume").focus({ preventScroll: true });
}

async function resumeGame() {
  const round = session;
  if (mode !== "paused" || resuming === round) return;
  resuming = round;
  try {
    if (round.native) await playTrackAudio();
    else await audio.resume();
    if (mode !== "paused" || session !== round) return;
    if (!round.native) scheduleTrack(round.buffer, elapsedAtPause);
    setMode(elapsedAtPause < 0 ? "countdown" : "running");
    if (document.hidden) pauseGame();
    else frame = requestAnimationFrame(tick);
  } catch {
    if (session === round && mode === "paused") {
      stopPlayback();
      $("board-message").textContent = "配乐未恢复，请再点继续游戏";
    }
  } finally {
    if (resuming === round) resuming = null;
  }
}

function finishGame() {
  cancelAnimationFrame(frame);
  notesLayer.replaceChildren();
  setMode("results");
  stopPlayback();
  updateProgress(1);
  const accuracy = Math.round(100 * session.score / (session.notes.length * 1000));
  const scores = addScore(session.track, { score: session.score, accuracy, combo: session.maxCombo });
  best = scores[0]?.score ?? 0;
  updateStats();
  $("result-score").textContent = scoreText(session.score);
  $("result-details").textContent =
    "准确率 " + accuracy + "%　最高连击 " + session.maxCombo + "　漏拍 " + session.miss;
  say("关卡结束，得分 " + session.score + "，最高连击 " + session.maxCombo);
  $("restart").focus({ preventScroll: true });
}

function tick() {
  if (!["countdown", "running"].includes(mode)) return;
  const elapsed = songElapsed();
  const { duration } = session;
  const { lookAhead } = session.track;
  if (elapsed >= duration || (session.native && trackAudio.ended)) {
    finishGame();
    return;
  }
  if (elapsed >= 0 && mode === "countdown") {
    setMode("running");
    say("开始");
  } else if (elapsed < 0) {
    $("board-message").textContent = String(Math.min(countIn, Math.max(1, Math.ceil(-elapsed))));
  }

  updateProgress(elapsed / duration);
  updateRoundTime(duration - Math.max(0, elapsed));
  for (const note of session.notes) {
    if (note.result) continue;
    const remaining = note.time - elapsed;
    if (remaining > lookAhead) break;
    if (remaining < -missWindow) {
      record(note, "miss");
    } else {
      if (!note.element) {
        note.element = noteElement(note.lane);
        notesLayer.append(note.element);
      }
      note.element.style.top = Math.min(96, 80 - remaining / lookAhead * 72) + "%";
    }
  }
  frame = requestAnimationFrame(tick);
}

function showJudgement(text, result = "perfect") {
  judgement.textContent = text;
  judgement.className = "judgement " + result;
  void judgement.offsetWidth;
  judgement.classList.add("show");
}

function record(note, result) {
  note.result = result;
  note.element?.remove();
  note.element = null;
  session[result]++;
  if (result === "miss") {
    session.combo = 0;
    showJudgement("漏拍", "miss");
  } else {
    session.combo++;
    session.maxCombo = Math.max(session.maxCombo, session.combo);
    session.score += result === "perfect" ? 1000 : 600;
    showJudgement(result === "perfect" ? "完美" : "不错", result);
  }
  updateStats();
}

function flashLane(lane) {
  controls[lane].classList.add("pulse");
  lanes[lane].classList.add("pulse");
  clearTimeout(flashes[lane]);
  flashes[lane] = setTimeout(() => {
    controls[lane].classList.remove("pulse");
    lanes[lane].classList.remove("pulse");
  }, 190);
}

function act(lane, at = performance.now(), mouth = false) {
  if (mode === "paused" || mode === "results" || document.querySelector("dialog[open]")) return;
  flashLane(lane);
  if (mode === "practice") {
    showJudgement(labels[lane] + " ✓");
    return;
  }
  if (mode !== "running" && mode !== "countdown") return;
  const elapsed = songElapsed(at - (mouth ? offset : 0));
  const note = session.notes.find((candidate) =>
    candidate.lane === lane && !candidate.result && Math.abs(candidate.time - elapsed) <= goodWindow
  );
  if (note) {
    record(note, Math.abs(note.time - elapsed) <= perfectWindow ? "perfect" : "good");
  }
}

const micFlashes = {};
let calibration = null;
let calibrationChanged = false;
const sensors = new MouthSensors({
  level: (level) => {
    const amplitude = Math.min(1, .23 + Math.sqrt(level) * 3.1);
    $("mic-monitor").style.setProperty("--amplitude", amplitude);
  },
  sound: (features, lane, at, calibratable) => {
    if ($("calibration").open) {
      if (calibratable) capturePulse(features, at);
    } else if (lane) {
      flashMic(lane);
      act(lane, at, true);
    }
  },
  ended: () => {
    refreshDevices();
    if ($("calibration").open) $("calibration").close();
    updateDeviceMessage("麦克风连接已中断，可以重新启用。", true);
  }
});
sensors.setSensitivity(sensitivity);
try {
  const previousProfile = JSON.parse(localStorage.getItem(soundProfileKey));
  if (isSoundProfile(previousProfile)) sensors.profile = previousProfile;
  else calibrationChanged = ["koupai.soundProfile.v4", "koupai.soundProfile"]
    .some((key) => localStorage.getItem(key) !== null);
} catch { /* calibration remains optional */ }

function flashMic(lane) {
  const state = $(lane + "-state");
  const meter = $(lane + "-meter");
  clearTimeout(micFlashes[lane]);
  state.textContent = "已识别";
  meter.style.transform = "scaleX(1)";
  micFlashes[lane] = setTimeout(() => {
    state.textContent = sensors.stream ? "待声音" : "待启用";
    meter.style.transform = "scaleX(0)";
  }, 460);
}

function updateDeviceMessage(message, error = false) {
  $("device-message").textContent = message;
  $("device-message").classList.toggle("error", error);
  $("input-notice").textContent = error ? message : "";
  $("input-notice").hidden = !error;
}

function refreshDevices() {
  const active = Boolean(sensors.stream);
  $("device-state").classList.toggle("on", active);
  $("device-state").lastElementChild.textContent = active ? "已连接" : "未连接";
  $("device-button-label").textContent = active ? "关闭麦克风" : "启用麦克风";
  $("quick-mic").setAttribute("aria-pressed", String(active));
  $("quick-mic").textContent = active ? "麦克风开" : "麦克风";
  $("device-actions").hidden = !active;
  $("mic-monitor").classList.toggle("live", active);
  $("mic-caption").textContent = active ? "正在聆听" : "声音输入";
  for (const lane of Object.keys(labels)) {
    clearTimeout(micFlashes[lane]);
    $(lane + "-state").textContent = active ? "待声音" : "待启用";
    $(lane + "-meter").style.transform = "scaleX(0)";
  }
}

function deviceError(error) {
  if (["NotAllowedError", "SecurityError"].includes(error?.name)) return "权限未开启";
  if (error?.name === "NotFoundError") return "未找到设备";
  if (error?.name === "NotSupportedError") return "功能在当前浏览器不可用";
  if (["NotReadableError", "AbortError"].includes(error?.name)) return "设备被占用或无法读取";
  return "初始化失败";
}

async function toggleDevices() {
  if (sensors.stream) {
    sensors.stop();
    refreshDevices();
    updateDeviceMessage("音频仅在本机处理");
    return;
  }
  $("devices").disabled = true;
  $("quick-mic").disabled = true;
  $("device-button-label").textContent = "正在连接麦克风…";
  updateDeviceMessage("请在浏览器中允许访问麦克风。");
  try {
    await sensors.enable(initAudio());
    if (sensors.stream) {
      if (calibrationChanged) {
        updateDeviceMessage("识别已更新。可以先试拍，或重新校准两种声音。");
      } else {
        updateDeviceMessage(sensors.profile ? "已应用声音校准。试试「啵」和「嗒」。" : "试试「啵」和「嗒」。识别串轨时可以校准。");
      }
    }
  } catch (error) {
    const help = inWechat
      ? "可从右上角「…」选择在浏览器打开，或直接点屏幕按钮打拍。"
      : "请检查浏览器麦克风权限，也可以用屏幕按钮打拍。";
    updateDeviceMessage("麦克风" + deviceError(error) + "。" + help, true);
  } finally {
    $("devices").disabled = false;
    $("quick-mic").disabled = false;
    refreshDevices();
  }
}

function openCalibration() {
  calibration = { lane: "lip", samples: { lip: [], click: [] }, readyAt: Infinity };
  $("calibration-copy").textContent = "抿唇后快速张开，发出短促的「啵」。开始采集后，间隔着发声三次。";
  $("capture-sound").textContent = "采集张合嘴";
  $("calibration").showModal();
}

function startSoundCapture() {
  calibration.samples[calibration.lane] = [];
  calibration.readyAt = performance.now() + 280;
  $("calibration-copy").textContent = "请间隔着发出三次" + (calibration.lane === "lip" ? "「啵」" : "「嗒」") + "。已采集 0 / 3";
  $("capture-sound").textContent = "重新采集";
}

function capturePulse(features, at) {
  if (!calibration || at < calibration.readyAt) return;
  const { lane, samples } = calibration;
  samples[lane].push(features);
  calibration.readyAt = at + 260;
  if (samples[lane].length < 3) {
    $("calibration-copy").textContent = labels[lane] + "已采集 " + samples[lane].length + " / 3";
    return;
  }
  calibration.readyAt = Infinity;
  if (lane === "lip") {
    calibration.lane = "click";
    $("calibration-copy").textContent = "接下来用舌尖弹上颚，发出清脆的「嗒」。开始采集后，间隔着发声三次。";
    $("capture-sound").textContent = "采集弹舌";
    return;
  }
  const profile = fitSoundProfile(samples);
  if (!profile) {
    calibration.lane = "lip";
    $("calibration-copy").textContent = "两组声音太接近。用低一点的「啵」和清脆的「嗒」再试。";
    $("capture-sound").textContent = "重新采集张合嘴";
    return;
  }
  sensors.profile = profile;
  calibrationChanged = false;
  try { localStorage.setItem(soundProfileKey, JSON.stringify(profile)); } catch { /* optional storage */ }
  $("calibration").close();
  updateDeviceMessage("两种声音已校准。可以到自由练习试拍。");
}

function updateSettings() {
  $("sensitivity").value = sensitivity;
  $("sensitivity-value").value = String(sensitivity);
  $("offset").value = offset;
  $("offset-value").value = (offset > 0 ? "+" : "") + offset + " 毫秒";
  $("sound-toggle").setAttribute("aria-pressed", String(muted));
  const soundLabel = muted ? "配乐关闭" : "配乐开启";
  $("sound-toggle").setAttribute("aria-label", soundLabel);
  $("sound-label").textContent = muted ? "配乐关" : "配乐开";
  trackAudio.muted = muted;
}

function renderSongMenu() {
  for (const [id, button] of songButtons) button.setAttribute("aria-pressed", String(id === menuTrack.id));
  $("rank-title").textContent = menuTrack.title + " · 本机积分榜";
  const scores = scoresFor(menuTrack);
  $("rank-empty").hidden = scores.length > 0;
  $("rank-scroll").hidden = scores.length === 0;
  $("rank-rows").replaceChildren(...scores.map((score, index) => {
    const row = document.createElement("tr");
    const rank = document.createElement("th");
    rank.scope = "row";
    rank.textContent = index + 1;
    row.append(rank);
    const points = row.insertCell();
    points.textContent = scoreText(score.score);
    const date = document.createElement("small");
    date.textContent = scoreDate.format(score.playedAt);
    points.append(date);
    row.insertCell().textContent = score.accuracy + "%";
    row.insertCell().textContent = score.combo;
    return row;
  }));
  const paused = mode === "paused";
  const switching = paused && menuTrack !== currentTrack;
  $("start-selected-track").textContent = switching ? "切换并开始" : paused ? "继续这局" : "开始这首";
  const note = switching ? "切歌会结束当前局。" : "每局 90 秒，完成后计入本机前 10 名。";
  $("song-action-note").textContent = resumeOnSongClose ? note + "关闭可继续原局。" : note;
}

function openSongMenu() {
  if (songDialog.open) return;
  resumeOnSongClose = ["running", "countdown"].includes(mode);
  if (mode === "loading") showIdle({ focusStart: false });
  else pauseGame();
  menuTrack = currentTrack;
  renderSongMenu();
  songDialog.showModal();
}

function closeSongMenu(continueRound = true) {
  const resume = continueRound && resumeOnSongClose && mode === "paused";
  resumeOnSongClose = false;
  songDialog.close();
  if (resume) resumeGame();
}

function playMenuTrack() {
  const resume = mode === "paused" && menuTrack === currentTrack;
  closeSongMenu(false);
  if (resume) {
    resumeGame();
    return;
  }
  currentTrack = menuTrack;
  best = scoresFor(currentTrack)[0]?.score ?? 0;
  try { localStorage.setItem(trackChoiceKey, currentTrack.id); } catch { /* optional storage */ }
  updateTrackDetails();
  showIdle({ focusStart: false });
  startGame();
}

$("start").addEventListener("click", startGame);
$("restart").addEventListener("click", startGame);
$("choose-track").addEventListener("click", openSongMenu);
$("results-rank").addEventListener("click", openSongMenu);
$("close-song-dialog").addEventListener("click", () => closeSongMenu());
songDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeSongMenu();
});
$("start-selected-track").addEventListener("click", playMenuTrack);
$("practice").addEventListener("click", () => {
  notesLayer.replaceChildren();
  setMode("practice");
  $("exit-practice").focus({ preventScroll: true });
});
$("pause").addEventListener("click", pauseGame);
$("resume").addEventListener("click", resumeGame);
$("quit").addEventListener("click", showIdle);
$("results-back").addEventListener("click", showIdle);
$("exit-practice").addEventListener("click", showIdle);
$("devices").addEventListener("click", toggleDevices);
$("quick-mic").addEventListener("click", toggleDevices);
$("calibrate").addEventListener("click", openCalibration);
$("capture-sound").addEventListener("click", startSoundCapture);
$("calibration").addEventListener("close", () => { calibration = null; });
$("adjust").addEventListener("click", () => { pauseGame(); $("settings").showModal(); });
$("how-to").addEventListener("click", () => { pauseGame(); $("guide").showModal(); });
$("sound-toggle").addEventListener("click", () => {
  muted = !muted;
  if (trackGain) trackGain.gain.setTargetAtTime(muted ? 0 : .72, audio.currentTime, .015);
  saveNumber("muted", Number(muted));
  updateSettings();
});
trackAudio.addEventListener("pause", () => {
  if (session?.native && trackAudio.paused && !trackAudio.ended) pauseGame();
});
trackAudio.addEventListener("error", () => {
  if (!session?.native || !["countdown", "running", "paused"].includes(mode)) return;
  showIdle();
  reportPlayback("配乐播放中断。可以重新点开始游戏。");
});
$("sensitivity").addEventListener("input", (event) => {
  sensitivity = Number(event.target.value);
  sensors.setSensitivity(sensitivity);
  saveNumber("sensitivity", sensitivity);
  updateSettings();
});
$("offset").addEventListener("input", (event) => {
  offset = Number(event.target.value);
  saveNumber("offset", offset);
  updateSettings();
});

for (const [lane, button] of Object.entries(controls)) {
  button.addEventListener("pointerdown", (event) => {
    if (event.button === 0) act(lane, event.timeStamp);
  });
  button.addEventListener("click", (event) => {
    if (event.detail === 0) act(lane, event.timeStamp);
  });
}
document.addEventListener("keydown", (event) => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || document.querySelector("dialog[open]")) return;
  if (event.code === "Escape") {
    if (mode === "paused") resumeGame();
    else if (mode === "practice" || mode === "results") showIdle();
    else pauseGame();
    return;
  }
  const lane = keyLanes[event.code];
  if (lane) {
    event.preventDefault();
    act(lane, event.timeStamp);
  }
});
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseGame(); });
window.addEventListener("storage", (event) => {
  if (!isScoreStorageKey(event.key)) return;
  best = scoresFor(currentTrack)[0]?.score ?? 0;
  updateStats();
  if (songDialog.open) renderSongMenu();
});
window.addEventListener("pagehide", () => {
  if (mode === "loading") showIdle({ focusStart: false });
  else pauseGame();
  sensors.stop();
  refreshDevices();
  updateDeviceMessage("音频仅在本机处理");
});

for (const track of tracks) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "song-option";
  button.dataset.track = track.id;
  const title = document.createElement("span");
  title.textContent = track.title;
  const tempo = document.createElement("span");
  tempo.textContent = track.bpm + " BPM";
  button.append(title, tempo);
  button.addEventListener("click", () => {
    menuTrack = track;
    renderSongMenu();
  });
  songButtons.set(track.id, button);
  $("song-options").append(button);
}
updateTrackDetails();
showIdle({ focusStart: false });
updateSettings();
