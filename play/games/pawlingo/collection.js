export const shopItems = [
  { id: "beret", kind: "wear", slot: "head", name: "雏菊贝雷帽", price: 15, tone: "peach" },
  { id: "crown", kind: "wear", slot: "head", name: "软绒小皇冠", price: 30, tone: "yellow" },
  { id: "bow", kind: "wear", slot: "neck", name: "晴空蝴蝶结", price: 20, tone: "blue" },
  { id: "lamp", kind: "decor", name: "蘑菇阅读灯", price: 20, tone: "yellow" },
  { id: "cushion", kind: "decor", name: "花瓣软坐垫", price: 25, tone: "peach" },
  { id: "daisy", kind: "decor", name: "窗边小雏菊", price: 18, tone: "green" },
];

export const checkInReward = 20;
export const practicePoints = 5;
export const planSizes = [3, 5, 8];

export function dateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
}

export function dateBefore(offset, from = new Date()) {
  const result = new Date(from);
  result.setDate(result.getDate() - offset);
  return result;
}

export function dayNumber(key) {
  if (!key) return 0;
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function checkInStreak(checkIns) {
  const entries = new Set(checkIns);
  const now = new Date();
  let offset = entries.has(dateKey(now)) ? 0 : 1;
  const start = offset;
  while (entries.has(dateKey(dateBefore(offset, now)))) offset++;
  return offset - start;
}

export function orderPlan(words, stage, completed) {
  const lastFullPractice = word => {
    const phonics = dayNumber(completed[word.id + ":phonics"]);
    const sentence = dayNumber(completed[word.id + ":sentence"]);
    return phonics && sentence ? Math.max(phonics, sentence) : 0;
  };
  return words.filter(word => word.stage === stage)
    .sort((a, b) => lastFullPractice(a) - lastFullPractice(b))
    .map(word => word.id);
}
