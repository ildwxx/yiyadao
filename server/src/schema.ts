// Drizzle schema for 咿呀岛 (pet battle English game).
//
// player_state is a singleton row (id = 1): currencies, gacha pity counters
// and the daily-bonus date. pets holds one row per individual pet — a
// species can be owned many times over (hatched or captured in the wild),
// each with its own rolled stats, personality, favorite snack and
// vocabulary. collection records every (species, variant) ever obtained
// for the 图鉴. wild_encounters stores the server-rolled wild pet for a
// battle so a capture creates exactly the individual that was fought.

import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const playerState = sqliteTable("player_state", {
  id: integer("id").primaryKey(),
  stardust: integer("stardust").notNull().default(0),
  feed: integer("feed").notNull().default(0),
  eggs: integer("eggs").notNull().default(0),
  // 咿呀球: thrown to capture a defeated wild pet.
  balls: integer("balls").notNull().default(0),
  pitySpecies: integer("pity_species").notNull().default(0),
  pityAlt: integer("pity_alt").notNull().default(0),
  pityShiny: integer("pity_shiny").notNull().default(0),
  // Battle record. battles_won counts FRONTIER wins only (wins in the
  // highest unlocked zone) — one of the progress paths that unlock
  // higher zones (collection and vocabulary are the others). Crushing
  // low zones never counts, so old ground cannot farm new content open.
  // Zones are picked by the player, never auto-raised.
  battlesWon: integer("battles_won").notNull().default(0),
  battlesPlayed: integer("battles_played").notNull().default(0),
  lastDaily: text("last_daily"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const pets = sqliteTable("pets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  speciesId: text("species_id").notNull(),
  variant: integer("variant").notNull().default(0),
  level: integer("level").notNull().default(1),
  exp: integer("exp").notNull().default(0),
  isLead: integer("is_lead").notNull().default(0),
  // Worn speech achievement (stage index 0-5), null = wearing none.
  // Wearing one seals its speech into that stage's mode, even below its
  // real vocabulary level.
  wornStage: integer("worn_stage"),
  // Individuality, rolled when the pet is obtained: a nickname the player
  // gave it, its personality (modifies two stats), the five rolled base
  // stats (each inside its species' range), its favorite snack and how
  // much it adores the player. Nullable so pre-existing pets can be
  // backfilled by the server on first load after the update.
  nickname: text("nickname"),
  personality: text("personality"),
  statHp: integer("stat_hp"),
  statAtk: integer("stat_atk"),
  statDef: integer("stat_def"),
  statSpd: integer("stat_spd"),
  statCha: integer("stat_cha"),
  favSnack: text("fav_snack"),
  affection: integer("affection").notNull().default(0),
  obtainedAt: integer("obtained_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const petShards = sqliteTable("pet_shards", {
  speciesId: text("species_id").primaryKey(),
  shards: integer("shards").notNull().default(0),
});

export const collection = sqliteTable(
  "collection",
  {
    speciesId: text("species_id").notNull(),
    variant: integer("variant").notNull(),
  },
  (t) => [primaryKey({ columns: [t.speciesId, t.variant] })],
);

export const wrongQuestions = sqliteTable("wrong_questions", {
  questionId: text("question_id").primaryKey(),
  mode: text("mode").notNull(),
  wrongCount: integer("wrong_count").notNull().default(1),
  lastWrongAt: integer("last_wrong_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Language growth: each pet only knows the English the player typed while
// it was the lead companion (correct speed answers) or typed to teach it.
// pet_words is its vocabulary; pet_phrases are whole sentences it can parrot.
export const petWords = sqliteTable(
  "pet_words",
  {
    petId: integer("pet_id").notNull(),
    word: text("word").notNull(),
    learnedAt: integer("learned_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    // Last time the word resurfaced (typed correctly, taught, or met in a
    // correctly answered question). Words unseen for 3+ days go 生疏
    // (stale): the pet stutters on them again until reviewed.
    lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }),
  },
  (t) => [primaryKey({ columns: [t.petId, t.word] })],
);

export const petPhrases = sqliteTable(
  "pet_phrases",
  {
    petId: integer("pet_id").notNull(),
    phrase: text("phrase").notNull(),
    learnedAt: integer("learned_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (t) => [primaryKey({ columns: [t.petId, t.phrase] })],
);

// Snack inventory: how many of each snack the player is carrying. Snacks
// are fed to pets (favorites give big exp + affection) or thrown as a
// lure while capturing.
export const playerSnacks = sqliteTable("player_snacks", {
  snackId: text("snack_id").primaryKey(),
  count: integer("count").notNull().default(0),
});

// A wild pet rolled server-side at battle start. status: open (fighting /
// capture pending) -> captured | fled | skipped. The full individual roll
// (stats, personality, favorite snack) is stored here so a successful
// capture creates exactly this pet.
export const wildEncounters = sqliteTable("wild_encounters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  speciesId: text("species_id").notNull(),
  variant: integer("variant").notNull().default(0),
  level: integer("level").notNull().default(1),
  difficulty: text("difficulty").notNull().default("normal"),
  personality: text("personality").notNull(),
  statHp: integer("stat_hp").notNull(),
  statAtk: integer("stat_atk").notNull(),
  statDef: integer("stat_def").notNull(),
  statSpd: integer("stat_spd").notNull(),
  statCha: integer("stat_cha").notNull(),
  favSnack: text("fav_snack").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ================= arena (async player-vs-player scaffold) =================
// arena_players is designed for real multiplayer: every player has a
// public id (searchable), nickname, avatar pet snapshot, lead-pet
// snapshot, rating and win/loss record. Built-in sparring partners are
// rows with is_npc = 1 and are always labelled 官方陪练 in the UI —
// never presented as real players. The local player's row has
// is_self = 1 and its lead snapshot re-syncs from the real lead pet.
// arena_battles records asynchronous challenges: the challenger answers
// questions against the defender's lead-pet snapshot; no real-time
// connection is needed, so a future public deployment only has to share
// these tables across users.
export const arenaPlayers = sqliteTable("arena_players", {
  id: text("id").primaryKey(),
  nickname: text("nickname").notNull(),
  isNpc: integer("is_npc").notNull().default(0),
  isSelf: integer("is_self").notNull().default(0),
  avatarSpeciesId: text("avatar_species_id").notNull(),
  avatarVariant: integer("avatar_variant").notNull().default(0),
  avatarPetId: integer("avatar_pet_id"),
  leadSpeciesId: text("lead_species_id").notNull(),
  leadVariant: integer("lead_variant").notNull().default(0),
  leadLevel: integer("lead_level").notNull().default(1),
  leadPersonality: text("lead_personality").notNull(),
  statHp: integer("stat_hp").notNull(),
  statAtk: integer("stat_atk").notNull(),
  statDef: integer("stat_def").notNull(),
  statSpd: integer("stat_spd").notNull(),
  statCha: integer("stat_cha").notNull(),
  vocabCount: integer("vocab_count").notNull().default(0),
  rating: integer("rating").notNull().default(1000),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const arenaBattles = sqliteTable("arena_battles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  challengerId: text("challenger_id").notNull(),
  defenderId: text("defender_id").notNull(),
  mode: text("mode").notNull(),
  status: text("status").notNull().default("pending"),
  won: integer("won"),
  correctCount: integer("correct_count").notNull().default(0),
  totalQuestions: integer("total_questions").notNull().default(0),
  ratingDelta: integer("rating_delta").notNull().default(0),
  stardustGained: integer("stardust_gained").notNull().default(0),
  feedGained: integer("feed_gained").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
});
