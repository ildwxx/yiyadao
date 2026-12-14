// Actions for 咿呀岛: game state, pet battles and wild capture (throw a
// 咿呀球 at a defeated wild pet, optionally with a snack lure), egg
// hatching (gacha with pity counters), individual stats / personalities /
// favorite snacks rolled per pet, feeding, carnivore devouring and
// shard-based variant evolution.

import {
  defineAction,
  z,
  type ActionsModule,
  type Ctx,
} from "@hatch/space-sdk";
import { and, eq } from "drizzle-orm";
import * as schema from "./schema";

// Species roster (ids must match the client's game data). Rarity drives
// hatch odds, capture odds and duplicate shard value.
const SPECIES_RARITY = {
  taituan: "common",
  dianer: "common",
  moyu: "common",
  tuantuan: "common",
  lazhu: "common",
  yanhu: "rare",
  shuangyu: "rare",
  paopao: "rare",
  xueqie: "rare",
  zhuxiong: "rare",
  leiting: "epic",
  xingchen: "epic",
  yingmao: "epic",
  leiyun: "epic",
  rongyan: "legendary",
  yueguang: "legendary",
  xinghe: "legendary",
  shiguang: "legendary",
} as const;
type SpeciesId = keyof typeof SPECIES_RARITY;
type Rarity = (typeof SPECIES_RARITY)[SpeciesId];
const RARITY_MULT: Record<Rarity, number> = { common: 1, rare: 2, epic: 4, legendary: 8 };

type StatKey = "hp" | "atk" | "def" | "spd" | "cha";
const STAT_KEYS: StatKey[] = ["hp", "atk", "def", "spd", "cha"];

interface SpeciesMeta {
  carnivore?: boolean;
  prey?: string; // favorite prey species id (carnivores)
  likes: string[]; // snack ids
  dislikes: string[]; // snack ids
  stats: Record<StatKey, [number, number]>; // roll range per stat
}

// Per-species diet and stat ranges — must match the client's SPECIES_META.
const SPECIES_META: Record<SpeciesId, SpeciesMeta> = {
  taituan: { likes: ["grass", "mushroom"], dislikes: ["spicy"], stats: { hp: [95, 120], atk: [12, 17], def: [8, 13], spd: [4, 8], cha: [10, 16] } },
  dianer: { likes: ["honey", "grass"], dislikes: ["fish"], stats: { hp: [75, 95], atk: [14, 19], def: [4, 8], spd: [16, 23], cha: [12, 18] } },
  moyu: { likes: ["ink", "fish"], dislikes: ["honey"], stats: { hp: [80, 100], atk: [13, 18], def: [5, 9], spd: [10, 16], cha: [8, 14] } },
  tuantuan: { likes: ["mushroom", "grass"], dislikes: ["meat"], stats: { hp: [90, 115], atk: [11, 16], def: [9, 14], spd: [4, 7], cha: [9, 15] } },
  lazhu: { likes: ["honey", "stardust"], dislikes: ["fish"], stats: { hp: [70, 90], atk: [15, 20], def: [3, 7], spd: [8, 13], cha: [11, 17] } },
  yanhu: { carnivore: true, prey: "dianer", likes: ["meat", "spicy"], dislikes: ["grass"], stats: { hp: [85, 110], atk: [18, 24], def: [6, 10], spd: [13, 19], cha: [10, 16] } },
  shuangyu: { carnivore: true, prey: "tuantuan", likes: ["fish", "meat"], dislikes: ["spicy"], stats: { hp: [85, 105], atk: [17, 23], def: [7, 11], spd: [12, 18], cha: [9, 15] } },
  paopao: { likes: ["stardust", "moon"], dislikes: ["meat"], stats: { hp: [115, 145], atk: [16, 22], def: [8, 12], spd: [6, 10], cha: [14, 20] } },
  xueqie: { carnivore: true, prey: "moyu", likes: ["fish", "pudding"], dislikes: ["spicy"], stats: { hp: [95, 120], atk: [15, 20], def: [9, 13], spd: [7, 11], cha: [15, 21] } },
  zhuxiong: { likes: ["bamboo", "pudding"], dislikes: ["spicy"], stats: { hp: [110, 140], atk: [15, 20], def: [11, 15], spd: [5, 9], cha: [16, 22] } },
  leiting: { carnivore: true, prey: "dianer", likes: ["meat", "thunder"], dislikes: ["grass", "bamboo"], stats: { hp: [95, 125], atk: [24, 31], def: [7, 11], spd: [18, 25], cha: [10, 16] } },
  xingchen: { likes: ["stardust", "honey"], dislikes: ["meat"], stats: { hp: [100, 130], atk: [20, 26], def: [9, 13], spd: [14, 20], cha: [18, 25] } },
  yingmao: { carnivore: true, prey: "moyu", likes: ["fish", "meat"], dislikes: ["grass"], stats: { hp: [90, 115], atk: [22, 29], def: [6, 10], spd: [17, 24], cha: [13, 19] } },
  leiyun: { likes: ["thunder", "ink"], dislikes: ["pudding"], stats: { hp: [85, 110], atk: [21, 27], def: [5, 9], spd: [11, 17], cha: [12, 18] } },
  rongyan: { carnivore: true, prey: "yanhu", likes: ["meat", "spicy"], dislikes: ["moon", "fish"], stats: { hp: [120, 155], atk: [27, 35], def: [11, 16], spd: [10, 16], cha: [12, 18] } },
  yueguang: { likes: ["moon", "honey"], dislikes: ["meat"], stats: { hp: [105, 135], atk: [24, 31], def: [10, 14], spd: [15, 21], cha: [20, 27] } },
  xinghe: { likes: ["stardust", "moon"], dislikes: ["spicy"], stats: { hp: [130, 165], atk: [23, 30], def: [12, 16], spd: [8, 13], cha: [19, 26] } },
  shiguang: { likes: ["grass", "bamboo", "moon"], dislikes: ["meat"], stats: { hp: [115, 145], atk: [25, 32], def: [12, 17], spd: [13, 19], cha: [21, 28] } },
};

// Personalities: each raises one stat by 10% and lowers another by 10%.
// Ids and effects must match the client's PERSONALITIES.
const PERSONALITIES: { id: string; up: StatKey; down: StatKey }[] = [
  { id: "brave", up: "atk", down: "spd" },
  { id: "stubborn", up: "atk", down: "cha" },
  { id: "naughty", up: "spd", down: "def" },
  { id: "calm", up: "def", down: "spd" },
  { id: "gentle", up: "cha", down: "atk" },
  { id: "timid", up: "spd", down: "atk" },
  { id: "greedy", up: "hp", down: "spd" },
  { id: "curious", up: "cha", down: "def" },
  { id: "tsundere", up: "atk", down: "hp" },
  { id: "lazy", up: "hp", down: "cha" },
  { id: "serious", up: "def", down: "cha" },
  { id: "cheerful", up: "cha", down: "hp" },
];

// Snacks the player can buy, feed and use as capture lures. Prices must
// match the client's SNACKS.
const SNACK_PRICE: Record<string, number> = {
  grass: 15,
  bamboo: 18,
  mushroom: 18,
  honey: 20,
  pudding: 20,
  fish: 22,
  spicy: 22,
  ink: 22,
  meat: 26,
  thunder: 26,
  stardust: 30,
  moon: 30,
};
const SNACK_IDS = Object.keys(SNACK_PRICE);
const SNACK_EXP = 10; // base exp for a neutral snack; fav x3, liked x2
const BALL_PRICE = 40;

const EGG_COST = 150;
const PITY_SPECIES = 20; // draws without epic+ before one is forced
const PITY_ALT = 30; // draws without alt+ before one is forced
const PITY_SHINY = 80; // draws without shiny before one is forced
const EVOLVE_COST = [15, 40]; // shards: normal->alt, alt->shiny
const MAX_LEVEL = 20;
const EXP_PER_LEVEL = 30;
const FEED_EXP = 12;

// Speech achievements, one per language stage (must match the client's
// SPEECH_STAGES): unlocked by vocabulary size, wearable to seal the pet's
// speech into that stage's mode.
const SPEECH_ACHIEVEMENTS = [
  { min: 0, label: "咿咿学语" },
  { min: 1, label: "单词蹦蹦" },
  { min: 10, label: "短句萌芽" },
  { min: 30, label: "能聊几句" },
  { min: 60, label: "对答如流" },
  { min: 100, label: "出口成章" },
] as const;

const randInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;

interface Individual {
  personality: string;
  stats: Record<StatKey, number>;
  favSnack: string;
}

// Rolls one individual of a species: every stat uniform inside the
// species' range, a random personality, and a favorite snack drawn from
// what the species likes.
function rollIndividual(speciesId: SpeciesId): Individual {
  const meta = SPECIES_META[speciesId];
  const stats = {} as Record<StatKey, number>;
  for (const k of STAT_KEYS) {
    const [lo, hi] = meta.stats[k];
    stats[k] = randInt(lo, hi);
  }
  return {
    personality: pick(PERSONALITIES).id,
    stats,
    favSnack: pick(meta.likes.length > 0 ? meta.likes : SNACK_IDS),
  };
}

// Effective battle stats: rolled base, personality ±10%, level growth,
// variant bonus. Mirrors the client's effectiveStats.
function effectiveStats(
  ind: Individual,
  level: number,
  variant: number,
): Record<StatKey, number> {
  const pers = PERSONALITIES.find((p) => p.id === ind.personality);
  const out = {} as Record<StatKey, number>;
  for (const k of STAT_KEYS) {
    let v = ind.stats[k];
    if (pers?.up === k) v *= 1.1;
    if (pers?.down === k) v *= 0.9;
    const growth = k === "hp" || k === "atk" ? 0.05 : 0.02;
    v *= 1 + (level - 1) * growth;
    if (k === "atk") v *= variant >= 2 ? 1.15 : variant === 1 ? 1.05 : 1;
    if (k === "hp" && variant >= 2) v *= 1.1;
    out[k] = Math.round(v);
  }
  return out;
}

// Danger zones D->S are picked by the player, never auto-raised by a
// stronger pet: strength buys choice (crush old ground or climb for
// better rewards), and new zones unlock behind progress — collection
// size, best pet vocabulary, or lifetime wins, whichever comes first.
// Mirrors ZONES in the client's game.ts.
interface ZoneDef {
  rewardMult: number;
  enemyLevel: [number, number];
  hpScale: number; // battle HP as a share of the wild pet's stat HP
  atkScale: number;
  rarityWeights: Record<Rarity, number>;
  altChance: number;
  shinyChance: number;
  unlock: { species: number; vocab: number; wins: number } | null;
}
const ZONES: ZoneDef[] = [
  { rewardMult: 0.8, enemyLevel: [1, 2], hpScale: 0.45, atkScale: 0.7,
    rarityWeights: { common: 78, rare: 20, epic: 2, legendary: 0 },
    altChance: 0.04, shinyChance: 0.005, unlock: null },
  { rewardMult: 1, enemyLevel: [3, 4], hpScale: 0.6, atkScale: 0.85,
    rarityWeights: { common: 55, rare: 35, epic: 9, legendary: 1 },
    altChance: 0.08, shinyChance: 0.01, unlock: { species: 2, vocab: 10, wins: 2 } },
  { rewardMult: 1.3, enemyLevel: [5, 7], hpScale: 0.72, atkScale: 1,
    rarityWeights: { common: 32, rare: 38, epic: 24, legendary: 6 },
    altChance: 0.12, shinyChance: 0.02, unlock: { species: 5, vocab: 30, wins: 8 } },
  { rewardMult: 1.6, enemyLevel: [7, 9], hpScale: 0.85, atkScale: 1.1,
    rarityWeights: { common: 16, rare: 34, epic: 34, legendary: 16 },
    altChance: 0.16, shinyChance: 0.03, unlock: { species: 8, vocab: 60, wins: 18 } },
  { rewardMult: 2, enemyLevel: [9, 12], hpScale: 1, atkScale: 1.2,
    rarityWeights: { common: 6, rare: 24, epic: 40, legendary: 30 },
    altChance: 0.2, shinyChance: 0.045, unlock: { species: 12, vocab: 100, wins: 35 } },
];

function zoneDef(tier: number): ZoneDef {
  return ZONES[Math.max(0, Math.min(4, tier))] ?? ZONES[0]!;
}

interface Progress {
  speciesCollected: number;
  bestVocab: number;
  battlesWon: number;
}

function zoneUnlocked(tier: number, p: Progress): boolean {
  const u = zoneDef(tier).unlock;
  if (!u) return true;
  return p.speciesCollected >= u.species || p.bestVocab >= u.vocab || p.battlesWon >= u.wins;
}

function highestUnlockedTier(p: Progress): number {
  let tier = 0;
  for (let t = 0; t < ZONES.length; t++) if (zoneUnlocked(t, p)) tier = t;
  return tier;
}

async function loadProgress(ctx: Ctx, player: PlayerRow): Promise<Progress> {
  const db = ctx.db<typeof schema>();
  const coll = await db.select().from(schema.collection);
  const wordRows = await db.select().from(schema.petWords);
  const perPet = new Map<number, number>();
  for (const r of wordRows) perPet.set(r.petId, (perPet.get(r.petId) ?? 0) + 1);
  return {
    speciesCollected: new Set(coll.map((c) => c.speciesId)).size,
    bestVocab: Math.max(0, ...perPet.values()),
    battlesWon: player.battlesWon,
  };
}

// A learned word the pet hasn't met for this long goes 生疏 (stale): it
// stutters on it again until the word resurfaces in battle or teaching.
const STALE_MS = 3 * 24 * 60 * 60 * 1000;

type SnackReaction = "fav" | "like" | "neutral" | "dislike";
function snackReaction(speciesId: string, snackId: string, favSnack: string | null): SnackReaction {
  if (favSnack && snackId === favSnack) return "fav";
  const meta = SPECIES_META[speciesId as SpeciesId];
  if (!meta) return "neutral";
  if (meta.likes.includes(snackId)) return "like";
  if (meta.dislikes.includes(snackId)) return "dislike";
  return "neutral";
}

// Capture odds (percent). The client shows the same formula; the roll
// itself happens here.
function captureRate(opts: {
  rarity: Rarity;
  variant: number;
  correctCount: number;
  leadCha: number;
  lure: SnackReaction | null;
}): number {
  const base = { common: 65, rare: 45, epic: 25, legendary: 12 }[opts.rarity];
  let rate = base;
  if (opts.variant === 1) rate -= 5;
  if (opts.variant >= 2) rate -= 10;
  rate += Math.min(12, opts.correctCount * 1.5);
  rate += Math.min(8, opts.leadCha / 3);
  if (opts.lure === "fav") rate += 20;
  else if (opts.lure === "like") rate += 10;
  else if (opts.lure === "neutral") rate += 4;
  else if (opts.lure === "dislike") rate -= 10;
  return Math.max(5, Math.min(95, Math.round(rate)));
}

const statsObj = z.object({
  hp: z.number(),
  atk: z.number(),
  def: z.number(),
  spd: z.number(),
  cha: z.number(),
});

const petObj = z.object({
  id: z.number(),
  speciesId: z.string(),
  variant: z.number(),
  level: z.number(),
  exp: z.number(),
  isLead: z.boolean(),
  wornStage: z.number().nullable(),
  nickname: z.string().nullable(),
  personality: z.string(),
  stats: statsObj,
  favSnack: z.string(),
  affection: z.number(),
  // Language growth: English this pet has heard the player type.
  words: z.array(z.string()),
  // Subset of words not seen for 3+ days: the pet stutters on these again.
  staleWords: z.array(z.string()),
  phrases: z.array(z.string()),
});
type PetRow = typeof schema.pets.$inferSelect;

// Pets obtained before individuality existed have null roll columns; the
// fallback here is only a display guard — ensurePlayer backfills them.
function rowIndividual(p: PetRow): Individual {
  const meta = SPECIES_META[p.speciesId as SpeciesId];
  const mid = (k: StatKey) => {
    const r = meta?.stats[k] ?? [10, 10];
    return Math.round((r[0] + r[1]) / 2);
  };
  return {
    personality: p.personality ?? "cheerful",
    stats: {
      hp: p.statHp ?? mid("hp"),
      atk: p.statAtk ?? mid("atk"),
      def: p.statDef ?? mid("def"),
      spd: p.statSpd ?? mid("spd"),
      cha: p.statCha ?? mid("cha"),
    },
    favSnack: p.favSnack ?? meta?.likes[0] ?? "honey",
  };
}

const toPet = (
  p: PetRow,
  words: string[] = [],
  phrases: string[] = [],
  staleWords: string[] = [],
) => {
  const ind = rowIndividual(p);
  return {
    id: p.id,
    speciesId: p.speciesId,
    variant: p.variant,
    level: p.level,
    exp: p.exp,
    isLead: p.isLead === 1,
    wornStage: p.wornStage,
    nickname: p.nickname,
    personality: ind.personality,
    stats: ind.stats,
    favSnack: ind.favSnack,
    affection: p.affection,
    words,
    staleWords,
    phrases,
  };
};

function isStale(row: { learnedAt: Date; lastSeenAt: Date | null }, now: number): boolean {
  const seen = (row.lastSeenAt ?? row.learnedAt).getTime();
  return now - seen > STALE_MS;
}

async function loadSpeech(
  ctx: Ctx,
  petId: number,
): Promise<{ words: string[]; staleWords: string[]; phrases: string[] }> {
  const db = ctx.db<typeof schema>();
  const wordRows = await db.select().from(schema.petWords).where(eq(schema.petWords.petId, petId));
  const phraseRows = await db.select().from(schema.petPhrases).where(eq(schema.petPhrases.petId, petId));
  const now = Date.now();
  return {
    words: wordRows.map((r) => r.word).sort(),
    staleWords: wordRows
      .filter((r) => isStale(r, now))
      .map((r) => r.word)
      .sort(),
    phrases: phraseRows
      .sort((a, b) => a.learnedAt.getTime() - b.learnedAt.getTime())
      .map((r) => r.phrase),
  };
}

async function toPetFull(ctx: Ctx, p: PetRow) {
  const speech = await loadSpeech(ctx, p.id);
  return toPet(p, speech.words, speech.phrases, speech.staleWords);
}

// Extracts lowercase English word tokens (keeping contractions like don't).
function extractWords(text: string): string[] {
  const found = text.toLowerCase().replace(/[’‘]/g, "'").match(/[a-z]+(?:'[a-z]+)?/g) ?? [];
  return [...new Set(found.filter((w) => w.length <= 24))];
}

// Teaches a pet the English in the given sentences: new words join its
// vocabulary, known words get their freshness renewed (a stale word met
// again becomes fluent), and each sentence becomes a phrase it can
// parrot back.
async function learnEnglish(
  ctx: Ctx,
  petId: number,
  sentences: string[],
): Promise<{ newWords: string[]; revivedWords: string[] }> {
  const db = ctx.db<typeof schema>();
  const now = new Date();
  const wordRows = await db.select().from(schema.petWords).where(eq(schema.petWords.petId, petId));
  const known = new Map(wordRows.map((r) => [r.word, r]));
  const newWords: string[] = [];
  const revivedWords: string[] = [];
  const touched = new Set<string>();
  for (const sentence of sentences) {
    const phrase = sentence.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!phrase || extractWords(phrase).length === 0) continue;
    const phraseRows = await db
      .select()
      .from(schema.petPhrases)
      .where(eq(schema.petPhrases.petId, petId));
    if (!phraseRows.some((r) => r.phrase.toLowerCase() === phrase.toLowerCase())) {
      await db.insert(schema.petPhrases).values({ petId, phrase });
    }
    for (const word of extractWords(phrase)) {
      if (touched.has(word)) continue;
      touched.add(word);
      const row = known.get(word);
      if (!row) {
        newWords.push(word);
        await db.insert(schema.petWords).values({ petId, word, lastSeenAt: now });
      } else {
        if (isStale(row, now.getTime())) revivedWords.push(word);
        await db
          .update(schema.petWords)
          .set({ lastSeenAt: now })
          .where(and(eq(schema.petWords.petId, petId), eq(schema.petWords.word, word)));
      }
    }
  }
  return { newWords, revivedWords };
}

// Correctly answered choice questions don't teach new words (the player
// recognized English rather than producing it), but meeting known words
// again renews their freshness. Questions answered with a hint skill are
// never sent here — that is the skill's cost.
async function refreshExposure(
  ctx: Ctx,
  petId: number,
  sentences: string[],
): Promise<string[]> {
  const db = ctx.db<typeof schema>();
  const now = new Date();
  const wordRows = await db.select().from(schema.petWords).where(eq(schema.petWords.petId, petId));
  const known = new Map(wordRows.map((r) => [r.word, r]));
  const revivedWords: string[] = [];
  const touched = new Set<string>();
  for (const sentence of sentences) {
    for (const word of extractWords(sentence)) {
      if (touched.has(word)) continue;
      touched.add(word);
      const row = known.get(word);
      if (!row) continue;
      if (isStale(row, now.getTime())) revivedWords.push(word);
      await db
        .update(schema.petWords)
        .set({ lastSeenAt: now })
        .where(and(eq(schema.petWords.petId, petId), eq(schema.petWords.word, word)));
    }
  }
  return revivedWords;
}

const playerObj = z.object({
  stardust: z.number(),
  feed: z.number(),
  eggs: z.number(),
  balls: z.number(),
  pitySpecies: z.number(),
  pityAlt: z.number(),
  pityShiny: z.number(),
  battlesWon: z.number(),
  battlesPlayed: z.number(),
  canClaimDaily: z.boolean(),
});

function todayShanghai(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

type PlayerRow = typeof schema.playerState.$inferSelect;
function toPlayer(p: PlayerRow) {
  return {
    stardust: p.stardust,
    feed: p.feed,
    eggs: p.eggs,
    balls: p.balls,
    pitySpecies: p.pitySpecies,
    pityAlt: p.pityAlt,
    pityShiny: p.pityShiny,
    battlesWon: p.battlesWon,
    battlesPlayed: p.battlesPlayed,
    canClaimDaily: p.lastDaily !== todayShanghai(),
  };
}

async function addSnack(ctx: Ctx, snackId: string, amount: number) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.playerSnacks).where(eq(schema.playerSnacks.snackId, snackId));
  const cur = rows[0];
  if (cur) {
    await db
      .update(schema.playerSnacks)
      .set({ count: Math.max(0, cur.count + amount) })
      .where(eq(schema.playerSnacks.snackId, snackId));
  } else if (amount > 0) {
    await db.insert(schema.playerSnacks).values({ snackId, count: amount });
  }
}

async function snackCount(ctx: Ctx, snackId: string): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.playerSnacks).where(eq(schema.playerSnacks.snackId, snackId));
  return rows[0]?.count ?? 0;
}

// Creates the singleton player row (with the one-time onboarding grant:
// starter pet 苔团子, 1 egg, 3 balls, some stardust, feed and snacks) on
// first contact. Also backfills individuality rolls for pets obtained
// before stats/personalities existed.
async function ensurePlayer(ctx: Ctx): Promise<PlayerRow> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.playerState).where(eq(schema.playerState.id, 1));
  const existing = rows[0];
  if (existing) {
    const pets = await db.select().from(schema.pets);
    for (const pet of pets) {
      if (pet.personality === null || pet.statHp === null) {
        const ind = rollIndividual(pet.speciesId as SpeciesId);
        await db
          .update(schema.pets)
          .set({
            personality: ind.personality,
            statHp: ind.stats.hp,
            statAtk: ind.stats.atk,
            statDef: ind.stats.def,
            statSpd: ind.stats.spd,
            statCha: ind.stats.cha,
            favSnack: ind.favSnack,
          })
          .where(eq(schema.pets.id, pet.id));
      }
    }
    return existing;
  }
  const [player] = await db
    .insert(schema.playerState)
    .values({ id: 1, stardust: 100, feed: 3, eggs: 1, balls: 3 })
    .returning();
  if (!player) throw new Error("ensurePlayer: insert returned no rows");
  const ind = rollIndividual("taituan");
  await db.insert(schema.pets).values({
    speciesId: "taituan",
    variant: 0,
    level: 1,
    exp: 0,
    isLead: 1,
    personality: ind.personality,
    statHp: ind.stats.hp,
    statAtk: ind.stats.atk,
    statDef: ind.stats.def,
    statSpd: ind.stats.spd,
    statCha: ind.stats.cha,
    favSnack: ind.favSnack,
  });
  await db.insert(schema.collection).values({ speciesId: "taituan", variant: 0 });
  await addSnack(ctx, "grass", 2);
  await addSnack(ctx, "honey", 1);
  return player;
}

async function unlockCollection(ctx: Ctx, speciesId: string, variant: number) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.collection);
  if (!rows.some((r) => r.speciesId === speciesId && r.variant === variant)) {
    await db.insert(schema.collection).values({ speciesId, variant });
  }
}

async function addShards(ctx: Ctx, speciesId: string, amount: number) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.petShards).where(eq(schema.petShards.speciesId, speciesId));
  const cur = rows[0];
  if (cur) {
    await db
      .update(schema.petShards)
      .set({ shards: cur.shards + amount })
      .where(eq(schema.petShards.speciesId, speciesId));
  } else {
    await db.insert(schema.petShards).values({ speciesId, shards: amount });
  }
}

// Grants exp (and affection) to a pet, recomputing its level.
async function grantGrowth(
  ctx: Ctx,
  pet: PetRow,
  expGain: number,
  affectionGain: number,
): Promise<PetRow> {
  const db = ctx.db<typeof schema>();
  const exp = pet.exp + expGain;
  const level = Math.min(MAX_LEVEL, 1 + Math.floor(exp / EXP_PER_LEVEL));
  const [updated] = await db
    .update(schema.pets)
    .set({
      exp,
      level,
      affection: Math.max(0, Math.min(100, pet.affection + affectionGain)),
    })
    .where(eq(schema.pets.id, pet.id))
    .returning();
  if (!updated) throw new Error("grantGrowth: update returned no rows");
  return updated;
}

async function getPetOrThrow(ctx: Ctx, petId: number): Promise<PetRow> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.pets).where(eq(schema.pets.id, petId));
  const pet = rows[0];
  if (!pet) throw new Error("找不到这只宠物");
  return pet;
}

const stateResponse = z.object({
  player: playerObj,
  pets: z.array(petObj),
  shards: z.array(z.object({ speciesId: z.string(), shards: z.number() })),
  collection: z.array(z.object({ speciesId: z.string(), variant: z.number() })),
  wrong: z.array(
    z.object({ questionId: z.string(), mode: z.string(), wrongCount: z.number() }),
  ),
  snacks: z.array(z.object({ snackId: z.string(), count: z.number() })),
});

// ================= arena helpers =================
// Async player-vs-player scaffold. Built-in opponents are official
// sparring partners (is_npc = 1, always labelled 官方陪练 in the UI),
// never disguised as real players; the tables are shaped so a public
// deployment can share them across real users later.
type ArenaPlayerRow = typeof schema.arenaPlayers.$inferSelect;

const arenaPlayerObj = z.object({
  id: z.string(),
  nickname: z.string(),
  isNpc: z.boolean(),
  isSelf: z.boolean(),
  avatarSpeciesId: z.string(),
  avatarVariant: z.number(),
  avatarPetId: z.number().nullable(),
  leadSpeciesId: z.string(),
  leadVariant: z.number(),
  leadLevel: z.number(),
  leadPersonality: z.string(),
  stats: statsObj,
  effStats: statsObj,
  vocabCount: z.number(),
  rating: z.number(),
  wins: z.number(),
  losses: z.number(),
});

function toArenaPlayer(r: ArenaPlayerRow) {
  const ind: Individual = {
    personality: r.leadPersonality,
    stats: { hp: r.statHp, atk: r.statAtk, def: r.statDef, spd: r.statSpd, cha: r.statCha },
    favSnack: "honey",
  };
  return {
    id: r.id,
    nickname: r.nickname,
    isNpc: r.isNpc === 1,
    isSelf: r.isSelf === 1,
    avatarSpeciesId: r.avatarSpeciesId,
    avatarVariant: r.avatarVariant,
    avatarPetId: r.avatarPetId,
    leadSpeciesId: r.leadSpeciesId,
    leadVariant: r.leadVariant,
    leadLevel: r.leadLevel,
    leadPersonality: r.leadPersonality,
    stats: ind.stats,
    effStats: effectiveStats(ind, r.leadLevel, r.leadVariant),
    vocabCount: r.vocabCount,
    rating: r.rating,
    wins: r.wins,
    losses: r.losses,
  };
}

const NPC_ROSTER: {
  id: string;
  nickname: string;
  speciesId: SpeciesId;
  variant: number;
  level: number;
  personality: string;
  stats: Record<StatKey, number>;
  vocabCount: number;
  rating: number;
  wins: number;
  losses: number;
}[] = [
  { id: "NPC-001", nickname: "陪练·芽芽", speciesId: "taituan", variant: 0, level: 2, personality: "gentle", stats: { hp: 108, atk: 14, def: 10, spd: 6, cha: 14 }, vocabCount: 5, rating: 820, wins: 12, losses: 20 },
  { id: "NPC-002", nickname: "陪练·电电", speciesId: "dianer", variant: 0, level: 4, personality: "brave", stats: { hp: 86, atk: 17, def: 6, spd: 21, cha: 15 }, vocabCount: 18, rating: 950, wins: 25, losses: 22 },
  { id: "NPC-003", nickname: "陪练·泡泡", speciesId: "paopao", variant: 1, level: 6, personality: "cheerful", stats: { hp: 132, atk: 20, def: 10, spd: 8, cha: 18 }, vocabCount: 35, rating: 1080, wins: 40, losses: 30 },
  { id: "NPC-004", nickname: "陪练·影影", speciesId: "yingmao", variant: 1, level: 9, personality: "timid", stats: { hp: 104, atk: 27, def: 8, spd: 22, cha: 16 }, vocabCount: 58, rating: 1240, wins: 61, losses: 38 },
  { id: "NPC-005", nickname: "陪练·雷雷", speciesId: "leiting", variant: 2, level: 12, personality: "stubborn", stats: { hp: 112, atk: 29, def: 9, spd: 23, cha: 13 }, vocabCount: 84, rating: 1420, wins: 88, losses: 41 },
  { id: "NPC-006", nickname: "陪练·月月", speciesId: "yueguang", variant: 2, level: 15, personality: "curious", stats: { hp: 124, atk: 29, def: 12, spd: 19, cha: 25 }, vocabCount: 118, rating: 1620, wins: 130, losses: 35 },
];

// Seeds the official sparring partners once and creates / re-syncs the
// local player's arena profile from their real lead pet.
async function ensureArena(ctx: Ctx): Promise<ArenaPlayerRow> {
  const db = ctx.db<typeof schema>();
  await ensurePlayer(ctx);
  const npcs = await db
    .select()
    .from(schema.arenaPlayers)
    .where(eq(schema.arenaPlayers.isNpc, 1));
  if (npcs.length === 0) {
    for (const n of NPC_ROSTER) {
      await db.insert(schema.arenaPlayers).values({
        id: n.id,
        nickname: n.nickname,
        isNpc: 1,
        isSelf: 0,
        avatarSpeciesId: n.speciesId,
        avatarVariant: n.variant,
        leadSpeciesId: n.speciesId,
        leadVariant: n.variant,
        leadLevel: n.level,
        leadPersonality: n.personality,
        statHp: n.stats.hp,
        statAtk: n.stats.atk,
        statDef: n.stats.def,
        statSpd: n.stats.spd,
        statCha: n.stats.cha,
        vocabCount: n.vocabCount,
        rating: n.rating,
        wins: n.wins,
        losses: n.losses,
      });
    }
  }
  const allPets = await db.select().from(schema.pets);
  const lead = allPets.find((p) => p.isLead === 1) ?? allPets[0];
  if (!lead) throw new Error("你还没有宠物，先去孵化一颗蛋吧");
  const ind = rowIndividual(lead);
  const vocab = await db
    .select()
    .from(schema.petWords)
    .where(eq(schema.petWords.petId, lead.id));
  const selfRows = await db
    .select()
    .from(schema.arenaPlayers)
    .where(eq(schema.arenaPlayers.isSelf, 1));
  const self = selfRows[0];
  const snapshot = {
    leadSpeciesId: lead.speciesId,
    leadVariant: lead.variant,
    leadLevel: lead.level,
    leadPersonality: ind.personality,
    statHp: ind.stats.hp,
    statAtk: ind.stats.atk,
    statDef: ind.stats.def,
    statSpd: ind.stats.spd,
    statCha: ind.stats.cha,
    vocabCount: vocab.length,
  };
  if (!self) {
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    const [created] = await db
      .insert(schema.arenaPlayers)
      .values({
        id: `YY-${suffix}`,
        nickname: "咿呀训练家",
        isNpc: 0,
        isSelf: 1,
        avatarSpeciesId: lead.speciesId,
        avatarVariant: lead.variant,
        avatarPetId: lead.id,
        ...snapshot,
        rating: 1000,
        wins: 0,
        losses: 0,
      })
      .returning();
    if (!created) throw new Error("ensureArena: profile insert returned no rows");
    return created;
  }
  // Re-sync the lead snapshot; keep the chosen avatar if that pet is
  // still owned, otherwise fall back to the lead pet.
  const avatarPet = self.avatarPetId
    ? allPets.find((p) => p.id === self.avatarPetId)
    : undefined;
  const [updated] = await db
    .update(schema.arenaPlayers)
    .set({
      ...snapshot,
      avatarSpeciesId: avatarPet ? avatarPet.speciesId : lead.speciesId,
      avatarVariant: avatarPet ? avatarPet.variant : lead.variant,
      avatarPetId: avatarPet ? avatarPet.id : lead.id,
    })
    .where(eq(schema.arenaPlayers.id, self.id))
    .returning();
  if (!updated) throw new Error("ensureArena: profile update returned no rows");
  return updated;
}

export const Actions = {
  getState: defineAction({
    description:
      "Returns the full game state: currencies, balls and pity counters, owned pet individuals (with rolled stats, personality, favorite snack and vocabulary), evolution shards, collection unlocks, the wrong-question pool and the snack inventory.",
    request: z.object({}),
    response: stateResponse,
    handler: async (ctx): Promise<z.infer<typeof stateResponse>> => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const pets = await db.select().from(schema.pets);
      const shards = await db.select().from(schema.petShards);
      const coll = await db.select().from(schema.collection);
      const wrong = await db.select().from(schema.wrongQuestions);
      const snacks = await db.select().from(schema.playerSnacks);
      const wordRows = await db.select().from(schema.petWords);
      const phraseRows = await db.select().from(schema.petPhrases);
      const wordsByPet = new Map<number, string[]>();
      const staleByPet = new Map<number, string[]>();
      const nowMs = Date.now();
      for (const r of wordRows) {
        const list = wordsByPet.get(r.petId) ?? [];
        list.push(r.word);
        wordsByPet.set(r.petId, list);
        if (isStale(r, nowMs)) {
          const stale = staleByPet.get(r.petId) ?? [];
          stale.push(r.word);
          staleByPet.set(r.petId, stale);
        }
      }
      const phrasesByPet = new Map<number, string[]>();
      for (const r of [...phraseRows].sort((a, b) => a.learnedAt.getTime() - b.learnedAt.getTime())) {
        const list = phrasesByPet.get(r.petId) ?? [];
        list.push(r.phrase);
        phrasesByPet.set(r.petId, list);
      }
      return {
        player: toPlayer(player),
        pets: pets.map((p) =>
          toPet(
            p,
            (wordsByPet.get(p.id) ?? []).sort(),
            phrasesByPet.get(p.id) ?? [],
            (staleByPet.get(p.id) ?? []).sort(),
          ),
        ),
        shards: shards.map((s) => ({ speciesId: s.speciesId, shards: s.shards })),
        collection: coll.map((c) => ({ speciesId: c.speciesId, variant: c.variant })),
        wrong: wrong
          .map((w) => ({ questionId: w.questionId, mode: w.mode, wrongCount: w.wrongCount }))
          .sort((a, b) => b.wrongCount - a.wrongCount),
        snacks: snacks
          .filter((s) => s.count > 0)
          .map((s) => ({ snackId: s.snackId, count: s.count })),
      };
    },
  }),

  claimDaily: defineAction({
    description: "Claims the once-per-day bonus (40 stardust, 2 pet feed and 1 capture ball).",
    request: z.object({}),
    response: z.object({ player: playerObj }),
    handler: async (ctx): Promise<{ player: z.infer<typeof playerObj> }> => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const today = todayShanghai();
      if (player.lastDaily === today) throw new Error("今天的每日奖励已经领过了");
      const [updated] = await db
        .update(schema.playerState)
        .set({
          stardust: player.stardust + 40,
          feed: player.feed + 2,
          balls: player.balls + 1,
          lastDaily: today,
        })
        .where(eq(schema.playerState.id, 1))
        .returning();
      if (!updated) throw new Error("claimDaily: update returned no rows");
      ctx.invalidateQueries();
      return { player: toPlayer(updated) };
    },
  }),

  finishBattle: defineAction({
    description:
      "Settles a finished battle in the zone the player chose: grants stardust/feed (plus possible egg, ball and snack drops) scaled by that zone, records wrong questions into the review pool, removes mastered ones, teaches the lead pet the English typed correctly, renews freshness of known words met in correctly answered choice questions (hint-skill questions excluded by the client), counts frontier wins toward zone unlocks and reports any newly unlocked zone.",
    request: z.object({
      mode: z.enum(["listening", "speed", "dialogue", "review"]),
      won: z.boolean(),
      correctCount: z.number().int().min(0).max(12),
      wrong: z.array(z.object({ id: z.string().min(1).max(40), mode: z.string().min(1).max(20) })).max(12),
      masteredIds: z.array(z.string().min(1).max(40)).max(12),
      leadPetId: z.number().int().positive().optional(),
      learnedPhrases: z.array(z.string().min(1).max(80)).max(12).optional(),
      exposedPhrases: z.array(z.string().min(1).max(160)).max(12).optional(),
      enemySpeciesId: z.string().max(40).optional(),
      zoneTier: z.number().int().min(0).max(4).optional(),
    }),
    response: z.object({
      rewards: z.object({
        stardust: z.number(),
        feed: z.number(),
        eggDropped: z.boolean(),
        ballDropped: z.boolean(),
        snackDropped: z.string().nullable(),
      }),
      player: playerObj,
      newWords: z.array(z.string()),
      revivedWords: z.array(z.string()),
      zoneTier: z.number(),
      frontierWin: z.boolean(),
      unlockedZone: z.number().nullable(),
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      // The zone was the player's choice; rewards only ever pay out at
      // a zone their progress has actually unlocked.
      const progressBefore = await loadProgress(ctx, player);
      const highestBefore = highestUnlockedTier(progressBefore);
      const zoneTier = Math.max(0, Math.min(args.zoneTier ?? 0, highestBefore));
      const zone = zoneDef(zoneTier);
      let leadRow: PetRow | undefined;
      if (args.leadPetId) {
        const leadRows = await db.select().from(schema.pets).where(eq(schema.pets.id, args.leadPetId));
        leadRow = leadRows[0];
      }
      // Only wins at the frontier (the highest unlocked zone) count
      // toward unlocking the next zone — crushing old ground is for
      // fun and basic materials, it cannot farm new content open.
      const frontierWin = args.won && zoneTier >= highestBefore;
      let stardust: number;
      let feedAmt: number;
      if (args.mode === "review") {
        stardust = 6 + args.masteredIds.length * 4;
        feedAmt = args.masteredIds.length > 0 ? 1 : 0;
      } else if (args.won) {
        stardust = Math.round((40 + args.correctCount * 2) * zone.rewardMult);
        feedAmt = 2 + Math.floor(zoneTier / 2);
      } else {
        stardust = Math.round((10 + args.correctCount * 2) * zone.rewardMult);
        feedAmt = 1;
      }
      const eggDropped =
        args.won && args.mode !== "review" && Math.random() < 0.18 + zoneTier * 0.05;
      const ballDropped =
        args.won && args.mode !== "review" && Math.random() < 0.3 + zoneTier * 0.04;
      // Winning sometimes shakes loose a snack — often one the wild pet
      // itself loved carrying around.
      let snackDropped: string | null = null;
      if (args.won && args.mode !== "review" && Math.random() < 0.4 + zoneTier * 0.05) {
        const enemyMeta = args.enemySpeciesId
          ? SPECIES_META[args.enemySpeciesId as SpeciesId]
          : undefined;
        snackDropped =
          enemyMeta && Math.random() < 0.6 ? pick(enemyMeta.likes) : pick(SNACK_IDS);
        await addSnack(ctx, snackDropped, 1);
      }
      const [updated] = await db
        .update(schema.playerState)
        .set({
          stardust: player.stardust + stardust,
          feed: player.feed + feedAmt,
          eggs: player.eggs + (eggDropped ? 1 : 0),
          balls: player.balls + (ballDropped ? 1 : 0),
          battlesPlayed: player.battlesPlayed + 1,
          battlesWon: player.battlesWon + (frontierWin ? 1 : 0),
        })
        .where(eq(schema.playerState.id, 1))
        .returning();
      if (!updated) throw new Error("finishBattle: update returned no rows");
      for (const w of args.wrong) {
        const rows = await db
          .select()
          .from(schema.wrongQuestions)
          .where(eq(schema.wrongQuestions.questionId, w.id));
        const cur = rows[0];
        if (cur) {
          await db
            .update(schema.wrongQuestions)
            .set({ wrongCount: cur.wrongCount + 1, lastWrongAt: new Date() })
            .where(eq(schema.wrongQuestions.questionId, w.id));
        } else {
          await db.insert(schema.wrongQuestions).values({ questionId: w.id, mode: w.mode, wrongCount: 1 });
        }
      }
      for (const id of args.masteredIds) {
        await db.delete(schema.wrongQuestions).where(eq(schema.wrongQuestions.questionId, id));
      }
      // The lead pet was beside you the whole fight: it memorizes the
      // English you typed correctly, word by word; known words met in
      // correctly answered choice questions stay fresh. Winning together
      // brings you a little closer.
      let newWords: string[] = [];
      let revivedWords: string[] = [];
      if (args.leadPetId && leadRow) {
        if (args.learnedPhrases && args.learnedPhrases.length > 0) {
          const learned = await learnEnglish(ctx, args.leadPetId, args.learnedPhrases);
          newWords = learned.newWords;
          revivedWords = [...revivedWords, ...learned.revivedWords];
        }
        if (args.exposedPhrases && args.exposedPhrases.length > 0) {
          const revived = await refreshExposure(ctx, args.leadPetId, args.exposedPhrases);
          revivedWords = [...new Set([...revivedWords, ...revived])];
        }
        if (args.won) await grantGrowth(ctx, leadRow, 0, 1);
      }
      // Did this battle open a new zone? (frontier win, new words, or a
      // capture just before settling can all tip progress over.)
      const progressAfter = await loadProgress(ctx, updated);
      const highestAfter = highestUnlockedTier(progressAfter);
      ctx.invalidateQueries();
      return {
        rewards: { stardust, feed: feedAmt, eggDropped, ballDropped, snackDropped },
        player: toPlayer(updated),
        newWords,
        revivedWords,
        zoneTier,
        frontierWin,
        unlockedZone: highestAfter > highestBefore ? highestAfter : null,
      };
    },
  }),

  startEncounter: defineAction({
    description:
      "Rolls the wild pet for a battle in the zone the player chose (validated against their unlock progress): species pool, variant odds and level all come from that zone — low zones hold common pets, high zones hold epic/legendary and more alt/shiny. Stores the full individual roll for capture and returns what the player can see plus its battle numbers.",
    request: z.object({
      zoneTier: z.number().int().min(0).max(4),
      leadPetId: z.number().int().positive().optional(),
    }),
    response: z.object({
      encounterId: z.number(),
      speciesId: z.string(),
      rarity: z.enum(["common", "rare", "epic", "legendary"]),
      variant: z.number(),
      level: z.number(),
      maxHp: z.number(),
      atk: z.number(),
      def: z.number(),
      zoneTier: z.number(),
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const progress = await loadProgress(ctx, player);
      if (!zoneUnlocked(args.zoneTier, progress)) {
        throw new Error("这个区域还没解锁，先在已解锁的区域积累进度");
      }
      const tier = args.zoneTier;
      const zone = zoneDef(tier);
      const w = zone.rarityWeights;
      const totalWeight = w.common + w.rare + w.epic + w.legendary;
      let roll = Math.random() * totalWeight;
      let rarity: Rarity = "common";
      for (const r of ["common", "rare", "epic", "legendary"] as Rarity[]) {
        if (roll < w[r]) {
          rarity = r;
          break;
        }
        roll -= w[r];
      }
      const pool = (Object.keys(SPECIES_RARITY) as SpeciesId[]).filter(
        (id) => SPECIES_RARITY[id] === rarity,
      );
      const speciesId = pick(pool);
      // Wild variant roll: mostly normal, alt uncommon, shiny a real
      // event — all likelier in higher zones.
      const vr = Math.random();
      const variant = vr < zone.shinyChance ? 2 : vr < zone.shinyChance + zone.altChance ? 1 : 0;
      const level = randInt(zone.enemyLevel[0], zone.enemyLevel[1]);
      const ind = rollIndividual(speciesId);
      const [enc] = await db
        .insert(schema.wildEncounters)
        .values({
          speciesId,
          variant,
          level,
          difficulty: tier >= 3 ? "hard" : tier >= 1 ? "normal" : "easy",
          personality: ind.personality,
          statHp: ind.stats.hp,
          statAtk: ind.stats.atk,
          statDef: ind.stats.def,
          statSpd: ind.stats.spd,
          statCha: ind.stats.cha,
          favSnack: ind.favSnack,
          status: "open",
        })
        .returning();
      if (!enc) throw new Error("startEncounter: insert returned no rows");
      const eff = effectiveStats(ind, level, variant);
      // Battle HP is scaled below the pet's stat HP: a battle is 10
      // questions and one correct answer deals roughly attack x quality,
      // so full stat HP could not be emptied even answering 8-10
      // correctly. Higher zones scale closer to full HP; running out of
      // questions falls back to a remaining-HP decision client-side.
      // Crushing a low zone multiplies damage client-side, so old ground
      // still falls in a hit or two.
      return {
        encounterId: enc.id,
        speciesId,
        rarity,
        variant,
        level,
        maxHp: Math.round(eff.hp * zone.hpScale),
        atk: Math.round(eff.atk * zone.atkScale),
        def: eff.def,
        zoneTier: tier,
      };
    },
  }),

  attemptCapture: defineAction({
    description:
      "Throws one 咿呀球 at the defeated wild pet of an open encounter, optionally with a snack lure. Rolls capture odds from rarity, variant, how cleanly the battle was won, the lead pet's charm and the lure's appeal; on success the exact rolled individual joins the team, on failure it may wake up and flee.",
    request: z.object({
      encounterId: z.number().int().positive(),
      correctCount: z.number().int().min(0).max(12),
      leadPetId: z.number().int().positive().optional(),
      lureSnackId: z.string().max(40).optional(),
    }),
    response: z.object({
      captured: z.boolean(),
      fled: z.boolean(),
      rate: z.number(),
      ballsLeft: z.number(),
      pet: petObj.nullable(),
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const encRows = await db
        .select()
        .from(schema.wildEncounters)
        .where(eq(schema.wildEncounters.id, args.encounterId));
      const enc = encRows[0];
      if (!enc || enc.status !== "open") throw new Error("这只野生宠物已经不在了");
      if (player.balls < 1) throw new Error("没有咿呀球了：去补给站买几个，或者打赢战斗碰碰运气掉落");

      let lure: SnackReaction | null = null;
      if (args.lureSnackId) {
        if ((await snackCount(ctx, args.lureSnackId)) < 1) {
          throw new Error("背包里没有这个零食了");
        }
        lure = snackReaction(enc.speciesId, args.lureSnackId, enc.favSnack);
        await addSnack(ctx, args.lureSnackId, -1);
      }

      let leadCha = 0;
      if (args.leadPetId) {
        const leadRows = await db.select().from(schema.pets).where(eq(schema.pets.id, args.leadPetId));
        const lead = leadRows[0];
        if (lead) {
          leadCha = effectiveStats(rowIndividual(lead), lead.level, lead.variant).cha;
        }
      }

      const rarity = SPECIES_RARITY[enc.speciesId as SpeciesId] ?? "common";
      const rate = captureRate({
        rarity,
        variant: enc.variant,
        correctCount: args.correctCount,
        leadCha,
        lure,
      });

      const [updatedPlayer] = await db
        .update(schema.playerState)
        .set({ balls: player.balls - 1 })
        .where(eq(schema.playerState.id, 1))
        .returning();
      if (!updatedPlayer) throw new Error("attemptCapture: player update returned no rows");

      const captured = Math.random() * 100 < rate;
      if (captured) {
        const [created] = await db
          .insert(schema.pets)
          .values({
            speciesId: enc.speciesId,
            variant: enc.variant,
            level: enc.level,
            // Start its exp at the bottom of its wild level.
            exp: (enc.level - 1) * EXP_PER_LEVEL,
            isLead: 0,
            personality: enc.personality,
            statHp: enc.statHp,
            statAtk: enc.statAtk,
            statDef: enc.statDef,
            statSpd: enc.statSpd,
            statCha: enc.statCha,
            favSnack: enc.favSnack,
            affection: lure === "fav" ? 10 : lure === "like" ? 5 : 0,
          })
          .returning();
        if (!created) throw new Error("attemptCapture: pet insert returned no rows");
        await unlockCollection(ctx, enc.speciesId, enc.variant);
        await db
          .update(schema.wildEncounters)
          .set({ status: "captured" })
          .where(eq(schema.wildEncounters.id, enc.id));
        ctx.invalidateQueries();
        return {
          captured: true,
          fled: false,
          rate,
          ballsLeft: updatedPlayer.balls,
          pet: toPet(created),
        };
      }

      // Broke free — it may wake up and bolt, likelier the rarer it is.
      const fleeChance =
        rarity === "legendary" ? 0.45 : rarity === "epic" ? 0.35 : rarity === "rare" ? 0.28 : 0.2;
      const fled = Math.random() < fleeChance;
      if (fled) {
        await db
          .update(schema.wildEncounters)
          .set({ status: "fled" })
          .where(eq(schema.wildEncounters.id, enc.id));
      }
      ctx.invalidateQueries();
      return { captured: false, fled, rate, ballsLeft: updatedPlayer.balls, pet: null };
    },
  }),

  skipCapture: defineAction({
    description: "Lets the defeated wild pet go, closing its encounter without a capture attempt.",
    request: z.object({ encounterId: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<{ ok: true }> => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      await db
        .update(schema.wildEncounters)
        .set({ status: "skipped" })
        .where(eq(schema.wildEncounters.id, args.encounterId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  buyEgg: defineAction({
    description: "Buys one pet egg for 150 stardust.",
    request: z.object({}),
    response: z.object({ player: playerObj }),
    handler: async (ctx): Promise<{ player: z.infer<typeof playerObj> }> => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      if (player.stardust < EGG_COST) throw new Error(`星尘不足：孵化一颗蛋需要 ${EGG_COST} 星尘`);
      const [updated] = await db
        .update(schema.playerState)
        .set({ stardust: player.stardust - EGG_COST, eggs: player.eggs + 1 })
        .where(eq(schema.playerState.id, 1))
        .returning();
      if (!updated) throw new Error("buyEgg: update returned no rows");
      ctx.invalidateQueries();
      return { player: toPlayer(updated) };
    },
  }),

  buyBall: defineAction({
    description: "Buys one 咿呀球 capture ball for 40 stardust.",
    request: z.object({}),
    response: z.object({ player: playerObj }),
    handler: async (ctx): Promise<{ player: z.infer<typeof playerObj> }> => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      if (player.stardust < BALL_PRICE) {
        throw new Error(`星尘不足：一颗咿呀球需要 ${BALL_PRICE} 星尘，打赢战斗也有机会掉落`);
      }
      const [updated] = await db
        .update(schema.playerState)
        .set({ stardust: player.stardust - BALL_PRICE, balls: player.balls + 1 })
        .where(eq(schema.playerState.id, 1))
        .returning();
      if (!updated) throw new Error("buyBall: update returned no rows");
      ctx.invalidateQueries();
      return { player: toPlayer(updated) };
    },
  }),

  buySnack: defineAction({
    description: "Buys one snack with stardust into the snack inventory.",
    request: z.object({ snackId: z.string().min(1).max(40) }),
    response: z.object({
      player: playerObj,
      snacks: z.array(z.object({ snackId: z.string(), count: z.number() })),
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const price = SNACK_PRICE[args.snackId];
      if (price === undefined) throw new Error("没有这种零食");
      if (player.stardust < price) throw new Error(`星尘不足：这个零食需要 ${price} 星尘`);
      const [updated] = await db
        .update(schema.playerState)
        .set({ stardust: player.stardust - price })
        .where(eq(schema.playerState.id, 1))
        .returning();
      if (!updated) throw new Error("buySnack: update returned no rows");
      await addSnack(ctx, args.snackId, 1);
      const snacks = await db.select().from(schema.playerSnacks);
      ctx.invalidateQueries();
      return {
        player: toPlayer(updated),
        snacks: snacks
          .filter((s) => s.count > 0)
          .map((s) => ({ snackId: s.snackId, count: s.count })),
      };
    },
  }),

  hatch: defineAction({
    description:
      "Hatches one egg with server-side gacha rolls: species rarity (55/30/11/4) and variant (normal/alt/shiny) with pity counters (epic+ within 20, alt+ within 30, shiny within 80). A new species hatches as a fresh individual with rolled stats and personality; a higher variant upgrades the best owned individual of that species; a duplicate at or below hatches as a new individual too, so the player can compare it with the owned ones and release either for evolution shards (shardsGained is that release value).",
    request: z.object({}),
    response: z.object({
      speciesId: z.string(),
      rarity: z.enum(["common", "rare", "epic", "legendary"]),
      variant: z.number(),
      outcome: z.enum(["new", "variant_up", "duplicate"]),
      shardsGained: z.number(),
      pet: petObj.nullable(),
      player: playerObj,
    }),
    handler: async (ctx) => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      if (player.eggs < 1) throw new Error("没有精灵蛋了：打赢战斗有机会掉落，也可以用星尘购买");

      // --- species rarity roll (with pity) ---
      let rarity: Rarity;
      if (player.pitySpecies + 1 >= PITY_SPECIES) {
        rarity = Math.random() < 0.15 ? "legendary" : "epic";
      } else {
        const r = Math.random();
        rarity = r < 0.55 ? "common" : r < 0.85 ? "rare" : r < 0.96 ? "epic" : "legendary";
      }
      const pitySpecies = rarity === "epic" || rarity === "legendary" ? 0 : player.pitySpecies + 1;

      // --- variant roll (with pity) ---
      let variant: number;
      if (player.pityShiny + 1 >= PITY_SHINY) {
        variant = 2;
      } else if (player.pityAlt + 1 >= PITY_ALT) {
        variant = Math.random() < 0.2 ? 2 : 1;
      } else {
        const r = Math.random();
        variant = r < 0.84 ? 0 : r < 0.97 ? 1 : 2;
      }
      const pityAlt = variant >= 1 ? 0 : player.pityAlt + 1;
      const pityShiny = variant >= 2 ? 0 : player.pityShiny + 1;

      // --- species pick within rarity ---
      const pool = (Object.keys(SPECIES_RARITY) as SpeciesId[]).filter(
        (id) => SPECIES_RARITY[id] === rarity,
      );
      const speciesId = pick(pool);

      const [updatedPlayer] = await db
        .update(schema.playerState)
        .set({ eggs: player.eggs - 1, pitySpecies, pityAlt, pityShiny })
        .where(eq(schema.playerState.id, 1))
        .returning();
      if (!updatedPlayer) throw new Error("hatch: player update returned no rows");

      const owned = await db.select().from(schema.pets).where(eq(schema.pets.speciesId, speciesId));
      const best = [...owned].sort((a, b) => b.variant - a.variant || b.level - a.level)[0];
      let outcome: "new" | "variant_up" | "duplicate";
      let shardsGained = 0;
      let pet: z.infer<typeof petObj> | null = null;

      if (best && variant > best.variant) {
        const [up] = await db
          .update(schema.pets)
          .set({ variant })
          .where(eq(schema.pets.id, best.id))
          .returning();
        if (!up) throw new Error("hatch: pet update returned no rows");
        await unlockCollection(ctx, speciesId, variant);
        outcome = "variant_up";
        pet = await toPetFull(ctx, up);
      } else {
        // New species, or a duplicate of an owned one: either way a fresh
        // individual hatches. A duplicate is no longer auto-shredded into
        // shards — the player compares it with the owned ones first and
        // releases whichever they don't keep (shardsGained is what
        // releasing this new one would pay).
        const ind = rollIndividual(speciesId);
        const [created] = await db
          .insert(schema.pets)
          .values({
            speciesId,
            variant,
            level: 1,
            exp: 0,
            isLead: 0,
            personality: ind.personality,
            statHp: ind.stats.hp,
            statAtk: ind.stats.atk,
            statDef: ind.stats.def,
            statSpd: ind.stats.spd,
            statCha: ind.stats.cha,
            favSnack: ind.favSnack,
          })
          .returning();
        if (!created) throw new Error("hatch: pet insert returned no rows");
        await unlockCollection(ctx, speciesId, variant);
        outcome = best ? "duplicate" : "new";
        if (best) {
          const base = variant === 2 ? 20 : variant === 1 ? 8 : 3;
          shardsGained = base * RARITY_MULT[rarity];
        }
        pet = toPet(created);
      }

      ctx.invalidateQueries();
      return {
        speciesId,
        rarity,
        variant,
        outcome,
        shardsGained,
        pet,
        player: toPlayer(updatedPlayer),
      };
    },
  }),

  feedPet: defineAction({
    description: "Feeds one pet one portion of pet feed: +12 exp and +1 affection, level rises every 30 exp up to level 20.",
    request: z.object({ petId: z.number().int().positive() }),
    response: z.object({ pet: petObj, player: playerObj }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      if (player.feed < 1) throw new Error("宠物粮不够了：打一场战斗就能拿到");
      const pet = await getPetOrThrow(ctx, args.petId);
      if (pet.level >= MAX_LEVEL) throw new Error("已经满级了");
      const updatedPet = await grantGrowth(ctx, pet, FEED_EXP, 1);
      const [updatedPlayer] = await db
        .update(schema.playerState)
        .set({ feed: player.feed - 1 })
        .where(eq(schema.playerState.id, 1))
        .returning();
      if (!updatedPlayer) throw new Error("feedPet: update returned no rows");
      ctx.invalidateQueries();
      return { pet: await toPetFull(ctx, updatedPet), player: toPlayer(updatedPlayer) };
    },
  }),

  feedSnack: defineAction({
    description:
      "Feeds one pet a snack from the inventory. Its personal favorite gives triple exp and +8 affection, a species-liked snack double exp and +4, a neutral one base exp and +2; a disliked snack is refused and not consumed.",
    request: z.object({
      petId: z.number().int().positive(),
      snackId: z.string().min(1).max(40),
    }),
    response: z.object({
      reaction: z.enum(["fav", "like", "neutral", "dislike"]),
      expGained: z.number(),
      pet: petObj,
      snacks: z.array(z.object({ snackId: z.string(), count: z.number() })),
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      if (SNACK_PRICE[args.snackId] === undefined) throw new Error("没有这种零食");
      if ((await snackCount(ctx, args.snackId)) < 1) throw new Error("背包里没有这个零食了");
      const pet = await getPetOrThrow(ctx, args.petId);
      const reaction = snackReaction(pet.speciesId, args.snackId, pet.favSnack);
      if (reaction === "dislike") {
        // Refused: the snack stays in the bag, only pride is hurt.
        const snacks = await db.select().from(schema.playerSnacks);
        return {
          reaction,
          expGained: 0,
          pet: await toPetFull(ctx, pet),
          snacks: snacks
            .filter((s) => s.count > 0)
            .map((s) => ({ snackId: s.snackId, count: s.count })),
        };
      }
      const expGained = SNACK_EXP * (reaction === "fav" ? 3 : reaction === "like" ? 2 : 1);
      const affectionGain = reaction === "fav" ? 8 : reaction === "like" ? 4 : 2;
      await addSnack(ctx, args.snackId, -1);
      const updatedPet = await grantGrowth(ctx, pet, expGained, affectionGain);
      const snacks = await db.select().from(schema.playerSnacks);
      ctx.invalidateQueries();
      return {
        reaction,
        expGained,
        pet: await toPetFull(ctx, updatedPet),
        snacks: snacks
          .filter((s) => s.count > 0)
          .map((s) => ({ snackId: s.snackId, count: s.count })),
      };
    },
  }),

  devourPet: defineAction({
    description:
      "A carnivore pet devours another owned pet whole: big exp (doubled when the victim is its favorite prey species) and affection. The lead pet and the player's last pet can never be eaten.",
    request: z.object({
      predatorId: z.number().int().positive(),
      preyPetId: z.number().int().positive(),
    }),
    response: z.object({
      expGained: z.number(),
      favoritePrey: z.boolean(),
      pet: petObj,
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      if (args.predatorId === args.preyPetId) throw new Error("它再饿也不能吃自己");
      const predator = await getPetOrThrow(ctx, args.predatorId);
      const prey = await getPetOrThrow(ctx, args.preyPetId);
      const meta = SPECIES_META[predator.speciesId as SpeciesId];
      if (!meta?.carnivore) throw new Error("这只宠物不吃同类，给它零食吧");
      if (prey.isLead === 1) throw new Error("出战宠物不能被吃掉，先换一只出战");
      const all = await db.select().from(schema.pets);
      if (all.length <= 1) throw new Error("只剩这一只宠物了，不能吃");
      const favoritePrey = meta.prey === prey.speciesId;
      const expGained = Math.round((30 + prey.level * 6) * (favoritePrey ? 2 : 1));
      await db.delete(schema.petWords).where(eq(schema.petWords.petId, prey.id));
      await db.delete(schema.petPhrases).where(eq(schema.petPhrases.petId, prey.id));
      await db.delete(schema.pets).where(eq(schema.pets.id, prey.id));
      const updated = await grantGrowth(ctx, predator, expGained, favoritePrey ? 10 : 5);
      ctx.invalidateQueries();
      return { expGained, favoritePrey, pet: await toPetFull(ctx, updated) };
    },
  }),

  releasePet: defineAction({
    description:
      "Releases a pet back to the wild in exchange for evolution shards of its species. The lead pet and the player's last pet cannot be released.",
    request: z.object({ petId: z.number().int().positive() }),
    response: z.object({ shardsGained: z.number(), speciesId: z.string() }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      const pet = await getPetOrThrow(ctx, args.petId);
      if (pet.isLead === 1) throw new Error("出战宠物不能放生，先换一只出战");
      const all = await db.select().from(schema.pets);
      if (all.length <= 1) throw new Error("只剩这一只宠物了，不能放生");
      const rarity = SPECIES_RARITY[pet.speciesId as SpeciesId] ?? "common";
      const base = pet.variant === 2 ? 20 : pet.variant === 1 ? 8 : 3;
      const shardsGained = base * RARITY_MULT[rarity];
      await addShards(ctx, pet.speciesId, shardsGained);
      await db.delete(schema.petWords).where(eq(schema.petWords.petId, pet.id));
      await db.delete(schema.petPhrases).where(eq(schema.petPhrases.petId, pet.id));
      await db.delete(schema.pets).where(eq(schema.pets.id, pet.id));
      ctx.invalidateQueries();
      return { shardsGained, speciesId: pet.speciesId };
    },
  }),

  resolveDuplicate: defineAction({
    description:
      "Settles a same-species comparison: keeps one pet and releases the other back to the wild for evolution shards. Both must be the same species; if the released one was the lead, the kept one takes over as lead. The released pet's learned English leaves with it.",
    request: z.object({
      keepPetId: z.number().int().positive(),
      releasePetId: z.number().int().positive(),
    }),
    response: z.object({
      shardsGained: z.number(),
      speciesId: z.string(),
      keptPet: petObj,
      releasedPetId: z.number(),
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      if (args.keepPetId === args.releasePetId) throw new Error("不能把同一只宠物既留下又放生");
      const keep = await getPetOrThrow(ctx, args.keepPetId);
      const release = await getPetOrThrow(ctx, args.releasePetId);
      if (keep.speciesId !== release.speciesId) {
        throw new Error("只能在同类宠物之间二选一");
      }
      const all = await db.select().from(schema.pets);
      if (all.length <= 1) throw new Error("只剩这一只宠物了，不能放生");
      const rarity = SPECIES_RARITY[release.speciesId as SpeciesId] ?? "common";
      const base = release.variant === 2 ? 20 : release.variant === 1 ? 8 : 3;
      const shardsGained = base * RARITY_MULT[rarity];
      await addShards(ctx, release.speciesId, shardsGained);
      await db.delete(schema.petWords).where(eq(schema.petWords.petId, release.id));
      await db.delete(schema.petPhrases).where(eq(schema.petPhrases.petId, release.id));
      await db.delete(schema.pets).where(eq(schema.pets.id, release.id));
      let kept = keep;
      if (release.isLead === 1 && keep.isLead !== 1) {
        const [updated] = await db
          .update(schema.pets)
          .set({ isLead: 1 })
          .where(eq(schema.pets.id, keep.id))
          .returning();
        if (!updated) throw new Error("resolveDuplicate: lead update returned no rows");
        kept = updated;
      }
      ctx.invalidateQueries();
      return {
        shardsGained,
        speciesId: release.speciesId,
        keptPet: await toPetFull(ctx, kept),
        releasedPetId: release.id,
      };
    },
  }),

  setNickname: defineAction({
    description: "Gives a pet a nickname (empty clears it back to the species name).",
    request: z.object({
      petId: z.number().int().positive(),
      nickname: z.string().trim().max(12),
    }),
    response: z.object({ pet: petObj }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      const pet = await getPetOrThrow(ctx, args.petId);
      const [updated] = await db
        .update(schema.pets)
        .set({ nickname: args.nickname ? args.nickname : null })
        .where(eq(schema.pets.id, pet.id))
        .returning();
      if (!updated) throw new Error("setNickname: update returned no rows");
      ctx.invalidateQueries();
      return { pet: await toPetFull(ctx, updated) };
    },
  }),

  evolveVariant: defineAction({
    description:
      "Upgrades a pet's variant with its species' evolution shards (normal->alt 15, alt->shiny 40); the new form is unlocked in the collection.",
    request: z.object({ petId: z.number().int().positive() }),
    response: z.object({
      pet: petObj,
      shardsLeft: z.number(),
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      const pet = await getPetOrThrow(ctx, args.petId);
      if (pet.variant >= 2) throw new Error("已经是闪光形态了");
      const cost = EVOLVE_COST[pet.variant] ?? 40;
      const shardRows = await db
        .select()
        .from(schema.petShards)
        .where(eq(schema.petShards.speciesId, pet.speciesId));
      const have = shardRows[0]?.shards ?? 0;
      if (have < cost) throw new Error(`碎片不足：进化需要 ${cost} 块该物种碎片，现在有 ${have} 块`);
      await db
        .update(schema.petShards)
        .set({ shards: have - cost })
        .where(eq(schema.petShards.speciesId, pet.speciesId));
      const [updated] = await db
        .update(schema.pets)
        .set({ variant: pet.variant + 1 })
        .where(eq(schema.pets.id, pet.id))
        .returning();
      if (!updated) throw new Error("evolveVariant: update returned no rows");
      await unlockCollection(ctx, pet.speciesId, pet.variant + 1);
      ctx.invalidateQueries();
      return { pet: await toPetFull(ctx, updated), shardsLeft: have - cost };
    },
  }),

  teachPet: defineAction({
    description:
      "Teaches a pet an English sentence the player typed for it: new words join its vocabulary, stale words in the sentence become fluent again, the sentence becomes a phrase it can say, and it gains a little exp and affection for each brand-new word.",
    request: z.object({
      petId: z.number().int().positive(),
      text: z.string().trim().min(1).max(120),
    }),
    response: z.object({
      newWords: z.array(z.string()),
      revivedWords: z.array(z.string()),
      words: z.array(z.string()),
      phrases: z.array(z.string()),
      pet: petObj,
    }),
    handler: async (ctx, args) => {
      await ensurePlayer(ctx);
      if (extractWords(args.text).length === 0) {
        throw new Error("要用英文教它哦，比如：You can do it!");
      }
      const pet = await getPetOrThrow(ctx, args.petId);
      const { newWords, revivedWords } = await learnEnglish(ctx, args.petId, [args.text]);
      // Learning new words is growth: +1 exp per new word, capped per lesson.
      const expGain = Math.min(newWords.length, 10);
      const updated = await grantGrowth(
        ctx,
        pet,
        expGain,
        newWords.length > 0 || revivedWords.length > 0 ? 1 : 0,
      );
      const speech = await loadSpeech(ctx, args.petId);
      ctx.invalidateQueries();
      return {
        newWords,
        revivedWords,
        words: speech.words,
        phrases: speech.phrases,
        pet: toPet(updated, speech.words, speech.phrases, speech.staleWords),
      };
    },
  }),

  setLead: defineAction({
    description: "Sets which owned pet leads in battle (its hint skill is the one available in fights).",
    request: z.object({ petId: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<{ ok: true }> => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      await getPetOrThrow(ctx, args.petId);
      await db.update(schema.pets).set({ isLead: 0 });
      await db.update(schema.pets).set({ isLead: 1 }).where(eq(schema.pets.id, args.petId));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  setWornAchievement: defineAction({
    description:
      "Makes a pet wear one of its unlocked speech achievements (stage 0-5), sealing its speech into that stage's mode even below its real level, or takes the achievement off (stage null) so it speaks at its real level again.",
    request: z.object({
      petId: z.number().int().positive(),
      stage: z.number().int().min(0).max(5).nullable(),
    }),
    response: z.object({ pet: petObj }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      await ensurePlayer(ctx);
      const pet = await getPetOrThrow(ctx, args.petId);
      if (args.stage !== null) {
        const achievement = SPEECH_ACHIEVEMENTS[args.stage];
        if (!achievement) throw new Error("没有这个成就");
        const wordRows = await db
          .select()
          .from(schema.petWords)
          .where(eq(schema.petWords.petId, args.petId));
        if (wordRows.length < achievement.min) {
          throw new Error(
            `还没解锁「${achievement.label}」：要先学会 ${achievement.min} 个词，它现在会 ${wordRows.length} 个`,
          );
        }
      }
      const [updated] = await db
        .update(schema.pets)
        .set({ wornStage: args.stage })
        .where(eq(schema.pets.id, pet.id))
        .returning();
      if (!updated) throw new Error("setWornAchievement: update returned no rows");
      ctx.invalidateQueries();
      return { pet: await toPetFull(ctx, updated) };
    },
  }),

  getArena: defineAction({
    description:
      "Returns the arena home data: the player's profile (nickname, public player id, avatar pet, lead-pet snapshot, rating and record), the leaderboard, challengeable opponents (built-in official sparring partners are flagged isNpc), and recent battle records.",
    request: z.object({}),
    response: z.object({
      profile: arenaPlayerObj,
      leaderboard: z.array(arenaPlayerObj),
      opponents: z.array(arenaPlayerObj),
      battles: z.array(
        z.object({
          id: z.number(),
          opponentId: z.string(),
          opponentNickname: z.string(),
          opponentIsNpc: z.boolean(),
          mode: z.string(),
          status: z.string(),
          won: z.boolean().nullable(),
          correctCount: z.number(),
          totalQuestions: z.number(),
          ratingDelta: z.number(),
          stardustGained: z.number(),
          createdAt: z.number(),
        }),
      ),
    }),
    handler: async (ctx) => {
      const db = ctx.db<typeof schema>();
      const self = await ensureArena(ctx);
      const players = await db.select().from(schema.arenaPlayers);
      const byId = new Map(players.map((p) => [p.id, p]));
      const leaderboard = [...players]
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 20)
        .map(toArenaPlayer);
      const opponents = players
        .filter((p) => p.id !== self.id)
        .sort((a, b) => Math.abs(a.rating - self.rating) - Math.abs(b.rating - self.rating))
        .map(toArenaPlayer);
      const battleRows = (await db.select().from(schema.arenaBattles))
        .filter((b) => b.challengerId === self.id || b.defenderId === self.id)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, 20);
      return {
        profile: toArenaPlayer(self),
        leaderboard,
        opponents,
        battles: battleRows.map((b) => {
          const opponentId = b.challengerId === self.id ? b.defenderId : b.challengerId;
          const opponent = byId.get(opponentId);
          return {
            id: b.id,
            opponentId,
            opponentNickname: opponent?.nickname ?? opponentId,
            opponentIsNpc: opponent?.isNpc === 1,
            mode: b.mode,
            status: b.status,
            won: b.won === null ? null : b.won === 1,
            correctCount: b.correctCount,
            totalQuestions: b.totalQuestions,
            ratingDelta: b.ratingDelta,
            stardustGained: b.stardustGained,
            createdAt: b.createdAt.getTime(),
          };
        }),
      };
    },
  }),

  searchPlayers: defineAction({
    description:
      "Searches arena players by nickname substring or public player id (case-insensitive). Built-in official sparring partners are included and flagged isNpc.",
    request: z.object({ query: z.string().trim().min(1).max(40) }),
    response: z.object({ results: z.array(arenaPlayerObj) }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      await ensureArena(ctx);
      const q = args.query.toLowerCase();
      const players = await db.select().from(schema.arenaPlayers);
      const results = players
        .filter(
          (p) => p.nickname.toLowerCase().includes(q) || p.id.toLowerCase().includes(q),
        )
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 20)
        .map(toArenaPlayer);
      return { results };
    },
  }),

  updateArenaProfile: defineAction({
    description:
      "Updates the player's arena profile: nickname (1-12 characters) and/or avatar pet (must be an owned pet).",
    request: z.object({
      nickname: z.string().trim().min(1).max(12).optional(),
      avatarPetId: z.number().int().positive().optional(),
    }),
    response: z.object({ profile: arenaPlayerObj }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      const self = await ensureArena(ctx);
      const patch: Partial<ArenaPlayerRow> = {};
      if (args.nickname !== undefined) patch.nickname = args.nickname;
      if (args.avatarPetId !== undefined) {
        const pet = await getPetOrThrow(ctx, args.avatarPetId);
        patch.avatarPetId = pet.id;
        patch.avatarSpeciesId = pet.speciesId;
        patch.avatarVariant = pet.variant;
      }
      const [updated] = await db
        .update(schema.arenaPlayers)
        .set(patch)
        .where(eq(schema.arenaPlayers.id, self.id))
        .returning();
      if (!updated) throw new Error("updateArenaProfile: update returned no rows");
      ctx.invalidateQueries();
      return { profile: toArenaPlayer(updated) };
    },
  }),

  startArenaBattle: defineAction({
    description:
      "Starts an asynchronous arena challenge against another player's lead-pet snapshot (official sparring partners included). Creates a pending battle record; the challenger then answers questions against that snapshot and settles with finishArenaBattle.",
    request: z.object({
      opponentId: z.string().min(1).max(40),
      mode: z.enum(["listening", "speed", "dialogue"]),
    }),
    response: z.object({
      battleId: z.number(),
      profile: arenaPlayerObj,
      opponent: arenaPlayerObj,
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      const self = await ensureArena(ctx);
      if (args.opponentId === self.id) throw new Error("不能挑战自己，换个对手吧");
      const oppRows = await db
        .select()
        .from(schema.arenaPlayers)
        .where(eq(schema.arenaPlayers.id, args.opponentId));
      const opponent = oppRows[0];
      if (!opponent) throw new Error("找不到这个玩家，检查一下昵称或玩家ID");
      const [battle] = await db
        .insert(schema.arenaBattles)
        .values({
          challengerId: self.id,
          defenderId: opponent.id,
          mode: args.mode,
          status: "pending",
        })
        .returning();
      if (!battle) throw new Error("startArenaBattle: insert returned no rows");
      ctx.invalidateQueries();
      return {
        battleId: battle.id,
        profile: toArenaPlayer(self),
        opponent: toArenaPlayer(opponent),
      };
    },
  }),

  finishArenaBattle: defineAction({
    description:
      "Settles a pending arena challenge: Elo-style rating change for both players, win/loss records, stardust/feed rewards, and the lead pet learns the English typed correctly (hint-skill questions excluded by the client).",
    request: z.object({
      battleId: z.number().int().positive(),
      won: z.boolean(),
      correctCount: z.number().int().min(0).max(12),
      totalQuestions: z.number().int().min(1).max(12),
      learnedPhrases: z.array(z.string().min(1).max(80)).max(12).optional(),
      exposedPhrases: z.array(z.string().min(1).max(160)).max(12).optional(),
    }),
    response: z.object({
      won: z.boolean(),
      ratingDelta: z.number(),
      rating: z.number(),
      rewards: z.object({ stardust: z.number(), feed: z.number() }),
      newWords: z.array(z.string()),
      revivedWords: z.array(z.string()),
      profile: arenaPlayerObj,
      opponent: arenaPlayerObj,
    }),
    handler: async (ctx, args) => {
      const db = ctx.db<typeof schema>();
      const player = await ensurePlayer(ctx);
      const self = await ensureArena(ctx);
      const battleRows = await db
        .select()
        .from(schema.arenaBattles)
        .where(eq(schema.arenaBattles.id, args.battleId));
      const battle = battleRows[0];
      if (!battle || battle.status !== "pending" || battle.challengerId !== self.id) {
        throw new Error("这场对战已经结算过了");
      }
      const oppRows = await db
        .select()
        .from(schema.arenaPlayers)
        .where(eq(schema.arenaPlayers.id, battle.defenderId));
      const opponent = oppRows[0];
      if (!opponent) throw new Error("对手不见了，这场对战作废");
      const expected = 1 / (1 + Math.pow(10, (opponent.rating - self.rating) / 400));
      let ratingDelta = Math.round(24 * ((args.won ? 1 : 0) - expected));
      if (args.won) ratingDelta = Math.max(5, ratingDelta);
      else ratingDelta = Math.min(-5, ratingDelta);
      const stardust = args.won
        ? 25 + args.correctCount * 3 + Math.max(0, Math.floor((opponent.rating - 800) / 50))
        : 8 + args.correctCount * 2;
      const feedAmt = args.won ? 2 : 1;
      await db
        .update(schema.playerState)
        .set({ stardust: player.stardust + stardust, feed: player.feed + feedAmt })
        .where(eq(schema.playerState.id, 1));
      const [updatedSelf] = await db
        .update(schema.arenaPlayers)
        .set({
          rating: Math.max(100, self.rating + ratingDelta),
          wins: self.wins + (args.won ? 1 : 0),
          losses: self.losses + (args.won ? 0 : 1),
        })
        .where(eq(schema.arenaPlayers.id, self.id))
        .returning();
      const [updatedOpp] = await db
        .update(schema.arenaPlayers)
        .set({
          rating: Math.max(100, opponent.rating - ratingDelta),
          wins: opponent.wins + (args.won ? 0 : 1),
          losses: opponent.losses + (args.won ? 1 : 0),
        })
        .where(eq(schema.arenaPlayers.id, opponent.id))
        .returning();
      if (!updatedSelf || !updatedOpp) throw new Error("finishArenaBattle: rating update failed");
      await db
        .update(schema.arenaBattles)
        .set({
          status: "finished",
          won: args.won ? 1 : 0,
          correctCount: args.correctCount,
          totalQuestions: args.totalQuestions,
          ratingDelta,
          stardustGained: stardust,
          feedGained: feedAmt,
          finishedAt: new Date(),
        })
        .where(eq(schema.arenaBattles.id, battle.id));
      // The lead pet was beside you: typed English is learned, known
      // words met in correct choice answers stay fresh.
      let newWords: string[] = [];
      let revivedWords: string[] = [];
      const allPets = await db.select().from(schema.pets);
      const lead = allPets.find((p) => p.isLead === 1) ?? allPets[0];
      if (lead) {
        if (args.learnedPhrases && args.learnedPhrases.length > 0) {
          const learned = await learnEnglish(ctx, lead.id, args.learnedPhrases);
          newWords = learned.newWords;
          revivedWords = [...revivedWords, ...learned.revivedWords];
        }
        if (args.exposedPhrases && args.exposedPhrases.length > 0) {
          const revived = await refreshExposure(ctx, lead.id, args.exposedPhrases);
          revivedWords = [...new Set([...revivedWords, ...revived])];
        }
        if (args.won) await grantGrowth(ctx, lead, 0, 1);
      }
      ctx.invalidateQueries();
      return {
        won: args.won,
        ratingDelta,
        rating: updatedSelf.rating,
        rewards: { stardust, feed: feedAmt },
        newWords,
        revivedWords,
        profile: toArenaPlayer(updatedSelf),
        opponent: toArenaPlayer(updatedOpp),
      };
    },
  }),

  abandonArenaBattle: defineAction({
    description:
      "Abandons a pending arena challenge without rating change or rewards (the record stays as abandoned).",
    request: z.object({ battleId: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<{ ok: true }> => {
      const db = ctx.db<typeof schema>();
      const self = await ensureArena(ctx);
      const rows = await db
        .select()
        .from(schema.arenaBattles)
        .where(eq(schema.arenaBattles.id, args.battleId));
      const battle = rows[0];
      if (battle && battle.status === "pending" && battle.challengerId === self.id) {
        await db
          .update(schema.arenaBattles)
          .set({ status: "abandoned", finishedAt: new Date() })
          .where(eq(schema.arenaBattles.id, battle.id));
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
