"use strict";

const KICKS_PER_ROUND = 10;
const VOWEL_TONES = { a: "āáǎà", o: "ōóǒò", e: "ēéěè", i: "īíǐì", u: "ūúǔù", ü: "ǖǘǚǜ" };
// 扑救终点相对于门将待机框的中心横坐标和顶部纵坐标，对齐落地帧的手套。
const SAVES = {
  "save-left": { lead: "push", finish: "dive", gloveX: -0.72, gloveY: 0.66 },
  "save-right": { lead: "push", finish: "dive", gloveX: 0.72, gloveY: 0.66 },
  "save-center": { lead: "crouch", finish: "catch" }
};
const BALL_RELEASE = 952;
const BALL_FLIGHT = 570;
const SHOT_DURATION = 1810;
const CONTACT_LEAN = -2;
// 接触帧里左鞋前缘的像素坐标。SVG 球的半径包含外圈描边。
const KICK_SPRITE = { width: 1199, height: 1312, toeX: 235, toeY: 1082 };
const BALL_RADIUS_RATIO = (21 + 2.5 / 2) / 48;
const CONTACT_ANGLE = 35 * Math.PI / 180;
// 毫秒、姿势、到触球点的进度、重心抬升、身体倾角。
const APPROACH_FRAMES = [
  [0, "stand", 0, 0, 0],
  [75, "lean", 0.01, -1, -2],
  [145, "pass-right", 0.05, 0, -4],
  [225, "run-left", 0.14, 3, -5],
  [300, "pass-left", 0.25, 0, -5],
  [375, "run-right", 0.37, 4, -6],
  [450, "pass-right", 0.50, 0, -5],
  [525, "run-left", 0.63, 4, -5],
  [600, "pass-left", 0.75, 1, -4],
  [680, "step", 0.85, 3, -4],
  [765, "plant", 0.94, -1, -3],
  [850, "plant", 0.97, -1, -2],
  [925, "contact", 1, 0, CONTACT_LEAN],
  [BALL_RELEASE, "contact", 1, 0, CONTACT_LEAN],
  [1000, "kick", 1.02, 1, -1],
  [1120, "kick", 1.045, 1, 0],
  [1230, "settle", 1.06, -1, 1],
  [1410, "settle", 1.065, 0, 0]
];

const SHOT_KEYFRAMES = APPROACH_FRAMES.map(([time, , travel, lift, lean]) => ({
  offset: time / SHOT_DURATION,
  transform: `translate(calc(var(--start-x) + (var(--contact-x) - var(--start-x)) * ${travel}), calc(var(--contact-y) * ${travel} - var(--stride-lift) * ${lift})) rotate(${lean}deg)`
}));
SHOT_KEYFRAMES.push({ ...SHOT_KEYFRAMES.at(-1), offset: 1 });

const $ = (selector) => document.querySelector(selector);
const elements = {
  intro: $("#intro-panel"), question: $("#question-panel"), end: $("#end-panel"),
  round: $("#round-count"), goals: $("#goals-count"), streak: $("#streak-count"),
  progress: $("#progress-dots"), status: $("#field-status"), field: $("#field"),
  choices: $("#choices"), keeper: $("#keeper"), catchPoint: $("#catch-point"), shooter: $("#shooter"), ball: $("#ball"), callout: $("#field-callout"),
  unitList: $("#unit-list"), questionUnit: $("#question-unit"), unitProgress: $("#unit-progress"),
  hanzi: $("#hanzi"), wordContext: $("#word-context"), feedback: $("#feedback"),
  next: $("#next-button"), resultTitle: $("#result-title"),
  resultUnit: $("#result-unit"), resultScore: $("#result-score"), resultMessage: $("#result-message"),
  continueButton: $("#continue-button")
};

let unitRun = null;
let game = null;
let shotFrame = null;
let reducedResultTimer = null;
let shooterMotion = null;
elements.ball.style.setProperty("--flight-duration", `${BALL_FLIGHT}ms`);

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function currentQuestion() {
  return game.questions[game.index];
}

function pinyinOptions(answer) {
  const base = answer.normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/gu, "").normalize("NFC");
  // 标调按 a、e、ou 优先，其余标在最后一个元音上。
  const preferred = ["a", "e", "ou"].find((part) => base.includes(part));
  const vowel = preferred?.[0] ?? base.match(/[iouü]/gu).at(-1);
  const markAt = base.lastIndexOf(vowel);
  const tones = [...VOWEL_TONES[vowel]].map((marked) => base.slice(0, markAt) + marked + base.slice(markAt + 1));
  const distractors = shuffle(tones.filter((option) => option !== answer)).slice(0, 2);
  return shuffle([answer, ...distractors]);
}

function updateScoreboard() {
  const kicks = game?.questions.length ?? KICKS_PER_ROUND;
  elements.round.textContent = `${game ? game.index + 1 : "—"} / ${kicks}`;
  elements.goals.textContent = game ? String(game.goals) : "0";
  elements.streak.textContent = game ? String(game.streak) : "0";
  elements.progress.replaceChildren();
  for (let index = 0; index < kicks; index += 1) {
    const dot = document.createElement("span");
    dot.className = "progress-dot";
    if (game?.results[index] === true) dot.classList.add("scored");
    if (game?.results[index] === false) dot.classList.add("missed");
    if (game?.phase === "question" && game.index === index) dot.classList.add("active");
    elements.progress.append(dot);
  }
  const played = game?.results.length || 0;
  elements.progress.setAttribute("aria-label", `${played} 球已完成，${game?.goals || 0} 球进球`);
}

function startUnit(unitIndex) {
  const unit = UNITS[unitIndex];
  unitRun = { unitIndex, name: unit.name, questions: shuffle(unit.questions), attempted: 0, goals: 0 };
  startRound();
}

function startRound() {
  document.body.classList.add("in-match");
  game = {
    questions: unitRun.questions.slice(unitRun.attempted, unitRun.attempted + KICKS_PER_ROUND),
    index: 0, goals: 0, streak: 0, results: [], phase: "question", options: []
  };
  elements.intro.hidden = true;
  elements.end.hidden = true;
  elements.question.hidden = false;
  renderQuestion();
}

function showUnitPicker() {
  const lastUnit = unitRun.unitIndex;
  unitRun = null;
  game = null;
  resetField("等待开球");
  elements.choices.replaceChildren();
  document.body.classList.remove("in-match");
  elements.intro.hidden = false;
  elements.question.hidden = true;
  elements.end.hidden = true;
  updateScoreboard();
  elements.unitList.children[lastUnit].focus();
}

function resetField(status) {
  cancelAnimationFrame(shotFrame);
  window.clearTimeout(reducedResultTimer);
  shooterMotion?.cancel();
  shooterMotion = null;
  elements.status.textContent = status;
  elements.callout.hidden = true;
  elements.field.classList.remove("shot-goal", "shot-save");
  elements.ball.style.transition = "none";
  elements.ball.classList.remove("kicked");
  if (elements.ball.parentElement === elements.catchPoint) elements.field.append(elements.ball);
  elements.keeper.classList.remove(...Object.keys(SAVES));
  elements.keeper.dataset.pose = "ready";
  elements.shooter.classList.remove("in-motion", "static-kick");
  elements.shooter.dataset.pose = "stand";
  elements.ball.style.removeProperty("--shot-x");
  elements.ball.style.removeProperty("--shot-y");
  elements.keeper.style.removeProperty("--keeper-x");
  elements.keeper.style.removeProperty("--keeper-push-x");
  elements.keeper.style.removeProperty("--keeper-land-x");
  void elements.ball.offsetWidth;
  void elements.keeper.offsetWidth;
  elements.ball.style.removeProperty("transition");
}

function renderQuestion() {
  resetField("等待射门");
  const item = currentQuestion();
  game.phase = "question";
  game.options = pinyinOptions(item.answer);
  elements.questionUnit.textContent = unitRun.name;
  elements.unitProgress.textContent = `本单元 ${unitRun.attempted + game.index + 1} / ${unitRun.questions.length} 题`;
  elements.hanzi.textContent = item.hanzi;
  elements.wordContext.textContent = `“${item.word}”中的${item.hanzi}`;
  elements.feedback.textContent = "选中球门里的正确拼音。";
  elements.feedback.className = "feedback";
  elements.next.hidden = true;
  elements.choices.replaceChildren();

  game.options.forEach((pinyin, index) => {
    const button = document.createElement("button");
    button.className = "choice";
    button.type = "button";
    button.innerHTML = `<span class="choice-number">${index + 1}</span><strong>${pinyin}</strong>`;
    button.setAttribute("aria-label", `方向 ${index + 1}，${pinyin}`);
    button.addEventListener("click", () => shoot(index));
    elements.choices.append(button);
  });
  updateScoreboard();
  const promptBounds = elements.hanzi.getBoundingClientRect();
  if (promptBounds.top < 0 || promptBounds.bottom > (window.visualViewport?.height ?? window.innerHeight)) {
    elements.question.scrollIntoView({ block: "nearest" });
  }
  elements.hanzi.focus({ preventScroll: true });
}

function alignFootToBall(ball) {
  const shooter = elements.shooter;
  const rect = shooter.getBoundingClientRect();
  const style = getComputedStyle(shooter);
  const [originX, originY] = style.transformOrigin.split(" ").map(Number.parseFloat);
  const scale = Math.min(rect.width / KICK_SPRITE.width, rect.height / KICK_SPRITE.height);
  const toeX = (rect.width - KICK_SPRITE.width * scale) / 2 + KICK_SPRITE.toeX * scale;
  const toeY = rect.height - (KICK_SPRITE.height - KICK_SPRITE.toeY) * scale;
  const toe = new DOMMatrix().translate(originX, originY).rotate(CONTACT_LEAN)
    .translate(-originX, -originY).transformPoint({ x: toeX, y: toeY });

  const radius = ball.width * BALL_RADIUS_RATIO + 0.25;
  const rimX = ball.left + ball.width / 2 + radius * Math.cos(CONTACT_ANGLE);
  const rimY = ball.top + ball.height / 2 + radius * Math.sin(CONTACT_ANGLE);
  const startX = Number.parseFloat(style.getPropertyValue("--start-x"));
  shooter.style.setProperty("--contact-x", `${rimX - (rect.left - startX) - toe.x}px`);
  shooter.style.setProperty("--contact-y", `${rimY - rect.top - toe.y}px`);
}

function shoot(index) {
  if (!game || game.phase !== "question") return;
  game.phase = "shooting";
  const item = currentQuestion();
  const correct = game.options[index] === item.answer;
  const buttons = [...elements.choices.children];
  const target = buttons[index].getBoundingClientRect();
  const ball = elements.ball.getBoundingClientRect();
  alignFootToBall(ball);
  const keeper = elements.keeper.getBoundingClientRect();
  const keeperLane = correct ? (index === 1 ? (Math.random() < 0.5 ? 0 : 2) : 2 - index) : index;
  const keeperTarget = buttons[keeperLane].getBoundingClientRect();
  const keeperX = keeperTarget.left + keeperTarget.width / 2 - (keeper.left + keeper.width / 2);
  const saveAction = ["save-left", "save-center", "save-right"][keeperLane];
  const save = SAVES[saveAction];
  const caught = saveAction === "save-center";
  let shotTargetX = target.left + target.width / 2;
  let shotTargetY = target.top + target.height / 2;
  if (caught) {
    const hands = elements.catchPoint.getBoundingClientRect();
    shotTargetX = hands.left;
    shotTargetY = hands.top;
  } else if (!correct) {
    shotTargetX += keeper.width * save.gloveX;
    shotTargetY = keeper.top + keeper.height * save.gloveY;
  }
  const shotX = shotTargetX - (ball.left + ball.width / 2);
  const shotY = shotTargetY - (ball.top + ball.height / 2);

  elements.ball.style.setProperty("--shot-x", `${shotX}px`);
  elements.ball.style.setProperty("--shot-y", `${shotY}px`);
  elements.keeper.style.setProperty("--keeper-x", `${keeperX}px`);
  elements.keeper.style.setProperty("--keeper-push-x", `${keeperX * 0.32}px`);
  elements.keeper.style.setProperty("--keeper-land-x", `${keeperX * 1.035}px`);
  buttons.forEach((button) => { button.disabled = true; });
  buttons[index].classList.add("chosen");
  elements.status.textContent = "Yellow 助跑中…";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visibleHeight = window.visualViewport?.height ?? window.innerHeight;
  const scrollToShooter = elements.shooter.getBoundingClientRect().bottom + 16 - visibleHeight;
  if (scrollToShooter > 0) {
    window.scrollBy({ top: scrollToShooter, behavior: reducedMotion ? "auto" : "smooth" });
  }
  const launch = () => {
    elements.ball.classList.add("kicked");
    elements.keeper.classList.add(saveAction);
    elements.status.textContent = "射门中…";
  };
  const complete = () => completeShot(index, correct, caught);
  if (reducedMotion) {
    launch();
    elements.shooter.classList.add("static-kick");
    elements.shooter.dataset.pose = "kick";
    setKeeperPose(save.finish);
    reducedResultTimer = window.setTimeout(complete, 100);
  } else {
    animateShot(save, launch, complete);
  }
}

function setKeeperPose(pose) {
  if (elements.keeper.dataset.pose === pose) return;
  elements.keeper.dataset.pose = pose;
  if (pose === "catch") elements.catchPoint.append(elements.ball);
}

function animateShot(save, launch, complete) {
  elements.shooter.classList.add("in-motion");
  shooterMotion = elements.shooter.animate(SHOT_KEYFRAMES, { duration: SHOT_DURATION, fill: "both" });
  let poseIndex = 0;
  let releaseTime = null;
  const finishDelay = save.finish === "catch" ? BALL_FLIGHT : 230;

  function renderFrame() {
    const elapsed = shooterMotion.currentTime;
    while (poseIndex + 1 < APPROACH_FRAMES.length && APPROACH_FRAMES[poseIndex + 1][0] <= elapsed) {
      poseIndex += 1;
    }
    const pose = APPROACH_FRAMES[poseIndex][1];
    if (elements.shooter.dataset.pose !== pose) elements.shooter.dataset.pose = pose;

    if (releaseTime === null && elapsed >= BALL_RELEASE) {
      releaseTime = Math.min(elapsed, SHOT_DURATION - finishDelay);
      launch();
    }

    let keeperPose = "ready";
    if (releaseTime !== null && elapsed >= releaseTime + finishDelay) keeperPose = save.finish;
    else if (releaseTime !== null && elapsed >= releaseTime + 70) keeperPose = save.lead;
    else if (elapsed >= BALL_RELEASE - 120) keeperPose = "crouch";
    setKeeperPose(keeperPose);

    if (elapsed >= SHOT_DURATION && releaseTime !== null && elapsed >= releaseTime + finishDelay) complete();
    else shotFrame = requestAnimationFrame(renderFrame);
  }

  shotFrame = requestAnimationFrame(renderFrame);
}

function completeShot(index, correct, caught) {
  if (!game || game.phase !== "shooting") return;
  game.phase = "result";
  game.results.push(correct);
  game.streak = correct ? game.streak + 1 : 0;
  if (correct) game.goals += 1;
  const item = currentQuestion();
  const buttons = [...elements.choices.children];
  buttons[index].classList.add(correct ? "correct" : "incorrect");
  if (!correct) buttons[game.options.indexOf(item.answer)].classList.add("correct");
  elements.field.classList.add(correct ? "shot-goal" : "shot-save");
  elements.callout.textContent = correct ? "进球！" : (caught ? "稳稳抱住！" : "扑救成功");
  elements.callout.hidden = false;
  elements.status.textContent = correct ? "漂亮进球！" : (caught ? "门将抱住了球" : "这一球被扑出");
  elements.feedback.className = `feedback ${correct ? "success" : "retry"}`;
  elements.feedback.textContent = `${correct ? "答对了，进球！" : "再记住这个读音："}${item.hanzi}读 ${item.answer}，比如“${item.word}”。`;
  elements.next.textContent = game.index + 1 === game.questions.length ? "查看赛果 →" : "下一球 →";
  elements.next.hidden = false;
  updateScoreboard();
  elements.next.focus({ preventScroll: true });
}

function advance() {
  if (!game || game.phase !== "result") return;
  if (game.index + 1 === game.questions.length) {
    finishGame();
    return;
  }
  game.index += 1;
  renderQuestion();
}

function finishGame() {
  game.phase = "finished";
  unitRun.attempted += game.questions.length;
  unitRun.goals += game.goals;
  const total = unitRun.questions.length;
  const complete = unitRun.attempted === total;
  elements.question.hidden = true;
  elements.end.hidden = false;
  elements.status.textContent = "全场结束";
  elements.resultUnit.textContent = unitRun.name;
  elements.resultTitle.textContent = complete ? "单元完成！" : "本场结束";
  elements.resultScore.textContent = `${complete ? unitRun.goals : game.goals} / ${complete ? total : game.questions.length} 球`;
  elements.resultMessage.textContent = complete
    ? `已练完本单元全部 ${total} 个读音。`
    : `本单元已练 ${unitRun.attempted} / ${total} 题，继续练习剩下的汉字。`;
  elements.continueButton.textContent = complete ? "重练本单元 →" : "继续本单元 →";
  elements.end.scrollIntoView({ block: "nearest" });
  elements.continueButton.focus({ preventScroll: true });
}

UNITS.forEach((unit, index) => {
  const button = document.createElement("button");
  button.className = "unit-button";
  button.type = "button";
  button.innerHTML = `<strong>${unit.name}</strong><span>${unit.questions.length} 个读音</span>`;
  button.addEventListener("click", () => startUnit(index));
  elements.unitList.append(button);
});

elements.continueButton.addEventListener("click", () => {
  if (unitRun.attempted === unitRun.questions.length) startUnit(unitRun.unitIndex);
  else startRound();
});
$("#leave-button").addEventListener("click", showUnitPicker);
$("#select-unit-button").addEventListener("click", showUnitPicker);
elements.next.addEventListener("click", advance);
document.addEventListener("keydown", (event) => {
  if (!game || game.phase !== "question" || event.altKey || event.ctrlKey || event.metaKey) return;
  if (["1", "2", "3"].includes(event.key)) {
    event.preventDefault();
    shoot(Number(event.key) - 1);
  }
});
updateScoreboard();
