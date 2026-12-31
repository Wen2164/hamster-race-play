import { words as starterWords, units as starterUnits } from "./lessons.js?v=8a7876128f29";
import { expandedWords } from "./expanded-words.js?v=8a7876128f29";

export const stages = [
  { id: "primary", name: "小学", description: "常见词和简单句" },
  { id: "middle", name: "初中", description: "校园和生活表达" },
  { id: "high", name: "高中", description: "阅读和议题表达" },
];

export const units = [
  ...starterUnits,
  { id: "school", name: "校园学习", subtitle: "课程、作业和校园生活", icon: "book", color: "green" },
  { id: "outdoors", name: "日常与出行", subtitle: "饮食、天气和出行", icon: "sun", color: "yellow" },
  { id: "ideas", name: "分析与表达", subtitle: "读写和论证中的常用词", icon: "layers", color: "lilac" },
  { id: "society", name: "环境与社会", subtitle: "环境、技术和社会议题", icon: "leaf", color: "green" },
  { id: "primary-more", name: "小学常用词", subtitle: "家庭、校园、动作和日常表达", icon: "book", color: "yellow" },
  { id: "middle-more", name: "初中拓展词", subtitle: "参考中考常用词汇", icon: "layers", color: "green" },
  { id: "high-more", name: "高中拓展词", subtitle: "参考高中必修与选择性必修词汇", icon: "book", color: "lilac" },
];

// A row contains the word, meaning, IPA, focus index, read-aloud chunks,
// a spelling-to-sound cue, and two English / Chinese example pairs.
// Chunk syntax is grapheme or word part | IPA | SAPI phoneme(s).
const banks = [
  {
    stage: "primary", unit: "short", rows: [
      ["cat", "猫", "kæt", 1, "c|k|k a|æ|ae t|t|t", "cat 中的短 a 发 /æ/，c 在 a 前发 /k/。", "The cat is on the mat.", "猫在垫子上。", "I have a black cat.", "我有一只黑猫。"],
      ["mat", "垫子", "mæt", 1, "m|m|m a|æ|ae t|t|t", "mat 和 cat 的末尾都是 /æt/，只换第一个音。", "Sit on the mat.", "坐在垫子上。", "The mat is soft.", "垫子很软。"],
      ["hat", "帽子", "hæt", 0, "h|h|h a|æ|ae t|t|t", "h 发 /h/，轻轻送气，再连上 /æt/。", "Put on your hat.", "戴上你的帽子。", "My hat is red.", "我的帽子是红色的。"],
      ["hot", "热的", "hɑt", 1, "h|h|h o|ɑ|aa t|t|t", "美式发音中，hot 的短 o 发 /ɑ/。", "The soup is hot.", "汤很烫。", "It is hot today.", "今天很热。"],
      ["red", "红色的", "rɛd", 1, "r|r|r e|ɛ|eh d|d|d", "red 里的短 e 发 /ɛ/，和 pet 的中间音相同。", "I see a red apple.", "我看到一个红苹果。", "The ball is red.", "球是红色的。"],
    ],
  },
  {
    stage: "primary", unit: "long", rows: [
      ["book", "书", "bʊk", 1, "b|b|b oo|ʊ|uh k|k|k", "book 中的 oo 发短音 /ʊ/。对照 moon 中的 /u/。", "Open your book.", "打开你的书。", "This book is fun.", "这本书很有趣。"],
      ["bike", "自行车", "baɪk", 1, "b|b|b i_e|aɪ|ay k|k|k", "i_e 表示中间隔着辅音 k。末尾 e 不单独发音，i 发 /aɪ/。", "I ride my bike.", "我骑自行车。", "My bike is blue.", "我的自行车是蓝色的。"],
      ["cake", "蛋糕", "keɪk", 1, "c|k|k a_e|eɪ|ey k|k|k", "a_e 中的末尾 e 不单独发音，前面的 a 发 /eɪ/。", "I like this cake.", "我喜欢这个蛋糕。", "We make a cake.", "我们做一个蛋糕。"],
    ],
  },
  {
    stage: "middle", unit: "school", rows: [
      ["school", "学校", "skul", 1, "sch|sk|s,k oo|u|uw l|l|l", "school 开头读 /sk/，oo 和 moon 里的 oo 一样发 /u/。", "I walk to school every day.", "我每天步行去学校。", "Our school has a big playground.", "我们学校有个大操场。"],
      ["classmate", "同班同学", "ˈklæsˌmeɪt", 1, "class|klæs|k,l,ae,s mate|meɪt|m,ey,t", "把 class 和 mate 连起来。mate 里的 a_e 发 /eɪ/。", "My classmate helped me with math.", "我的同班同学帮我学数学。", "I sat next to a new classmate.", "我坐在一位新同学旁边。"],
      ["homework", "家庭作业", "ˈhoʊmˌwɝk", 0, "home|hoʊm|h,ow,m work|wɝk|w,er,k", "把 home 和 work 连起来。home 里的 o_e 发 /oʊ/。", "I finished my homework before dinner.", "我在晚饭前完成了作业。", "We have some homework today.", "我们今天有些作业。"],
      ["teacher", "教师", "ˈtitʃɚ", 0, "teach|titʃ|t,iy,ch er|ɚ|er", "teach 里的 ea 发 /i/，ch 发 /tʃ/。后缀 -er 读得轻。", "Our English teacher tells great stories.", "我们的英语老师很会讲故事。", "I asked my teacher a question.", "我问了老师一个问题。"],
      ["library", "图书馆", "ˈlaɪˌbrɛri", 0, "li|laɪ|l,ay bra|brɛ|b,r,eh ry|ri|r,iy", "分三拍时重读开头 /laɪ/。美式发音中间部分可以听见 /brɛ/。", "We study in the library after school.", "我们放学后在图书馆学习。", "She borrowed a book from the library.", "她从图书馆借了一本书。"],
      ["subject", "科目", "ˈsʌbdʒɛkt", 0, "sub|sʌb|s,ah,b ject|dʒɛkt|jh,eh,k,t", "表示科目时重读 sub，ject 开头的 j 发 /dʒ/。", "History is my favorite subject.", "历史是我最喜欢的科目。", "Which subject do you like best?", "你最喜欢哪门课？"],
      ["science", "科学", "ˈsaɪəns", 0, "sci|saɪ|s,ay ence|əns|ax,n,s", "这里的 sci 读 /saɪ/，后半段轻读 /əns/。", "We did an experiment in science class.", "我们在科学课上做了一个实验。", "Science helps us understand the world.", "科学帮助我们理解世界。"],
      ["practice", "练习", "ˈpræktɪs", 1, "prac|præk|p,r,ae,k tice|tɪs|t,ih,s", "practice 里的两个 c 发音不同。第一个读 /k/，第二个在 e 前读 /s/。", "I practice English every evening.", "我每天晚上练习英语。", "We need more practice before the game.", "比赛前我们需要多练习。"],
      ["lunch", "午餐", "lʌntʃ", 2, "l|l|l un|ʌn|ah,n ch|tʃ|ch", "lunch 最后的 ch 发 /tʃ/，前面还有 /n/。", "We eat lunch at twelve.", "我们十二点吃午饭。", "I brought my lunch to school.", "我把午餐带到了学校。"],
      ["breakfast", "早餐", "ˈbrɛkfəst", 0, "break|brɛk|b,r,eh,k fast|fəst|f,ax,s,t", "breakfast 中 break 的 ea 发 /ɛ/，fast 的元音轻读为 /ə/。", "I have fruit for breakfast.", "我早餐吃水果。", "We had breakfast before we left.", "我们离开前吃了早餐。"],
    ],
  },
  {
    stage: "middle", unit: "outdoors", rows: [
      ["travel", "旅行", "ˈtrævəl", 0, "trav|træv|t,r,ae,v el|əl|ax,l", "首音节重读，a 发 /æ/，结尾 -el 轻读。", "We travel by train in summer.", "夏天我们坐火车旅行。", "I want to travel with my family.", "我想和家人一起旅行。"],
      ["train", "火车", "treɪn", 1, "tr|tr|t,r ai|eɪ|ey n|n|n", "ai 在 train 里发长 a /eɪ/，和 rain 一样。", "The train leaves at nine.", "火车九点出发。", "We waited for the next train.", "我们等下一班火车。"],
      ["museum", "博物馆", "mjuˈziəm", 1, "mu|mju|m,y,uw se|zi|z,iy um|əm|ax,m", "museum 重读中间，s 发浊音 /z/。", "We visited the museum on Friday.", "我们周五参观了博物馆。", "The museum opens at ten.", "博物馆十点开门。"],
      ["market", "市场", "ˈmɑrkɪt", 0, "mar|mɑr|m,aa,r ket|kɪt|k,ih,t", "market 里的 ar 连读为 /ɑr/，第一个音节重读。", "They bought apples at the market.", "他们在市场买了苹果。", "The market is busy on Sundays.", "市场星期日很热闹。"],
      ["weather", "天气", "ˈwɛðɚ", 1, "wea|wɛ|w,eh th|ð|dh er|ɚ|er", "weather 里的 ea 读 /ɛ/，th 在这里发浊音 /ð/。", "The weather is warm today.", "今天天气暖和。", "Check the weather before you leave.", "出门前看看天气。"],
      ["holiday", "假期", "ˈhɑləˌdeɪ", 2, "hol|hɑl|h,aa,l i|ə|ax day|deɪ|d,ey", "holiday 中间的 i 轻读 /ə/，day 的 ay 发 /eɪ/。", "We spent the holiday at home.", "我们在家过假期。", "What will you do during the holiday?", "假期里你会做什么？"],
      ["visit", "参观；拜访", "ˈvɪzɪt", 0, "vis|vɪz|v,ih,z it|ɪt|ih,t", "visit 的两个 i 都可以读短音 /ɪ/，中间的 s 发 /z/。", "I will visit my grandparents tomorrow.", "我明天会去看望祖父母。", "They visit the park every week.", "他们每周都去公园。"],
      ["ticket", "票", "ˈtɪkɪt", 1, "ti|tɪ|t,ih ck|k|k et|ɪt|ih,t", "ticket 中的 ck 合起来发一个 /k/。", "I bought a ticket for the bus.", "我买了一张公交车票。", "Keep your ticket in your bag.", "把票放在你的包里。"],
      ["picnic", "野餐", "ˈpɪknɪk", 1, "pic|pɪk|p,ih,k nic|nɪk|n,ih,k", "picnic 的两个 i 都发 /ɪ/，两个 c 都发 /k/。", "We had a picnic by the lake.", "我们在湖边野餐。", "Bring some fruit for the picnic.", "带些水果去野餐。"],
      ["picture", "图片", "ˈpɪktʃɚ", 1, "pic|pɪk|p,ih,k ture|tʃɚ|ch,er", "picture 后面的 -ture 发 /tʃɚ/。", "Look at the picture on the wall.", "看看墙上的那张图片。", "I took a picture of the garden.", "我给花园拍了一张照片。"],
    ],
  },
  {
    stage: "high", unit: "ideas", rows: [
      ["analyze", "分析", "ˈænəˌlaɪz", 2, "an|æn|ae,n a|ə|ax lyze|laɪz|l,ay,z", "首音节重读，中间元音弱化，-lyze 中 y 发 /aɪ/。", "We need to analyze the results carefully.", "我们需要仔细分析结果。", "The students analyze data from the survey.", "学生分析调查数据。"],
      ["evidence", "证据", "ˈɛvɪdəns", 2, "ev|ɛv|eh,v i|ɪ|ih dence|dəns|d,ax,n,s", "首音节重读。末尾 -dence 的元音弱读，c 发 /s/。", "The evidence supports her argument.", "证据支持她的论点。", "They collected evidence from several sources.", "他们从多个来源收集了证据。"],
      ["research", "研究", "ˈriˌsɝtʃ", 1, "re|ri|r,iy search|sɝtʃ|s,er,ch", "这里用常见的名词读法。search 中的 ear 读 /ɝ/，ch 发 /tʃ/。", "The research focused on ocean pollution.", "这项研究聚焦海洋污染。", "Her research explains how habits form.", "她的研究解释了习惯如何形成。"],
      ["conclude", "得出结论；结束", "kənˈklud", 1, "con|kən|k,ax,n clude|klud|k,l,uw,d", "con- 轻读 /kən/，重音在 -clude，u_e 在这里发 /u/。", "We can conclude that exercise improves sleep.", "我们可以得出结论，运动改善睡眠。", "They conclude the meeting with a vote.", "他们以一次投票结束会议。"],
      ["efficient", "高效的", "ɪˈfɪʃənt", 2, "e|ɪ|ih ffi|fɪ|f,ih cient|ʃənt|sh,ax,n,t", "重读中间 /fɪ/。末尾 -cient 读 /ʃənt/。", "This method is more efficient.", "这个方法效率更高。", "An efficient system can save energy.", "高效的系统能节省能源。"],
      ["significant", "显著的；重要的", "sɪɡˈnɪfɪkənt", 3, "sig|sɪɡ|s,ih,g ni|nɪ|n,ih fi|fɪ|f,ih cant|kənt|k,ax,n,t", "重音落在 /nɪ/，末尾 -cant 的 a 弱读为 /ə/。", "The change had a significant impact.", "这个变化产生了显著影响。", "There was a significant drop in sales.", "销量明显下滑。"],
      ["strategy", "策略", "ˈstrætədʒi", 0, "strat|stræt|s,t,r,ae,t e|ə|ax gy|dʒi|jh,iy", "开头 str 是连续三个辅音，末尾 gy 的 g 发 /dʒ/。", "We need a better strategy for revision.", "我们需要更好的复习策略。", "Their strategy helped them reduce waste.", "他们的策略帮助他们减少了浪费。"],
      ["maintain", "维持；维护", "meɪnˈteɪn", 1, "main|meɪn|m,ey,n tain|teɪn|t,ey,n", "两处 ai 都读 /eɪ/，第二部分重读。", "It takes effort to maintain a healthy routine.", "保持健康作息需要付出努力。", "They maintain the machines every month.", "他们每月维护设备。"],
      ["evaluate", "评估", "ɪˈvæljueɪt", 3, "e|ɪ|ih val|væl|v,ae,l u|ju|y,uw ate|eɪt|ey,t", "重读 val，动词后缀 -ate 在这里读 /eɪt/。", "We should evaluate the plan before we act.", "行动前我们应该评估计划。", "The teacher will evaluate our progress.", "老师会评估我们的进步。"],
      ["contribute", "贡献；促成", "kənˈtrɪbjut", 2, "con|kən|k,ax,n tri|trɪ|t,r,ih bute|bjut|b,y,uw,t", "con- 轻读，tri 重读，-bute 中的 u_e 读 /ju/。", "Everyone can contribute to the discussion.", "每个人都可以参与讨论。", "Small changes can contribute to better health.", "小改变有助于改善健康。"],
    ],
  },
  {
    stage: "high", unit: "society", rows: [
      ["sustainable", "可持续的", "səˈsteɪnəbəl", 1, "sus|səs|s,ax,s tain|teɪn|t,ey,n a|ə|ax ble|bəl|b,ax,l", "重读 -tain，其中 ai 读 /eɪ/，-able 两拍轻读。", "The city needs more sustainable transport.", "这座城市需要更可持续的交通方式。", "We can make more sustainable choices.", "我们可以做出更可持续的选择。"],
      ["environment", "环境", "ɪnˈvaɪrənmənt", 1, "en|ɪn|ih,n vi|vaɪ|v,ay ron|rən|r,ax,n ment|mənt|m,ax,n,t", "vi 重读，其中 i 发 /aɪ/，后两部分弱读。", "Clean water is essential for the environment.", "清洁的水对环境至关重要。", "The project will protect the local environment.", "这个项目将保护当地环境。"],
      ["resource", "资源", "ˈriˌsɔrs", 1, "re|ri|r,iy source|sɔrs|s,ao,r,s", "在 source 里，our 连读 /ɔr/，ce 发 /s/。", "Water is a valuable resource.", "水是宝贵的资源。", "The website is a useful resource for students.", "这个网站是学生的有用资源。"],
      ["technology", "技术", "tɛkˈnɑlədʒi", 0, "tech|tɛk|t,eh,k nol|nɑl|n,aa,l o|ə|ax gy|dʒi|jh,iy", "tech 中 ch 发 /k/，重读 -nol，末尾 gy 读 /dʒi/。", "Technology has changed the way we learn.", "技术改变了我们学习的方式。", "The new technology uses less energy.", "这项新技术耗能更少。"],
      ["innovation", "创新", "ˌɪnəˈveɪʃən", 3, "in|ɪn|ih,n no|ə|ax va|veɪ|v,ey tion|ʃən|sh,ax,n", "重音在 /veɪ/，结尾 -tion 读 /ʃən/。", "Innovation can solve practical problems.", "创新能解决实际问题。", "The team won an award for innovation.", "团队获得了创新奖。"],
      ["perspective", "视角；观点", "pɚˈspɛktɪv", 1, "per|pɚ|p,er spec|spɛk|s,p,eh,k tive|tɪv|t,ih,v", "重读 spec。末尾 -tive 读 /tɪv/，其中 i 是短音。", "Try to see the issue from her perspective.", "试着从她的视角看这个问题。", "The book offers a different perspective.", "这本书提供了一个不同的视角。"],
      ["consequence", "后果", "ˈkɑnsəkwɛns", 2, "con|kɑn|k,aa,n se|sə|s,ax quence|kwɛns|k,w,eh,n,s", "首音节重读，-quence 的 qu 发 /kw/。", "Every decision has a consequence.", "每个决定都有后果。", "The delay was a consequence of bad weather.", "延误是恶劣天气造成的。"],
      ["responsible", "负责任的", "rɪˈspɑnsəbəl", 1, "re|rɪ|r,ih spon|spɑn|s,p,aa,n si|sə|s,ax ble|bəl|b,ax,l", "重读 -spon，字母 i 在弱读部分 si 中发 /ə/。", "We are responsible for our own choices.", "我们对自己的选择负责。", "A responsible person keeps a promise.", "负责任的人会遵守承诺。"],
      ["participate", "参与", "pɑrˈtɪsəpeɪt", 3, "par|pɑr|p,aa,r ti|tɪ|t,ih ci|sə|s,ax pate|peɪt|p,ey,t", "重读 ti，ci 中的 c 发 /s/，pate 中 a_e 读 /eɪ/。", "Many students participate in the program.", "许多学生参与了这个项目。", "You can participate in the debate tomorrow.", "你明天可以参加辩论。"],
      ["communicate", "沟通；传达", "kəˈmjunəkeɪt", 1, "com|kə|k,ax mu|mju|m,y,uw ni|nə|n,ax cate|keɪt|k,ey,t", "重读 mu，其中 u 读 /ju/。结尾 -cate 读 /keɪt/。", "Good leaders communicate their ideas clearly.", "好的领导者清楚地传达自己的想法。", "We communicate with our neighbors online.", "我们在线上和邻居沟通。"],
    ],
  },
];

function toCard(row, stage, unit) {
  const [id, zh, ipa, focus, chunks, rule, first, firstZh, second, secondZh] = row;
  return {
    id, zh, ipa, focus, rule, stage, unit, parts: stage !== "primary",
    icon: units.find(item => item.id === unit).icon,
    chunks: chunks.split(" ").map(chunk => {
      const [letters, sound, phones] = chunk.split("|");
      return [letters, sound, phones.replaceAll(",", "-")];
    }),
    examples: [[first, firstZh], [second, secondZh]],
  };
}

export const words = [
  ...starterWords.map(word => ({ ...word, stage: "primary" })),
  ...banks.flatMap(bank => bank.rows.map(row => toCard(row, bank.stage, bank.unit))),
  ...expandedWords,
];
