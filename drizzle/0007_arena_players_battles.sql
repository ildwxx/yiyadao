CREATE TABLE arena_players (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  is_npc INTEGER NOT NULL DEFAULT 0,
  is_self INTEGER NOT NULL DEFAULT 0,
  avatar_species_id TEXT NOT NULL,
  avatar_variant INTEGER NOT NULL DEFAULT 0,
  avatar_pet_id INTEGER,
  lead_species_id TEXT NOT NULL,
  lead_variant INTEGER NOT NULL DEFAULT 0,
  lead_level INTEGER NOT NULL DEFAULT 1,
  lead_personality TEXT NOT NULL,
  stat_hp INTEGER NOT NULL,
  stat_atk INTEGER NOT NULL,
  stat_def INTEGER NOT NULL,
  stat_spd INTEGER NOT NULL,
  stat_cha INTEGER NOT NULL,
  vocab_count INTEGER NOT NULL DEFAULT 0,
  rating INTEGER NOT NULL DEFAULT 1000,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE arena_battles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  challenger_id TEXT NOT NULL,
  defender_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  won INTEGER,
  correct_count INTEGER NOT NULL DEFAULT 0,
  total_questions INTEGER NOT NULL DEFAULT 0,
  rating_delta INTEGER NOT NULL DEFAULT 0,
  stardust_gained INTEGER NOT NULL DEFAULT 0,
  feed_gained INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  finished_at INTEGER
);
