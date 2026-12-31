"use strict";

// 人教版三年级上册识字表（课本第 109–111 页）。每行对应一课或一个语文园地。
// 每组依次是汉字、课本标注读音、读音提示词。保留蓝色多音字的当课读音。
const UNITS = [
  ["第一单元", `
    绒 róng 绒球 | 昂 áng 昂首 | 扬 yáng 飘扬 | 凤 fèng 凤凰 | 墙 qiáng 围墙 | 晃 huàng 摇晃
    轰 hōng 轰响 | 湿 shī 湿润 | 荒 huāng 荒野 | 笛 dí 风笛 | 罚 fá 罚站 | 假 jià 放假 | 臂 bì 手臂
    诵 sòng 背诵 | 例 lì 例子 | 糊 hú 糊涂 | 戒 jiè 戒尺 | 厉 lì 严厉 | 详 xiáng 详细 | 挨 ái 挨打
  `],
  ["第二单元", `
    庭 tíng 庭院 | 未 wèi 未知 | 磨 mó 磨镜 | 斜 xié 倾斜 | 萧 xiāo 萧萧 | 挑 tiǎo 挑战 | 促 cù 催促
    粘 zhān 粘贴 | 印 yìn 印记 | 列 liè 排列 | 凌 líng 凌乱 | 增 zēng 增加 | 棕 zōng 棕色
    钥 yào 钥匙 | 匙 shi 钥匙 | 缤 bīn 缤纷 | 枚 méi 一枚 | 邮 yóu 邮票 | 爽 shuǎng 凉爽 | 橘 jú 橘子 | 频 pín 频繁 | 梨 lí 梨子 | 勾 gōu 勾画 | 喇 lǎ 喇叭 | 叭 bā 喇叭
    抖 dǒu 抖动 | 振 zhèn 振动 | 韵 yùn 音韵 | 掠 lüè 掠过 | 吟 yín 吟唱 | 辽 liáo 辽阔 | 阔 kuò 宽阔
  `],
  ["第三单元", `
    眯 mī 眯眼 | 哦 ò 哦，我明白了 | 喵 miāo 喵喵叫 | 孵 fū 孵蛋 | 叽 jī 叽叽喳喳 | 缝 fèng 门缝 | 偶 ǒu 偶尔 | 尔 ěr 偶尔
    陶 táo 陶瓷 | 适 shì 适合 | 谈 tán 交谈 | 婚 hūn 结婚 | 庆 qìng 庆祝 | 典 diǎn 典礼 | 途 tú 途中 | 括 kuò 包括 | 史 shǐ 历史 | 倍 bèi 加倍 | 几 jī 几乎 | 持 chí 坚持 | 官 guān 官员
    陌 mò 陌生 | 吗 má 干吗 | 讨 tǎo 讨论 | 厌 yàn 讨厌 | 访 fǎng 访问 | 记 jì 记住 | 忍 rěn 忍耐 | 委 wěi 委屈 | 屈 qū 委屈 | 中 zhòng 中弹 | 弹 dàn 子弹 | 疯 fēng 疯狂 | 局 jú 结局 | 汪 wāng 汪汪叫 | 搞 gǎo 搞清楚
    恒 héng 恒心 | 圣 shèng 神圣 | 萌 méng 萌发 | 妥 tuǒ 妥当 | 轴 zhóu 车轴 | 阁 gé 阁楼 | 培 péi 培植 | 厘 lí 厘米
  `],
  ["第四单元", `
    普 pǔ 普通 | 少 shào 少年 | 矩 jǔ 规矩 | 丫 yā 树丫 | 宫 gōng 宫殿 | 掘 jué 挖掘 | 希 xī 希望 | 冲 chòng 冲着我笑 | 联 lián 联合 | 系 xì 联系 | 葵 kuí 向日葵 | 瘦 shòu 瘦小 | 罢 bà 罢工
    答 dā 答应 | 应 yìng 回应 | 及 jí 及时 | 卷 juǎn 卷起 | 骨 gū 骨碌 | 碌 lù 忙碌 | 齿 chǐ 牙齿 | 嚼 jiáo 嚼碎 | 吞 tūn 吞下 | 胃 wèi 胃口 | 咽 yàn 吞咽
    宣 xuān 宣布 | 处 chǔ 处理 | 恐 kǒng 恐怕 | 诱 yòu 诱人 | 毅 yì 毅力 | 强 qiáng 强大 | 纪 jì 纪律 | 性 xìng 性格 | 渣 zhā 碎渣 | 犯 fàn 犯错 | 禁 jìn 禁止 | 旧 jiù 陈旧 | 聚 jù 聚集
    申 shēn 申请 | 介 jiè 介绍 | 绍 shào 介绍 | 宗 zōng 祖宗 | 旨 zhǐ 主旨 | 占 zhàn 占领 | 乏 fá 乏力
  `],
  ["第五单元", `
    舱 cāng 船舱 | 啦 lā 哗啦 | 鹦 yīng 鹦鹉 | 鹉 wǔ 鹦鹉 | 衔 xián 衔鱼
    蒲 pú 蒲公英 | 英 yīng 蒲公英 | 耍 shuǎ 玩耍 | 茸 róng 毛茸茸 | 欠 qiàn 打哈欠 | 拢 lǒng 合拢
  `],
  ["第六单元", `
    饶 ráo 富饶 | 优 yōu 优美 | 崖 yá 悬崖 | 参 shēn 海参 | 懒 lǎn 懒洋洋 | 划 huá 划船 | 威 wēi 威武 | 武 wǔ 威武 | 插 chā 插花 | 栖 qī 栖息 | 厚 hòu 厚实 | 粪 fèn 粪便 | 辈 bèi 长辈
    滨 bīn 海滨 | 胳 gē 胳膊 | 臂 bei 胳臂 | 滩 tān 沙滩 | 睬 cǎi 理睬 | 载 zài 满载 | 逢 féng 相逢
    兴 xīng 小兴安岭 | 融 róng 融化 | 侧 cè 侧面 | 欣 xīn 欣赏 | 封 fēng 封住 | 浸 jìn 浸泡 | 乳 rǔ 乳白 | 梢 shāo 树梢 | 宿 sù 住宿 | 舍 shè 宿舍 | 药 yào 药材 | 眠 mián 睡眠
    贸 mào 贸易 | 愧 kuì 惭愧 | 仅 jǐn 不仅 | 议 yì 议论 | 政 zhèng 政府 | 府 fǔ 政府 | 赠 zèng 赠送 | 幻 huàn 梦幻 | 焰 yàn 火焰 | 澳 ào 澳门 | 扮 bàn 打扮 | 角 jué 角色
  `],
  ["第七单元", `
    返 fǎn 往返 | 苔 tái 青苔 | 亦 yì 亦是 | 抹 mǒ 涂抹 | 宜 yí 适宜
    妙 miào 美妙 | 奏 zòu 演奏 | 呢 ní 呢喃 | 喃 nán 呢喃 | 激 jī 激动 | 伟 wěi 伟大 | 充 chōng 充满 | 击 jī 击打 | 器 qì 乐器 | 汇 huì 汇合 | 哩 lī 唧哩哩
    麻 má 麻雀 | 旋 xuán 盘旋 | 序 xù 顺序 | 贞 zhēn 忠贞 | 姿 zī 姿态 | 笋 sǔn 竹笋 | 超 chāo 超过 | 凡 fán 平凡 | 俗 sú 俗语 | 奥 ào 奥妙 | 秘 mì 奥秘
    螺 luó 田螺 | 螃 páng 螃蟹 | 蟹 xiè 螃蟹 | 鲤 lǐ 鲤鱼 | 鲫 jì 鲫鱼 | 鲨 shā 鲨鱼
  `],
  ["第八单元", `
    司 sī 司马光 | 皆 jiē 皆是 | 弃 qì 放弃
    裕 yù 富裕 | 差 chà 差一点 | 均 jūn 平均 | 资 zī 资料 | 欧 ōu 欧洲 | 洲 zhōu 欧洲 | 授 shòu 教授 | 项 xiàng 项目 | 验 yàn 实验 | 构 gòu 构造 | 耐 nài 耐心 | 励 lì 鼓励
    棒 bàng 木棒 | 大 dài 大夫 | 血 xuè 血丝 | 硝 xiāo 硝烟 | 危 wēi 危险 | 险 xiǎn 危险 | 势 shì 形势 | 瓦 wǎ 瓦片 | 帘 lián 门帘 | 担 dān 担心 | 迅 xùn 迅速 | 速 sù 迅速 | 夺 duó 争夺 | 秒 miǎo 秒针
    瓷 cí 瓷碗 | 赵 zhào 赵一曼 | 抗 kàng 抵抗 | 束 shù 结束 | 缸 gāng 水缸 | 还 huán 归还 | 顿 dùn 一顿饭 | 灶 zào 炉灶 | 沾 zhān 沾水 | 禁 jīn 不禁 | 锅 guō 铁锅 | 侦 zhēn 侦察
    睁 zhēng 睁眼 | 眨 zhǎ 眨眼 | 瞪 dèng 目瞪口呆 | 瞅 chǒu 瞅一眼 | 怒 nù 怒目圆睁 | 眶 kuàng 眼眶 | 呆 dāi 发呆 | 睹 dǔ 耳闻目睹
  `]
].map(([name, lessons]) => ({
  name,
  questions: lessons.trim().split(/\s*\|\s*|\s*\n\s*/u).map((entry) => {
    const [hanzi, answer, word] = entry.split(" ");
    return { hanzi, answer, word };
  })
}));
