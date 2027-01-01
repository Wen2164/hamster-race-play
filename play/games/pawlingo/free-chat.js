// Local, rule-based replies. This keeps free conversation available without
// an account or network service; unknown topics receive a follow-up question.
export function freeChatReply(message, petName) {
  const text = message.toLowerCase().trim();
  const has = pattern => pattern.test(text);
  if (has(/\b(bye|goodbye|see you|good night)\b|再见|晚安/)) {
    return { en: "See you soon! I enjoyed talking with you.", zh: "很快再见！和你聊天很开心。" };
  }
  if (has(/\b(thank you|thanks)\b|谢谢/)) {
    return { en: "You are welcome! What else would you like to talk about?", zh: "不客气！你还想聊什么？" };
  }
  if (has(/\b(what is your name|who are you)\b|你叫什么|你是谁/)) {
    return { en: `I am ${petName}, your English practice buddy. What is your name?`, zh: `我是${petName}，你的英语练习伙伴。你叫什么名字？` };
  }
  if (has(/\b(how are you|how do you feel)\b|你好吗|你怎么样/)) {
    return { en: "I feel happy because we are talking! How do you feel today?", zh: "能和你聊天，我很开心！你今天感觉怎么样？" };
  }
  if (has(/\b(hello|hi|hey|good morning|good afternoon|good evening)\b|你好|早上好/)) {
    return { en: `Hello! I am ${petName}. Tell me one good thing about your day.`, zh: `你好！我是${petName}。说说今天的一件开心事吧。` };
  }
  if (has(/\b(sad|upset|worried|tired|bad day)\b|难过|累|担心/)) {
    return { en: "I am here with you. Do you want to tell me what happened?", zh: "我在这里陪着你。想告诉我发生了什么吗？" };
  }
  if (has(/\b(happy|great|excited|good day|i am good|i feel good)\b|开心|高兴|兴奋/)) {
    return { en: "That sounds wonderful! What made you feel happy?", zh: "听起来真棒！是什么让你开心？" };
  }
  if (has(/\b(food|eat|hungry|breakfast|lunch|dinner|coffee|tea|pizza)\b|吃|饿|食物|咖啡/)) {
    return { en: "Food sounds good! What would you like to eat or drink?", zh: "聊吃的真不错！你想吃什么或喝什么？" };
  }
  if (has(/\b(weather|rain|sunny|cold|hot|warm|snow)\b|天气|下雨|晴天|冷|热/)) {
    return { en: "What is the weather like where you are? Would you go outside today?", zh: "你那里的天气怎么样？今天想出门吗？" };
  }
  if (has(/\b(weekend|tomorrow|today|plan|visit|travel|trip)\b|周末|明天|计划|旅行/)) {
    return { en: "That sounds like a plan. Where would you like to go?", zh: "听起来有计划了。你想去哪里？" };
  }
  if (has(/\b(book|read|music|game|movie|hobby|like to do)\b|书|音乐|游戏|电影|爱好/)) {
    return { en: "I would love to hear more. What do you like about it?", zh: "我想多听一点。你喜欢它的什么地方？" };
  }
  if (has(/\b(school|class|homework|english|study|learn|practice)\b|学校|作业|英语|学习/)) {
    return { en: "We can practice together. What English phrase do you want to use today?", zh: "我们可以一起练习。今天你想用哪句英语？" };
  }
  if (has(/\b(shop|buy|price|cost|store|market)\b|购物|买|价格|商店/)) {
    return { en: "Let us pretend we are at a store. What would you like to buy?", zh: "我们来假装在商店里。你想买什么？" };
  }
  if (has(/\b(bus|train|station|direction|where is|how do i get)\b|公交|火车|车站|怎么走/)) {
    return { en: "Where do you want to go? I can help you practice asking for directions.", zh: "你想去哪里？我可以陪你练习问路。" };
  }
  if (has(/\b(pet|dog|cat|animal|love you)\b|宠物|小狗|小猫/)) {
    return { en: `I like being your pet and your friend. What should we do together?`, zh: "我喜欢做你的宠物和朋友。我们一起做点什么？" };
  }
  return { en: "I am still learning. Could you say that another way, or tell me about your day?", zh: "我还在学习。可以换个说法，或者聊聊你今天的事吗？" };
}
