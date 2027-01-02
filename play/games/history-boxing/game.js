const ANIMALS = [
  { id: "kangaroo", name: "袋鼠", detail: "弹跳自如" },
  { id: "shiba", name: "柴犬", detail: "沉着机敏" },
  { id: "hamster", name: "仓鼠", detail: "小小勇士" },
  { id: "capybara", name: "卡皮巴拉", detail: "稳如磐石" },
  { id: "sloth", name: "树懒", detail: "慢中有招" },
  { id: "snake", name: "蛇", detail: "盘身出击" },
  { id: "tiger", name: "老虎", detail: "气势十足" },
  { id: "panda", name: "熊猫", detail: "柔中带劲" },
  { id: "snow-leopard", name: "雪豹", detail: "身手轻盈" }
];

const MAX_HEALTH = 4;
const FORMAT_CYCLE = ["choice", "timeline", "choice", "truefalse"];
const QUESTION_STORAGE_KEY = "history-boxing-questions-v5";
const SOUND_STORAGE_KEY = "history-boxing-sound-enabled";
const $ = (id) => document.getElementById(id);
const selectionScreen = $("selection-screen");
const matchScreen = $("match-screen");
const resultScreen = $("result-screen");
const animalGrid = $("animal-grid");
let gameMode = "solo";
let selectedAnimal = null;
let secondAnimal = null;
let selectedSlot = 0;
let match = null;
let animationTimer = null;
let computerTimer = null;
let motionCancels = [];
let questionProgress = loadQuestionProgress();
let soundEnabled = loadSoundPreference();
const soundEffects = {
  hit: new Audio("assets/sfx/hit-soft.wav"),
  dodge: new Audio("assets/sfx/dodge-soft.wav")
};
Object.values(soundEffects).forEach((sound) => { sound.preload = "auto"; });

function loadSoundPreference() {
  try { return localStorage.getItem(SOUND_STORAGE_KEY) !== "false"; }
  catch { return true; }
}

function renderSoundToggle() {
  $("sound-toggle").textContent = `音效：${soundEnabled ? "开" : "关"}`;
  $("sound-toggle").setAttribute("aria-pressed", String(soundEnabled));
}

function setSoundEnabled(enabled) {
  soundEnabled = enabled;
  if (!enabled) Object.values(soundEffects).forEach((sound) => sound.pause());
  try { localStorage.setItem(SOUND_STORAGE_KEY, String(enabled)); }
  catch { /* The setting still works for this page if storage is unavailable. */ }
  renderSoundToggle();
}

function playSoundEffect(kind) {
  if (!soundEnabled) return;
  const sound = soundEffects[kind];
  sound.pause();
  sound.currentTime = 0;
  sound.volume = kind === "hit" ? .5 : .55;
  sound.play()?.catch(() => { /* Browser audio permission may need a user gesture. */ });
}

function animalImage(animal) {
  return `assets/animation/${animal.id}-idle.webp`;
}

function animationSheet(animal, action) {
  return `assets/animation/${animal.id}-${action}.webp`;
}

function renderSelectionState() {
  $("solo-mode").classList.toggle("active", gameMode === "solo");
  $("duo-mode").classList.toggle("active", gameMode === "duo");
  $("solo-mode").setAttribute("aria-pressed", String(gameMode === "solo"));
  $("duo-mode").setAttribute("aria-pressed", String(gameMode === "duo"));
  $("duo-slots").hidden = gameMode !== "duo";
  $("slot-player").textContent = `玩家 1：${selectedAnimal?.name ?? "请选择动物"}`;
  $("slot-opponent").textContent = `玩家 2：${secondAnimal?.name ?? "请选择动物"}`;
  $("slot-player").classList.toggle("active", selectedSlot === 0);
  $("slot-opponent").classList.toggle("active", selectedSlot === 1);

  animalGrid.querySelectorAll(".animal-card").forEach((card) => {
    const side = card.dataset.animal === selectedAnimal?.id ? "p1"
      : gameMode === "duo" && card.dataset.animal === secondAnimal?.id ? "p2" : "";
    card.dataset.side = side;
    card.setAttribute("aria-pressed", String(Boolean(side)));
    card.querySelector(".selected-check").textContent = side === "p1" ? "1" : side === "p2" ? "2" : "";
  });
  $("start-button").disabled = !selectedAnimal || (gameMode === "duo" && !secondAnimal);
  $("selection-hint").textContent = gameMode === "solo"
    ? selectedAnimal ? `已选择${selectedAnimal.name}，电脑会随机派出对手。` : "请选择一只动物。"
    : !selectedAnimal ? "先为玩家 1 选动物。"
      : !secondAnimal ? "再为玩家 2 选另一只动物。"
        : `${selectedAnimal.name}对阵${secondAnimal.name}，可以开赛了！`;
}

function drawRoster() {
  animalGrid.replaceChildren();
  ANIMALS.forEach((animal) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "animal-card";
    button.dataset.animal = animal.id;
    button.innerHTML = `<span class="animal-art"><img src="${animalImage(animal)}" alt="" loading="lazy"></span><span class="animal-meta"><span><strong>${animal.name}</strong><small>${animal.detail}</small></span><span class="selected-check" aria-hidden="true"></span></span>`;
    button.addEventListener("click", () => selectAnimal(animal));
    animalGrid.append(button);
  });
  renderSelectionState();
}

function setMode(mode) {
  gameMode = mode;
  selectedSlot = mode === "duo" && selectedAnimal && !secondAnimal ? 1 : 0;
  renderSelectionState();
}

function selectAnimal(animal) {
  if (gameMode === "solo" || selectedSlot === 0) {
    selectedAnimal = animal;
    if (secondAnimal?.id === animal.id) secondAnimal = null;
    if (gameMode === "duo" && !secondAnimal) selectedSlot = 1;
  } else if (animal.id !== selectedAnimal?.id) {
    secondAnimal = animal;
  }
  renderSelectionState();
}

function questionType(question) { return question.type || "choice"; }

function questionTopic(question) {
  if (question.topic) return question.topic;
  const subject = `${question.question} ${(question.events || []).join(" ")} ${question.fact}`;
  const groups = [
    ["先秦", /夏朝|商朝|周朝|甲骨|青铜|大禹|春秋|战国|孔子|商鞅|都江堰/],
    ["秦汉", /秦朝|秦始皇|嬴政|兵马俑|小篆|汉朝|西汉|东汉|张骞|蔡伦|司马迁|张衡/],
    ["魏晋", /三国|魏|蜀|吴|诸葛|王羲之|东晋/],
    ["隋唐", /隋朝|唐朝|李白|杜甫|玄奘|鉴真|赵州桥|武则天/],
    ["宋元", /北宋|南宋|宋朝|毕昇|苏轼|岳飞|清明上河图|元朝|忽必烈/],
    ["明清", /明朝|清朝|郑和|李时珍|康熙|故宫/],
    ["近现代", /辛亥|五四|新中国|中华人民共和国|改革开放|1949|1978/]
  ];
  return groups.find(([, pattern]) => pattern.test(subject))?.[0] || "其他";
}

function questionConcept(question) {
  if (question.concept) return question.concept;
  const prompt = question.question;
  const concepts = [
    ["甲骨文", /甲骨文|甲骨/], ["都江堰", /都江堰/], ["孔子", /孔子/],
    ["秦统一", /秦统一|秦始皇|统一六国/], ["秦都咸阳", /秦朝的都城|咸阳/],
    ["张骞丝路", /张骞|丝绸之路/], ["蔡伦造纸", /蔡伦|造纸/],
    ["史记", /史记|司马迁/], ["张衡地动仪", /张衡|地动仪/],
    ["三国", /三国|东吴|蜀汉/], ["王羲之", /王羲之|书圣|兰亭集序/],
    ["大运河", /大运河/], ["赵州桥", /赵州桥/], ["长安", /长安/],
    ["李白", /李白|诗仙/], ["杜甫", /杜甫|诗圣/], ["玄奘", /玄奘/],
    ["鉴真", /鉴真/], ["科举", /科举/], ["唐三彩", /唐三彩/],
    ["活字印刷", /活字|毕昇/], ["北宋都城", /北宋都城|汴京/],
    ["清明上河图", /清明上河图/], ["交子", /交子/],
    ["司马光通鉴", /司马光|资治通鉴/], ["指南针", /指南针/],
    ["元大都", /元大都|大都/], ["岳飞", /岳飞/], ["苏轼", /苏轼/],
    ["郑和", /郑和|下西洋/], ["本草纲目", /本草纲目|李时珍/],
    ["辛亥革命", /辛亥革命/], ["五四运动", /五四运动/],
    ["新中国成立", /新中国成立|中华人民共和国成立/],
    ["改革开放", /改革开放/], ["虎门销烟", /虎门销烟|林则徐/],
    ["故宫", /故宫|紫禁城/], ["敦煌", /敦煌|莫高窟/]
  ];
  return concepts.find(([, pattern]) => pattern.test(prompt))?.[0] || prompt;
}

function shuffledQuestionIndices(type) {
  const result = HISTORY_QUESTIONS.flatMap((question, index) => questionType(question) === type ? [index] : []);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function freshQuestionDecks() {
  return Object.fromEntries(["choice", "timeline", "truefalse"].map((type) => [type, shuffledQuestionIndices(type)]));
}

function loadQuestionProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(QUESTION_STORAGE_KEY));
    if (saved?.total === HISTORY_QUESTIONS.length && ["choice", "timeline", "truefalse"].every((type) =>
      Array.isArray(saved.decks?.[type]) && saved.decks[type].every((index) =>
        Number.isInteger(index) && HISTORY_QUESTIONS[index] && questionType(HISTORY_QUESTIONS[index]) === type)
      && new Set(saved.decks[type]).size === saved.decks[type].length)) {
      return { decks: saved.decks, total: HISTORY_QUESTIONS.length,
        last: Number.isInteger(saved.last) ? saved.last : -1,
        step: Number.isInteger(saved.step) && saved.step >= 0 ? saved.step : 0,
        recentPrompts: Array.isArray(saved.recentPrompts) ? saved.recentPrompts.filter((item) => typeof item === "string").slice(-8) : [],
        recentTopics: Array.isArray(saved.recentTopics) ? saved.recentTopics.filter((item) => typeof item === "string").slice(-4) : [],
        recentConcepts: Array.isArray(saved.recentConcepts) ? saved.recentConcepts.filter((item) => typeof item === "string").slice(-18) : [] };
    }
  } catch { /* Some file browsers disable localStorage. */ }
  return { decks: freshQuestionDecks(), total: HISTORY_QUESTIONS.length,
    last: -1, step: 0, recentPrompts: [], recentTopics: [], recentConcepts: [] };
}

function saveQuestionProgress() {
  try { localStorage.setItem(QUESTION_STORAGE_KEY, JSON.stringify(questionProgress)); }
  catch { /* Keep the in-memory deck if storage is unavailable. */ }
}

function drawQuestion() {
  if (Object.values(questionProgress.decks).every((deck) => deck.length === 0)) {
    questionProgress.decks = freshQuestionDecks();
  }
  const preferred = FORMAT_CYCLE[questionProgress.step % FORMAT_CYCLE.length];
  const format = [preferred, "choice", "timeline", "truefalse"]
    .find((type) => questionProgress.decks[type].length > 0);
  const deck = questionProgress.decks[format];
  const conceptCounts = new Map();
  Object.values(questionProgress.decks).flat().forEach((index) => {
    const concept = questionConcept(HISTORY_QUESTIONS[index]);
    conceptCounts.set(concept, (conceptCounts.get(concept) || 0) + 1);
  });
  const findCandidate = (avoidTopic, avoidConcept) => {
    let bestPosition = -1;
    let bestCount = -1;
    for (let position = deck.length - 1; position >= 0; position--) {
      const index = deck[position];
      const question = HISTORY_QUESTIONS[index];
      if (index === questionProgress.last || questionProgress.recentPrompts.includes(question.question)) continue;
      if (avoidTopic && questionProgress.recentTopics.includes(questionTopic(question))) continue;
      const concept = questionConcept(question);
      if (avoidConcept && questionProgress.recentConcepts.includes(concept)) continue;
      const count = conceptCounts.get(concept);
      if (count > bestCount) {
        bestPosition = position;
        bestCount = count;
      }
    }
    return bestPosition;
  };
  let position = findCandidate(true, true);
  if (position < 0) position = findCandidate(false, true);
  if (position < 0) position = findCandidate(false, false);
  if (position < 0) position = deck.findIndex((index) => index !== questionProgress.last);
  if (position >= 0) {
    [deck[position], deck[deck.length - 1]] = [deck[deck.length - 1], deck[position]];
  }
  const index = deck.pop();
  questionProgress.last = index;
  questionProgress.step += 1;
  const question = HISTORY_QUESTIONS[index];
  questionProgress.recentPrompts = [...questionProgress.recentPrompts, question.question].slice(-8);
  questionProgress.recentTopics = [...questionProgress.recentTopics, questionTopic(question)].slice(-4);
  questionProgress.recentConcepts = [...questionProgress.recentConcepts, questionConcept(question)].slice(-18);
  saveQuestionProgress();
  return question;
}

function animalFor(side) { return side === 0 ? match.player : match.opponent; }
function fighterFor(side) { return side === 0 ? $("player-fighter") : $("enemy-fighter"); }
function motionFor(side) { return side === 0 ? $("player-motion") : $("enemy-motion"); }
function actorSide() { return match.phase === "attack" ? match.turnSide : 1 - match.turnSide; }
function isComputerTurn() { return match.mode === "solo" && actorSide() === 1; }

function updateHealth() {
  $("player-health").style.width = `${match.playerHealth / MAX_HEALTH * 100}%`;
  $("enemy-health").style.width = `${match.enemyHealth / MAX_HEALTH * 100}%`;
  $("player-health-text").textContent = `${match.playerHealth} / ${MAX_HEALTH}`;
  $("enemy-health-text").textContent = `${match.enemyHealth} / ${MAX_HEALTH}`;
  [$("player-combo"), $("enemy-combo")].forEach((badge, side) => {
    badge.textContent = match.charged[side] ? "历史重拳就绪" : `连对 ${match.streaks[side]} / 3`;
    badge.classList.toggle("charged", match.charged[side]);
  });
}

function clearAnimation() {
  clearTimeout(animationTimer);
  motionCancels.forEach((cancel) => cancel());
  motionCancels = [];
  $("player-fighter").className = "fighter player-fighter";
  $("enemy-fighter").className = "fighter enemy-fighter";
  $("player-motion").className = "fighter motion-canvas player-fighter";
  $("enemy-motion").className = "fighter motion-canvas enemy-fighter";
  for (const canvas of [$("player-motion"), $("enemy-motion")]) {
    if (canvas.dataset.renderedFrames) canvas.dataset.lastFrameCount = canvas.dataset.renderedFrames;
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    delete canvas.dataset.frame;
    delete canvas.dataset.renderedFrames;
    delete canvas.dataset.poseFrame;
  }
  $("player-motion").hidden = true;
  $("enemy-motion").hidden = true;
  $("arena-callout").className = "arena-callout";
  $("impact-flash").className = "impact-flash";
  $("arena").classList.remove("shake");
  if (match) {
    $("player-fighter").src = animalImage(match.player);
    $("enemy-fighter").src = animalImage(match.opponent);
    match.actionLocked = false;
  }
  $("next-button").disabled = false;
}

function showCallout(text) {
  const callout = $("arena-callout");
  callout.classList.remove("show");
  void callout.offsetWidth;
  callout.textContent = text;
  callout.classList.add("show");
}

function playAction(attackerSide, outcome, heavy = false) {
  clearAnimation();
  const actionMatch = match;
  const defenderSide = 1 - attackerSide;
  const attackPose = match.attackCounts[attackerSide]++ % 2 === 0 ? "punch" : "hook";
  const dodgePose = outcome === "dodge"
    ? match.dodgeCounts[defenderSide]++ % 2 === 0 ? "dodge" : "slip"
    : null;
  $("impact-flash").style.left = attackerSide === 0 ? "57%" : "43%";
  const actors = [{
    element: fighterFor(attackerSide), canvas: motionFor(attackerSide),
    path: animationSheet(animalFor(attackerSide), attackPose), kind: attackPose,
    animationClass: `${attackerSide === 0 ? "player" : "enemy"}-${outcome === "miss" ? "whiff" : attackPose}`
  }];
  if (outcome === "dodge" || outcome === "hit") {
    actors.push({
      element: fighterFor(defenderSide), canvas: motionFor(defenderSide),
      path: animationSheet(animalFor(defenderSide), "defense"),
      kind: outcome === "hit" ? "hit" : dodgePose,
      animationClass: `${defenderSide === 0 ? "player" : "enemy"}-${outcome === "hit" ? "hit" : dodgePose}`
    });
  }
  match.actionLocked = true;
  $("next-button").disabled = true;
  const action = MotionFrames.play(actors, {
    onImpact: () => {
      if (match !== actionMatch) return;
      if (outcome === "hit") {
        $("impact-flash").classList.add("show");
        if (heavy) $("impact-flash").classList.add("power");
        $("arena").classList.add("shake");
      }
      if (outcome === "hit" || outcome === "dodge") playSoundEffect(outcome);
      showCallout(outcome === "dodge" ? dodgePose === "slip" ? "后撤闪避！" : "下潜闪避！"
        : outcome === "hit" ? heavy ? "历史重拳！" : attackPose === "hook" ? "摆拳命中！" : "直拳命中！" : "出拳落空！");
    }
  });
  motionCancels.push(action.cancel);
  action.finished.then(() => {
    if (match !== actionMatch || !actionMatch.actionLocked) return;
    animationTimer = setTimeout(clearAnimation, 100);
  });
  return action.finished;
}

function shuffledItems(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function renderTimelineSlots() {
  const slots = $("timeline-slots");
  slots.replaceChildren();
  for (let position = 0; position < match.question.events.length; position++) {
    const slot = document.createElement("span");
    slot.className = "timeline-slot";
    const selected = match.timelineSelection[position];
    slot.textContent = selected === undefined ? `${position + 1}. 等待选择` : `${position + 1}. ${match.question.events[selected]}`;
    if (selected !== undefined) slot.classList.add("filled");
    slots.append(slot);
  }
  $("timeline-undo").disabled = match.timelineSelection.length === 0 || match.answered || isComputerTurn();
}

function selectTimelineCard(index) {
  if (!match || match.answered || isComputerTurn() || match.timelineSelection.includes(index)) return;
  match.timelineSelection.push(index);
  const card = $("answers").querySelector(`[data-order-index="${index}"]`);
  card.disabled = true;
  card.classList.add("selected");
  renderTimelineSlots();
  if (match.timelineSelection.length === match.question.events.length) {
    answerQuestion([...match.timelineSelection]);
  }
}

function undoTimelineCard() {
  if (!match || match.answered || isComputerTurn() || match.timelineSelection.length === 0) return;
  const index = match.timelineSelection.pop();
  const card = $("answers").querySelector(`[data-order-index="${index}"]`);
  card.disabled = false;
  card.classList.remove("selected");
  renderTimelineSlots();
}

function showQuestion() {
  match.answered = false;
  match.number += 1;
  const sourceQuestion = drawQuestion();
  if (questionType(sourceQuestion) === "choice") {
    const order = shuffledItems(sourceQuestion.options.map((_, index) => index));
    match.question = { ...sourceQuestion, options: order.map((index) => sourceQuestion.options[index]),
      answer: order.indexOf(sourceQuestion.answer) };
  } else {
    match.question = sourceQuestion;
  }
  match.timelineSelection = [];
  clearAnimation();
  const computer = isComputerTurn();
  const actor = actorSide();
  const type = questionType(match.question);
  const role = match.mode === "solo" ? actor === 0 ? "你" : "电脑" : `玩家 ${actor + 1}`;
  $("question-counter").textContent = `第 ${match.number} 题`;
  $("action-label").textContent = match.phase === "attack" ? "出拳题" : "闪避题";
  $("action-label").classList.toggle("dodge", match.phase === "dodge");
  $("action-rule").textContent = match.phase === "attack" ? "答对获得出拳机会" : "答对躲开来拳";
  $("actor-label").textContent = `现在答题：${role} · ${animalFor(actor).name}`;
  $("question-kind").textContent = type === "timeline" ? "历史排序 · 依次点选" : type === "truefalse" ? "真假快判" : "历史三选一";
  $("question-title").textContent = match.question.question;
  $("feedback").hidden = true;
  $("thinking-indicator").hidden = !computer;
  $("timeline-progress").hidden = type !== "timeline";
  const answers = $("answers");
  answers.replaceChildren();
  answers.className = `answers${type === "timeline" ? " timeline" : type === "truefalse" ? " binary" : ""}${computer ? " computer-turn" : ""}`;
  answers.setAttribute("aria-label", type === "timeline" ? "按时间先后依次选择事件" : "选择答案");
  if (type === "timeline") {
    match.timelineCards = shuffledItems(match.question.events.map((_, index) => index));
    match.timelineCards.forEach((index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer-button";
      button.dataset.orderIndex = String(index);
      button.textContent = match.question.events[index];
      button.disabled = computer;
      button.addEventListener("click", () => selectTimelineCard(index));
      answers.append(button);
    });
    renderTimelineSlots();
  } else {
    match.question.options.forEach((option, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer-button";
      button.textContent = option;
      button.disabled = computer;
      button.addEventListener("click", () => answerQuestion(index));
      answers.append(button);
    });
  }
  if (computer) {
    computerTimer = setTimeout(() => {
      const chance = match.phase === "attack" ? .62 : .5;
      const correct = Math.random() < chance;
      if (type === "timeline") answerQuestion(correct ? [0, 1, 2] : [1, 0, 2], true);
      else answerQuestion(correct ? match.question.answer : (match.question.answer + 1) % match.question.options.length, true);
    }, 1200);
  }
}

function answerQuestion(choice, computer = false) {
  if (!match || match.answered || !resultScreen.hidden || computer !== isComputerTurn()) return;
  const type = questionType(match.question);
  const correct = type === "timeline"
    ? Array.isArray(choice) && choice.length === match.question.events.length
      && choice.every((index, position) => index === position)
    : choice === match.question.answer;
  match.answered = true;
  match.lastCorrect = correct;
  const actor = actorSide();
  let chargedNow = false;
  if (correct && !match.charged[actor]) {
    match.streaks[actor] += 1;
    if (match.streaks[actor] === 3) {
      match.streaks[actor] = 0;
      match.charged[actor] = true;
      chargedNow = true;
    }
  } else if (!correct) {
    match.streaks[actor] = 0;
  }
  const attacker = match.turnSide;
  const defender = 1 - attacker;
  const buttons = [...$("answers").children];
  if (type === "timeline") {
    match.timelineSelection = [...choice];
    buttons.forEach((button) => {
      button.disabled = true;
      button.classList.add("selected");
    });
    renderTimelineSlots();
  } else {
    buttons.forEach((button, index) => {
      button.disabled = true;
      if (index === match.question.answer) button.classList.add("correct");
      if (index === choice && !correct) button.classList.add("incorrect");
    });
  }

  let message;
  let actionDone;
  if (match.phase === "attack" && correct) {
    message = `${animalFor(attacker).name}获得出拳机会！轮到对方答题闪避。`;
    showCallout(chargedNow ? "重拳就绪！" : "准备出拳！");
  } else if (match.phase === "attack") {
    message = `${animalFor(attacker).name}出拳落空，轮到对方进攻。`;
    actionDone = playAction(attacker, "miss");
  } else if (correct) {
    match.dodges[defender] += 1;
    message = `${animalFor(defender).name}闪避成功！`;
    actionDone = playAction(attacker, "dodge");
  } else {
    const heavy = match.charged[attacker];
    const damage = heavy ? 2 : 1;
    match.charged[attacker] = false;
    if (defender === 0) match.playerHealth = Math.max(0, match.playerHealth - damage);
    else match.enemyHealth = Math.max(0, match.enemyHealth - damage);
    match.hits[attacker] += 1;
    message = heavy ? `${animalFor(attacker).name}使出历史重拳，造成 2 点伤害！` : `${animalFor(attacker).name}打中一拳！`;
    actionDone = playAction(attacker, "hit", heavy);
  }
  updateHealth();
  $("thinking-indicator").hidden = true;
  $("feedback-title").textContent = `${computer ? `电脑${correct ? "答对" : "答错"}。` : ""}${chargedNow && match.phase === "dodge" ? `${message} 重拳已就绪！` : message}`;
  $("feedback-answer").textContent = `正确答案：${type === "timeline"
    ? match.question.events.join(" → ") : match.question.options[match.question.answer]}`;
  $("feedback-fact").textContent = type === "timeline" && !correct
    ? `正确顺序：${match.question.events.join(" → ")}。${match.question.fact}`
    : match.question.fact;
  $("feedback").hidden = false;
  $("next-button").hidden = false;
  $("next-button").textContent = match.enemyHealth === 0 || match.playerHealth === 0 ? "查看结果 →" : computer ? "看完解析，下一题 →" : "下一题 →";
  if (computer) {
    const answeredMatch = match;
    const answeredQuestion = match.question;
    Promise.resolve(actionDone).then(() => setTimeout(() => {
      if (match === answeredMatch && match.question === answeredQuestion && match.answered) {
        $("feedback").scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 120));
  }
}

function finishMatch() {
  const winner = match.enemyHealth === 0 ? 0 : 1;
  const winnerRole = match.mode === "solo" ? winner === 0 ? "你" : "电脑" : `玩家 ${winner + 1}`;
  $("result-title").textContent = `${winnerRole}的${animalFor(winner).name}赢得比赛！`;
  $("result-summary").textContent = match.mode === "solo"
    ? `你的${match.player.name}命中 ${match.hits[0]} 拳、闪避 ${match.dodges[0]} 次。电脑的${match.opponent.name}也回答了历史题。`
    : `玩家 1 命中 ${match.hits[0]} 拳，玩家 2 命中 ${match.hits[1]} 拳。再换动物继续挑战吧！`;
  resultScreen.hidden = false;
  $("rematch-button").focus();
}

function nextStep() {
  if (!match?.answered || match.actionLocked || !resultScreen.hidden) return;
  if (match.enemyHealth === 0 || match.playerHealth === 0) {
    finishMatch();
    return;
  }
  if (match.phase === "attack" && match.lastCorrect) {
    match.phase = "dodge";
  } else {
    match.turnSide = 1 - match.turnSide;
    match.phase = "attack";
  }
  showQuestion();
  const top = window.scrollY + $("arena").getBoundingClientRect().top - 12;
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
}

function clearRoundTimers() {
  clearTimeout(computerTimer);
  clearAnimation();
  Object.values(soundEffects).forEach((sound) => sound.pause());
}

function startMatch() {
  if (!selectedAnimal || (gameMode === "duo" && !secondAnimal)) return;
  clearRoundTimers();
  const opponents = ANIMALS.filter((animal) => animal.id !== selectedAnimal.id);
  const opponent = gameMode === "duo" ? secondAnimal : opponents[Math.floor(Math.random() * opponents.length)];
  match = {
    mode: gameMode, player: selectedAnimal, opponent, playerHealth: MAX_HEALTH, enemyHealth: MAX_HEALTH,
    turnSide: 0, phase: "attack", number: 0, answered: false, lastCorrect: false,
    question: null, actionLocked: false, hits: [0, 0], dodges: [0, 0],
    attackCounts: [0, 0], dodgeCounts: [0, 0], streaks: [0, 0], charged: [false, false],
    timelineSelection: [], timelineCards: []
  };
  $("player-name").textContent = selectedAnimal.name;
  $("enemy-name").textContent = opponent.name;
  document.querySelector(".player-status small").textContent = gameMode === "solo" ? "你的拳手" : "玩家 1";
  document.querySelector(".enemy-status small").textContent = gameMode === "solo" ? "电脑拳手" : "玩家 2";
  $("player-fighter").src = animalImage(selectedAnimal);
  $("enemy-fighter").src = animalImage(opponent);
  MotionFrames.preload([selectedAnimal, opponent].flatMap((animal) =>
    ["punch", "hook", "defense"].map((action) => animationSheet(animal, action))));
  updateHealth();
  selectionScreen.hidden = true;
  matchScreen.hidden = false;
  resultScreen.hidden = true;
  showQuestion();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function returnToSelection() {
  clearRoundTimers();
  match = null;
  resultScreen.hidden = true;
  matchScreen.hidden = true;
  selectionScreen.hidden = false;
  renderSelectionState();
  window.scrollTo({ top: 0, behavior: "instant" });
}

$("solo-mode").addEventListener("click", () => setMode("solo"));
$("duo-mode").addEventListener("click", () => setMode("duo"));
$("slot-player").addEventListener("click", () => { selectedSlot = 0; renderSelectionState(); });
$("slot-opponent").addEventListener("click", () => { selectedSlot = 1; renderSelectionState(); });
$("start-button").addEventListener("click", startMatch);
$("change-animal").addEventListener("click", returnToSelection);
$("next-button").addEventListener("click", nextStep);
$("timeline-undo").addEventListener("click", undoTimelineCard);
$("sound-toggle").addEventListener("click", () => setSoundEnabled(!soundEnabled));
$("rematch-button").addEventListener("click", startMatch);
$("result-select-button").addEventListener("click", returnToSelection);
document.addEventListener("keydown", (event) => {
  if (matchScreen.hidden || !resultScreen.hidden || !match) return;
  if (match.answered && event.key === "Enter") {
    event.preventDefault();
    nextStep();
  } else if (!match.answered && !isComputerTurn() && ["1", "2", "3"].includes(event.key)) {
    const index = Number(event.key) - 1;
    if (questionType(match.question) === "timeline") $("answers").children[index]?.click();
    else if (index < match.question.options.length) answerQuestion(index);
  } else if (!match.answered && !isComputerTurn() && questionType(match.question) === "timeline" && event.key === "Backspace") {
    event.preventDefault();
    undoTimelineCard();
  }
});
drawRoster();
renderSoundToggle();
