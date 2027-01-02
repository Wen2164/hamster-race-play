// Scenario geometry checks. Canvas units are teaching heuristics, not metres or match statistics.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "game.js"), "utf8");
const start = source.indexOf("const rounds = [");
const end = source.indexOf("\n];", start) + 3;
if (start < 0 || end < 3) throw new Error("Scenario data not found");
const rounds = vm.runInNewContext(`${source.slice(start, end)}\nrounds`);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function distanceToSegment(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function closest(points, target) { return Math.min(...points.map(p => distance(p, target))); }
function assert(condition, message) { if (!condition) throw new Error(message); }

rounds.forEach((round, index) => {
  const prefix = `关卡 ${index + 1} ${round.title}`;
  assert(round.blue.length + 1 === round.format, `${prefix}: 蓝队人数不对`);
  assert(round.orange.length === round.format, `${prefix}: 橙队人数不对`);
  assert(round.options.length === 3, `${prefix}: 需要三个选择`);
  const good = round.options.filter(option => option.correct);
  assert(good.length === 1, `${prefix}: 必须有一个明确的教学解`);
  const option = good[0];
  const target = [option.x, option.y];
  const opponents = round.orange.slice(1);
  const teammates = round.blue.slice(1);
  if (round.mode === "position") {
    const lane = Math.min(...opponents.map(p => distanceToSegment(p, round.ball, target)));
    const pressure = closest(opponents, target);
    const overlap = closest(teammates, target);
    const next = closest(opponents, option.next);
    assert(lane >= 60, `${prefix}: 正解传球线可能被拦截 (${lane.toFixed(0)})`);
    assert(pressure >= 120, `${prefix}: 正解接球点受压 (${pressure.toFixed(0)})`);
    assert(overlap >= 120, `${prefix}: 正解与队友重叠 (${overlap.toFixed(0)})`);
    assert(next >= 90, `${prefix}: 接球后下一步受压 (${next.toFixed(0)})`);
    for (const bad of round.options.filter(item => !item.correct)) {
      const spot = [bad.x, bad.y];
      const badLane = Math.min(...opponents.map(p => distanceToSegment(p, round.ball, spot)));
      assert(closest(opponents, spot) < 110 || closest(teammates, spot) < 110 || badLane < 60, `${prefix}: 错误选项 ${bad.label} 缺少可见的风险`);
    }
    console.log(`${prefix}: 传球线 ${lane.toFixed(0)} / 对手 ${pressure.toFixed(0)} / 队友 ${overlap.toFixed(0)} / 下一步 ${next.toFixed(0)}`);
  } else if (round.mode === "route") {
    const pathGap = Math.min(...opponents.map(p => distanceToSegment(p, round.actor, target)));
    const pressure = closest(opponents, target);
    const next = closest(opponents, option.next);
    assert(pathGap >= 65, `${prefix}: 正解带球路线被挡 (${pathGap.toFixed(0)})`);
    assert(pressure >= 120, `${prefix}: 正解终点受压 (${pressure.toFixed(0)})`);
    assert(next >= 85, `${prefix}: 突破后没有下一步空间 (${next.toFixed(0)})`);
    for (const bad of round.options.filter(item => !item.correct)) {
      const spot = [bad.x, bad.y];
      const badPath = Math.min(...opponents.map(p => distanceToSegment(p, round.actor, spot)));
      assert(badPath < 65 || closest(opponents, spot) < 110, `${prefix}: 错误路线 ${bad.label} 缺少可见的防守`);
    }
    console.log(`${prefix}: 沿途 ${pathGap.toFixed(0)} / 终点 ${pressure.toFixed(0)} / 下一步 ${next.toFixed(0)}`);
  } else {
    const goalLineGap = distanceToSegment(target, [55, 300], round.ball);
    assert(option.x < round.ball[0], `${prefix}: 正解不在球门一侧`);
    assert(goalLineGap <= 65, `${prefix}: 正解没有挡住中路 (${goalLineGap.toFixed(0)})`);
    if (round.format === 8) {
      const presser = round.blue.find(p => p[0] > 600 && p[0] < round.ball[0] && Math.abs(p[1] - round.ball[1]) < 70);
      assert(presser && option.x < presser[0] && distance(presser, target) >= 75, `${prefix}: 没有形成身后补位`);
    }
    for (const bad of round.options.filter(item => !item.correct)) {
      const spot = [bad.x, bad.y];
      const outside = distanceToSegment(spot, [55, 300], round.ball) > 90;
      const pastPresser = round.format === 8 && spot[0] >= 650;
      assert(spot[0] >= round.ball[0] || outside || pastPresser, `${prefix}: 错误防守位置 ${bad.label} 缺少可见风险`);
    }
    console.log(`${prefix}: 距球门方向线 ${goalLineGap.toFixed(0)}`);
  }
});
console.log(`PASS: ${rounds.length} 个场景通过教学几何检查`);
