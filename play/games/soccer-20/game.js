"use strict";

// Each scene has one teaching point. Coordinates use the 1000 × 600 SVG pitch.
const rounds = [
  {
    format: 5, title: "要跑，还是先等？", prompt: "队友带球了。20号现在需要离开接应点吗？", mode: "position",
    lesson: "好位置已经有传球角度、接球空间和下一步选择时，可以先保持位置。",
    actor: [475, 345], ball: [265, 423],
    blue: [[115, 300, 1], [265, 410], [398, 160], [790, 455]],
    orange: [[885, 300, 1], [372, 482], [460, 178], [665, 350], [720, 475]],
    options: [
      { x: 475, y: 345, stay: true, next: [535, 400], label: "A · 原地接应", correct: true, tip: "20号现在与持球队友形成斜传线，附近没有紧贴的对手，接球后还能向右下方带一步。" },
      { x: 605, y: 350, label: "B · 向前靠近对手", correct: false, tip: "前移后离橙队员太近。原来的接应角度更安全。" },
      { x: 520, y: 190, label: "C · 跑向上方", correct: false, tip: "上方已有防守者，传过去容易马上被压迫。" }
    ]
  },
  {
    format: 5, title: "看完整条突破路", prompt: "20号带球向前，哪条路可以绕开两名防守者？", mode: "route",
    lesson: "突破要看沿途和终点，不能只看终点有没人。",
    actor: [420, 320], ball: [441, 342],
    blue: [[115, 300, 1], [270, 450], [360, 145], [750, 500]],
    orange: [[885, 300, 1], [545, 310], [635, 205], [760, 310], [330, 480]],
    options: [
      { x: 630, y: 195, label: "A · 上方绕行", correct: false, tip: "上方的防守者守着路线终点，带过去会被堵住。" },
      { x: 635, y: 315, label: "B · 走中间", correct: false, tip: "中路防守者挡在带球路线上，硬冲容易丢球。" },
      { x: 600, y: 460, next: [685, 480], label: "C · 下方变向", correct: true, tip: "向下变向避开第一名防守者，到达下方后还有继续前进的空间。" }
    ]
  },
  {
    format: 5, title: "先守住球门方向", prompt: "橙队向左侧球门进攻。20号如何减慢他？", mode: "defend",
    lesson: "先回到球和自家球门之间，放慢对手并等待队友回来。",
    actor: [465, 425], ball: [665, 307],
    blue: [[115, 300, 1], [380, 175], [430, 470], [780, 455]],
    orange: [[885, 300, 1], [665, 285], [750, 155], [795, 455], [520, 170]],
    options: [
      { x: 540, y: 300, label: "A · 守住中路", correct: true, tip: "20号站在球与球门之间，保持距离，让对手难以直接向中路带球。" },
      { x: 735, y: 290, label: "B · 扑到球后", correct: false, tip: "越过持球队员后，球和球门之间就空了。" },
      { x: 320, y: 465, label: "C · 退向边线", correct: false, tip: "退得太偏，没挡住对方去球门的路线。" }
    ]
  },
  {
    format: 8, title: "别占队友的接应点", prompt: "上方已有蓝队员。20号去哪儿能多造一条传球线？", mode: "position",
    lesson: "接应要看队友占了哪里、传球能否穿过对手，以及接球后能否继续处理。",
    actor: [475, 320], ball: [270, 348],
    blue: [[115, 300, 1], [270, 335], [350, 500], [450, 150], [760, 330], [790, 170], [815, 480]],
    orange: [[885, 300, 1], [365, 270], [520, 305], [670, 340], [610, 145], [700, 500], [800, 450], [755, 250]],
    options: [
      { x: 485, y: 305, label: "A · 中路短接", correct: false, tip: "中路有橙队员贴近，接球时可用空间太小。" },
      { x: 520, y: 150, label: "B · 上方前插", correct: false, tip: "上方已经有队友在接应，前面还有防守者。前插会占队友的点，接球后也容易被压迫。" },
      { x: 515, y: 465, next: [610, 420], label: "C · 下方斜接", correct: true, tip: "下方斜线传球能绕开中路防守；这里没有队友重叠，接球后还能向前转身。" }
    ]
  },
  {
    format: 8, title: "两名防守者，走哪边？", prompt: "20号带球，哪条路线能避开中路夹击？", mode: "route",
    lesson: "观察第一名防守者、补位者和路线终点。",
    actor: [420, 300], ball: [442, 322],
    blue: [[115, 300, 1], [270, 180], [300, 450], [500, 145], [710, 490], [770, 170], [820, 450]],
    orange: [[885, 300, 1], [535, 300], [610, 345], [620, 180], [720, 455], [770, 365], [350, 185], [325, 465]],
    options: [
      { x: 620, y: 185, label: "A · 上方绕行", correct: false, tip: "上方有补位的橙队员，终点并不空。" },
      { x: 610, y: 310, label: "B · 中路直带", correct: false, tip: "两名橙队员夹住中路，继续带球会被围住。" },
      { x: 570, y: 470, next: [640, 505], label: "C · 下方变向", correct: true, tip: "下方路线避开第一名防守者，也没有撞上补位者；再往前还能继续带球。" }
    ]
  },
  {
    format: 8, title: "队友上抢，我来补位", prompt: "蓝队友已经上前。20号应站在哪里保护球门？", mode: "defend",
    lesson: "队友压迫球时，20号留在球门方向的身后，照看被突破后的空间。",
    actor: [495, 430], ball: [745, 327],
    blue: [[115, 300, 1], [300, 190], [360, 420], [650, 305], [540, 155], [805, 160], [830, 455]],
    orange: [[885, 300, 1], [745, 305], [610, 150], [690, 470], [510, 470], [430, 220], [805, 465], [575, 220]],
    options: [
      { x: 560, y: 350, label: "A · 身后斜向补位", correct: true, tip: "队友正在压迫球，20号留在球门一侧，能保护他身后通向中路的空间。" },
      { x: 700, y: 315, label: "B · 一起扑向球", correct: false, tip: "两个人都冲向球，身后的中路没有人保护。" },
      { x: 330, y: 500, label: "C · 退到远处", correct: false, tip: "退得太远，队友被突破时来不及补位。" }
    ]
  }
];

const $ = id => document.getElementById(id);
const solved = new Set();
let roundIndex = 0;
let busy = false;
let drag = null;
let suppressClick = false;
let viewMode = "first";
let cameraYaw = 0;
let lookDrag = null;
let lastWrongIndex = null;
let lastCorrectIndex = null;

function playerMarkup(x, y, team, goalkeeper = false, hero = false) {
  const file = hero ? "hero-20.png" : goalkeeper ? "keeper.png" : team === "blue" ? "blue-player.png" : "orange-player.png";
  const size = hero ? 98 : 88;
  return `<g class="player${hero ? " actor" : ""}" ${hero ? 'data-actor="true"' : ""} transform="translate(${x} ${y})">
    ${hero ? '<circle r="39" cy="-9" fill="#fff277" opacity=".75"/><circle r="35" cy="-9" fill="#53dafa" opacity=".7"/>' : ""}
    <ellipse cx="0" cy="28" rx="25" ry="7" fill="#1a5b39" opacity=".2"/>
    <image href="assets/${file}" x="${-size / 2}" y="${-size + 29}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>
  </g>`;
}

function pitchMarkup(round) {
  const stripes = Array.from({ length: 10 }, (_, i) => `<rect x="${i * 100}" width="100" height="600" fill="${i % 2 ? "#4baa48" : "#57b850"}"/>`).join("");
  const targets = round.options.map((option, i) => option.stay
    ? `<g class="target" data-option="${i}" aria-label="${option.label}"><circle class="target-circle" cx="${option.x}" cy="${option.y - 8}" r="44" fill="#ffdb65" fill-opacity=".32" stroke="#ffdf65" stroke-width="5" stroke-dasharray="9 6"/><rect x="${option.x + 29}" y="${option.y - 73}" width="96" height="35" rx="17" fill="#fff4c1" stroke="#dfac3c" stroke-width="2"/><text x="${option.x + 77}" y="${option.y - 49}" text-anchor="middle" font-size="20" font-weight="1000" fill="#164669">A 原地</text></g>`
    : `<g class="target" data-option="${i}" aria-label="${option.label}"><circle class="target-circle" cx="${option.x}" cy="${option.y}" r="39" fill="#ffdb65" fill-opacity=".46" stroke="#ffdf65" stroke-width="5" stroke-dasharray="9 6"/><text x="${option.x}" y="${option.y + 11}" text-anchor="middle" font-size="31" font-weight="1000" fill="#164669" stroke="white" stroke-width="2" paint-order="stroke">${String.fromCharCode(65 + i)}</text></g>`).join("");
  const routeLines = round.mode === "route" ? round.options.map(option => `<path class="route-line" d="M${round.actor[0]} ${round.actor[1]} Q${Math.round((round.actor[0] + option.x) / 2)} ${Math.round((round.actor[1] + option.y) / 2 - 18)} ${option.x} ${option.y}"/>`).join("") : "";
  let analysis = "";
  if (lastWrongIndex !== null) {
    const option = round.options[lastWrongIndex];
    const start = round.mode === "position" ? round.ball : round.actor;
    const opponent = round.orange.slice(1).reduce((best, p) => Math.hypot(p[0] - option.x, p[1] - option.y) < Math.hypot(best[0] - option.x, best[1] - option.y) ? p : best);
    const teammate = round.blue.slice(1).reduce((best, p) => Math.hypot(p[0] - option.x, p[1] - option.y) < Math.hypot(best[0] - option.x, best[1] - option.y) ? p : best);
    analysis = `<path d="M${start[0]} ${start[1]} L${option.x} ${option.y}" stroke="#ff7373" stroke-width="7" stroke-dasharray="13 10" fill="none" opacity=".9"/><circle cx="${opponent[0]}" cy="${opponent[1] - 10}" r="43" stroke="#f04c58" stroke-width="6" fill="none"/>`;
    if (Math.hypot(teammate[0] - option.x, teammate[1] - option.y) < 105) analysis += `<circle cx="${teammate[0]}" cy="${teammate[1] - 10}" r="43" stroke="#5ddcff" stroke-width="6" fill="none"/>`;
  }
  if (lastCorrectIndex !== null) {
    const option = round.options[lastCorrectIndex];
    if (option.next) analysis += `<path d="M${option.x} ${option.y} L${option.next[0]} ${option.next[1]}" fill="none" stroke="#c2ff91" stroke-width="8" stroke-dasharray="14 8"/><circle cx="${option.next[0]}" cy="${option.next[1]}" r="13" fill="#c2ff91" stroke="#ffffff" stroke-width="3"/>`;
  }
  return `<defs><marker id="arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1 L11 6 L1 11" fill="none" stroke="#ffe274" stroke-width="2"/></marker></defs>
    ${stripes}<rect x="0" y="0" width="1000" height="600" fill="#e6ff9b" opacity=".08"/>
    <g fill="none" stroke="white" stroke-width="5" opacity=".94"><rect x="55" y="55" width="890" height="490" rx="4"/><path d="M500 55 V545"/><circle cx="500" cy="300" r="72"/><circle cx="500" cy="300" r="4" fill="white"/><path d="M55 205 H160 V395 H55 M945 205 H840 V395 H945"/><path d="M55 250 H100 V350 H55 M945 250 H900 V350 H945"/></g>
    <rect x="20" y="250" width="35" height="100" rx="4" fill="none" stroke="white" stroke-width="7"/><rect x="945" y="250" width="35" height="100" rx="4" fill="none" stroke="white" stroke-width="7"/>
    ${routeLines}${analysis}${targets}
    ${round.blue.map(p => playerMarkup(p[0], p[1], "blue", Boolean(p[2]))).join("")}
    ${round.orange.map(p => playerMarkup(p[0], p[1], "orange", Boolean(p[2]))).join("")}
    ${playerMarkup(round.actor[0], round.actor[1], "blue", false, true)}
    <g id="ball" transform="translate(${round.ball[0]} ${round.ball[1]})"><image href="assets/world-cup-ball.svg" x="-15" y="-15" width="30" height="30"/></g>`;
}

function renderView(round) {
  const first = viewMode === "first";
  const narrow = first && matchMedia("(max-width: 760px)").matches;
  $("pitch").setAttribute("viewBox", narrow ? "220 0 560 600" : "0 0 1000 600");
  $("pitch").parentElement.classList.toggle("fps-view", first);
  $("pitch").innerHTML = first ? fpsMarkup(round, cameraYaw, playerMarkup, narrow) : pitchMarkup(round);
  $("view-first").setAttribute("aria-pressed", String(first));
  $("view-global").setAttribute("aria-pressed", String(!first));
  $("camera-controls").hidden = !first || (busy && $("feedback").hidden);
  $("instruction").textContent = first ? "先左右环顾球场，再点击目标或下方选项。" : round.mode === "route" ? "从全局看路线，再点击场上终点或下方选项。" : "从全局看空间，拖动20号到圆圈或点击选项。";
  $("pitch").setAttribute("aria-label", `${round.format}人场${first ? "第一人称" : "全局"}视角，${round.prompt}`);
}

function renderScore() { $("score").textContent = `${solved.size} / ${rounds.length}`; }

function showRound(index, keepGlobal = false) {
  roundIndex = index;
  busy = false;
  drag = null;
  lookDrag = null;
  lastWrongIndex = null;
  lastCorrectIndex = null;
  viewMode = keepGlobal ? "global" : "first";
  const round = rounds[index];
  cameraYaw = round.mode === "position" ? Math.atan2(round.ball[1] - round.actor[1], round.ball[0] - round.actor[0]) : 0;
  $("welcome").hidden = true;
  $("finish-screen").hidden = true;
  $("game-screen").hidden = false;
  $("format-pill").textContent = `${round.format}人场`;
  $("round-count").textContent = `第 ${index + 1} / ${rounds.length} 关`;
  $("round-title").textContent = round.title;
  $("round-prompt").textContent = round.prompt;
  renderView(round);
  $("option-list").innerHTML = round.options.map((option, i) => `<button class="option-button" type="button" data-option="${i}"><span class="option-letter">${String.fromCharCode(65 + i)}</span><span>${option.label.slice(4)}</span></button>`).join("");
  $("feedback").hidden = true;
  $("pitch-note").hidden = true;
  $("pitch-note").classList.remove("success");
  $("pitch-note").dataset.action = "retry";
  renderScore();
  window.scrollTo(0, 0);
}

function svgPoint(event) {
  const point = $("pitch").createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  return point.matrixTransform($("pitch").getScreenCTM().inverse());
}

function setPos(element, x, y) { element.setAttribute("transform", `translate(${x} ${y})`); }

function animateMove(element, from, to, duration = 680) {
  if (from[0] === to[0] && from[1] === to[1]) { setPos(element, to[0], to[1]); return Promise.resolve(); }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) duration = 0;
  if (!duration) { setPos(element, to[0], to[1]); return Promise.resolve(); }
  return new Promise(resolve => {
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      setPos(element, from[0] + (to[0] - from[0]) * ease, from[1] + (to[1] - from[1]) * ease);
      if (t < 1) requestAnimationFrame(frame); else resolve();
    }
    requestAnimationFrame(frame);
  });
}

async function selectOption(index) {
  if (busy || !Number.isInteger(index) || index < 0 || index > 2) return;
  busy = true;
  const round = rounds[roundIndex];
  const option = round.options[index];
  $("option-list").querySelectorAll("button").forEach(button => { button.disabled = true; });
  $("camera-controls").hidden = true;
  if (viewMode === "first") {
    $("pitch").querySelector(`.target[data-option="${index}"]`).classList.add("chosen");
    await new Promise(resolve => setTimeout(resolve, 420));
  } else {
    $("pitch").querySelectorAll(".target,.route-line").forEach(el => { el.style.display = "none"; });
    const actor = $("pitch").querySelector(".actor");
    const ball = $("ball");
    if (round.mode === "route") {
      const fraction = option.correct ? 1 : .75;
      const end = [round.actor[0] + (option.x - round.actor[0]) * fraction, round.actor[1] + (option.y - round.actor[1]) * fraction];
      await Promise.all([animateMove(actor, round.actor, end), animateMove(ball, round.ball, [end[0] + 21, end[1] + 22])]);
    } else if (round.mode === "defend") {
      await animateMove(actor, round.actor, [option.x, option.y]);
      const ballEnd = option.correct ? [option.x + 38, option.y] : [round.ball[0] - 120, round.ball[1]];
      await animateMove(ball, round.ball, ballEnd, 760);
    } else {
      await animateMove(actor, round.actor, [option.x, option.y]);
      await animateMove(ball, round.ball, [option.x - 18, option.y + 20], 760);
    }
  }
  if (!option.correct) {
    viewMode = "global";
    lastWrongIndex = index;
    renderView(round);
    $("pitch-note-title").textContent = "换个角度看看";
    $("pitch-note-text").textContent = option.tip;
    $("pitch-retry-button").textContent = "再选一次 →";
    $("pitch-note").dataset.action = "retry";
    $("pitch-note").hidden = false;
  } else if (viewMode === "global" && option.next) {
    $("pitch").insertAdjacentHTML("beforeend", `<path d="M${option.x} ${option.y} L${option.next[0]} ${option.next[1]}" fill="none" stroke="#c2ff91" stroke-width="8" stroke-dasharray="14 8"/><circle cx="${option.next[0]}" cy="${option.next[1]}" r="13" fill="#c2ff91" stroke="#ffffff" stroke-width="3"/>`);
  }
  if (option.correct) {
    lastCorrectIndex = index;
    solved.add(roundIndex);
  }
  renderScore();
  $("feedback").classList.toggle("try-again", !option.correct);
  $("feedback-icon").textContent = option.correct ? "✓" : "↻";
  $("feedback-title").textContent = option.correct ? "好选择！" : "再观察一下";
  $("feedback-text").textContent = `${option.tip} ${option.correct ? round.lesson : ""}`;
  $("next-button").hidden = !option.correct;
  $("feedback").hidden = false;
  if (option.correct) {
    $("pitch-note").classList.add("success");
    $("pitch-note-title").textContent = "好选择！";
    $("pitch-note-text").textContent = option.tip;
    $("pitch-retry-button").textContent = roundIndex + 1 < rounds.length ? "下一关 →" : "看结果 →";
    $("pitch-note").dataset.action = "next";
    $("pitch-note").hidden = false;
  }
  $("camera-controls").hidden = viewMode !== "first";
  window.scrollTo(0, 0);
}

function showFinish() {
  $("game-screen").hidden = true;
  $("finish-screen").hidden = false;
  $("final-score").textContent = solved.size;
  $("finish-screen").scrollIntoView({ block: "start", behavior: "smooth" });
}

$("start-button").addEventListener("click", () => showRound(0));
$("again-button").addEventListener("click", () => { solved.clear(); showRound(0); });
$("restart-button").addEventListener("click", () => { solved.clear(); showRound(0); });
$("retry-button").addEventListener("click", () => showRound(roundIndex, true));
$("pitch-retry-button").addEventListener("click", () => {
  if ($("pitch-note").dataset.action === "next") roundIndex + 1 < rounds.length ? showRound(roundIndex + 1) : showFinish();
  else showRound(roundIndex, true);
});
$("next-button").addEventListener("click", () => roundIndex + 1 < rounds.length ? showRound(roundIndex + 1) : showFinish());
function switchView(mode) {
  if ($("game-screen").hidden || (busy && $("feedback").hidden) || viewMode === mode) return;
  viewMode = mode;
  drag = null;
  lookDrag = null;
  renderView(rounds[roundIndex]);
}
$("view-first").addEventListener("click", () => switchView("first"));
$("view-global").addEventListener("click", () => switchView("global"));
function turnCamera(amount) {
  if (viewMode !== "first" || (busy && $("feedback").hidden) || $("game-screen").hidden) return;
  cameraYaw += amount;
  renderView(rounds[roundIndex]);
}
$("look-left").addEventListener("click", () => turnCamera(-.42));
$("look-right").addEventListener("click", () => turnCamera(.42));
document.addEventListener("keydown", event => {
  if (viewMode !== "first" || $("game-screen").hidden) return;
  if (event.key === "ArrowLeft") { event.preventDefault(); turnCamera(-.3); }
  if (event.key === "ArrowRight") { event.preventDefault(); turnCamera(.3); }
});
$("option-list").addEventListener("click", event => {
  const button = event.target.closest("[data-option]");
  if (button) selectOption(Number(button.dataset.option));
});
$("pitch").addEventListener("click", event => {
  if (suppressClick) return;
  const target = event.target.closest("[data-option]");
  if (target) selectOption(Number(target.dataset.option));
});
$("pitch").addEventListener("pointerdown", event => {
  if (viewMode === "first" && !(busy && $("feedback").hidden) && !event.target.closest(".target")) {
    event.preventDefault();
    $("pitch").setPointerCapture(event.pointerId);
    lookDrag = { pointerId: event.pointerId, lastX: event.clientX, moved: false };
    return;
  }
  if (busy || viewMode !== "global" || rounds[roundIndex].mode === "route") return;
  const actor = event.target.closest(".actor");
  if (!actor) return;
  event.preventDefault();
  $("pitch").setPointerCapture(event.pointerId);
  drag = { pointerId: event.pointerId, actor, from: rounds[roundIndex].actor };
  actor.classList.add("dragging");
});
$("pitch").addEventListener("pointermove", event => {
  if (lookDrag && lookDrag.pointerId === event.pointerId) {
    const delta = event.clientX - lookDrag.lastX;
    lookDrag.lastX = event.clientX;
    if (Math.abs(delta) > 2) { lookDrag.moved = true; turnCamera(delta * .006); }
    return;
  }
  if (!drag || drag.pointerId !== event.pointerId) return;
  const point = svgPoint(event);
  setPos(drag.actor, Math.max(75, Math.min(925, point.x)), Math.max(80, Math.min(520, point.y)));
});
$("pitch").addEventListener("pointerup", event => {
  if (lookDrag && lookDrag.pointerId === event.pointerId) {
    if (lookDrag.moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
    }
    lookDrag = null;
    return;
  }
  if (!drag || drag.pointerId !== event.pointerId) return;
  const point = svgPoint(event);
  const round = rounds[roundIndex];
  const nearest = round.options.map((option, index) => ({ index, distance: Math.hypot(option.x - point.x, option.y - point.y) })).sort((a, b) => a.distance - b.distance)[0];
  drag.actor.classList.remove("dragging");
  setPos(drag.actor, ...drag.from);
  drag = null;
  suppressClick = true;
  setTimeout(() => { suppressClick = false; }, 0);
  if (nearest.distance < 90) selectOption(nearest.index);
});
$("pitch").addEventListener("pointercancel", () => {
  lookDrag = null;
  if (!drag) return;
  setPos(drag.actor, ...drag.from);
  drag.actor.classList.remove("dragging");
  drag = null;
});
