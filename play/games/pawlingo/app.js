import { pets } from "./lessons.js?v=e3f5e04ca2ea";
import { units, words } from "./curriculum.js?v=e3f5e04ca2ea";
import { scenes } from "./scenes.js?v=e3f5e04ca2ea";
import { freeChatReply } from "./free-chat.js?v=e3f5e04ca2ea";
import { checkInStreak, dateBefore, dateKey, dayNumber, planRewards, planSizes, shopItems, unlockedByCheckIns } from "./collection.js?v=e3f5e04ca2ea";
import { beginCapture, canCaptureVoice, gradeReading } from "./voice.js?v=e3f5e04ca2ea";
import { inWeChat, onVoiceModelStatus, prepareVoiceModel, resumeStoredVoiceModel, voiceModelStatus } from "./voice-model.js?v=e3f5e04ca2ea";
import { createPetLife, petMotionImage } from "./pet-life.js?v=e3f5e04ca2ea";

const main = document.querySelector("#main");
const toast = document.querySelector("#toast");
const renameDialog = document.querySelector("#rename-dialog");
const storageKey = "pawlingo.v1";
const libraryPageSize = 24;
const wordById = new Map(words.map(word => [word.id, word]));
const alphabeticalWords = [...words].sort((a, b) => a.id.localeCompare(b.id));
const weChatVoiceHelp = "微信里若无法录音，点右上角「···」，选择「在浏览器打开」。";
const careActions = {
  feed: { icon: "bowl", label: "喂食", stat: "food", gain: 20, cost: 3, message: "吧唧吧唧，真好吃！", effect: "cookie" },
  clean: { icon: "bath", label: "洗澡", stat: "clean", gain: 22, cost: 0, message: "洗完澡，香喷喷！", effect: "drop" },
  play: { icon: "play", label: "陪玩", stat: "mood", gain: 18, cost: 0, message: "太好玩啦，再来一次！", effect: "heart" },
};
const stats = [
  { key: "food", icon: "bowl", label: "饱腹", color: "amber" },
  { key: "clean", icon: "drop", label: "清洁", color: "sky" },
  { key: "mood", icon: "heart", label: "心情", color: "rose" },
];
const pettingReplies = {
  shiba: "嘿嘿，摸摸好舒服！",
  hamster: "吱吱，再摸一下！",
  kangaroo: "嘻嘻，想贴贴！",
  koala: "好舒服，再摸一会儿。",
  capybara: "嗯……舒服得眯眼了。",
};

const cap = (value, max = 100) => Math.max(0, Math.min(max, value));
const icon = name => `<span class="i i-${name}" aria-hidden="true"></span>`;
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

function initialState() {
  return {
    pet: pets[0].id,
    word: words[0].id,
    biscuits: 12,
    points: 0,
    checkIns: [],
    petNames: {},
    owned: [],
    wardrobe: {},
    decor: [],
    scene: scenes[0].id,
    planSize: 3,
    planQueue: { day: "", scenes: {} },
    day: dateKey(),
    petStats: Object.fromEntries(pets.map(pet => [pet.id, { food: 65, clean: 82, mood: 78, xp: 0 }])),
    completed: {},
    dialogueCompleted: {},
    voiceBest: {},
    history: [],
  };
}

function loadState() {
  const base = initialState();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !pets.some(pet => pet.id === saved.pet)) return base;
    const state = { ...base, ...saved, petStats: { ...base.petStats, ...saved.petStats } };
    if (!words.some(word => word.id === state.word)) state.word = base.word;
    if (!scenes.some(scene => scene.id === state.scene)) state.scene = base.scene;
    if (!planSizes.includes(state.planSize)) state.planSize = base.planSize;
    state.dialogueCompleted ??= {};
    advanceDay(state);
    return state;
  } catch {
    return base;
  }
}

function advanceDay(data) {
  const today = dateKey();
  if (data.day === today) return false;
  const elapsed = (dayNumber(today) - dayNumber(data.day)) / 86400000;
  if (elapsed > 0) {
    for (const pet of pets) {
      const current = data.petStats[pet.id];
      current.food = Math.max(20, current.food - elapsed * 12);
      current.clean = Math.max(20, current.clean - elapsed * 8);
      current.mood = Math.max(20, current.mood - elapsed * 8);
    }
  }
  data.day = today;
  return true;
}

const state = loadState();
let mode = "dialogue";
let exampleIndex = 0;
let dialogueLine = scenes.find(scene => scene.id === state.scene).lines.findIndex(([speaker]) => speaker === 0);
let freeChatHistory = [];
let freeChatProblem = "";
let quiz = null;
let micStatus = "idle";
let micSession;
let speechResult = null;
let dialogueTypedFeedback = "";
let roomReaction = null;
let reactionTimer;
let toastTimer;
let playing;
let playingKey = "";
let activePage = "";
let libraryQuery = "";
let libraryPage = 0;
let renamePetId = "";
let jumpToPractice = false;
let dayTimer;
let petStroke;
let skipPetClick = false;
let petMotion;
const livingPet = createPetLife(() => micStatus !== "idle" || Boolean(roomReaction));

const currentPet = () => pets.find(pet => pet.id === state.pet);
const currentWord = () => wordById.get(state.word);
const currentScene = () => scenes.find(scene => scene.id === state.scene);
const userLineIndexes = scene => scene.lines.flatMap(([speaker], index) => speaker === 0 ? [index] : []);
const petLineIndex = index => index % 2 === 0 ? index + 1 : index - 1;
const sceneRole = (scene, speaker) => speaker === 0 ? (scene.roles[0] === "你" ? "你" : `你（${scene.roles[0]}）`) : `${petName(currentPet())}（${scene.roles[1]}）`;
const dialogueKey = (scene, index) => `${scene.id}:${index}`;
const dialogueDoneToday = (scene, index) => state.dialogueCompleted[dialogueKey(scene, index)] === dateKey();
const petName = pet => state.petNames[pet.id] || pet.name;
const petLabel = pet => escapeText(petName(pet));
const completed = (word, kind) => Boolean(state.completed[`${word.id}:${kind}`]);
const passedToday = (word, kind) => state.completed[`${word.id}:${kind}`] === dateKey();
const plannedComplete = item => dialogueDoneToday(item.scene, item.index);
const checkedIn = () => state.checkIns.includes(dateKey());
const level = xp => Math.floor(xp / 30) + 1;
const page = () => ["library", "progress", "plan", "shop"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    showToast("浏览器未能保存进度，这次仍可继续练习。", "info");
  }
}

function petArt(pet, extra = "") {
  const index = pets.indexOf(pet);
  return `<span class="pet-art ${extra}" style="--col:${index % 3};--row:${Math.floor(index / 3)}" aria-hidden="true"><img src="assets/pets.webp" alt="" draggable="false"></span>`;
}

function todaysPlan() {
  if (state.planQueue?.day !== dateKey()) state.planQueue = { day: dateKey(), scenes: {} };
  const assigned = (state.planQueue.scenes ??= {});
  const scene = currentScene();
  const saved = assigned[scene.id] ?? [];
  const indexes = userLineIndexes(scene);
  if (saved.length !== indexes.length) {
    assigned[scene.id] = indexes
      .sort((a, b) => dayNumber(state.dialogueCompleted[dialogueKey(scene, a)]) - dayNumber(state.dialogueCompleted[dialogueKey(scene, b)]));
    save();
  }
  return assigned[scene.id].slice(0, state.planSize).map(index => ({ scene, index, line: scene.lines[index] }));
}

function itemArt(item, extra = "") {
  const frame = item.frame ?? ({ beret: 0, crown: 1, bow: 2, lamp: 3, cushion: 4, daisy: 5 })[item.id];
  const columns = item.sheet ? 5 : 3;
  const source = item.sheet ? `assets/${item.sheet}.png` : "assets/shop-items.webp";
  return `<span class="pet-art item-art ${item.sheet ? "new-sheet" : ""} ${extra}" data-item="${item.id}" data-slot="${item.slot}" style="--col:${frame % columns};--row:${Math.floor(frame / columns)}" aria-hidden="true"><img src="${source}" alt="" draggable="false"></span>`;
}

function equipped(item, pet = currentPet()) {
  return item.kind === "wear" ? state.wardrobe[pet.id]?.[item.slot] === item.id : state.decor.includes(item.id);
}

function careMeters(pet) {
  return stats.map(stat => {
    const value = state.petStats[pet.id][stat.key];
    return `<div class="meter ${stat.color}">
      <span class="meter-label">${icon(stat.icon)}${stat.label}<b>${value}<small>%</small></b></span>
      <span class="meter-track" role="meter" aria-label="${stat.label}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"><span style="--value:${value}%"></span></span>
    </div>`;
  }).join("");
}

function roomEffect(reaction) {
  const at = reaction.point;
  const origin = at ? ` style="--pet-x:${at.x}%;--pet-y:${at.y}%"` : "";
  return `<div class="room-effect${at ? " petting-effect" : ""}"${origin} aria-hidden="true"><span>${icon(reaction.effect)}</span><span>${icon("sparkles")}</span><span>${icon(reaction.effect)}</span></div>`;
}

function roomCard(pet) {
  const xp = state.petStats[pet.id].xp;
  return `<section class="room card" aria-label="宠物小屋">
    <div class="scene">
      <img class="room-bg" src="assets/room.webp" alt="">
      ${shopItems.filter(item => item.kind === "decor" && equipped(item)).map(item => itemArt(item, "scene-decor")).join("")}
      <div class="room-meta">
        <button class="room-place" data-action="find-companions">${icon("paw")} <span>换宠物</span></button>
        <span class="room-level">${icon("star")} Lv. ${level(xp)}</span>
      </div>
      <div class="scene-center">
        <div class="pet-bubble ${roomReaction ? "reacting" : ""}" aria-live="polite">${roomReaction?.text ?? pet.message}</div>
        <button class="pet-touch ${roomReaction && !roomReaction.point ? "bouncing" : ""}" data-action="pet-touch" data-pet="${pet.id}" aria-label="摸摸${petLabel(pet)}" title="轻点或左右滑动抚摸">
          <span class="pet-large">
            <span class="pet-body">
              ${petArt(pet, "pet-still")}
              <span class="pet-art pet-poses" style="--col:0;--row:0" aria-hidden="true"><img src="${petMotionImage(pet.id)}" alt="" draggable="false"></span>
              ${shopItems.filter(item => item.kind === "wear" && equipped(item, pet)).map(item => itemArt(item, `outfit outfit-${item.slot}`)).join("")}
            </span>
          </span>
        </button>
        ${roomReaction ? roomEffect(roomReaction) : ""}
      </div>
      <div class="scene-bottom">
        <button class="pet-name" data-action="rename" aria-label="给${petLabel(pet)}改名" title="改名"><strong>${petLabel(pet)} ${icon("edit")}</strong><span>${pet.kind} · ${pet.english}</span></button>
        <div class="care-buttons">
          ${Object.entries(careActions).map(([id, action]) => `<button class="care-button care-${id}" data-action="care" data-arg="${id}" title="${action.cost ? "消耗 3 块饼干" : action.label}">${icon(action.icon)}<span>${action.label}</span></button>`).join("")}
        </div>
      </div>
    </div>
    <div class="room-stats">${careMeters(pet)}</div>
  </section>`;
}

function button(label, action, arg = "", className = "") {
  return `<button class="${className}" data-action="${action}"${arg ? ` data-arg="${arg}"` : ""}>${label}</button>`;
}

function audioButton(key, label, className = "round-button") {
  const active = playingKey === key;
  return `<button class="${className}${active ? " is-playing" : ""}" data-action="audio" data-arg="${key}" aria-label="${label}" title="${label}">${icon("volume")}${className === "text-button" ? `<span>${label}</span>` : ""}</button>`;
}

function quizPanel(word) {
  if (!quiz) return `<div class="phonics-note"><span class="note-icon">${icon("info")}</span><p>${word.rule}</p></div>
    ${button(completed(word, "phonics") ? `再做一次拼读小测 ${icon("arrow")}` : `拼读小测 ${icon("arrow")}`, "quiz", "", "primary full")}`;
  const focus = word.chunks[word.focus];
  return `<div class="quiz-panel">
    <div class="quiz-title"><strong>${word.parts ? "哪一部分读作" : `哪个字母${focus[0].length > 1 ? "组合" : ""}发`} <span class="ipa">/${focus[1]}/</span>？</strong><div class="quiz-tools">${audioButton(`ph-${focus[2]}`, "听题", "text-button")}<button class="bare close-quiz" data-action="quiz-close" aria-label="关闭小测">${icon("close")}</button></div></div>
    <div class="quiz-answers">
      ${word.chunks.map(([letters], i) => button(letters, "answer", String(i), `quiz-choice ${quiz.answer === i ? (i === word.focus ? "correct" : "incorrect") : ""}`)).join("")}
    </div>
    ${quiz.feedback ? `<div class="quiz-feedback ${quiz.answer === word.focus ? "good" : ""}"><span role="status">${quiz.feedback}</span>${quiz.answer === word.focus ? button(`读例句 ${icon("arrow")}`, "continue-sentence", "sentence", "quiz-continue") : ""}</div>` : ""}
  </div>`;
}

function wordShowcase(word) {
  return `<div class="word-showcase">
    <div class="word-picture ${units.find(unit => unit.id === word.unit).color}">${icon(word.icon)}</div>
    <div class="word-title ${word.id.length > 8 ? "long-word" : ""}"><strong lang="en">${word.id}</strong><span><span lang="en" class="ipa">/${word.ipa}/</span> <span class="meaning">${word.zh}</span></span></div>
    ${audioButton(`word-${word.id}`, `听 ${word.id} 的发音`)}
  </div>`;
}

function phonicsPanel(word) {
  return `<div class="practice-content">
    ${wordShowcase(word)}
    <div class="sound-label"><span>${word.parts ? "分段拼读" : "拆音拼读"}</span><small>${word.parts ? "点击听每一段" : "点击听每个音"}</small></div>
    <div class="sounds" style="--chunk-count:${word.chunks.length}">
      ${word.chunks.map(([letters, sound, file], i) => `<button class="sound-tile tone-${i}${playingKey === "ph-" + file ? " is-playing" : ""}" data-action="audio" data-arg="ph-${file}" aria-label="听 ${letters} 的音 /${sound}/"><b lang="en">${letters}</b><span class="ipa">/${sound}/</span>${icon("volume")}</button>`).join("")}
    </div>
    ${quizPanel(word)}
  </div>`;
}

function voiceExercise(word) {
  if (mode === "dialogue") {
    const scene = currentScene();
    return { singleWord: false, key: `dialogue:${dialogueKey(scene, dialogueLine)}`, text: scene.lines[dialogueLine][1] };
  }
  if (mode === "word") return { singleWord: true, key: `word:${word.id}`, text: word.id };
  return { singleWord: false, key: `sentence:${word.id}:${exampleIndex}`, text: word.examples[exampleIndex][0] };
}

function voiceFeedback(singleWord) {
  if (!speechResult) return "";
  if (!speechResult.heard) {
    return `<div class="speech-result" role="status">${escapeText(speechResult.message)}</div>`;
  }
  const heading = speechResult.correct ? (singleWord ? "单词匹配！" : "整句匹配！") : "再试一次";
  const matchedWord = speechResult.alternate ? "识别成了同音词或同音拼写，读音匹配" : "系统听到了目标单词";
  const detail = singleWord ? (speechResult.correct ? matchedWord : "再听一遍示范，然后只读这个词") :
    `匹配 ${speechResult.matched}/${speechResult.total} 个词`;
  return `<div class="speech-result ${speechResult.correct ? "good" : ""}" role="status">
    <div class="speech-score-head">
      <div class="speech-score"><small>本次得分</small><div><strong>${speechResult.score}</strong><span> / 100</span></div></div>
      <div class="speech-score-detail"><strong>${heading}</strong><p>${detail}</p></div>
    </div>
    <p>听到的是 <span lang="en">${escapeText(speechResult.heard)}</span></p>
    ${speechResult.correct || singleWord ? "" : `<div class="matched-words">${speechResult.tokens.map(token => `<span lang="en" class="${token.kind}" title="${({ match:"匹配", substitute:"读成了其他词", missing:"可能漏读", extra:"多读的词" })[token.kind]}">${escapeText(token.text)}${token.kind === "extra" ? " +" : ""}</span>`).join("")}</div><small>橙色词请重读，带 + 的词是多听到的。</small>`}
  </div>`;
}

function modelDownloadText(model) {
  return `${(model.loaded / 1000000).toFixed(1)} / ${(model.total / 1000000).toFixed(1)} MB`;
}

function modelDownloadPercent(model) {
  return Math.min(100, Math.floor(model.loaded / model.total * 100));
}

function voiceModelContents(model) {
  const labels = {
    idle: "语音模型",
    checking: "正在检查本地模型",
    downloading: "正在下载语音模型",
    importing: "正在核对模型文件",
    unpacking: "正在解压模型",
    initializing: model.cached ? "正在启动本地模型" : "正在初始化识别",
    saving: "正在保存到本机",
    ready: "语音模型已就绪",
    error: "语音模型加载失败",
  };
  const canStart = model.phase === "idle" || model.phase === "error";
  const isLoading = !canStart && model.phase !== "ready";
  const downloading = model.phase === "downloading";
  const storageLocation = inWeChat ? "微信" : "此浏览器";
  const detail = model.phase === "idle" ? `首次约 41 MB，保存后可在${storageLocation}复用。` :
    model.phase === "ready" ? (model.saved ? (model.cached ? `已从${inWeChat ? "微信本地" : "本地"}缓存读取` : `已保存到${storageLocation}`) : `${storageLocation}未能保存模型，仅本次可用`) :
    model.phase === "error" ? model.message : "";
  return `<div class="voice-model-row">
    <span class="voice-model-icon">${icon(model.phase === "ready" ? "check" : "mic")}</span>
    <div class="voice-model-copy"><strong aria-live="polite">${labels[model.phase]}</strong>
      ${detail ? `<small>${escapeText(detail)}</small>` : ""}
      ${downloading ? `<small class="voice-model-bytes">${modelDownloadText(model)}</small>` : ""}
    </div>
    ${downloading ? `<b class="voice-model-percent">${modelDownloadPercent(model)}%</b>` : ""}
    ${canStart ? button(model.phase === "error" ? "重试" : "提前加载", "prepare-voice", "", "secondary voice-prepare") : ""}
  </div>
  ${canStart && inWeChat ? `<div class="voice-model-import">
    ${button("读取已下载模型", "choose-voice-file", "", "bare")}
    <input id="voice-model-file" type="file" hidden>
  </div>` : ""}
  ${isLoading ? `<progress class="voice-model-track" aria-label="${downloading ? "语音模型下载进度" : labels[model.phase]}" max="100"${downloading ? ` value="${modelDownloadPercent(model)}"` : ""}></progress>` : ""}`;
}

function updateVoiceModelPanel(model) {
  const panel = main.querySelector("#voice-model");
  if (!panel) return;
  if (panel.dataset.phase !== model.phase) {
    panel.dataset.phase = model.phase;
    panel.innerHTML = voiceModelContents(model);
  } else if (model.phase === "downloading") {
    panel.querySelector(".voice-model-bytes").textContent = modelDownloadText(model);
    const percent = modelDownloadPercent(model);
    panel.querySelector(".voice-model-percent").textContent = `${percent}%`;
    panel.querySelector("progress").value = percent;
  }
}

function voicePanel(word) {
  const exercise = voiceExercise(word);
  const best = state.voiceBest[exercise.key];
  const scene = currentScene();
  const line = scene.lines[dialogueLine];
  const petIndex = petLineIndex(dialogueLine);
  const petLine = scene.lines[petIndex];
  const [english, chinese] = mode === "dialogue" ? line.slice(1) : word.examples[exampleIndex];
  const model = voiceModelStatus();
  const controls = {
    idle: [icon("mic") + " 开始跟读", "record", ""],
    requesting: [icon("clock") + " 正在开启麦克风…", "cancel-recording", " listening"],
    recording: [icon("stop") + " 读完了，开始评分", "record-stop", " listening"],
    checking: [icon("clock") + (model.phase === "ready" ? " 正在评分…" : " 模型就绪后评分…"), "cancel-recording", " listening"],
  };
  const [label, action, className] = controls[micStatus];
  return `<div class="practice-content sentence-content">
    ${exercise.singleWord ? wordShowcase(word) : mode === "dialogue" ? `
    <div class="example-card dialogue-example">
      ${petIndex < dialogueLine ? `<div class="dialogue-pet-line"><small>${escapeText(sceneRole(scene, 1))}先说</small><strong lang="en">${escapeText(petLine[1])}</strong><p>${escapeText(petLine[2])}</p>${audioButton(`dialogue-${scene.id}-${petIndex}`, "听宠物说", "text-button")}</div>` : ""}
      <small class="dialogue-speaker">${escapeText(sceneRole(scene, 0))} · 第 ${userLineIndexes(scene).indexOf(dialogueLine) + 1} 回合</small>
      <strong lang="en">${escapeText(english)}</strong>
      <p>${escapeText(chinese)}</p>
      <div class="example-audio">
        ${audioButton(`dialogue-${scene.id}-${dialogueLine}`, "听我的台词", "text-button")}
        ${audioButton(`dialogue-${scene.id}-${dialogueLine}-slow`, "慢速", "text-button")}
      </div>
      ${petIndex > dialogueLine ? `<div class="dialogue-pet-line ${dialogueDoneToday(scene, dialogueLine) ? "" : "pending"}">${dialogueDoneToday(scene, dialogueLine) ? `<small>${escapeText(sceneRole(scene, 1))}接话</small><strong lang="en">${escapeText(petLine[1])}</strong><p>${escapeText(petLine[2])}</p>${audioButton(`dialogue-${scene.id}-${petIndex}`, "听宠物回应原音", "text-button")}` : `<small>你说完这一句，${petLabel(currentPet())}就会接话。</small>${audioButton(`dialogue-${scene.id}-${petIndex}`, "先听宠物回应原音", "text-button")}`}</div>` : ""}
    </div>` : `
    <div class="examples" aria-label="例句选择">
      ${word.examples.map((_, i) => `<button data-action="example" data-arg="${i}" class="${i === exampleIndex ? "chosen" : ""}" aria-pressed="${i === exampleIndex}">例句 ${i + 1}</button>`).join("")}
    </div>
    <div class="example-card">
      <strong lang="en">${english}</strong>
      <p>${chinese}</p>
      <div class="example-audio">
        ${audioButton(`sentence-${word.id}-${exampleIndex}`, "听示范", "text-button")}
        ${audioButton(`sentence-${word.id}-${exampleIndex}-slow`, "慢速", "text-button")}
      </div>
      ${word.sources ? `<details class="example-credit"><summary>例句出处</summary><a href="https://tatoeba.org/en/sentences/show/${word.sources[exampleIndex][0][0]}" target="_blank" rel="noopener noreferrer">原句 · ${escapeText(word.sources[exampleIndex][0][1])}</a> · <a href="https://tatoeba.org/en/sentences/show/${word.sources[exampleIndex][1][0]}" target="_blank" rel="noopener noreferrer">译文 · ${escapeText(word.sources[exampleIndex][1][1])}</a></details>` : ""}
    </div>`}
    <section id="voice-model" class="voice-model-panel" data-phase="${model.phase}" aria-label="语音模型状态">${voiceModelContents(model)}</section>
    <div class="voice-instruction">${icon("mic")}<span>${micStatus === "recording" ? "可以开始读了，读完后点击下方按钮。" : (exercise.singleWord ? "听示范，然后读出这个单词。" : mode === "dialogue" ? "听原音提示，再回应宠物。" : "听示范，然后读出完整例句。")}</span>${mode === "dialogue" && micStatus === "idle" ? audioButton(`dialogue-${scene.id}-${dialogueLine}`, "播放台词原音提示", "text-button") : ""}${best === undefined ? "" : `<strong class="voice-best" aria-label="历史最高 ${best} 分">最高 ${best} 分</strong>`}</div>
    ${micStatus === "recording" && micSession?.meter ? `<div class="mic-input" data-detected="false"><span>麦克风输入</span><span class="mic-level" aria-hidden="true"><i></i></span><small>等待声音</small></div>` : ""}
    ${button(label, action, "", "primary full mic-button" + className)}
    ${voiceFeedback(exercise.singleWord)}
    ${mode === "dialogue" && !dialogueDoneToday(scene, dialogueLine) ? `<form id="dialogue-text-form" class="free-chat-form"><label for="dialogue-text-input">也可以输入你的台词来回应</label><div><input id="dialogue-text-input" name="message" type="text" maxlength="180" autocomplete="off" placeholder="输入上面的英文台词"><button type="submit" class="secondary">回应</button></div></form>${dialogueTypedFeedback ? `<small class="dialogue-typed-feedback" role="status">${escapeText(dialogueTypedFeedback)}</small>` : ""}` : ""}
    ${mode === "dialogue" && dialogueDoneToday(scene, dialogueLine) && userLineIndexes(scene).indexOf(dialogueLine) < userLineIndexes(scene).length - 1 ? button(`继续下一回合 ${icon("arrow")}`, "dialogue-next-step", "", "secondary full") : ""}
    <small class="privacy-tip">${speechResult?.heard ? "分数参考词句匹配和识别把握。" : "音频在本机识别。"}</small>
    ${inWeChat ? `<small class="wechat-voice-help">${weChatVoiceHelp}</small>` : ""}
  </div>`;
}

function freeChatPanel() {
  const model = voiceModelStatus();
  const controls = {
    idle: ["开始说话", "record"],
    requesting: ["正在开启麦克风…", "cancel-recording"],
    recording: ["说完了，发送给宠物", "record-stop"],
    checking: ["正在听你说话…", "cancel-recording"],
  };
  const [label, action] = controls[micStatus];
  const messages = freeChatHistory.length ? freeChatHistory : [{ role: "pet", en: `Hi! I am ${petName(currentPet())}. What would you like to talk about?`, zh: "你好！你想聊什么？" }];
  return `<div class="practice-content free-chat-panel">
    <div class="chat-history" aria-live="polite">${messages.map((message, index) => `<div class="chat-message ${message.role === "pet" ? "from-pet" : "from-user"}">
      <small>${message.role === "pet" ? petLabel(currentPet()) : "你"}</small><strong lang="en">${escapeText(message.en)}</strong>${message.zh ? `<span>${escapeText(message.zh)}</span>` : ""}
      ${message.role === "pet" ? `<button class="bare chat-speak" data-action="free-speak" data-arg="${index}" aria-label="听宠物说这句话">${icon("volume")}</button>` : ""}
    </div>`).join("")}</div>
    <section id="voice-model" class="voice-model-panel" data-phase="${model.phase}" aria-label="语音模型状态">${voiceModelContents(model)}</section>
    ${button(`${icon("mic")} ${label}`, action, "", "primary full mic-button")}
    ${micStatus === "recording" && micSession?.meter ? `<div class="mic-input" data-detected="false"><span>麦克风输入</span><span class="mic-level" aria-hidden="true"><i></i></span><small>等待声音</small></div>` : ""}
    ${freeChatProblem ? `<div class="speech-result mic-problem" role="alert">${escapeText(freeChatProblem)}</div>` : ""}
    <form id="free-chat-form" class="free-chat-form"><label for="free-chat-input">也可以输入英语</label><div><input id="free-chat-input" name="message" type="text" maxlength="160" autocomplete="off" placeholder="例如：What do you like to eat?"><button type="submit" class="secondary">发送</button></div></form>
    <small class="privacy-tip">支持常见日常话题；听不懂时会请你换种说法。自由对话不计入每日计划。语音在本机识别。</small>
    ${inWeChat ? `<small class="wechat-voice-help">${weChatVoiceHelp}</small>` : ""}
  </div>`;
}

function speakFreeReply(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = .88;
  const voice = speechSynthesis.getVoices().find(item => item.lang.toLowerCase().startsWith("en"));
  if (voice) utterance.voice = voice;
  speechSynthesis.speak(utterance);
}

function sendFreeChat(message) {
  const text = message.trim().slice(0, 160);
  if (!text) return;
  freeChatProblem = "";
  const reply = freeChatReply(text, petName(currentPet()));
  freeChatHistory.push({ role: "user", en: text }, { role: "pet", ...reply });
  if (freeChatHistory.length > 20) freeChatHistory = freeChatHistory.slice(-20);
  render();
  main.querySelector("#free-chat-input")?.focus({ preventScroll: true });
  main.querySelector(".chat-history")?.scrollTo(0, 100000);
  speakFreeReply(reply.en);
}

function practiceCard() {
  const word = currentWord();
  const dialogue = mode === "dialogue";
  const free = mode === "free";
  const scene = currentScene();
  const userIndexes = userLineIndexes(scene);
  const index = dialogue ? userIndexes.indexOf(dialogueLine) : words.indexOf(word);
  const length = dialogue ? userIndexes.length : words.length;
  const stepName = dialogue ? scene.name : free ? "说说今天的事" : units.find(unit => unit.id === word.unit).name;
  return `<section class="practice card" id="practice" aria-labelledby="practice-title" tabindex="-1">
    <div class="practice-head">
      <div class="study-symbol">${icon("book")}</div>
      <div><h2 id="practice-title">${dialogue ? "情景对话" : free ? "和宠物自由聊" : "单词练习"}</h2><p>${stepName}${free ? "" : ` <span>·</span> ${index + 1}/${length}`}</p></div>
      ${free ? "" : `<div class="word-nav">
        <button class="bare" data-action="${dialogue ? "dialogue-prev" : "word-prev"}" aria-label="上一${dialogue ? "句对话" : "个单词"}" ${index === 0 ? "disabled" : ""}>${icon("back")}</button>
        <button class="bare" data-action="${dialogue ? "dialogue-next" : "word-next"}" aria-label="下一${dialogue ? "句对话" : "个单词"}" ${index === length - 1 ? "disabled" : ""}>${icon("chevron")}</button>
      </div>`}
    </div>
    <div class="conversation-tabs" aria-label="对话方式">
      <button class="${dialogue ? "active" : ""}" data-action="mode" data-arg="dialogue" aria-pressed="${dialogue}">${icon("mic")} 情景对话</button>
      <button class="${free ? "active" : ""}" data-action="mode" data-arg="free" aria-pressed="${free}">${icon("heart")} 自由对话</button>
    </div>
    <div class="study-tabs" aria-label="练习方式">
      <button class="${mode === "phonics" ? "active" : ""}" data-action="mode" data-arg="phonics" aria-pressed="${mode === "phonics"}">${icon("layers")} 自然拼读 ${completed(word, "phonics") ? icon("check") : ""}</button>
      <button class="${mode === "word" ? "active" : ""}" data-action="mode" data-arg="word" aria-pressed="${mode === "word"}">${icon("mic")} 单词跟读</button>
      <button class="${mode === "sentence" ? "active" : ""}" data-action="mode" data-arg="sentence" aria-pressed="${mode === "sentence"}">${icon("mic")} 例句跟读 ${completed(word, "sentence") ? icon("check") : ""}</button>
    </div>
    ${mode === "phonics" ? phonicsPanel(word) : free ? freeChatPanel() : voicePanel(word)}
    ${mode === "phonics" && !quiz ? `<div class="reward-hint">${icon("cookie")}${passedToday(word, "phonics") ? "今日饼干与经验已领取" : "今日首通 +5 饼干 · +10 经验"}</div>` : ""}
  </section>`;
}

function petPicker() {
  return `<section class="companions" id="companions" aria-labelledby="companion-title">
    <div class="section-head"><h2 id="companion-title">${icon("paw")} 选择学习搭子</h2><span>每只宠物都有独立的成长记录</span></div>
    <div class="companion-grid">${pets.map(pet => `<button class="companion card ${pet.color}${pet.id === state.pet ? " selected" : ""}" data-action="select-pet" data-arg="${pet.id}" aria-pressed="${pet.id === state.pet}">
      <span class="companion-art">${petArt(pet)}</span><span class="companion-text"><strong>${pet.kind}</strong><small>${petLabel(pet)}</small></span>
      ${pet.id === state.pet ? `<span class="chosen-dot">${icon("check")}</span>` : ""}
    </button>`).join("")}</div>
  </section>`;
}

function home() {
  const pet = currentPet();
  const planWords = todaysPlan();
  const count = planWords.filter(plannedComplete).length;
  return `<section class="intro home-intro">
    <div class="intro-text"><h1>和<span>${petLabel(pet)}</span>一起学英语<span class="title-spark">${icon("sparkles")}</span></h1><p>走进日常情景，听对话、轮流开口说英语。</p></div>
    <div class="today-actions">
      <a class="daily" href="#plan"><span class="daily-icon">${icon("target")}</span><div><strong>每日计划</strong><div class="daily-track" role="progressbar" aria-label="今日单词进度" aria-valuenow="${count}" aria-valuemin="0" aria-valuemax="${planWords.length}">${planWords.map((_, i) => `<i class="${i < count ? "filled" : ""}"></i>`).join("")}</div></div><b>${count}<small>/${planWords.length}</small></b></a>
      ${checkInButton()}
    </div>
  </section>
  <div class="workspace">${roomCard(pet)}${practiceCard()}</div>
  ${petPicker()}`;
}

function libraryCards(visible) {
  return `<div class="word-grid">${visible.map(word => `<button class="library-word" data-action="select-word" data-arg="${word.id}">
        <span><strong lang="en">${word.id}</strong><small class="ipa">/${word.ipa}/ · ${word.zh}</small></span>
        ${icon(completed(word, "phonics") && completed(word, "sentence") ? "check" : "chevron")}
      </button>`).join("")}</div>`;
}

function libraryResults() {
  const query = libraryQuery.trim().normalize("NFKC").toLowerCase();
  const matches = query ? alphabeticalWords.filter(word => word.id.includes(query) || word.zh.includes(query))
    .sort((a, b) => Number(b.id === query) - Number(a.id === query) || Number(b.id.startsWith(query)) - Number(a.id.startsWith(query))) : alphabeticalWords;
  if (!matches.length) return `<p class="card library-empty" role="status">全词库里没有找到「${escapeText(libraryQuery.trim())}」。试试完整单词、词首或中文词义。</p>`;
  const pages = Math.ceil(matches.length / libraryPageSize);
  const start = libraryPage * libraryPageSize;
  const visible = matches.slice(start, start + libraryPageSize);
  return `<div class="unit-list"><section class="unit card"><div class="unit-title"><h2>${query ? "搜索结果" : "全部单词"}</h2><p role="status">${query ? `找到 ${matches.length} 个词` : `${words.length} 个词，按字母排序`}</p></div>${libraryCards(visible)}</section></div>
    ${pages > 1 ? `<nav class="library-pagination" aria-label="词库分页">
      <button class="secondary" data-action="library-prev" ${libraryPage === 0 ? "disabled" : ""}>${icon("back")} 上一页</button>
      <span>第 ${libraryPage + 1} / ${pages} 页</span>
      <button class="secondary" data-action="library-next" ${libraryPage + 1 === pages ? "disabled" : ""}>下一页 ${icon("chevron")}</button>
    </nav>` : ""}`;
}

function scenePicker(action) {
  return `<div class="scene-grid" aria-label="日常场景">${scenes.map(scene => `<button class="scene-card card ${scene.id === state.scene ? "selected" : ""}" data-action="${action}" data-arg="${scene.id}" aria-pressed="${scene.id === state.scene}">
    <span class="scene-icon ${scene.color}">${icon(scene.icon)}</span><strong>${scene.name}</strong><small>${scene.subtitle}</small>
  </button>`).join("")}</div>`;
}

function library() {
  const scene = currentScene();
  return `<section class="intro intro-secondary"><div><h1>情景对话</h1><p>选一个日常场景，先听两人对话，再逐句开口练习。</p></div><a href="#plan" class="secondary">${icon("calendar")} 每日计划</a></section>
    ${scenePicker("scene-select")}
    <section class="card scene-transcript"><div class="section-title"><span class="summary-icon ${scene.color}">${icon(scene.icon)}</span><div><h2>${scene.name}</h2><p>你和${petLabel(currentPet())}轮流说话</p></div>${button("开始对话", "dialogue-select", String(userLineIndexes(scene)[0]), "primary")}</div>
      <div class="dialogue-list">${scene.lines.map(([speaker, english, chinese], index) => `<article class="dialogue-row ${speaker === 0 ? "speaker-first" : "speaker-second"}">
        ${speaker === 0 ? `<button class="dialogue-line" data-action="dialogue-select" data-arg="${index}"><small>${escapeText(sceneRole(scene, speaker))} · 第 ${userLineIndexes(scene).indexOf(index) + 1} 回合${dialogueDoneToday(scene, index) ? " · 今日已完成" : ""}</small><strong lang="en">${escapeText(english)}</strong><span>${escapeText(chinese)}</span></button>` : `<div class="dialogue-line"><small>${escapeText(sceneRole(scene, speaker))}</small><strong lang="en">${escapeText(english)}</strong><span>${escapeText(chinese)}</span></div>`}
        ${audioButton(`dialogue-${scene.id}-${index}`, `听第 ${index + 1} 句`, "text-button")}
      </article>`).join("")}</div>
    </section>
    <section class="wordbank"><div class="section-head"><h2>单词工具箱</h2><span>${words.length} 个词，可按需查找和拼读</span></div>
      <div class="library-tools"><input type="search" id="library-query" aria-label="搜索全部单词" placeholder="搜索英文或中文" value="${escapeText(libraryQuery)}"></div>
      <div id="library-results">${libraryResults()}</div>
      <details class="library-sources"><summary>词汇与例句来源</summary><p>释义参考 <a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noopener noreferrer">ECDICT</a>，美式读音参考 <a href="https://github.com/cmusphinx/cmudict" target="_blank" rel="noopener noreferrer">CMUdict</a>。扩展例句来自 <a href="https://www.manythings.org/anki/" target="_blank" rel="noopener noreferrer">Tatoeba 双语语料</a>，按 <a href="https://creativecommons.org/licenses/by/2.0/fr/" target="_blank" rel="noopener noreferrer">CC BY 2.0 FR</a> 使用，部分译文转换为简体。作者见例句出处。</p></details>
    </section>`;
}

function checkInButton() {
  const done = checkedIn();
  const ready = todaysPlan().every(plannedComplete);
  return `<button class="check-in ${done ? "checked" : ""}" data-action="check-in" ${done || !ready ? "disabled" : ""}>
    ${icon(done ? "check" : "calendar")}<span>${done ? "今日已打卡" : ready ? "领取积分" : "完成计划后打卡"}</span>${done ? "" : `<small>+${planRewards[state.planSize]}</small>`}
  </button>`;
}

function plan() {
  const assigned = todaysPlan();
  const done = assigned.filter(plannedComplete).length;
  const next = assigned.find(item => !plannedComplete(item));
  const now = new Date();
  return `<section class="intro intro-secondary"><div><h1>每日计划</h1><p>和宠物完成 ${state.planSize} 回合情景对话，再打卡领取 ${planRewards[state.planSize]} 积分。</p></div></section>
    ${scenePicker("scene-select")}
    <div class="plan-grid">
      <section class="card plan-task">
        <div class="section-title"><span class="summary-icon green">${icon("target")}</span><div><h2>今天的对话</h2><p>${currentScene().name} · ${done}/${assigned.length} 回合已完成</p></div>
          ${next ? button(`${done === 0 ? "开始对话" : "继续对话"} ${icon("playcard")}`, "plan-line", String(next.index), "primary") : `<span class="finish-label">${icon("check")} 今日计划已完成</span>`}
        </div>
        <div class="plan-list">${assigned.map(item => `<button class="plan-word" data-action="plan-line" data-arg="${item.index}">
          <span class="plan-word-name"><strong lang="en">${escapeText(item.line[1])}</strong><small>${escapeText(item.line[2])}</small></span>
          <span class="plan-word-steps">
            <span class="${plannedComplete(item) ? "done" : ""}">${icon(plannedComplete(item) ? "check" : "mic")} ${plannedComplete(item) ? "已完成" : "待接话"}</span>
          </span>${icon("chevron")}
        </button>`).join("")}</div>
      </section>
      <div class="plan-sidebar">
        <section class="card plan-box">
          <div class="section-title"><span class="summary-icon yellow">${icon("calendar")}</span><div><h2>每日打卡</h2><p>连续 ${checkInStreak(state.checkIns)} 天 · 累计 ${state.checkIns.length} 天</p></div></div>
          <div class="check-calendar">${Array.from({ length: 7 }, (_, i) => {
            const date = dateBefore(6 - i, now);
            const isChecked = state.checkIns.includes(dateKey(date));
            return `<div class="calendar-day ${isChecked ? "done" : ""} ${i === 6 ? "today" : ""}" aria-label="${date.getMonth()+1}月${date.getDate()}日${isChecked ? "已打卡" : "未打卡"}"><small>${i === 6 ? "今天" : (date.getMonth()+1) + "/" + date.getDate()}</small><span>${isChecked ? icon("check") : "·"}</span></div>`;
          }).join("")}</div>
          ${checkInButton()}
        </section>
        <section class="card plan-box">
          <div class="section-title"><span class="summary-icon lilac">${icon("sliders")}</span><div><h2>计划设置</h2><p>选择每天练习的对话回合数</p></div></div>
          <div class="size-options" aria-label="每日回合数">${planSizes.map(size => `<button data-action="plan-size" data-arg="${size}" aria-pressed="${size === state.planSize}"><strong>${size}</strong> 回合/天</button>`).join("")}</div>
        </section>
      </div>
    </div>`;
}

function shopProduct(item) {
  const owned = state.owned.includes(item.id);
  const active = equipped(item);
  const locked = !owned && !unlockedByCheckIns(item, state.checkIns);
  const short = item.price - state.points;
  const actionLabel = active ? (item.kind === "wear" ? "换下" : "收起") :
    item.kind === "wear" ? "穿上" : "摆放";
  return `<article class="product ${active ? "product-active" : ""}">
    <div class="product-display ${item.tone}">
      ${itemArt(item)}
      ${owned ? `<span class="product-tag">${icon(active ? "check" : "box")} ${active ? "使用中" : "已拥有"}</span>` : ""}
    </div>
    <div class="product-info"><h3>${item.name}</h3>
      ${owned ? button(actionLabel, "equip", item.id, "secondary product-button") : locked ?
        `<button class="secondary product-button" disabled aria-label="${item.name}，第 ${item.unlockAt} 次打卡解锁">第 ${item.unlockAt} 次打卡解锁</button><small class="product-short">${item.price} 积分兑换</small>` :
        `<button class="secondary product-button" data-action="redeem" data-arg="${item.id}" aria-label="用 ${item.price} 积分兑换${item.name}${short > 0 ? `，还差 ${short} 积分` : ""}" ${short > 0 ? "disabled" : ""}>${icon("starcoin")} ${item.price} 积分兑换</button>${short > 0 ? `<small class="product-short">还差 ${short} 积分</small>` : ""}`}
    </div>
  </article>`;
}

function shop() {
  const checkIns = new Set(state.checkIns).size;
  return `<section class="intro intro-secondary shop-intro">
    <div><h1>积分商店</h1><p>完成每日对话计划后打卡：3 回合 +20、5 回合 +30、8 回合 +40 积分。累计打卡 ${checkIns} 次；新商品在前 5 次打卡中逐步解锁，兑换一次即可永久使用。</p></div>
    <a class="secondary" href="#home">${icon("home")} 回小屋看看</a>
  </section>
  <div class="shop-grid">${[
    { kind: "wear", title: "宠物时装", detail: `${petLabel(currentPet())}的衣柜`, icon: "clothes", tone: "lilac" },
    { kind: "decor", title: "房间装饰", detail: "摆在宠物小屋里", icon: "lamp", tone: "yellow" },
  ].map(group => `<section class="card shop-section">
    <div class="section-title"><span class="summary-icon ${group.tone}">${icon(group.icon)}</span><div><h2>${group.title}</h2><p>${group.detail}</p></div></div>
    <div class="products">${shopItems.filter(item => item.kind === group.kind).map(shopProduct).join("")}</div>
  </section>`).join("")}</div>`;
}

function progress() {
  const phonicsCount = words.filter(word => completed(word, "phonics")).length;
  const speechCount = words.filter(word => completed(word, "sentence")).length;
  const dialogueCount = Object.keys(state.dialogueCompleted).length;
  const dialogueTotal = scenes.reduce((total, scene) => total + userLineIndexes(scene).length, 0);
  return `<section class="intro intro-secondary"><div><h1>成长记录</h1><p>每天首次通过一项练习，获得 5 饼干和 10 点宠物经验；完成每日计划后打卡领取积分。</p></div><a class="secondary" href="#plan">${icon("calendar")} 查看打卡</a></section>
    <div class="progress-summary">
      <div class="card summary"><span class="summary-icon blue">${icon("mic")}</span><span>对话回合</span><strong>${dialogueCount}<small> / ${dialogueTotal}</small></strong></div>
      <div class="card summary"><span class="summary-icon green">${icon("layers")}</span><span>拼读通过</span><strong>${phonicsCount}<small> / ${words.length}</small></strong></div>
      <div class="card summary"><span class="summary-icon lilac">${icon("mic")}</span><span>跟读通过</span><strong>${speechCount}<small> / ${words.length}</small></strong></div>
      <div class="card summary"><span class="summary-icon yellow">${icon("cookie")}</span><span>当前饼干</span><strong>${state.biscuits}</strong></div>
    </div>
    <div class="progress-grid">
      <section class="card progress-panel"><h2>宠物成长</h2>${pets.map(pet => {
        const xp = state.petStats[pet.id].xp;
        return `<div class="growth-row"><span class="growth-art ${pet.color}">${petArt(pet)}</span><div><strong>${petLabel(pet)} <small>${pet.kind}</small></strong><div class="growth-track"><span style="--value:${xp % 30 / 30 * 100}%"></span></div></div><b>Lv. ${level(xp)}</b></div>`;
      }).join("")}</section>
      <section class="card progress-panel"><h2>最近练习</h2>${state.history.length ? state.history.slice(0, 8).map(item => `<div class="history-row"><span class="summary-icon ${item.kind === "phonics" ? "green" : "lilac"}">${icon(item.kind === "phonics" ? "layers" : "mic")}</span><div><strong><span lang="en">${escapeText(item.word)}</span> · ${item.kind === "dialogue" ? "情景对话" : item.kind === "phonics" ? "自然拼读" : "例句跟读"}</strong><small>${petLabel(pets.find(pet => pet.id === item.pet))}获得 10 经验</small></div><b>+5 ${icon("cookie")}</b></div>`).join("") : `<p class="empty">完成一个情景对话回合，这里就会出现记录。</p><a class="primary back-home" href="#home">去练习 ${icon("arrow")}</a>`}</section>
    </div>`;
}

function render() {
  const focused = document.activeElement;
  const focusAction = main.contains(focused) ? focused.dataset.action : "";
  const focusArg = focused.dataset.arg;
  const targetPage = page();
  document.querySelectorAll("[data-icon]").forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  document.querySelectorAll("[data-page]").forEach(el => {
    if (el.dataset.page === targetPage) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  document.querySelector("#balance").textContent = state.biscuits;
  document.querySelector("#points").textContent = state.points;
  main.innerHTML = ({ home, library, progress, plan, shop })[targetPage]();
  livingPet.attach(main.querySelector(".scene-center"), state.pet);
  if (roomReaction) livingPet.cheer();
  if (targetPage === "home" && mode !== "phonics") resumeStoredVoiceModel();
  if (activePage !== targetPage) {
    activePage = targetPage;
    if (targetPage !== "home" || !jumpToPractice) window.scrollTo({ top: 0, behavior: "instant" });
  }
  if (targetPage === "home" && jumpToPractice) {
    jumpToPractice = false;
    const practice = main.querySelector("#practice");
    practice.focus({ preventScroll: true });
    practice.scrollIntoView({ block: "nearest" });
    return;
  }
  if (focusAction) {
    const replacement = [...main.querySelectorAll("[data-action]")].find(el => el.dataset.action === focusAction && el.dataset.arg === focusArg);
    replacement?.focus({ preventScroll: true });
  }
}

function showToast(message, symbol = "check") {
  clearTimeout(toastTimer);
  toast.innerHTML = icon(symbol) + `<span>${escapeText(message)}</span>`;
  toast.classList.add("shown");
  toastTimer = setTimeout(() => toast.classList.remove("shown"), 3200);
}

function react(text, effect, point) {
  clearTimeout(reactionTimer);
  petMotion?.cancel();
  roomReaction = { text, effect, point };
  if (point) {
    const center = main.querySelector(".scene-center");
    const bubble = center.querySelector(".pet-bubble");
    const button = center.querySelector(".pet-touch");
    bubble.textContent = text;
    bubble.classList.add("reacting");
    button.classList.remove("bouncing");
    center.querySelector(".room-effect")?.remove();
    center.insertAdjacentHTML("beforeend", roomEffect(roomReaction));
    livingPet.cheer();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      petMotion = button.querySelector(".pet-large").animate([
        { transform: "none" },
        { transform: "translate(-7px, -4px) rotate(-7deg) scale(1.035, .965)", offset: .20 },
        { transform: "translate(6px, -2px) rotate(6deg)", offset: .40 },
        { transform: "translate(-4px, -1px) rotate(-4deg)", offset: .59 },
        { transform: "translate(2px, 0) rotate(2deg)", offset: .78 },
        { transform: "none" },
      ], { duration: 570, easing: "ease-out", id: "pet-wiggle" });
    }
  } else {
    render();
  }
  reactionTimer = setTimeout(() => {
    roomReaction = null;
    const center = main.querySelector(".scene-center");
    if (!center) return;
    const bubble = center.querySelector(".pet-bubble");
    bubble.textContent = currentPet().message;
    bubble.classList.remove("reacting");
    center.querySelector(".pet-touch").classList.remove("bouncing");
    center.querySelector(".room-effect")?.remove();
  }, 2100);
}

function petWithPointer(button, event) {
  const rect = button.getBoundingClientRect();
  const positioned = event.type === "pointermove" || event.detail > 0;
  const x = positioned ? Math.max(18, cap((event.clientX - rect.left) * 100 / rect.width, 82)) : 50;
  const y = positioned ? Math.max(22, cap((event.clientY - rect.top) * 100 / rect.height, 69)) : 44;
  react(pettingReplies[state.pet], "heart", { x, y });
}

function startPetStroke(event) {
  if (!event.isPrimary || event.button !== 0) return;
  skipPetClick = false;
  const button = event.target.closest('[data-action="pet-touch"]');
  if (!button) return;
  livingPet.hold();
  petStroke = { id: event.pointerId, button, x: event.clientX, y: event.clientY, last: -Infinity, stroked: false };
}

function movePetStroke(event) {
  const stroke = petStroke;
  if (!stroke || stroke.id !== event.pointerId || !stroke.button.isConnected) return;
  const dx = event.clientX - stroke.x;
  const dy = event.clientY - stroke.y;
  if (event.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) return;
  if (Math.hypot(dx, dy) < 16 || event.timeStamp - stroke.last < 320) return;
  const rect = stroke.button.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;
  Object.assign(stroke, { x: event.clientX, y: event.clientY, last: event.timeStamp, stroked: true });
  petWithPointer(stroke.button, event);
}

function endPetStroke(event) {
  if (petStroke?.id !== event.pointerId) return;
  skipPetClick = event.type === "pointerup" && petStroke.stroked;
  petStroke = undefined;
  livingPet.release();
}

function reward(kind) {
  const word = currentWord();
  const key = `${word.id}:${kind}`;
  if (state.completed[key] === dateKey()) return false;
  const pet = currentPet();
  const current = state.petStats[pet.id];
  const before = level(current.xp);
  state.completed[key] = dateKey();
  state.biscuits += 5;
  current.xp += 10;
  current.mood = cap(current.mood + 5);
  state.history.unshift({ word: word.id, kind, pet: pet.id });
  if (state.history.length > 40) state.history.pop();
  save();
  react(before < level(current.xp) ? `升级啦！Lv. ${level(current.xp)}` : "你真棒！我又长大了一点。", "sparkles");
  showToast(`+5 饼干 · ${petName(pet)}经验 +10`, "cookie");
  return true;
}

function rewardDialogue() {
  const scene = currentScene();
  const key = dialogueKey(scene, dialogueLine);
  if (dialogueDoneToday(scene, dialogueLine)) return false;
  const pet = currentPet();
  const current = state.petStats[pet.id];
  const before = level(current.xp);
  state.dialogueCompleted[key] = dateKey();
  state.biscuits += 5;
  current.xp += 10;
  current.mood = cap(current.mood + 5);
  state.history.unshift({ word: scene.lines[dialogueLine][1], kind: "dialogue", pet: pet.id, scene: scene.id });
  if (state.history.length > 40) state.history.pop();
  save();
  react(before < level(current.xp) ? `升级啦！Lv. ${level(current.xp)}` : "我听懂啦！我们接着聊。", "sparkles");
  showToast(`对话完成 · +5 饼干 · ${petName(pet)}经验 +10`, "cookie");
  if (petLineIndex(dialogueLine) > dialogueLine) play(`dialogue-${scene.id}-${petLineIndex(dialogueLine)}`, true);
  return true;
}

function care(id) {
  const action = careActions[id];
  const pet = currentPet();
  const current = state.petStats[pet.id];
  if (current[action.stat] === 100) {
    showToast(petName(pet) + ({ feed: "已经吃饱啦", clean: "已经干干净净啦", play: "现在很开心" })[id], action.effect);
    return;
  }
  if (state.biscuits < action.cost) {
    showToast("喂食需要 3 块饼干，完成新练习可以获得。", "cookie");
    return;
  }
  state.biscuits -= action.cost;
  current[action.stat] = cap(current[action.stat] + action.gain);
  save();
  react(action.message, action.effect);
}

function stopPlayback() {
  playing?.pause();
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  playing = undefined;
  playingKey = "";
  updateAudioButtons();
}

function updateAudioButtons() {
  main.querySelectorAll('[data-action="audio"]').forEach(button => button.classList.toggle("is-playing", button.dataset.arg === playingKey));
}

function play(key, automatic = false) {
  if (micStatus !== "idle") cancelMic();
  stopPlayback();
  const slower = key.endsWith("-slow") && (key.startsWith("dialogue-") || key.startsWith("sentence-") && currentWord().sources);
  const sourceKey = slower ? key.slice(0, -5) : key;
  const player = new Audio(`assets/audio/${sourceKey}.${sourceKey.startsWith("dialogue-") ? "wav" : "mp3"}`);
  if (slower) player.playbackRate = .75;
  playing = player;
  playingKey = key;
  updateAudioButtons();
  const finish = () => {
    if (playing !== player) return;
    playing = undefined;
    playingKey = "";
    updateAudioButtons();
  };
  player.addEventListener("ended", finish, { once: true });
  player.play().catch(() => {
    if (playing === player && !automatic) showToast("发音暂时无法播放，请重试。", "info");
    finish();
  });
}

function cancelMic() {
  micSession?.controller.abort();
  micSession = undefined;
  if (micStatus === "idle") return;
  micStatus = "idle";
  render();
}

function microphoneMessage(error) {
  if (["NotAllowedError", "PermissionDeniedError", "SecurityError"].includes(error.name)) {
    return inWeChat ? weChatVoiceHelp : "麦克风权限未开启。请允许此网页使用麦克风，再试一次。";
  }
  if (["NotFoundError", "NotReadableError", "AbortError"].includes(error.name)) return "无法使用麦克风。请检查麦克风是否已连接、是否被占用。";
  return error.message || "跟读暂时无法核对，请再试一次。";
}

function showMicLevel(session, level) {
  if (micSession !== session || micStatus !== "recording") return;
  const indicator = main.querySelector(".mic-input");
  if (!indicator) return;
  indicator.style.setProperty("--mic-level", `${Math.round(Math.min(1, Math.sqrt(level * 15)) * 100)}%`);
  if (level >= .00075 && indicator.dataset.detected === "false") {
    indicator.dataset.detected = "true";
    indicator.querySelector("small").textContent = "收到了声音";
  }
}

async function record() {
  stopPlayback();
  const free = mode === "free";
  const exercise = free ? null : voiceExercise(currentWord());
  if (!canCaptureVoice()) {
    const message = inWeChat ? weChatVoiceHelp : "当前浏览器无法录音。请用 Safari、Chrome 或 Edge 打开此试玩页。";
    if (free) freeChatProblem = message;
    else speechResult = { message };
    render();
    return;
  }
  const controller = new AbortController();
  const session = { controller };
  const pet = state.pet;
  micSession = session;
  speechResult = null;
  freeChatProblem = "";
  micStatus = "requesting";
  render();
  const onStop = async transcription => {
    if (controller.signal.aborted) return;
    micStatus = "checking";
    render();
    let chatText = "";
    let chatProblem = "";
    try {
      const { audible, recognition } = await transcription;
      if (controller.signal.aborted) return;
      if (free) {
        chatText = recognition?.text?.trim() ?? "";
        if (!chatText) chatProblem = audible ? "录到了声音，但没听清英文。请再说一次，或用文字输入。" : "没有收到足够的声音，请检查麦克风后再试。";
      } else speechResult = gradeReading(exercise.text, recognition, exercise.singleWord) ?? {
        message: audible
          ? (exercise.singleWord ? "录到了声音，但没识别出英文。请再听一遍示范，只读这个单词。" : "录到了声音，但没识别出英文。请靠近麦克风，再读一遍完整例句。")
          : "没有收到足够的麦克风输入。请检查麦克风或蓝牙耳机，再录一次。",
      };
    } catch (error) {
      if (controller.signal.aborted) return;
      if (free) chatProblem = microphoneMessage(error);
      else speechResult = { message: microphoneMessage(error) };
    }
    micStatus = "idle";
    micSession = undefined;
    if (free) {
      if (chatText) sendFreeChat(chatText);
      else {
        freeChatProblem = chatProblem;
        render();
      }
      return;
    }
    const newBest = speechResult.score > (state.voiceBest[exercise.key] ?? -1);
    if (newBest) state.voiceBest[exercise.key] = speechResult.score;
    if (!exercise.singleWord && speechResult.correct && state.pet === pet && (mode === "dialogue" ? rewardDialogue() : reward("sentence"))) return;
    if (newBest) save();
    render();
  };
  try {
    const capture = await beginCapture(onStop, controller.signal, level => showMicLevel(session, level));
    if (!capture || controller.signal.aborted || micStatus !== "requesting") return;
    Object.assign(session, capture);
    micStatus = "recording";
    render();
    main.querySelector('[data-action="record-stop"]')?.focus({ preventScroll: true });
  } catch (error) {
    if (controller.signal.aborted) return;
    micStatus = "idle";
    micSession = undefined;
    if (free) freeChatProblem = microphoneMessage(error);
    else speechResult = { message: microphoneMessage(error) };
    render();
  }
}

function changeWord(id, nextMode = mode) {
  cancelMic();
  stopPlayback();
  state.word = id;
  mode = nextMode;
  exampleIndex = 0;
  speechResult = null;
  quiz = null;
  save();
  if (page() !== "home") location.hash = "#home";
  else render();
}

function changeDialogue(index) {
  if (!userLineIndexes(currentScene()).includes(index)) return;
  cancelMic();
  stopPlayback();
  dialogueLine = index;
  mode = "dialogue";
  speechResult = null;
  dialogueTypedFeedback = "";
  quiz = null;
  jumpToPractice = true;
  if (page() !== "home") location.hash = "#home";
  else render();
}

function renamePet(event) {
  event.preventDefault();
  const input = renameDialog.querySelector("input");
  const error = renameDialog.querySelector("#rename-error");
  const name = input.value.trim();
  const length = (Intl.Segmenter ? [...new Intl.Segmenter().segment(name)] : Array.from(name)).length;
  if (!name || length > 12 || /[\p{Cc}\p{Bidi_Control}]/u.test(name)) {
    error.textContent = "请输入 1 到 12 个可显示的字符。";
    input.focus();
    return;
  }
  state.petNames[renamePetId] = name;
  save();
  renameDialog.close();
  render();
  main.querySelector('[data-action="rename"]')?.focus({ preventScroll: true });
  showToast("名字已保存");
}

function editName() {
  renamePetId = currentPet().id;
  const input = renameDialog.querySelector("input");
  input.value = petName(currentPet());
  renameDialog.querySelector("#rename-error").textContent = "";
  renameDialog.showModal();
  input.select();
}

function runCheckIn() {
  if (checkedIn()) return;
  if (!todaysPlan().every(plannedComplete)) {
    showToast("完成今日情景对话后再打卡。", "calendar");
    return;
  }
  const earned = planRewards[state.planSize];
  state.checkIns.push(dateKey());
  state.points += earned;
  save();
  render();
  showToast(`计划完成 · +${earned} 积分`, "calendar");
}

function refreshDay() {
  clearTimeout(dayTimer);
  if (advanceDay(state)) {
    save();
    render();
  }
  const tomorrow = new Date();
  tomorrow.setHours(24, 0, 0, 100);
  dayTimer = setTimeout(refreshDay, tomorrow.getTime() - Date.now());
}

function setEquipment(item, on) {
  if (item.kind === "wear") {
    const outfit = state.wardrobe[state.pet] ??= {};
    if (on) outfit[item.slot] = item.id;
    else delete outfit[item.slot];
  } else if (on) {
    state.decor = state.decor.filter(id => shopItems.find(candidate => candidate.id === id)?.slot !== item.slot);
    state.decor.push(item.id);
  } else {
    state.decor = state.decor.filter(id => id !== item.id);
  }
}

function updateItem(action, id) {
  const item = shopItems.find(candidate => candidate.id === id);
  if (!item) return;
  const owned = state.owned.includes(id);
  if (action === "redeem") {
    if (owned || !unlockedByCheckIns(item, state.checkIns) || state.points < item.price) return;
    state.points -= item.price;
    state.owned.push(id);
    setEquipment(item, true);
    showToast(`已兑换并使用 ${item.name}`, "check");
  } else if (owned) {
    setEquipment(item, !equipped(item));
  } else {
    return;
  }
  save();
  render();
}

function onAction(event) {
  const trigger = event.target.closest("[data-action]");
  if (!trigger) return;
  const { action, arg } = trigger.dataset;
  const word = currentWord();
  switch (action) {
    case "pet-touch":
      if (!skipPetClick || event.detail === 0) petWithPointer(trigger, event);
      skipPetClick = false;
      break;
    case "rename": editName(); break;
    case "rename-dismiss": renameDialog.close(); break;
    case "check-in": runCheckIn(); break;
    case "redeem":
    case "equip": updateItem(action, arg); break;
    case "scene-select":
      if (!scenes.some(scene => scene.id === arg)) return;
      state.scene = arg;
      dialogueLine = userLineIndexes(currentScene())[0];
      speechResult = null;
      save();
      render();
      break;
    case "library-prev":
    case "library-next":
      libraryPage += action === "library-prev" ? -1 : 1;
      render();
      main.querySelector("#library-query")?.scrollIntoView({ block: "nearest" });
      break;
    case "plan-size": state.planSize = Number(arg); save(); render(); break;
    case "plan-line":
    case "dialogue-select": changeDialogue(Number(arg)); break;
    case "find-companions":
      main.querySelector(".companion.selected")?.focus({ preventScroll: true });
      main.querySelector("#companions")?.scrollIntoView({ block: "nearest" });
      break;
    case "care": care(arg); break;
    case "select-pet":
      if (state.pet === arg) return;
      cancelMic();
      speechResult = null;
      freeChatHistory = [];
      state.pet = arg;
      save();
      react(currentPet().message, "heart");
      break;
    case "select-word":
      jumpToPractice = true;
      changeWord(arg, "phonics");
      break;
    case "word-prev":
    case "word-next": {
      const target = words[words.indexOf(word) + (action === "word-prev" ? -1 : 1)];
      if (target) changeWord(target.id);
      break;
    }
    case "dialogue-prev":
    case "dialogue-next": {
      const sequence = userLineIndexes(currentScene());
      const target = sequence[sequence.indexOf(dialogueLine) + (action === "dialogue-prev" ? -1 : 1)];
      if (target !== undefined) changeDialogue(target);
      break;
    }
    case "dialogue-next-step": {
      const sequence = userLineIndexes(currentScene());
      const target = sequence[sequence.indexOf(dialogueLine) + 1];
      if (target !== undefined) changeDialogue(target);
      break;
    }
    case "mode":
    case "continue-sentence":
      if (mode === arg) return;
      cancelMic();
      stopPlayback();
      mode = arg;
      quiz = null;
      speechResult = null;
      dialogueTypedFeedback = "";
      render();
      break;
    case "example":
      cancelMic();
      stopPlayback();
      exampleIndex = Number(arg);
      speechResult = null;
      render();
      break;
    case "audio": play(arg); break;
    case "free-speak": {
      const messages = freeChatHistory.length ? freeChatHistory : [{ en: `Hi! I am ${petName(currentPet())}. What would you like to talk about?` }];
      const message = messages[Number(arg)];
      if (message?.role !== "user") speakFreeReply(message.en);
      break;
    }
    case "quiz":
      quiz = { answer: null, feedback: "" };
      render();
      main.querySelector(".quiz-choice")?.focus({ preventScroll: true });
      break;
    case "quiz-close":
      quiz = null;
      render();
      main.querySelector('[data-action="quiz"]')?.focus({ preventScroll: true });
      break;
    case "answer": {
      const answer = Number(arg);
      if (quiz.answer === word.focus) return;
      quiz = { answer, feedback: answer === word.focus ? "答对啦！" : "再听听上面的音，试一次。" };
      if (answer !== word.focus || !reward("phonics")) render();
      break;
    }
    case "record": record(); break;
    case "record-stop": micSession?.stop?.(); break;
    case "prepare-voice": prepareVoiceModel(true).catch(() => {}); break;
    case "choose-voice-file": main.querySelector("#voice-model-file")?.click(); break;
    case "cancel-recording": cancelMic(); break;
  }
}

function updateLibrarySearch(event) {
  if (event.target.id !== "library-query" || event.isComposing) return;
  const results = main.querySelector("#library-results");
  if (!results) return;
  libraryQuery = event.target.value;
  libraryPage = 0;
  results.innerHTML = libraryResults();
}

document.addEventListener("click", onAction);
document.addEventListener("change", event => {
  if (event.target.id !== "voice-model-file") return;
  const [file] = event.target.files;
  if (file) prepareVoiceModel(true, file).catch(() => {});
});
document.addEventListener("input", updateLibrarySearch);
document.addEventListener("compositionend", updateLibrarySearch);
document.addEventListener("pointerdown", startPetStroke, { passive: true });
document.addEventListener("pointermove", movePetStroke, { passive: true });
document.addEventListener("pointerup", endPetStroke, { passive: true });
document.addEventListener("pointercancel", endPetStroke, { passive: true });
document.querySelector("#rename-form").addEventListener("submit", renamePet);
document.addEventListener("submit", event => {
  if (event.target.id === "free-chat-form") {
    event.preventDefault();
    sendFreeChat(event.target.elements.message.value);
  } else if (event.target.id === "dialogue-text-form") {
    event.preventDefault();
    const answer = event.target.elements.message.value.trim();
    if (!answer) return;
    const expected = currentScene().lines[dialogueLine][1];
    const result = gradeReading(expected, { text: answer });
    dialogueTypedFeedback = result?.correct ? "回应成功，宠物接话啦。" : "再试一次，请把上面的英文台词输入完整。";
    if (result?.correct && rewardDialogue()) return;
    render();
  }
});
window.addEventListener("hashchange", () => {
  cancelMic();
  stopPlayback();
  render();
});
window.addEventListener("pagehide", () => { if (micSession) cancelMic(); });
window.addEventListener("focus", refreshDay);
onVoiceModelStatus(updateVoiceModelPanel);
save();
render();
refreshDay();
