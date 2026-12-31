"use strict";

const raceRules = (() => {
  const stationSize = 10;
  const stationCount = 2;
  const timeLimit = 15;
  const pressureInterval = 3;
  const roster = [
    { name: "小六", fur: "#cf945e", light: "#f5c181", belly: "#fff2d6", outline: "#704c3c", bib: "#d67551", tint: "#fff0d8" },
    { name: "小七", fur: "#ece1d7", light: "#fff7ef", belly: "#fff9f2", outline: "#886e70", bib: "#648ac6", tint: "#eaf3ff" },
    { name: "小八", fur: "#aaa1b3", light: "#cec2d8", belly: "#f7eeee", outline: "#6b5c72", bib: "#8771ba", tint: "#f2edfb" },
    { name: "小九", patch: true, fur: "#e7aa72", light: "#fed18b", belly: "#fff0d7", outline: "#76513d", bib: "#599277", tint: "#eaf5e8" },
  ];
  const ops = [
    { key: "+", label: "加法", method: "凑整加法" },
    { key: "−", label: "减法", method: "凑整减法" },
    { key: "×", label: "乘法", method: "拆组乘法" },
    { key: "÷", label: "除法", method: "用乘法想除法" },
  ];

  function randomInt(low, high, random) {
    return low + Math.floor(random() * (high - low + 1));
  }

  function shuffle(array, random) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = randomInt(0, i, random);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function makeQuestion(op, difficult, random) {
    const pick = (low, high) => randomInt(low, high, random);
    let left, right;
    if (op.key === "+") {
      left = difficult ? pick(113, 624) : pick(13, 58);
      right = difficult ? pick(72, Math.min(348, 999 - left)) : pick(11, Math.min(43, 99 - left));
    } else if (op.key === "−") {
      left = difficult ? pick(160, 998) : pick(32, 98);
      right = difficult ? pick(61, left - 10) : pick(11, left - 5);
    } else {
      const factor = difficult ? pick(4, 9) : pick(2, 5);
      const other = pick(2, 9);
      left = op.key === "×" ? factor : factor * other;
      right = op.key === "×" ? other : factor;
    }
    return makeProblem(op, left, right, random);
  }

  function problemKey(operator, left, right) {
    if (operator === "+" || operator === "×") {
      return `${Math.min(left, right)} ${operator} ${Math.max(left, right)}`;
    }
    return `${left} ${operator} ${right}`;
  }

  function makeProblem(op, left, right, random) {
    let answer, hint, solution, alternatives;
    switch (op.key) {
      case "+": {
        answer = left + right;
        const ones = left % 10;
        const step = ones ? 10 - ones : 10;
        const rounded = left + step;
        const rest = right - step;
        hint = `把 ${right} 分成 ${step} 和 ${rest}。先算 ${left} + ${step} = ${rounded}，再加 ${rest}。`;
        solution = `${right} 分成 ${step} 和 ${rest}。${left} + ${step} = ${rounded}，${rounded} + ${rest} = ${answer}。`;
        break;
      }
      case "−": {
        answer = left - right;
        const rounded = Math.round(right / 10) * 10;
        const difference = rounded - right;
        if (!difference) {
          hint = `${right} 是 ${right / 10} 个十。先算 ${left} − ${right}。`;
          solution = `${right} 是 ${right / 10} 个十。${left} − ${right} = ${answer}。`;
        } else {
          const amount = Math.abs(difference);
          const correction = difference > 0 ? `再加回 ${amount}` : `再减去 ${amount}`;
          hint = `先算 ${left} − ${rounded} = ${left - rounded}。${rounded} 比 ${right} ${difference > 0 ? "多" : "少"} ${amount}，所以${correction}。`;
          solution = `${left} − ${rounded} = ${left - rounded}。${correction}，得到 ${answer}。`;
        }
        break;
      }
      case "×": {
        answer = left * right;
        const first = right > 5 ? 5 : right - 1;
        const rest = right - first;
        hint = `先算 ${left} × ${first}，再算 ${left} × ${rest}。最后把两个得数加起来。`;
        solution = `${left} × ${first} = ${left * first}，${left} × ${rest} = ${left * rest}。${left * first} + ${left * rest} = ${answer}。`;
        alternatives = [answer - left, answer + left, answer - right, answer + right, left + right, answer - 1, answer + 2];
        break;
      }
      default: {
        answer = left / right;
        hint = `想一想，${right} × 几 = ${left}？找到“几”，就是答案。`;
        solution = `${right} × ${answer} = ${left}，所以 ${left} ÷ ${right} = ${answer}。`;
        alternatives = [answer - 1, answer + 1, answer - 2, answer + 2, right, answer + 3];
        break;
      }
    }
    alternatives ??= [answer - 1, answer + 1, answer - 10, answer + 10, answer + 2, answer - 2];
    const available = [...new Set(alternatives)].filter(value => value >= 0 && value <= 999 && value !== answer);
    const choices = shuffle([answer, ...shuffle(available, random).slice(0, 3)], random);
    return {
      key: problemKey(op.key, left, right), operator: op.key, label: op.label, method: op.method,
      text: `${left} ${op.key} ${right}`, answer, hint, solution, choices,
    };
  }

  function questions(difficult, random = Math.random) {
    const used = new Set();
    return Array.from({ length: stationCount }, () => {
      const bonusOps = shuffle(ops, random).slice(0, 2);
      const schedule = shuffle([...ops, ...ops, ...bonusOps], random);
      return schedule.map(op => {
        let item;
        for (let attempt = 0; attempt < 12; attempt += 1) {
          item = makeQuestion(op, difficult, random);
          if (!used.has(item.text)) break;
        }
        used.add(item.text);
        return item;
      });
    }).flat();
  }

  function practiceOperands(operator, difficult) {
    if (operator === "+" || operator === "−") {
      // Practice starts with numbers that make the rounding step easy to see.
      const lefts = operator === "+" ? [27, 38, 46, 57] : [54, 67, 74, 86];
      const rights = operator === "+" ? [16, 23, 27, 32] : [18, 29, 34, 39];
      return lefts.flatMap(left => rights.map(right => [left + (difficult ? 200 : 0), right + (difficult ? 100 : 0)]));
    }
    const factors = difficult ? [4, 5, 6, 7, 8, 9] : [2, 3, 4, 5];
    const others = operator === "×" ? [6, 7, 8, 9] : [3, 4, 6, 7, 8, 9];
    return factors.flatMap(factor => others.map(other => operator === "×" ? [factor, other] : [factor * other, factor]));
  }

  function practiceQuestions(history, difficult, random = Math.random) {
    const misses = new Map(ops.map(op => [op.key, 0]));
    const used = new Set(history.map(({ problem }) => problem.key));
    for (const { problem, kind, hinted } of history) {
      if (kind !== "first" || hinted) misses.set(problem.operator, misses.get(problem.operator) + 1);
    }
    const priorities = shuffle(ops, random).sort((a, b) => misses.get(b.key) - misses.get(a.key));
    const needsPractice = priorities.filter(op => misses.get(op.key) > 0);
    const targets = (needsPractice.length ? needsPractice : priorities).slice(0, 2);
    return Array.from({ length: 3 }, (_, index) => {
      const op = targets[index % targets.length];
      const candidates = practiceOperands(op.key, difficult).filter(([left, right]) => !used.has(problemKey(op.key, left, right)));
      const [left, right] = candidates[randomInt(0, candidates.length - 1, random)];
      const problem = makeProblem(op, left, right, random);
      used.add(problem.key);
      return problem;
    });
  }

  function boostFor(result, streak) {
    if (result === "first") return streak >= 2 ? 3 : 2;
    if (result === "retry") return 1;
    return 0;
  }

  function opponentPressure(secondsLeft) {
    const remaining = Math.min(timeLimit, Math.max(0, secondsLeft));
    return Math.floor((timeLimit - remaining) / pressureInterval);
  }

  function speeds(elapsed, difficult) {
    const level = difficult ? 0.08 : 0;
    return [4.7, 4.99 + level + Math.sin(elapsed * 1.13) * 0.18,
      4.78 + level + Math.sin(elapsed * 0.85 + 1.2) * 0.19,
      4.65 + level + Math.sin(elapsed * 0.93 + 1.9) * 0.18];
  }

  function createRivals(random = Math.random) {
    return roster.slice(1).map((_, index) => ({
      checkAt: 3.6 + index * 1.2 + random() * 1.3,
      until: 0,
      gain: 0,
      wasBehind: false,
      sprintDistance: 6 + random() * 8,
      sprintGain: 1.25 + random() * 1.35,
    }));
  }

  function rivalSprints(elapsed, distances, rivals, ranking, random = Math.random) {
    return rivals.map((rival, index) => {
      const lane = index + 1;
      if (ranking.includes(lane)) return 0;
      if (elapsed >= rival.checkAt) {
        const gap = distances[0] - distances[lane];
        if (gap >= 0.6 && gap <= 13 && random() < 0.72) {
          rival.gain = 2.15 + random() * 0.45;
          rival.until = elapsed + 2.7 + random() * 0.7;
          rival.checkAt = rival.until + 4.5 + random() * 3.6;
        } else {
          rival.checkAt = elapsed + 2 + random() * 2.4;
        }
      }
      return elapsed < rival.until ? rival.gain : 0;
    });
  }

  function finishSprints(distances, rivals, ranking, finishDistance) {
    return rivals.map((rival, index) => {
      const lane = index + 1;
      const remaining = finishDistance - distances[lane];
      return !ranking.includes(lane) && remaining <= rival.sprintDistance ? rival.sprintGain : 0;
    });
  }

  function finishOrder(distances, steps, finishDistance) {
    return distances.map((distance, index) => ({
      index, crossing: steps[index] > 0 ? (finishDistance - distance) / steps[index] : Infinity,
    })).filter(item => item.crossing > 0 && item.crossing <= 1)
      .sort((a, b) => a.crossing - b.crossing || steps[b.index] - steps[a.index] || a.index - b.index)
      .map(item => item.index);
  }

  return { stationSize, stationCount, timeLimit, pressureInterval, roster, questions, practiceQuestions, boostFor,
    opponentPressure, speeds, createRivals, rivalSprints, finishSprints, finishOrder };
})();
