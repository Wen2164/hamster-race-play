export const pets = [
  { id: "shiba", name: "团子", kind: "柴犬", english: "Shiba Inu", color: "peach", message: "今天想和你一起读英语！" },
  { id: "hamster", name: "栗栗", kind: "仓鼠", english: "Hamster", color: "yellow", message: "我把小零食分给你！" },
  { id: "kangaroo", name: "蹦蹦", kind: "袋鼠", english: "Kangaroo", color: "green", message: "准备好跳到下一课了吗？" },
  { id: "koala", name: "灰灰", kind: "考拉", english: "Koala", color: "lilac", message: "慢慢读，我听着呢。" },
  { id: "capybara", name: "柚子", kind: "卡皮巴拉", english: "Capybara", color: "blue", message: "和你一起发呆也不错。" },
];

export const units = [
  { id: "short", name: "短元音", subtitle: "把三个音连起来", icon: "sun", color: "yellow" },
  { id: "pairs", name: "辅音组合", subtitle: "两个字母，一个音", icon: "layers", color: "green" },
  { id: "long", name: "长元音与元音组合", subtitle: "留意字母搭档", icon: "sparkles", color: "lilac" },
];

// Each chunk contains its grapheme, IPA sound, and the recorded SAPI phoneme ID.
export const words = [
  { id:"sun", unit:"short", zh:"太阳", ipa:"sʌn", icon:"sun", chunks:[["s","s","s"],["u","ʌ","ah"],["n","n","n"]], focus:1, rule:"在 sun 里，短元音 u 发 /ʌ/。把三个音连起来：/s/ → /ʌ/ → /n/。",
    examples:[["The sun is up.","太阳升起来了。"],["I can see the sun.","我能看见太阳。"]] },
  { id:"nap", unit:"short", zh:"小睡", ipa:"næp", icon:"moon", chunks:[["n","n","n"],["a","æ","ae"],["p","p","p"]], focus:1, rule:"在 nap 里，短元音 a 发 /æ/，张开嘴把 /n/ 和 /p/ 连起来。",
    examples:[["I take a nap.","我打个盹。"],["My pup takes a nap.","我的小狗打了个盹。"]] },
  { id:"pet", unit:"short", zh:"宠物", ipa:"pɛt", icon:"paw", chunks:[["p","p","p"],["e","ɛ","eh"],["t","t","t"]], focus:1, rule:"在 pet 里，短元音 e 发 /ɛ/。读 /p/ 和 /t/ 时，轻轻收住。",
    examples:[["This is my pet.","这是我的宠物。"],["I love my pet.","我爱我的宠物。"]] },
  { id:"sit", unit:"short", zh:"坐", ipa:"sɪt", icon:"leaf", chunks:[["s","s","s"],["i","ɪ","ih"],["t","t","t"]], focus:1, rule:"在 sit 里，短元音 i 发 /ɪ/，轻快地和前后两个音拼在一起。",
    examples:[["Can you sit?","你能坐下吗？"],["I sit by the door.","我坐在门边。"]] },
  { id:"fish", unit:"pairs", zh:"鱼", ipa:"fɪʃ", icon:"fish", chunks:[["f","f","f"],["i","ɪ","ih"],["sh","ʃ","sh"]], focus:2, rule:"字母 sh 合起来发一个 /ʃ/ 音。下唇轻轻往前，气流从嘴里出来。",
    examples:[["I see a fish.","我看到一条鱼。"],["The fish can swim.","鱼会游泳。"]] },
  { id:"shop", unit:"pairs", zh:"商店", ipa:"ʃɑp", icon:"bag", chunks:[["sh","ʃ","sh"],["o","ɑ","aa"],["p","p","p"]], focus:0, rule:"这次 sh 在开头，依然发 /ʃ/。美式发音里 shop 的短 o 发 /ɑ/。",
    examples:[["We go to the shop.","我们去商店。"],["The shop is open.","商店开门了。"]] },
  { id:"chip", unit:"pairs", zh:"薯片", ipa:"tʃɪp", icon:"sun", chunks:[["ch","tʃ","ch"],["i","ɪ","ih"],["p","p","p"]], focus:0, rule:"ch 合起来发 /tʃ/，先挡住气流，再快速放开。",
    examples:[["I eat a chip.","我吃一片薯片。"],["This chip is crisp.","这片薯片很脆。"]] },
  { id:"duck", unit:"pairs", zh:"鸭子", ipa:"dʌk", icon:"drop", chunks:[["d","d","d"],["u","ʌ","ah"],["ck","k","k"]], focus:2, rule:"在 duck 的结尾，ck 合起来发 /k/。",
    examples:[["The duck is yellow.","这只鸭子是黄色的。"],["A duck can swim.","鸭子会游泳。"]] },
  { id:"feet", unit:"long", zh:"脚（复数）", ipa:"fit", icon:"paw", chunks:[["f","f","f"],["ee","i","iy"],["t","t","t"]], focus:1, rule:"在 feet 里，ee 合起来发 /i/，是长 e 的音。",
    examples:[["I have two feet.","我有两只脚。"],["My feet are warm.","我的脚很暖和。"]] },
  { id:"moon", unit:"long", zh:"月亮", ipa:"mun", icon:"moon", chunks:[["m","m","m"],["oo","u","uw"],["n","n","n"]], focus:1, rule:"在 moon 里，oo 发 /u/，发音时嘴唇拢成小圆形。",
    examples:[["I see the moon.","我看到月亮。"],["The moon is bright.","月亮很亮。"]] },
  { id:"rain", unit:"long", zh:"雨", ipa:"reɪn", icon:"drop", chunks:[["r","r","r"],["ai","eɪ","ey"],["n","n","n"]], focus:1, rule:"在 rain 里，ai 合起来发 /eɪ/，是长 a 的音。",
    examples:[["I hear the rain.","我听到雨声。"],["The rain has stopped.","雨停了。"]] },
  { id:"boat", unit:"long", zh:"小船", ipa:"boʊt", icon:"fish", chunks:[["b","b","b"],["oa","oʊ","ow"],["t","t","t"]], focus:1, rule:"在 boat 里，oa 合起来发 /oʊ/，是美式长 o 的音。",
    examples:[["This is my boat.","这是我的小船。"],["The boat is red.","小船是红色的。"]] },
];
