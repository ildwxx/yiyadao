DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE player_state (
  id INTEGER PRIMARY KEY,
  stardust INTEGER NOT NULL DEFAULT 0,
  feed INTEGER NOT NULL DEFAULT 0,
  eggs INTEGER NOT NULL DEFAULT 0,
  pity_species INTEGER NOT NULL DEFAULT 0,
  pity_alt INTEGER NOT NULL DEFAULT 0,
  pity_shiny INTEGER NOT NULL DEFAULT 0,
  last_daily TEXT,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE pets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  species_id TEXT NOT NULL,
  variant INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  exp INTEGER NOT NULL DEFAULT 0,
  is_lead INTEGER NOT NULL DEFAULT 0,
  obtained_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE pet_shards (
  species_id TEXT PRIMARY KEY,
  shards INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE collection (
  species_id TEXT NOT NULL,
  variant INTEGER NOT NULL,
  PRIMARY KEY (species_id, variant)
);
--> statement-breakpoint
CREATE TABLE wrong_questions (
  question_id TEXT PRIMARY KEY,
  mode TEXT NOT NULL,
  wrong_count INTEGER NOT NULL DEFAULT 1,
  last_wrong_at INTEGER NOT NULL
);
