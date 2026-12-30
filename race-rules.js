"use strict";

const raceRules = (() => {
  const stationSize = 10;
  const stationCount = 2;
  const timeLimit = 15;
  const pressureInterval = 5;
  const roster = [
    { name: "小六", fur: "#cf945e", light: "#f5c181", belly: "#fff2d6", outline: "#704c3c", bib: "#d67551", tint: "#fff0d8" },
    { name: "小七", fur: "#ece1d7", light: "#fff7ef", belly: "#fff9f2", outline: "#886e70", bib: "#648ac6", tint: "#eaf3ff" },
    { name: "小八", fur: "#aaa1b3", light: "#cec2d8", belly: "#f7eeee", outline: "#6b5c72", bib: "#8771ba", tint: "#f2edfb" },
    { name: "小九", patch: true, fur: "#e7aa72", light: "#fed18b", belly: "#fff0d7", outline: "#76513d", bib: "#599277", tint: "#eaf5e8" },
  ];
  const ops = [
    { key: "+", label: "加法" },
    { key: "−", label: "减法" },
    { key: "×", label: "乘法" },
    { key: "÷", label: "除法" },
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
    let left, right, answer, hint, alternatives;
    switch (op.key) {
      case "+": {
        left = difficult ? pick(113, 624) : pick(13, 58);
        right = difficult ? pick(72, Math.min(348, 999 - left)) : pick(11, Math.min(43, 99 - left));
        answer = left + right;
        const tens = right - right % 10;
        hint = right % 10 ? `把 ${right} 分成 ${tens} 和 ${right % 10}，分两次加。`
          : `先把 ${right} 看成 ${right / 10} 个十，再加到 ${left} 上。`;
        alternatives = [answer - 1, answer + 1, answer - 10, answer + 10, answer + 2, answer - 2];
        break;
      }
      case "−": {
        left = difficult ? pick(160, 998) : pick(32, 98);
        right = difficult ? pick(61, left - 10) : pick(11, left - 5);
        answer = left - right;
        hint = `想想哪个数加上 ${right}，会变成 ${left}？`;
        alternatives = [answer - 1, answer + 1, answer - 10, answer + 10, answer + 2, answer - 2];
        break;
      }
      case "×": {
        left = difficult ? pick(4, 9) : pick(2, 5);
        right = pick(2, 9);
        answer = left * right;
        hint = `想成 ${right} 组，每一组都有 ${left} 个。试着数一数，或用乘法口诀。`;
        alternatives = [answer - left, answer + left, answer - right, answer + right, left + right, answer - 1, answer + 2];
        break;
      }
      default: {
        right = difficult ? pick(4, 9) : pick(2, 5);
        answer = pick(2, 9);
        left = answer * right;
        hint = `${right} 乘几等于 ${left}？用乘法口诀倒着想。`;
        alternatives = [answer - 1, answer + 1, answer - 2, answer + 2, right, answer + 3];
        break;
      }
    }
    const available = [...new Set(alternatives)].filter(value => value >= 0 && value <= 999 && value !== answer);
    const choices = shuffle([answer, ...shuffle(available, random).slice(0, 3)], random);
    return { text: `${left} ${op.key} ${right}`, label: op.label, answer, hint, choices };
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

  function finishOrder(distances, steps, finishDistance) {
    return distances.map((distance, index) => ({
      index, crossing: steps[index] > 0 ? (finishDistance - distance) / steps[index] : Infinity,
    })).filter(item => item.crossing > 0 && item.crossing <= 1)
      .sort((a, b) => a.crossing - b.crossing || steps[b.index] - steps[a.index] || a.index - b.index)
      .map(item => item.index);
  }

  return { stationSize, stationCount, timeLimit, roster, questions, boostFor, opponentPressure, speeds, createRivals, rivalSprints, finishOrder };
})();