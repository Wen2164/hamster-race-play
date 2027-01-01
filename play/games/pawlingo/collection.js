export const shopItems = [
  { id: "beret", kind: "wear", slot: "head", name: "雏菊贝雷帽", price: 20, tone: "peach" },
  { id: "crown", kind: "wear", slot: "head", name: "软绒小皇冠", price: 70, tone: "yellow" },
  { id: "bow", kind: "wear", slot: "neck", name: "晴空蝴蝶结", price: 30, tone: "blue" },
  { id: "strawberry-hat", kind: "wear", slot: "head", name: "草莓针织帽", price: 25, tone: "peach", unlockAt: 1, sheet: "wear-new", frame: 0 },
  { id: "mint-hat", kind: "wear", slot: "head", name: "薄荷渔夫帽", price: 35, tone: "green", unlockAt: 1, sheet: "wear-new", frame: 1 },
  { id: "sailor-hat", kind: "wear", slot: "head", name: "小小水手帽", price: 45, tone: "blue", unlockAt: 2, sheet: "wear-new", frame: 2 },
  { id: "bunny-ears", kind: "wear", slot: "head", name: "软绒兔耳朵", price: 50, tone: "peach", unlockAt: 2, sheet: "wear-new", frame: 3 },
  { id: "nightcap", kind: "wear", slot: "head", name: "星月睡帽", price: 60, tone: "lilac", unlockAt: 3, sheet: "wear-new", frame: 4 },
  { id: "gingham-scarf", kind: "wear", slot: "neck", name: "红格小围巾", price: 35, tone: "peach", unlockAt: 3, sheet: "wear-new", frame: 5 },
  { id: "sunflower-bandana", kind: "wear", slot: "neck", name: "向日葵领巾", price: 55, tone: "yellow", unlockAt: 4, sheet: "wear-new", frame: 6 },
  { id: "green-bowtie", kind: "wear", slot: "neck", name: "森林小领结", price: 45, tone: "green", unlockAt: 4, sheet: "wear-new", frame: 7 },
  { id: "rainbow-collar", kind: "wear", slot: "neck", name: "彩虹铃铛圈", price: 75, tone: "lilac", unlockAt: 5, sheet: "wear-new", frame: 8 },
  { id: "winter-scarf", kind: "wear", slot: "neck", name: "雪花暖围巾", price: 70, tone: "blue", unlockAt: 5, sheet: "wear-new", frame: 9 },
  { id: "lamp", kind: "decor", slot: "left-floor", name: "蘑菇阅读灯", price: 40, tone: "yellow" },
  { id: "cushion", kind: "decor", slot: "right-floor", name: "花瓣软坐垫", price: 60, tone: "peach" },
  { id: "daisy", kind: "decor", slot: "window", name: "窗边小雏菊", price: 50, tone: "green" },
  { id: "cloud-rug", kind: "decor", slot: "center-floor", name: "云朵绒地毯", price: 30, tone: "yellow", unlockAt: 1, sheet: "decor-new", frame: 0 },
  { id: "bookshelf", kind: "decor", slot: "left-floor", name: "迷你绘本架", price: 45, tone: "peach", unlockAt: 1, sheet: "decor-new", frame: 1 },
  { id: "cactus", kind: "decor", slot: "window", name: "开花小仙人掌", price: 35, tone: "green", unlockAt: 2, sheet: "decor-new", frame: 2 },
  { id: "paper-lantern", kind: "decor", slot: "left-floor", name: "暖光纸灯笼", price: 50, tone: "peach", unlockAt: 2, sheet: "decor-new", frame: 3 },
  { id: "star-garland", kind: "decor", slot: "wall", name: "彩星墙挂", price: 55, tone: "lilac", unlockAt: 3, sheet: "decor-new", frame: 4 },
  { id: "toy-basket", kind: "decor", slot: "right-floor", name: "毛线玩具篮", price: 50, tone: "yellow", unlockAt: 3, sheet: "decor-new", frame: 5 },
  { id: "wall-clock", kind: "decor", slot: "wall", name: "木纹小挂钟", price: 65, tone: "yellow", unlockAt: 4, sheet: "decor-new", frame: 6 },
  { id: "monstera", kind: "decor", slot: "window", name: "龟背竹盆栽", price: 60, tone: "green", unlockAt: 4, sheet: "decor-new", frame: 7 },
  { id: "beanbag", kind: "decor", slot: "right-floor", name: "薄荷懒人沙发", price: 80, tone: "green", unlockAt: 5, sheet: "decor-new", frame: 8 },
  { id: "picnic-blanket", kind: "decor", slot: "center-floor", name: "蓝格野餐毯", price: 70, tone: "blue", unlockAt: 5, sheet: "decor-new", frame: 9 },
];

export const unlockedByCheckIns = (item, checkIns) => !item.unlockAt || new Set(checkIns).size >= item.unlockAt;

export const planSizes = [3, 5, 8];
export const planRewards = { 3: 20, 5: 30, 8: 40 };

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
