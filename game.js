"use strict";

const byId = id => document.getElementById(id);
const ui = {
  game: document.querySelector(".game"), startHelp: byId("start-help"),
  reset: byId("reset"), status: byId("race-status"), lanes: byId("lanes"), gate: byId("checkpoint"),
  meters: byId("meters"), streak: byId("streak"), place: byId("place"),
  setup: byId("setup"), picks: byId("picks"), warmup: byId("warmup"),
  challenge: byId("challenge"), start: byId("start"),
  quiz: byId("quiz"), operation: byId("operation"), round: byId("round"),
  question: byId("question"), answers: byId("answers"), feedback: byId("feedback"), hint: byId("hint"), nextQuestion: byId("next-question"),
  timerRow: byId("timer-row"), clock: byId("clock"), timebar: byId("timebar"), pressure: byId("opponent-pressure"),
  results: byId("results"), resultTitle: byId("result-title"), resultCopy: byId("result-copy"),
  ranking: byId("ranking"), again: byId("again"), review: byId("review"), worked: byId("worked"),
  stationResults: byId("station-results"), skillSummary: byId("skill-summary"),
  practice: byId("practice"), practiceStart: byId("practice-start"), practiceTitle: byId("practice-title"),
  practiceProgress: byId("practice-progress"), practiceMethod: byId("practice-method"),
  practiceQuestion: byId("practice-question"), practiceInstructions: byId("practice-instructions"),
  practiceReveal: byId("practice-reveal"), practiceAnswers: byId("practice-answers"),
  practiceFeedback: byId("practice-feedback"), practiceNext: byId("practice-next"), practiceBack: byId("practice-back"),
};

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let selected = 0;
let difficult = false;
let riders = [];
let game;
let generation = 0;

function updateText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function makePick(hamster, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pick";
  button.style.setProperty("--tint", hamster.tint);
  const portrait = document.createElement("canvas");
  portrait.width = 284;
  portrait.height = 188;
  portrait.setAttribute("aria-hidden", "true");
  const name = document.createElement("span");
  name.textContent = hamster.name;
  button.append(portrait, name);
  drawHamster(portrait, hamster);
  button.addEventListener("click", () => {
    if (game) return;
    selected = index;
    updateSetup();
    setRunners();
  });
  ui.picks.append(button);
  return button;
}

const picks = raceRules.roster.map(makePick);

function updateSetup() {
  picks.forEach((button, index) => button.setAttribute("aria-pressed", String(index === selected)));
  ui.warmup.setAttribute("aria-pressed", String(!difficult));
  ui.challenge.setAttribute("aria-pressed", String(difficult));
}

function setRunners() {
  const roster = raceRules.roster;
  const entries = [roster[selected], ...roster.filter((_, index) => index !== selected)];
  ui.lanes.replaceChildren();
  ui.lanes.style.setProperty("--track-shift", "0px");
  riders = entries.map((hamster, index) => {
    const lane = byId("runner-template").content.firstElementChild.cloneNode(true);
    lane.dataset.player = String(index === 0);
    lane.querySelector(".lane-label strong").textContent = hamster.name;
    const tag = lane.querySelector(".lane-label small");
    tag.textContent = index === 0 ? "你的仓鼠" : `${index + 1} 号`;
    const runner = lane.querySelector(".runner");
    const canvas = lane.querySelector("canvas");
    const start = lane.querySelector(".start-line");
    const finish = lane.querySelector(".finish-line");
    finish.hidden = true;
    drawHamster(canvas, hamster);
    ui.lanes.append(lane);
    return { hamster, lane, runner, canvas, tag, start, finish };
  });
}

function status(text, running = false) {
  updateText(ui.status, text);
  const state = String(running);
  if (ui.status.dataset.running !== state) ui.status.dataset.running = state;
}

function setFeedback(text, tone = "") {
  ui.feedback.dataset.tone = tone;
  ui.feedback.textContent = text;
}

function showQuizOnSmallScreen() {
  if (window.innerWidth < 700) ui.quiz.scrollIntoView({ block: "start", behavior: "auto" });
}

function showSetup() {
  generation += 1;
  game = undefined;
  ui.game.dataset.racing = "false";
  ui.setup.hidden = false;
  ui.reset.hidden = true;
  ui.quiz.hidden = true;
  ui.nextQuestion.hidden = true;
  ui.results.hidden = true;
  ui.practice.hidden = true;
  ui.game.dataset.practicing = "false";
  ui.review.open = false;
  ui.gate.hidden = true;
  ui.meters.textContent = "0 米";
  ui.streak.textContent = "0 题";
  ui.place.textContent = "—";
  status("准备起跑");
  updateSetup();
  setRunners();
}

function startRace() {
  const token = ++generation;
  const now = performance.now();
  game = {
    problems: raceRules.questions(difficult),
    turn: 0, phase: "question", rejected: null, streak: 0,
    lastFrame: now, elapsed: 0, deadline: now, nextAt: 0,
    boost: 0, boostUntil: 0, gateUntil: 0, finish: null, finishPace: 2.6, pressure: 0,
    distances: [0, 0, 0, 0], history: [], ranking: [], checkpoints: [],
    rivals: raceRules.createRivals(), sprints: [0, 0, 0], overtake: null,
  };
  setRunners();
  ui.game.dataset.racing = "true";
  ui.setup.hidden = true;
  ui.results.hidden = true;
  ui.practice.hidden = true;
  ui.game.dataset.practicing = "false";
  ui.reset.hidden = false;
  ui.quiz.hidden = false;
  ui.gate.hidden = true;
  ui.review.open = false;
  openQuestion(now);
  requestAnimationFrame(time => runFrame(time, token));
}

function clock(remaining) {
  const seconds = Math.ceil(Math.max(remaining, 0));
  ui.timebar.value = Math.max(remaining, 0);
  updateText(ui.clock, `${seconds} 秒`);
  const urgent = String(seconds <= 5);
  if (ui.timerRow.dataset.urgent !== urgent) ui.timerRow.dataset.urgent = urgent;
}

function setPressure(gain) {
  game.pressure = gain;
  ui.pressure.dataset.active = String(gain > 0);
  updateText(ui.pressure, gain ? `三只对手 +${gain} 米/秒` : `每 ${raceRules.pressureInterval} 秒没答对，对手就加速一次。`);
}

function updatePressure(now) {
  const remaining = (game.deadline - now) / 1000;
  const gain = raceRules.opponentPressure(remaining);
  if (game.pressure !== gain) setPressure(gain);
}

function renderChoices(container, problem, onAnswer) {
  container.replaceChildren(...problem.choices.map((value, index) => {
    const button = document.createElement("button");
    button.className = "answer";
    button.type = "button";
    button.dataset.answer = value;
    button.setAttribute("aria-label", `选项 ${index + 1}，${value}`);
    const key = document.createElement("small");
    key.textContent = index + 1;
    key.setAttribute("aria-hidden", "true");
    const number = document.createElement("strong");
    number.textContent = value;
    button.append(key, number);
    button.addEventListener("click", () => onAnswer(value, button));
    return button;
  }));
}

function openQuestion(now) {
  game.phase = "question";
  game.rejected = null;
  game.hinted = false;
  game.deadline = now + raceRules.timeLimit * 1000;
  setPressure(0);
  const problem = game.problems[game.turn];
  const station = Math.floor(game.turn / raceRules.stationSize) + 1;
  const sequence = game.turn % raceRules.stationSize + 1;
  ui.operation.textContent = problem.label;
  ui.round.textContent = `第 ${station} 站 · ${sequence} / ${raceRules.stationSize} 题`;
  ui.question.textContent = `${problem.text} = ?`;
  clock(raceRules.timeLimit);
  renderChoices(ui.answers, problem, answer);
  ui.hint.hidden = false;
  ui.nextQuestion.hidden = true;
  setFeedback("答对就能加速！");
  ui.question.focus({ preventScroll: true });
}

function showHint(retry = false) {
  game.hinted = true;
  ui.hint.hidden = true;
  const introduction = retry ? `你选了 ${game.rejected}，这个答案不对。` : "先想一想。";
  const instruction = retry ? "再选一个答案。" : "算好后选一个答案。";
  setFeedback(`${introduction}\n${game.problems[game.turn].hint}\n${instruction}`, "hint");
  showQuizOnSmallScreen();
}

function answer(value, button) {
  if (!game || game.phase !== "question" || button.disabled) return;
  const now = performance.now();
  if (now >= game.deadline) {
    settle("timeout", null, now);
    return;
  }
  const problem = game.problems[game.turn];
  const correct = value === problem.answer;

  if (!correct && game.rejected === null) {
    game.rejected = value;
    game.streak = 0;
    ui.streak.textContent = "0 题";
    button.disabled = true;
    button.dataset.mark = "wrong";
    showHint(true);
    return;
  }

  const kind = correct ? (game.rejected === null ? "first" : "retry") : "miss";
  settle(kind, button, now);
}

function settle(kind, chosen, now) {
  if (game.phase !== "question") return;
  updatePressure(now);
  game.phase = "feedback";
  const problem = game.problems[game.turn];
  game.streak = kind === "first" ? game.streak + 1 : 0;
  game.history.push({ problem, kind, hinted: game.hinted });
  ui.hint.hidden = true;

  const boost = raceRules.boostFor(kind, game.streak);
  if (boost) {
    const active = now < game.boostUntil ? game.boost : 0;
    game.boost = Math.min(4, active + boost);
    game.boostUntil = now + 3000;
  }
  for (const choice of ui.answers.children) {
    choice.disabled = true;
    if (Number(choice.dataset.answer) === problem.answer) choice.dataset.mark = "correct";
    else if (choice === chosen) choice.dataset.mark = "wrong";
  }

  const equation = `${problem.text} = ${problem.answer}。`;
  const showMethod = game.hinted || !boost;
  if (kind === "timeout") {
    clock(0);
    setFeedback(`时间到。这题的答案是 ${problem.answer}。\n${problem.solution}`, "hint");
  } else {
    updateText(ui.clock, "已答");
    if (kind === "miss") {
      setFeedback(`你选了 ${chosen.dataset.answer}，这个答案不对。正确答案是 ${problem.answer}。\n${problem.solution}`, "hint");
    } else {
      const outcome = kind === "retry" ? "这次答对了，仓鼠加速！"
        : game.streak >= 2 ? `连对 ${game.streak} 题，仓鼠加速！` : "答对了，仓鼠加速！";
      setFeedback(showMethod ? `${outcome}\n${problem.solution}` : `${equation}${outcome}`, "good");
    }
  }

  if (game.history.length % raceRules.stationSize === 0) {
    const number = game.history.length / raceRules.stationSize;
    const answers = game.history.slice(-raceRules.stationSize);
    const solved = answers.filter(item => item.kind === "first" || item.kind === "retry").length;
    const rank = ordinal(game.distances) ?? 1;
    game.checkpoints.push({ number, solved, rank });
    ui.gate.textContent = `第 ${number} 站完成 · 答对 ${solved} / ${raceRules.stationSize} 题 · 第 ${rank} 名`;
    ui.gate.hidden = false;
    game.gateUntil = now + 3600;
  }
  if (showMethod) {
    game.phase = "review";
    setPressure(0);
    status("看完讲解再继续");
    ui.nextQuestion.hidden = false;
    showQuizOnSmallScreen();
  } else {
    game.nextAt = now + 815;
  }
}

function ordinal(distances) {
  if (game.ranking.includes(0)) return game.ranking.indexOf(0) + 1;
  if (!distances.some(distance => distance > 0)) return null;
  return 1 + distances.slice(1).filter(distance => distance > distances[0] + 0.03).length;
}

function projectMarker(marker, position) {
  const visible = position !== null && position >= 0 && position <= 1;
  marker.hidden = !visible;
  if (visible) marker.style.left = `${(position * 100).toFixed(2)}%`;
}

function paintTrack(now) {
  const distances = game.distances;
  const yourDistance = distances[0];
  const anchor = Math.min(0.53, yourDistance / 57);
  const scale = 52;
  const project = distance => anchor + (distance - yourDistance) / scale;
  const startPosition = project(0);
  const finishPosition = game.finish === null ? null : project(game.finish);
  const boostActive = now < game.boostUntil;
  if (!reducedMotion.matches) {
    ui.lanes.style.setProperty("--track-shift", `${-(yourDistance * 8) % 55}px`);
  }
  distances.forEach((distance, index) => {
    const rider = riders[index];
    const position = Math.max(0, Math.min(1, project(distance)));
    rider.runner.style.setProperty("--position", `${(position * 100).toFixed(2)}%`);
    projectMarker(rider.start, startPosition);
    projectMarker(rider.finish, finishPosition);
    const racing = game.phase !== "finished" && !game.ranking.includes(index);
    const sprinting = racing && (index === 0 ? boostActive : game.pressure > 0 || game.sprints[index - 1] > 0);
    if (index > 0) {
      const laneState = String(sprinting);
      if (rider.lane.dataset.chasing !== laneState) rider.lane.dataset.chasing = laneState;
      if (racing) {
        const sprintLabel = game.phase === "finishing" ? "冲线中" : "冲刺中";
        const label = game.pressure ? "加速中" : sprinting ? sprintLabel : `${index + 1} 号`;
        updateText(rider.tag, label);
      }
    }
    const moving = racing && !reducedMotion.matches;
    drawHamster(rider.canvas, rider.hamster, distance * 2.65 + index * 0.72, moving, sprinting);
  });
  const place = ordinal(distances);
  updateText(ui.meters, `${Math.floor(yourDistance)} 米`);
  updateText(ui.streak, `${game.streak} 题`);
  updateText(ui.place, place === null ? "—" : `第 ${place} 名`);
}

function revealFinish() {
  game.phase = "finishing";
  game.finish = Math.ceil((Math.max(...game.distances) + 11) / 5) * 5;
  const distanceForLast = game.finish - Math.min(...game.distances);
  // A long gap uses the same faster playback for all four runners during the finish.
  game.finishPace = Math.max(2.6, distanceForLast / 25);
  setPressure(0);
  setFeedback(`${game.problems.length} 题完成，最后冲线！`, "good");
}

function watchOvertakes(now) {
  if (game.ranking.includes(0)) return;
  for (const [index, rival] of game.rivals.entries()) {
    const lane = index + 1;
    const gap = game.distances[0] - game.distances[lane];
    if (gap >= 0.35) rival.wasBehind = true;
    else if (gap < -0.18 && rival.wasBehind) {
      rival.wasBehind = false;
      game.overtake = { lane, until: now + 1550 };
    }
  }
}

function runFrame(now, token) {
  if (token !== generation || game.phase === "finished") return;
  if (game.phase === "review") {
    game.lastFrame = now;
    requestAnimationFrame(time => runFrame(time, token));
    return;
  }
  const dt = Math.max(0, Math.min((now - game.lastFrame) / 1000, 0.06));
  game.lastFrame = now;
  game.elapsed += dt;
  if (game.phase === "question") updatePressure(now);
  const speeds = raceRules.speeds(game.elapsed, difficult);
  const closing = game.phase === "finishing";
  game.sprints = closing
    ? raceRules.finishSprints(game.distances, game.rivals, game.ranking, game.finish)
    : raceRules.rivalSprints(game.elapsed, game.distances, game.rivals, game.ranking);
  for (const [index, gain] of game.sprints.entries()) speeds[index + 1] += gain + game.pressure;
  const boostActive = now < game.boostUntil;
  if (boostActive) speeds[0] += game.boost;
  const steps = speeds.map(speed => speed * dt * (closing ? game.finishPace : 1));
  if (closing) {
    const crossings = raceRules.finishOrder(game.distances, steps, game.finish);
    for (const index of crossings) {
      game.ranking.push(index);
      riders[index].tag.textContent = `第 ${game.ranking.length} 名`;
    }
  }
  game.distances = game.distances.map((distance, index) =>
    game.finish === null ? distance + steps[index] : Math.min(distance + steps[index], game.finish));
  watchOvertakes(now);

  if (game.phase === "question") {
    if (now >= game.deadline) settle("timeout", null, now);
    else clock((game.deadline - now) / 1000);
  } else if (game.phase === "feedback" && now >= game.nextAt) {
    if (game.history.length === game.problems.length) revealFinish();
    else {
      game.turn += 1;
      openQuestion(now);
    }
  }

  if (!ui.gate.hidden && now >= game.gateUntil) ui.gate.hidden = true;
  const chasing = game.sprints.findIndex(gain => gain > 0);
  if (game.overtake && now < game.overtake.until) status(`${riders[game.overtake.lane].hamster.name}反超了！`, true);
  else if (game.phase === "finishing") {
    status(closing && chasing !== -1 ? `${riders[chasing + 1].hamster.name}最后冲刺！` : "最后冲线", true);
  }
  else if (boostActive) status(`加速 +${game.boost} 米/秒`, true);
  else if (game.pressure) status(`对手加速 +${game.pressure}`, true);
  else if (chasing !== -1) status(`${riders[chasing + 1].hamster.name}开始追赶`, true);
  else status("比赛进行中");

  if (game.ranking.length === riders.length) {
    finishRace(now);
    return;
  }
  paintTrack(now);
  requestAnimationFrame(time => runFrame(time, token));
}

function finishRace(now) {
  game.phase = "finished";
  ui.game.dataset.racing = "false";
  ui.quiz.hidden = true;
  ui.results.hidden = false;
  status("全员冲线");
  ui.gate.hidden = true;
  const rank = game.ranking.indexOf(0) + 1;
  const independent = game.history.filter(item => item.kind === "first" && !item.hinted);
  const assisted = game.history.filter(item => item.hinted && (item.kind === "first" || item.kind === "retry")).length;
  const timedOut = game.history.filter(item => item.kind === "timeout").length;
  ui.resultTitle.textContent = `${riders[0].hamster.name}拿到第 ${rank} 名！`;
  ui.resultCopy.textContent = `独立答对 ${independent.length} 题${assisted ? `，看提示后答对 ${assisted} 题` : ""}${timedOut ? `，有 ${timedOut} 题超时` : ""}。`;
  const skills = new Map();
  for (const { problem } of independent) {
    skills.set(problem.method, (skills.get(problem.method) ?? 0) + 1);
  }
  const strongest = [...skills].sort((a, b) => b[1] - a[1])[0];
  ui.skillSummary.hidden = !strongest;
  ui.skillSummary.textContent = strongest ? `「${strongest[0]}」有 ${strongest[1]} 题是你自己算对的。` : "";
  ui.practiceStart.textContent = "赛后练 3 题";
  ui.stationResults.replaceChildren(...game.checkpoints.map(({ number, solved, rank: place }) => {
    const card = document.createElement("li");
    card.textContent = `第 ${number} 站 · ${solved}/${raceRules.stationSize} 题 · 第 ${place} 名`;
    return card;
  }));
  ui.ranking.replaceChildren(...game.ranking.map((index, position) => {
    const item = document.createElement("li");
    item.dataset.player = String(index === 0);
    const label = document.createElement("span");
    label.textContent = `第 ${position + 1} 名`;
    const name = document.createElement("span");
    name.textContent = riders[index].hamster.name + (index === 0 ? " · 你的仓鼠" : "");
    item.append(label, name);
    return item;
  }));
  ui.worked.replaceChildren(...game.history.map(({ problem }) => {
    const item = document.createElement("li");
    item.textContent = `${problem.text} = ${problem.answer}。${problem.solution}`;
    return item;
  }));
  paintTrack(now);
  ui.resultTitle.focus();
}

function showPractice() {
  if (game?.phase !== "finished") return;
  ui.results.hidden = true;
  ui.practice.hidden = false;
  ui.game.dataset.practicing = "true";
  if (!game.practice) {
    game.practice = { questions: raceRules.practiceQuestions(game.history, difficult), index: 0, correct: 0 };
    openPracticeQuestion();
  }
  ui.practiceTitle.focus();
}

function openPracticeQuestion() {
  const practice = game.practice;
  const problem = practice.questions[practice.index];
  practice.retried = false;
  ui.practiceTitle.textContent = "赛后练一练";
  ui.practiceProgress.textContent = `${practice.index + 1} / ${practice.questions.length} 题`;
  ui.practiceMethod.textContent = problem.method;
  ui.practiceQuestion.textContent = `${problem.text} = ?`;
  ui.practiceMethod.hidden = false;
  ui.practiceQuestion.hidden = false;
  ui.practiceInstructions.hidden = false;
  ui.practiceReveal.hidden = false;
  ui.practiceAnswers.hidden = true;
  ui.practiceFeedback.hidden = true;
  ui.practiceNext.hidden = true;
  renderChoices(ui.practiceAnswers, problem, answerPractice);
}

function answerPractice(value, button) {
  const practice = game.practice;
  const problem = practice.questions[practice.index];
  const correct = value === problem.answer;
  ui.practiceFeedback.hidden = false;
  if (!correct && !practice.retried) {
    practice.retried = true;
    button.disabled = true;
    button.dataset.mark = "wrong";
    ui.practiceFeedback.dataset.tone = "hint";
    ui.practiceFeedback.textContent = `你选了 ${value}，这个答案不对。\n${problem.hint}\n再选一个答案。`;
    return;
  }
  if (correct) practice.correct += 1;
  for (const choice of ui.practiceAnswers.children) {
    choice.disabled = true;
    if (Number(choice.dataset.answer) === problem.answer) choice.dataset.mark = "correct";
    else if (choice === button) choice.dataset.mark = "wrong";
  }
  ui.practiceFeedback.dataset.tone = correct ? "good" : "hint";
  ui.practiceFeedback.textContent = correct ? `答对了！\n${problem.solution}`
    : `这题的答案是 ${problem.answer}。\n${problem.solution}`;
  ui.practiceNext.textContent = practice.index + 1 === practice.questions.length ? "完成练习" : "下一题";
  ui.practiceNext.hidden = false;
}

function nextPracticeQuestion() {
  const practice = game.practice;
  practice.index += 1;
  if (practice.index < practice.questions.length) {
    openPracticeQuestion();
    ui.practiceQuestion.focus();
    return;
  }
  ui.practiceTitle.textContent = "练习完成";
  ui.practiceProgress.textContent = `${practice.questions.length} / ${practice.questions.length} 题`;
  ui.practiceMethod.hidden = true;
  ui.practiceQuestion.hidden = true;
  ui.practiceAnswers.hidden = true;
  ui.practiceNext.hidden = true;
  ui.practiceFeedback.dataset.tone = "good";
  ui.practiceFeedback.textContent = `这次练了 ${practice.questions.length} 题，答对 ${practice.correct} 题。`;
  ui.practiceTitle.focus();
}

ui.warmup.addEventListener("click", () => {
  difficult = false;
  updateSetup();
});
ui.challenge.addEventListener("click", () => {
  difficult = true;
  updateSetup();
});
ui.start.addEventListener("click", startRace);
ui.reset.addEventListener("click", () => {
  showSetup();
  picks[selected].focus({ preventScroll: true });
});
ui.again.addEventListener("click", startRace);
ui.hint.addEventListener("click", () => {
  const now = performance.now();
  if (game?.phase !== "question" || game.hinted) return;
  if (now >= game.deadline) settle("timeout", null, now);
  else showHint();
});
ui.nextQuestion.addEventListener("click", () => {
  if (game?.phase !== "review") return;
  ui.nextQuestion.hidden = true;
  game.phase = "feedback";
  game.nextAt = performance.now();
});
ui.practiceStart.addEventListener("click", showPractice);
ui.practiceReveal.addEventListener("click", () => {
  ui.practiceReveal.hidden = true;
  ui.practiceInstructions.hidden = true;
  ui.practiceAnswers.hidden = false;
  ui.practiceAnswers.firstElementChild.focus();
});
ui.practiceNext.addEventListener("click", nextPracticeQuestion);
ui.practiceBack.addEventListener("click", () => {
  ui.practice.hidden = true;
  ui.game.dataset.practicing = "false";
  ui.results.hidden = false;
  ui.practiceStart.textContent = game.practice.index === game.practice.questions.length ? "查看练习结果" : "继续练习";
  ui.practiceStart.focus();
});
window.addEventListener("keydown", event => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!/^[1-4]$/.test(event.key)) return;
  const choices = !ui.practice.hidden && !ui.practiceAnswers.hidden ? ui.practiceAnswers : game?.phase === "question" ? ui.answers : null;
  const button = choices?.children[Number(event.key) - 1];
  if (!button || button.disabled) return;
  event.preventDefault();
  button.click();
});

showSetup();
ui.startHelp.hidden = true;
ui.start.disabled = false;
