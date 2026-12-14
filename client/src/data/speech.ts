// Language growth: a pet can only say English it has seen the player type
// while accompanying them (correct typed answers in battle, or sentences
// typed to teach it). When it tries to talk, words in its vocabulary come
// out clean; words it has never seen collapse into an embarrassed stutter.
//
// Achievements: each speech stage is also a wearable achievement. Wearing
// one seals the pet's speech into that stage's mode — a fluent pet wearing
// 「咿咿学语」can only babble. When the worn stage is below its real stage
// the pet is holding back words it knows: it slips, catches itself, and
// stares at you with pleading, resentful eyes until you take it off.

export interface SpeechStage {
  min: number; // vocabulary size needed to unlock / reach this stage
  label: string; // achievement name
  desc: string; // what this stage is like naturally
  modeDesc: string; // what wearing this achievement does to its speech
}

export const SPEECH_STAGES: SpeechStage[] = [
  {
    min: 0,
    label: "咿咿学语",
    desc: "还没学会单词，只能咿咿呀呀",
    modeDesc: "佩戴后：一个英文词都蹦不出来，只能咿咿呀呀",
  },
  {
    min: 1,
    label: "单词蹦蹦",
    desc: "能蹦出你教过的单词",
    modeDesc: "佩戴后：一句话只能蹦出头两个词，后面全卡住",
  },
  {
    min: 10,
    label: "短句萌芽",
    desc: "开始能拼出短句子",
    modeDesc: "佩戴后：一次最多说四个词，说到一半就断",
  },
  {
    min: 30,
    label: "能聊几句",
    desc: "日常的话大多说得出来",
    modeDesc: "佩戴后：能说整句，但长词要先结巴一下",
  },
  {
    min: 60,
    label: "对答如流",
    desc: "很少再卡壳了",
    modeDesc: "佩戴后：正常说话，几乎不卡壳",
  },
  {
    min: 100,
    label: "出口成章",
    desc: "说什么都流利",
    modeDesc: "佩戴后：流利全开，说话自带闪光气场",
  },
];

export function speechStage(wordCount: number): { stage: SpeechStage; index: number; next: SpeechStage | null } {
  let index = 0;
  for (let i = 0; i < SPEECH_STAGES.length; i++) {
    if (wordCount >= (SPEECH_STAGES[i]?.min ?? Infinity)) index = i;
  }
  return {
    stage: SPEECH_STAGES[index] as SpeechStage,
    index,
    next: SPEECH_STAGES[index + 1] ?? null,
  };
}

// Is the pet being sealed below its real level by a worn achievement?
export function isSuppressed(wornStage: number | null, wordCount: number): boolean {
  return wornStage !== null && wornStage < speechStage(wordCount).index;
}

export type SpeechContext =
  | "cheer"
  | "praise"
  | "comfort"
  | "victory"
  | "defeat"
  | "idle"
  | "greeting"
  | "crushCheer" // strutting back into a zone it now outclasses
  | "crush"; // proud lines while crushing old ground

// Lines the pet *wants* to say. Whether it can actually say them depends
// entirely on the vocabulary the player has given it.
export const SPEECH_LINES: Record<SpeechContext, string[]> = {
  cheer: [
    "Let's go! You can do it!",
    "I'm ready! Let's fight!",
    "Good luck! I believe in you!",
  ],
  praise: [
    "Good job!",
    "Yes! That's right!",
    "Wow, so fast!",
    "You did it!",
  ],
  comfort: [
    "It's okay. Don't worry.",
    "No worries. Try again!",
    "Take your time. You can do it.",
  ],
  victory: [
    "We did it! Great job!",
    "Yes! We won!",
  ],
  defeat: [
    "It's okay. Let's try again.",
    "Don't worry. I'm with you.",
  ],
  idle: [
    "Hello! How are you today?",
    "I like you. Let's play!",
    "What do you want to do today?",
    "Nice weather today!",
  ],
  greeting: ["Hello! Nice to meet you!"],
  crushCheer: [
    "I'm back! This is my place now!",
    "Easy! Watch me!",
    "No problem. I know this place!",
  ],
  crush: [
    "Too easy!",
    "Ha! I win again!",
    "I'm strong now!",
    "See? I can do it!",
  ],
};

export function pickLine(context: SpeechContext, seed: number): string {
  const lines = SPEECH_LINES[context];
  return lines[Math.abs(seed) % lines.length] ?? lines[0] ?? "";
}

export interface SpeechToken {
  text: string; // what actually comes out of its mouth
  known: boolean;
  slip?: boolean; // a known word that almost escaped before it caught itself
}

interface ParsedWord {
  word: string;
  punct: string;
  known: boolean;
}

function parseLine(line: string, vocab: Set<string>): ParsedWord[] {
  const words: ParsedWord[] = [];
  for (const part of line.split(/\s+/)) {
    if (!part) continue;
    const m = part.match(/^([A-Za-z]+(?:'[A-Za-z]+)?)([^A-Za-z']*)$/);
    if (!m) continue;
    const word = m[1] ?? "";
    words.push({ word, punct: m[2] ?? "", known: vocab.has(word.toLowerCase()) });
  }
  return words;
}

const stutter = (w: ParsedWord) => {
  const first = (w.word[0] ?? "").toLowerCase();
  return `${first}-${first}-…${w.punct}`;
};
// A word it knows, half out of its mouth before the seal clamps down.
const slip = (w: ParsedWord) => `${w.word.slice(0, 3)}—唔！`;

// Renders an intended line through the pet's vocabulary and, if it is
// wearing an achievement, through that achievement's speech mode.
// `suppressed` means the worn mode is below its real level: known words
// try to escape, get swallowed, and the pet suffers visibly.
export function renderSpeech(
  line: string,
  vocab: Set<string>,
  opts: { mode?: number | null; suppressed?: boolean } = {},
): { tokens: SpeechToken[]; embarrassed: boolean; knownRatio: number } {
  const words = parseLine(line, vocab);
  const mode = opts.mode ?? null;
  const suppressed = opts.suppressed ?? false;
  const tokens: SpeechToken[] = [];
  const push = (text: string, known: boolean, isSlip = false) => {
    if (tokens.length > 0 && !text.startsWith("…")) tokens.push({ text: " ", known: true });
    tokens.push({ text, known, slip: isSlip });
  };
  let embarrassed = false;
  let slipped = false;

  if (mode === 0) {
    // 咿咿学语：no English at all, just babble.
    const firstKnown = words.find((w) => w.known);
    if (suppressed && firstKnown) push(slip(firstKnown), false, true);
    push(suppressed ? "咿…呀…咿呀…" : "咿咿…呀呀…", false);
    embarrassed = true;
  } else if (mode === 1) {
    // 单词蹦蹦：only the first two known words make it out.
    let clean = 0;
    for (const w of words) {
      if (w.known && clean < 2) {
        push(w.word + w.punct, true);
        clean += 1;
      } else if (suppressed && w.known && !slipped) {
        push(slip(w), false, true);
        slipped = true;
        embarrassed = true;
      } else {
        push(stutter(w), false);
        embarrassed = true;
      }
    }
  } else if (mode === 2) {
    // 短句萌芽：four words max, then the sentence just dies.
    const head = words.slice(0, 4);
    const tail = words.slice(4);
    for (const w of head) {
      if (w.known) push(w.word + w.punct, true);
      else {
        push(stutter(w), false);
        embarrassed = true;
      }
    }
    if (tail.length > 0) {
      embarrassed = true;
      const tailKnown = tail.find((w) => w.known);
      if (suppressed && tailKnown) push(slip(tailKnown), false, true);
      push("…", false);
    }
  } else if (mode === 3) {
    // 能聊几句：full sentences, but long words need a running start.
    for (const w of words) {
      if (!w.known) {
        push(stutter(w), false);
        embarrassed = true;
      } else if (w.word.replace(/'/g, "").length >= 7) {
        const first = (w.word[0] ?? "").toLowerCase();
        push(`${first}-${first}-${w.word}${w.punct}`, true);
        embarrassed = true;
      } else {
        push(w.word + w.punct, true);
      }
    }
  } else {
    // No achievement, 对答如流 or 出口成章：plain vocabulary rendering.
    for (const w of words) {
      if (w.known) push(w.word + w.punct, true);
      else {
        push(stutter(w), false);
        embarrassed = true;
      }
    }
  }

  const knownCount = words.filter((w) => w.known).length;
  return {
    tokens,
    embarrassed,
    knownRatio: words.length === 0 ? 1 : knownCount / words.length,
  };
}

// Words the pet would stumble over in a line — shown as "teach it these".
export function unknownWordsIn(line: string, vocab: Set<string>): string[] {
  const found = line.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
  return [...new Set(found.filter((w) => !vocab.has(w)))];
}

export function extractWords(text: string): string[] {
  const found = text.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
  return [...new Set(found)];
}
