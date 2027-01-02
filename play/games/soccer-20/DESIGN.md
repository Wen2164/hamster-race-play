# 关卡设计依据与复核

这六关是原创的暂停局面，用来比较**当下三个选择**。它们不是对真实比赛片段的逐帧还原，也不把画布距离当作现实中的米数或成功率。真实比赛中，对手和队友一移动，合适的选择也会改变。

## 查阅的训练与比赛资料

- [英足总：接球建议](https://www.thefa.com/bootroom/resources/coaching/top-tips-for-receiving-the-ball)：接球前观察；同时考虑传球、身体朝向和接球后的下一步。
- [英足总 UEFA B 八人场传接球训练](https://www.thefa.com/-/media/files/pdf/st-georges-park/fa-learning/passingandreceivingpriorities-ssg.ashx?la=en)：包括队员分散、何时移动接应、第一脚停球、向前或横向传球的选择。训练材料明确提出第一脚可以在移动中，也可以站定。
- [英足总比赛分析：局部人数与空间](https://community.thefa.com/coaching/b/insights-analysis-blogs/posts/the-game-within-the-game-decoding-the-mini-battles-on-the-field)：用男子国家队和女足联赛片段分析队友如何在宽度、纵深和局部配合中创造空间。
- [欧足联：一对一比赛与训练分析](https://www.uefa.com/uefasupercup/news/02a8-2158d3d153ff-f7a2e11cdb5d-1000--uefa-super-cup-analysis-paris-saint-germain-aston-villa-and-/)：抬头看空间与对手站位，有空间再变速突破。
- [英足总：防守技术与角色](https://www.thefa.com/bootroom/resources/coaching/mastering-defensive-techniques-and-roles)、[5–11 岁防守补位训练](https://www.thefa.com/bootroom/resources/coaching/out-of-possession-defensive-cover-and-balance)：先压迫球的队员与身后保护队员有不同任务。
- [英足总：5–8 岁技术与战术发展](https://www.thefa.com/bootroom/resources/coaching/how-to-support-technical-tactical-development)：优先让孩子多触球、带球、尝试小人数局面，并允许探索与犯错。因此游戏每关只讨论一个可观察的问题。

## 场景审查规则

接应关同时查看传球线是否绕开防守者、接应点是否与队友重叠、接球时的附近压力，以及接球后的一步。第一关的正确选择是**保持原位**；孩子指出的前移 B 会离防守者更近。第四关上方 B 的背后已有队友，前方还有橙队员，因此改为错误选项。

突破关检查整条路线、终点附近防守者和突破后的空间。防守关检查是否仍在球和自家球门之间；八人场另检查与第一名防守队员是否形成身后补位。

`node audit.cjs` 会检查人数和以上几何关系。阈值只用来防止关卡坐标改动后出现明显矛盾，不能代替教练对动态局面的判断。`node verify.cjs` 在本机 Microsoft Edge 中走完六关、错误视角切换与拖动操作。

| 关卡 | 这次局面的合理选择 | 要观察的线索 |
| --- | --- | --- |
| 5人场接应 | A：原地接应 | 已有斜传线和下一步；前移 B 离防守者更近 |
| 5人场突破 | C：下方变向 | 第一名防守者守中路，第二名守上方 |
| 5人场防守 | A：守住中路 | 站在球与自家球门之间，减慢进攻 |
| 8人场接应 | C：下方斜接 | 上方 B 与队友重叠且前方受压；下方传球线和下一步更宽 |
| 8人场突破 | C：下方变向 | 中路受夹击，上方有补位者 |
| 8人场补位 | A：身后斜向补位 | 队友已压迫球，20号保护其身后的中路 |
