// Authored question bank. Listening and some dialogue lines play the
// build-time TTS recordings imported below; every question carries the
// explanation shown after answering and a Chinese gloss the hint skills use.

import L01 from "../assets/audio/L01.mp3";
import L02 from "../assets/audio/L02.mp3";
import L03 from "../assets/audio/L03.mp3";
import L04 from "../assets/audio/L04.mp3";
import L05 from "../assets/audio/L05.mp3";
import L06 from "../assets/audio/L06.mp3";
import L07 from "../assets/audio/L07.mp3";
import L08 from "../assets/audio/L08.mp3";
import L09 from "../assets/audio/L09.mp3";
import L10 from "../assets/audio/L10.mp3";
import L11 from "../assets/audio/L11.mp3";
import L12 from "../assets/audio/L12.mp3";
import L13 from "../assets/audio/L13.mp3";
import L14 from "../assets/audio/L14.mp3";
import L15 from "../assets/audio/L15.mp3";
import L16 from "../assets/audio/L16.mp3";
import L17 from "../assets/audio/L17.mp3";
import L18 from "../assets/audio/L18.mp3";
import L19 from "../assets/audio/L19.mp3";
import L20 from "../assets/audio/L20.mp3";
import L21 from "../assets/audio/L21.mp3";
import L22 from "../assets/audio/L22.mp3";
import L23 from "../assets/audio/L23.mp3";
import L24 from "../assets/audio/L24.mp3";
import L25 from "../assets/audio/L25.mp3";
import L26 from "../assets/audio/L26.mp3";
import L27 from "../assets/audio/L27.mp3";
import L28 from "../assets/audio/L28.mp3";
import D01 from "../assets/audio/D01.mp3";
import D02 from "../assets/audio/D02.mp3";
import D03 from "../assets/audio/D03.mp3";
import D04 from "../assets/audio/D04.mp3";
import D05 from "../assets/audio/D05.mp3";
import D06 from "../assets/audio/D06.mp3";
import D07 from "../assets/audio/D07.mp3";
import D08 from "../assets/audio/D08.mp3";

export interface ListeningQ {
  id: string;
  mode: "listening";
  kind: "meaning" | "fill";
  audio: string;
  sentence: string; // full sentence; for "fill" it contains ___ for the blank
  options: string[];
  answer: number;
  explain: string;
  glossZh: string; // full translation (hint skills reveal this)
}

export interface SpeedQ {
  id: string;
  mode: "speed";
  zh: string;
  answers: string[]; // accepted English variants
  hintEn: string; // keyword the gloss skill reveals
  explain: string;
}

export interface DialogueQ {
  id: string;
  mode: "dialogue";
  audio?: string;
  npc: string;
  sceneZh: string;
  options: string[];
  answer: number;
  explain: string;
  glossZh: string; // translation of the NPC line
}

export type AnyQ = ListeningQ | SpeedQ | DialogueQ;

export const LISTENING: ListeningQ[] = [
  { id: "L01", mode: "listening", kind: "meaning", audio: L01, sentence: "Whaddya wanna do this weekend?", options: ["你这周末想做什么？", "你上周末做了什么？", "你为什么周末加班？", "你周末去哪儿上班？"], answer: 0, explain: "Whaddya = What do you，wanna = want to，真人说话会连成一团。", glossZh: "你这周末想做什么？" },
  { id: "L02", mode: "listening", kind: "meaning", audio: L02, sentence: "I'm gonna grab a coffee. You want one?", options: ["我已经喝过咖啡了", "我去买杯咖啡，你要一杯吗？", "你能帮我买杯咖啡吗？", "我不想要咖啡"], answer: 1, explain: "gonna = going to；grab 在这里是随手去买/拿。", glossZh: "我去买杯咖啡，你要一杯吗？" },
  { id: "L03", mode: "listening", kind: "fill", audio: L03, sentence: "Lemme ___ my calendar first.", options: ["check", "cheque", "chalk", "choose"], answer: 0, explain: "Lemme = Let me；check my calendar = 看一下日程。", glossZh: "先让我看一下我的日程表。" },
  { id: "L04", mode: "listening", kind: "meaning", audio: L04, sentence: "We gotta leave in ten minutes.", options: ["我们十点离开", "我们已经迟到了十分钟", "我们十分钟后必须出发", "我们十分钟后回来"], answer: 2, explain: "gotta = have got to，必须；in ten minutes 是十分钟之后。", glossZh: "我们十分钟后必须出发。" },
  { id: "L05", mode: "listening", kind: "fill", audio: L05, sentence: "Didja ___ yet?", options: ["eat", "ate", "eating", "eats"], answer: 0, explain: "Didja = Did you；did 后面接动词原形，所以是 eat。", glossZh: "你吃了吗？" },
  { id: "L06", mode: "listening", kind: "meaning", audio: L06, sentence: "I dunno. It's kinda up to you.", options: ["我全都知道", "我不同意你的看法", "这事儿不归我管", "我不知道，看你的吧"], answer: 3, explain: "dunno = don't know，kinda = kind of（有点儿/算是），up to you = 由你决定。", glossZh: "我不知道，随你吧。" },
  { id: "L07", mode: "listening", kind: "fill", audio: L07, sentence: "Couldja ___ me the salt, please?", options: ["pass", "past", "bass", "path"], answer: 0, explain: "Couldja = Could you；pass me the salt = 把盐递给我。这几个词读音很像，要靠语境分辨。", glossZh: "请把盐递给我好吗？" },
  { id: "L08", mode: "listening", kind: "meaning", audio: L08, sentence: "I'm feeling a bit under the weather today.", options: ["今天天气不好", "我今天淋了雨", "我今天有点不舒服", "我今天心情特别好"], answer: 2, explain: "under the weather 是习语：身体不舒服，和天气无关。", glossZh: "我今天有点不舒服。" },
  { id: "L09", mode: "listening", kind: "meaning", audio: L09, sentence: "Let's catch up sometime next week.", options: ["下周我们比赛跑步吧", "下周见，别迟到", "我们下周要赶工", "下周找个时间叙叙旧吧"], answer: 3, explain: "catch up = 聊聊彼此近况，不是追赶。", glossZh: "下周找个时间叙叙旧吧。" },
  { id: "L10", mode: "listening", kind: "meaning", audio: L10, sentence: "Hold on, I'll be right back.", options: ["抓紧，我要走了", "等一下，我马上回来", "我已经回来了", "等我一下，我要去很久"], answer: 1, explain: "Hold on = 稍等；be right back = 马上回来。", glossZh: "等一下，我马上回来。" },
  { id: "L11", mode: "listening", kind: "meaning", audio: L11, sentence: "What're you up to tonight?", options: ["你今晚有什么安排？", "你今晚在哪里睡？", "你今晚几点起床？", "你今晚吃了吗？"], answer: 0, explain: "What're = What are；up to = 在忙/打算做某事。", glossZh: "你今晚有什么安排？" },
  { id: "L12", mode: "listening", kind: "meaning", audio: L12, sentence: "I gotta run. My bus is coming.", options: ["我要去跑步，我的公交来了", "我的公交跑掉了", "我正在等公交", "我得走了，我的公交来了"], answer: 3, explain: "gotta run 是口语里的“我得走了”，不是真的要跑步。", glossZh: "我得走了，我的公交来了。" },
  { id: "L13", mode: "listening", kind: "meaning", audio: L13, sentence: "That sounds good to me.", options: ["那个声音太大了", "我听不见", "听起来不错，我没意见", "那首歌真好听"], answer: 2, explain: "That sounds good 是对提议的回应：听起来不错。", glossZh: "听起来不错，我没意见。" },
  { id: "L14", mode: "listening", kind: "meaning", audio: L14, sentence: "I'll get back to you by Friday.", options: ["我周五之前回复你", "我周五回来", "周五我去找你玩", "我周五把东西还给你"], answer: 0, explain: "get back to someone = 回复某人（消息/电话），by Friday = 不迟于周五。", glossZh: "我周五之前回复你。" },
  { id: "L15", mode: "listening", kind: "meaning", audio: L15, sentence: "Mind if I sit here?", options: ["你介意站着吗？", "这是我的座位", "我可以坐这里吗？", "请让一下"], answer: 2, explain: "Mind if I...? = 你介意我……吗，是询问许可的客气说法。", glossZh: "我可以坐这里吗？" },
  { id: "L16", mode: "listening", kind: "meaning", audio: L16, sentence: "It's really not worth the hassle.", options: ["这东西不贵", "这很值得", "这事儿很简单", "这事儿太麻烦，不值得"], answer: 3, explain: "hassle = 麻烦事；worth the hassle = 值得折腾。", glossZh: "这事儿太麻烦，不值得。" },
  { id: "L17", mode: "listening", kind: "meaning", audio: L17, sentence: "I've been meaning to call you all week.", options: ["我一整周都想着给你打电话", "我这周已经给你打过电话了", "我这周不想理你", "我把你的号码弄丢了"], answer: 0, explain: "have been meaning to = 一直想做某事（但还没做）。", glossZh: "我一整周都想着给你打电话。" },
  { id: "L18", mode: "listening", kind: "fill", audio: L18, sentence: "Just gimme a ___.", options: ["second", "hour", "week", "year"], answer: 0, explain: "gimme = give me；a second 在口语里是“一小会儿”，不是一秒整。", glossZh: "等我一下下。" },
  { id: "L19", mode: "listening", kind: "meaning", audio: L19, sentence: "We're running out of time.", options: ["我们在外面跑步", "时间过得很慢", "我们快没时间了", "我们集合迟到了"], answer: 2, explain: "run out of = 耗尽、用完，running out of time = 时间快没了。", glossZh: "我们快没时间了。" },
  { id: "L20", mode: "listening", kind: "meaning", audio: L20, sentence: "How come you're so late?", options: ["你怎么这么晚？", "你为什么早到？", "你是怎么来的？", "你迟到过几次了？"], answer: 0, explain: "How come = 为什么，比 why 更口语，后面直接跟陈述句语序。", glossZh: "你怎么这么晚？" },
  { id: "L21", mode: "listening", kind: "meaning", audio: L21, sentence: "Don't worry about it. I'll take care of it.", options: ["别管了，反正没人处理", "这是你自己的事", "我也在担心这件事", "别担心，我来处理"], answer: 3, explain: "take care of it = 我来处理/搞定。", glossZh: "别担心，我来处理。" },
  { id: "L22", mode: "listening", kind: "meaning", audio: L22, sentence: "Dinner's on me tonight.", options: ["今晚我下厨做饭", "今晚晚饭我请客", "晚饭洒在我身上了", "今晚没有晚饭"], answer: 1, explain: "on me = 由我买单，是请客的地道说法。", glossZh: "今晚晚饭我请客。" },
  { id: "L23", mode: "listening", kind: "meaning", audio: L23, sentence: "Could you keep it down a little?", options: ["你能把它放下来吗？", "你能记下来吗？", "你能小声一点吗？", "你能再快一点吗？"], answer: 2, explain: "keep it down = 小声点，别吵。", glossZh: "你能小声一点吗？" },
  { id: "L24", mode: "listening", kind: "meaning", audio: L24, sentence: "Sorry, I can't make it on Tuesday.", options: ["抱歉，我周二来不了", "抱歉，这个是周二做的", "我周二有空", "我周二做得不好"], answer: 0, explain: "can't make it = 无法出席/赶不到。", glossZh: "抱歉，我周二来不了。" },
  { id: "L25", mode: "listening", kind: "meaning", audio: L25, sentence: "She's really into photography these days.", options: ["她最近在学做菜", "她昨天刚买了台相机", "她不太喜欢拍照", "她最近特别迷摄影"], answer: 3, explain: "be into something = 热衷于某事。", glossZh: "她最近特别迷摄影。" },
  { id: "L26", mode: "listening", kind: "fill", audio: L26, sentence: "Let's just ___ the bill.", options: ["split", "tear up", "frame", "sign"], answer: 0, explain: "split the bill = 平摊账单，AA 制的地道说法。", glossZh: "我们平摊账单吧。" },
  { id: "L27", mode: "listening", kind: "meaning", audio: L27, sentence: "I'm looking forward to the trip.", options: ["我很期待这次旅行", "我在翻旅行的照片", "我刚旅行回来", "我不想去旅行"], answer: 0, explain: "look forward to = 期待，后面接名词或动名词。", glossZh: "我很期待这次旅行。" },
  { id: "L28", mode: "listening", kind: "meaning", audio: L28, sentence: "You'd better take an umbrella with you.", options: ["你的伞比我的好", "你把伞忘在这儿了", "你最好带把伞", "你有一把新伞"], answer: 2, explain: "You'd better = 你最好……，是给建议的常用句式。", glossZh: "你最好带把伞。" },
];

export const SPEED: SpeedQ[] = [
  { id: "S01", mode: "speed", zh: "我马上回来", answers: ["i'll be right back", "i will be right back"], hintEn: "right back", explain: "I'll be right back. 是离开一小会儿时最常用的说法。" },
  { id: "S02", mode: "speed", zh: "交给我吧", answers: ["leave it to me", "i'll take care of it", "ill take care of it"], hintEn: "leave / take care", explain: "Leave it to me. 或 I'll take care of it. 都表示包在我身上。" },
  { id: "S03", mode: "speed", zh: "随便你，你决定", answers: ["it's up to you", "its up to you", "up to you"], hintEn: "up to you", explain: "It's up to you. = 由你决定。" },
  { id: "S04", mode: "speed", zh: "我不介意", answers: ["i don't mind", "i dont mind"], hintEn: "mind", explain: "I don't mind. 注意 mind 在这里是“介意”。" },
  { id: "S05", mode: "speed", zh: "等一下", answers: ["hold on", "just a second", "wait a moment", "hang on"], hintEn: "hold on", explain: "Hold on. / Just a second. 都是让对方稍等。" },
  { id: "S06", mode: "speed", zh: "我吃饱了", answers: ["i'm full", "im full", "i am full"], hintEn: "full", explain: "I'm full. 吃饱了不用说 I eat full。" },
  { id: "S07", mode: "speed", zh: "我在路上了", answers: ["i'm on my way", "im on my way", "i am on my way"], hintEn: "on my way", explain: "I'm on my way. 出发了、正赶过去。" },
  { id: "S08", mode: "speed", zh: "没关系（回应道歉）", answers: ["no worries", "that's okay", "thats okay", "it's okay", "its okay", "no problem"], hintEn: "no worries", explain: "No worries. 是回应道歉最自然的说法之一。" },
  { id: "S09", mode: "speed", zh: "我不知道", answers: ["i don't know", "i dont know", "no idea", "i have no idea"], hintEn: "don't know", explain: "I don't know. 口语里常缩成 I dunno。" },
  { id: "S10", mode: "speed", zh: "小心点", answers: ["be careful", "watch out", "take care"], hintEn: "careful", explain: "Be careful. 提醒注意安全；Watch out! 更紧急。" },
  { id: "S11", mode: "speed", zh: "我同意", answers: ["i agree", "agreed"], hintEn: "agree", explain: "I agree. agree 是动词，不用说 I am agree。" },
  { id: "S12", mode: "speed", zh: "请再说一遍", answers: ["say that again please", "could you repeat that", "pardon", "come again"], hintEn: "repeat / again", explain: "Could you repeat that? 没听清时大方地请对方重复。" },
  { id: "S13", mode: "speed", zh: "我迟到了", answers: ["i'm late", "im late", "i am late", "sorry i'm late", "sorry im late"], hintEn: "late", explain: "I'm late. 迟到别说 I am sorry for late。" },
  { id: "S14", mode: "speed", zh: "该你了", answers: ["it's your turn", "its your turn", "your turn"], hintEn: "your turn", explain: "It's your turn. 轮到你了。" },
  { id: "S15", mode: "speed", zh: "我迷路了", answers: ["i'm lost", "im lost", "i am lost", "i got lost", "i'm lost"], hintEn: "lost", explain: "I'm lost. / I got lost. 都可以。" },
  { id: "S16", mode: "speed", zh: "这个多少钱？", answers: ["how much is it", "how much does it cost", "how much is this"], hintEn: "how much", explain: "How much is it? 问价钱的标准句。" },
  { id: "S17", mode: "speed", zh: "让我想想", answers: ["let me think", "let me see"], hintEn: "let me think", explain: "Let me think. 给自己争取思考时间的救场句。" },
  { id: "S18", mode: "speed", zh: "我准备好了", answers: ["i'm ready", "im ready", "i am ready"], hintEn: "ready", explain: "I'm ready. 简单直接。" },
  { id: "S19", mode: "speed", zh: "别担心", answers: ["don't worry", "dont worry", "no worries"], hintEn: "worry", explain: "Don't worry. 安慰人时最常用。" },
  { id: "S20", mode: "speed", zh: "我马上就到", answers: ["i'll be there soon", "ill be there soon", "i'll be right there", "ill be right there"], hintEn: "be there soon", explain: "I'll be there soon. 快到了的时候这样说。" },
  { id: "S21", mode: "speed", zh: "请坐", answers: ["have a seat", "please sit down", "take a seat"], hintEn: "have a seat", explain: "Have a seat. 比 Please sit down. 更客气自然。" },
  { id: "S22", mode: "speed", zh: "我得走了", answers: ["i have to go", "i gotta go", "i've got to go", "ive got to go", "i need to go"], hintEn: "have to go", explain: "I have to go. / I gotta go. 道别前的固定说法。" },
  { id: "S23", mode: "speed", zh: "祝你好运", answers: ["good luck", "good luck to you"], hintEn: "good luck", explain: "Good luck! 两个词就够了。" },
  { id: "S24", mode: "speed", zh: "干得好", answers: ["good job", "well done", "nice work"], hintEn: "good job", explain: "Good job! / Well done! 夸人干得漂亮。" },
  { id: "S25", mode: "speed", zh: "我不确定", answers: ["i'm not sure", "im not sure", "i am not sure", "not sure"], hintEn: "not sure", explain: "I'm not sure. 比 I don't know 更委婉。" },
  { id: "S26", mode: "speed", zh: "当然可以", answers: ["of course", "sure", "certainly", "absolutely"], hintEn: "of course", explain: "Of course. / Sure. 爽快答应时用。" },
  { id: "S27", mode: "speed", zh: "我也是", answers: ["me too", "same here"], hintEn: "me too", explain: "Me too. 最短的附和。" },
  { id: "S28", mode: "speed", zh: "不用了，谢谢", answers: ["no thanks", "no thank you", "i'm good thanks", "im good thanks"], hintEn: "no, thanks", explain: "No, thanks. 礼貌拒绝；I'm good, thanks. 更口语。" },
  { id: "S29", mode: "speed", zh: "我在听", answers: ["i'm listening", "im listening", "i am listening", "go ahead"], hintEn: "listening", explain: "I'm listening. / Go ahead. 示意对方继续说。" },
  { id: "S30", mode: "speed", zh: "慢慢来，不着急", answers: ["take your time", "no rush"], hintEn: "take your time", explain: "Take your time. 让对方别慌。" },
  { id: "S31", mode: "speed", zh: "我保证", answers: ["i promise", "i swear"], hintEn: "promise", explain: "I promise. 保证、承诺。" },
  { id: "S32", mode: "speed", zh: "真巧啊", answers: ["what a coincidence", "such a coincidence"], hintEn: "coincidence", explain: "What a coincidence! 偶遇时的感叹句。" },
  { id: "S33", mode: "speed", zh: "这顿我请", answers: ["it's on me", "its on me", "this one's on me", "my treat"], hintEn: "on me", explain: "It's on me. = 我买单。" },
  { id: "S34", mode: "speed", zh: "我考虑一下", answers: ["i'll think about it", "ill think about it", "let me think about it"], hintEn: "think about it", explain: "I'll think about it. 不当场答应时的缓冲句。" },
  { id: "S35", mode: "speed", zh: "我饿了", answers: ["i'm hungry", "im hungry", "i am hungry"], hintEn: "hungry", explain: "I'm hungry. 注意 hungry 的拼写。" },
  { id: "S36", mode: "speed", zh: "我累了", answers: ["i'm tired", "im tired", "i am tired"], hintEn: "tired", explain: "I'm tired. 累了、困了都用它。" },
  { id: "S37", mode: "speed", zh: "今天天气真好", answers: ["nice weather today", "what a nice day", "it's a beautiful day", "its a beautiful day"], hintEn: "nice weather / nice day", explain: "Nice weather today. 是最自然的开场白之一。" },
  { id: "S38", mode: "speed", zh: "听你的", answers: ["it's up to you", "its up to you", "whatever you say", "you decide"], hintEn: "up to you", explain: "It's up to you. 把决定权交给对方。" },
  { id: "S39", mode: "speed", zh: "我马上就来", answers: ["i'm coming", "im coming", "coming", "i'll be right there", "ill be right there"], hintEn: "coming", explain: "I'm coming! 被喊到时这样回应。" },
  { id: "S40", mode: "speed", zh: "交给我处理", answers: ["i'll take care of it", "ill take care of it", "leave it to me", "i'll handle it", "ill handle it"], hintEn: "take care of it", explain: "I'll take care of it. 主动揽事的地道说法。" },
];

export const DIALOGUE: DialogueQ[] = [
  { id: "D01", mode: "dialogue", audio: D01, npc: "Hey, long time no see! How have you been?", sceneZh: "在街上偶遇老朋友，对方热情地打招呼。", options: ["Pretty good, thanks. How about you?", "I'm twenty-five years old.", "Yes, I have.", "It's over there."], answer: 0, explain: "How have you been? 问的是近况，回答近况再回问对方最自然。", glossZh: "嘿，好久不见！你最近怎么样？" },
  { id: "D02", mode: "dialogue", audio: D02, npc: "Hi there. Are you ready to order?", sceneZh: "餐厅里，服务员问你是否可以点餐。", options: ["Yes, the bill, please.", "Yes, I'll have the tomato pasta, please.", "No, I'm a waiter too.", "A table for two, please."], answer: 1, explain: "点餐时用 I'll have... 说出想要的菜，就是最地道的点单方式。", glossZh: "你好，请问可以点餐了吗？" },
  { id: "D03", mode: "dialogue", audio: D03, npc: "Excuse me, could you tell me how to get to the station?", sceneZh: "路人向你问路。你知道车站是直走、在红绿灯处右转。", options: ["Yes, I am the station.", "I like trains very much.", "Sure. Go straight and turn right at the lights.", "It's five o'clock."], answer: 2, explain: "指路常用 Go straight（直走）、turn right at...（在……处右转）。", glossZh: "打扰一下，请问去车站怎么走？" },
  { id: "D04", mode: "dialogue", audio: D04, npc: "Your total comes to twenty-three fifty.", sceneZh: "超市收银台，收银员告诉你总价。", options: ["How old are you?", "I don't eat beef.", "See you tomorrow morning.", "Can I pay by card?"], answer: 3, explain: "对方报完价，自然的回应是询问或进行付款：Can I pay by card?", glossZh: "一共是二十三块五。" },
  { id: "D05", mode: "dialogue", audio: D05, npc: "I'm afraid your flight has been delayed by two hours.", sceneZh: "机场地勤通知你航班延误了。", options: ["I see. Will there be another announcement later?", "Great, I love waiting!", "Yes, I can fly the plane.", "What time is dinner?"], answer: 0, explain: "I'm afraid... 是带坏消息时的委婉开头；回应时确认信息、询问后续安排最得体。", glossZh: "很抱歉，您的航班延误了两个小时。" },
  { id: "D06", mode: "dialogue", audio: D06, npc: "So, tell me a little about yourself.", sceneZh: "面试官让你做自我介绍。", options: ["I am a little person.", "I've worked in mapping and data for over fifteen years.", "My house is quite small.", "Nothing to tell, sorry."], answer: 1, explain: "a little 是“稍微介绍一下”，不是“小”。从工作经历切入最稳妥。", glossZh: "那么，简单介绍一下你自己吧。" },
  { id: "D07", mode: "dialogue", audio: D07, npc: "Would you like anything to drink with that?", sceneZh: "点完主食，服务员问你要不要配饮料。", options: ["Yes, I drink the menu.", "No, I'm a car.", "Just water, please.", "The chicken is spicy."], answer: 2, explain: "Just water, please. 简单明确；Just 在这里是“只要……就行”。", glossZh: "需要配点什么喝的吗？" },
  { id: "D08", mode: "dialogue", audio: D08, npc: "I'm sorry, but we're fully booked tonight.", sceneZh: "你打电话订位，餐厅说今晚满了。", options: ["Then give me your book.", "I booked a flight instead.", "Yes, tonight is fine.", "I see. How about tomorrow night?"], answer: 3, explain: "fully booked = 订满了。顺势改问明天，是最自然的接法。", glossZh: "很抱歉，今晚已经订满了。" },
  { id: "D09", mode: "dialogue", npc: "Thanks for your help yesterday!", sceneZh: "同事感谢你昨天的帮忙。", options: ["Anytime. Glad I could help.", "Yesterday was Monday.", "Help yourself to some tea.", "You're welcome to my house."], answer: 0, explain: "Anytime. = 随时找我，是回应感谢的暖心说法。", glossZh: "谢谢你昨天的帮忙！" },
  { id: "D10", mode: "dialogue", npc: "I'm so sorry I'm late. The traffic was terrible.", sceneZh: "朋友迟到了，向你道歉解释。", options: ["You're a terrible driver.", "Traffic is a kind of car.", "No worries. We just started.", "Late is a time of day."], answer: 2, explain: "No worries. We just started. 既宽慰对方，又给了台阶。", glossZh: "抱歉我迟到了，路上堵得厉害。" },
  { id: "D11", mode: "dialogue", npc: "Would you mind opening the window?", sceneZh: "同车的人觉得闷，问你介不介意开窗。", options: ["Yes, I mind the window.", "Sure, no problem.", "The window is mine.", "I don't have any windows."], answer: 1, explain: "回答 mind 类问句要小心：不介意要说 Not at all 或 Sure, no problem.，说 Yes 反而表示介意。", glossZh: "你介意把窗户打开吗？" },
  { id: "D12", mode: "dialogue", npc: "How was your weekend?", sceneZh: "周一早上，同事随口问你。", options: ["It's on Saturday and Sunday.", "A weekend has two days.", "I am a weekend person.", "Really relaxing. I just stayed home and read."], answer: 3, explain: "How was...? 问感受，给个评价再补一句细节，对话就接上了。", glossZh: "周末过得怎么样？" },
  { id: "D13", mode: "dialogue", npc: "Can I borrow your pen for a moment?", sceneZh: "旁边的人想借你的笔。", options: ["Sure, here you are.", "Yes, I borrowed it yesterday.", "The pen is in the zoo.", "I don't write with pens."], answer: 0, explain: "递东西给对方时说 Here you are.，非常常用。", glossZh: "能借你的笔用一下吗？" },
  { id: "D14", mode: "dialogue", npc: "I just got a new job!", sceneZh: "朋友兴奋地告诉你他找到新工作了。", options: ["Jobs are a kind of work.", "That's great news. Congratulations!", "I lost my job yesterday too.", "New things are good."], answer: 1, explain: "先表达惊喜再恭喜：That's great news. Congratulations!", glossZh: "我刚找到新工作啦！" },
  { id: "D15", mode: "dialogue", npc: "Do you want to grab lunch together?", sceneZh: "同事邀你一起吃午饭。", options: ["Lunch is a kind of food.", "I grab things with my hands.", "Sounds good. How about twelve thirty?", "No, I'm a lunch."], answer: 2, explain: "grab lunch = 随便吃个午饭；答应时顺带定个时间，对话就落地了。", glossZh: "要一起去吃午饭吗？" },
  { id: "D16", mode: "dialogue", npc: "I'm afraid I didn't catch your name.", sceneZh: "刚认识的人没听清你的名字。", options: ["Catch it with a net, then.", "A name is just a word.", "I didn't throw it.", "It's Tao. T-A-O."], answer: 3, explain: "didn't catch = 没听清；报名字时拼读字母是最稳妥的办法。", glossZh: "抱歉，我没听清你的名字。" },
  { id: "D17", mode: "dialogue", npc: "Shall we move on to the next exercise?", sceneZh: "课上，老师问要不要继续下一题，但你上一题还没弄懂。", options: ["Could we go over the last one once more?", "Exercise is good for health.", "Next is a direction.", "I can move very fast."], answer: 0, explain: "go over = 复习/再过一遍；有疑问当场提出来，别硬撑。", glossZh: "我们继续下一题好吗？" },
  { id: "D18", mode: "dialogue", npc: "Your English is getting better and better!", sceneZh: "外国朋友夸你的英语进步了。", options: ["Better is just a word.", "Yes, English is a country.", "Thanks! I've been practicing every day.", "I am better than the teacher now."], answer: 2, explain: "被夸时大方接受再补一句努力的过程，比谦虚推辞更得体。", glossZh: "你的英语越来越好了！" },
  { id: "D19", mode: "dialogue", npc: "What do you do for a living?", sceneZh: "新朋友问你的职业。", options: ["I live for doing things.", "Living is a good thing.", "I do the living room.", "I work in land surveying and mapping."], answer: 3, explain: "for a living = 为了谋生，整句就是“你做什么工作”。", glossZh: "你是做什么工作的？" },
  { id: "D20", mode: "dialogue", npc: "It's freezing today, isn't it?", sceneZh: "出门时邻居跟你聊天气。", options: ["It really is. I should've worn a thicker coat.", "Freezing is cold water.", "Yes, I am a fridge.", "Today is a day, yes."], answer: 0, explain: "反意疑问句附和用 It really is.；再补一句自己的感受，对话就活了。", glossZh: "今天真冷，对吧？" },
  { id: "D21", mode: "dialogue", npc: "How long have you been learning English?", sceneZh: "聊天时对方问你学英语多久了。", options: ["English is a long language.", "I learn at twelve o'clock.", "Two years are a long time.", "For about two years, on and off."], answer: 3, explain: "回答时长用 For + 时间段；on and off = 断断续续地，很真实。", glossZh: "你学英语多久了？" },
  { id: "D22", mode: "dialogue", npc: "I think we're lost.", sceneZh: "在陌生的地方同行的人有点慌。", options: ["Lost is a famous TV show.", "Let's check the map on my phone.", "I am not a map.", "We're not people, then."], answer: 1, explain: "遇到问题先给方案：Let's check... 一起想办法，比慌张有用。", glossZh: "我觉得我们迷路了。" },
  { id: "D23", mode: "dialogue", npc: "Happy birthday! I got you something small.", sceneZh: "朋友在你生日时送上小礼物。", options: ["Small is not big.", "Birthdays are happy days.", "You shouldn't have! Thank you so much.", "I am something small."], answer: 2, explain: "You shouldn't have! = 你太客气了，是收礼物时的经典回应。", glossZh: "生日快乐！给你带了个小礼物。" },
  { id: "D24", mode: "dialogue", npc: "Sorry, I think you have the wrong number.", sceneZh: "你打错了电话，对方礼貌地告诉你。", options: ["Numbers are never wrong.", "Wrong can also be right.", "Give me your right number.", "Oh, I'm so sorry to bother you."], answer: 3, explain: "打错电话时一句 I'm sorry to bother you. 就能体面收尾。", glossZh: "抱歉，你大概打错电话了。" },
];

export const ALL_QUESTIONS: AnyQ[] = [...LISTENING, ...SPEED, ...DIALOGUE];
export const QUESTION_BY_ID: Record<string, AnyQ> = Object.fromEntries(
  ALL_QUESTIONS.map((q) => [q.id, q]),
);

export function normalizeAnswer(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.!?,;:"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function checkSpeed(q: SpeedQ, input: string): boolean {
  const n = normalizeAnswer(input);
  return q.answers.some((a) => normalizeAnswer(a) === n);
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i];
    a[i] = a[j] as T;
    a[j] = t as T;
  }
  return a;
}

// Rough difficulty of a question (1 easy .. 3 hard) from text length and
// long-word density. Higher danger tiers draw harder questions: longer
// sentences, rarer vocabulary, trickier options.
export function questionLevel(q: AnyQ): number {
  const wordsOf = (s: string) => s.toLowerCase().match(/[a-z']+/g) ?? [];
  let text = "";
  let bonus = 0;
  if (q.mode === "listening") {
    text = q.sentence;
    bonus = q.kind === "fill" ? 0.4 : 0;
  } else if (q.mode === "speed") {
    text = q.answers[0] ?? "";
  } else {
    text = `${q.npc} ${q.options.join(" ")}`;
    bonus = 0.2;
  }
  const words = wordsOf(text);
  const longWords = words.filter((w) => w.length >= 7).length;
  const score = words.length + longWords * 2 + bonus * 4;
  const divisor = q.mode === "dialogue" ? 14 : q.mode === "speed" ? 3.2 : 4.5;
  return Math.max(1, Math.min(3, score / divisor));
}

// Picks n questions biased toward the chosen zone tier's target level
// (tier 0 -> easy, tier 4 -> hardest), ordered as a ramp from warm-up
// to hardest within the battle.
export function pickByTier<T extends AnyQ>(pool: T[], tier: number, n = 10): T[] {
  const target = 1 + tier * 0.5;
  const scored = shuffle(pool).map((q) => ({
    q,
    key: Math.abs(questionLevel(q) - target) + Math.random() * 0.9,
  }));
  scored.sort((a, b) => a.key - b.key);
  const picked = scored.slice(0, n).map((s) => s.q);
  picked.sort((a, b) => questionLevel(a) - questionLevel(b));
  return picked;
}

// The English words a question puts in front of the player (sentence,
// correct answer, NPC line) — used to tell whether the lead pet has
// seen this material before.
export function questionWords(q: AnyQ): Set<string> {
  let text = "";
  if (q.mode === "listening") text = q.sentence.replace("___", q.options[q.answer] ?? "");
  else if (q.mode === "speed") text = q.answers[0] ?? "";
  else text = `${q.npc} ${q.options[q.answer] ?? ""}`;
  return new Set(text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? []);
}

// Crush-mode picking: back on old ground, the questions are mostly ones
// built from words the pet already knows — stale words first (a victory
// lap that quietly reviews them back to fluent), then familiar material,
// then the easiest of the rest. The posture is a returning champion,
// not a make-up exam.
export function pickFamiliar<T extends AnyQ>(
  pool: T[],
  knownWords: Set<string>,
  staleWords: Set<string>,
  n = 10,
): T[] {
  const scored = shuffle(pool).map((q) => {
    const words = questionWords(q);
    let staleHits = 0;
    let knownHits = 0;
    for (const w of words) {
      if (staleWords.has(w)) staleHits++;
      else if (knownWords.has(w)) knownHits++;
    }
    const familiarRatio = words.size > 0 ? (staleHits + knownHits) / words.size : 0;
    // Lower key = picked first: stale review, then familiarity, then easy.
    const key = -staleHits * 3 - familiarRatio * 2 + questionLevel(q) * 0.4 + Math.random() * 0.5;
    return { q, key };
  });
  scored.sort((a, b) => a.key - b.key);
  const picked = scored.slice(0, n).map((s) => s.q);
  picked.sort((a, b) => questionLevel(a) - questionLevel(b));
  return picked;
}
