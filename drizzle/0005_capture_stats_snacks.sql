ALTER TABLE player_state ADD COLUMN balls INTEGER NOT NULL DEFAULT 3;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN nickname TEXT;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN personality TEXT;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN stat_hp INTEGER;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN stat_atk INTEGER;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN stat_def INTEGER;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN stat_spd INTEGER;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN stat_cha INTEGER;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN fav_snack TEXT;
--> statement-breakpoint
ALTER TABLE pets ADD COLUMN affection INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE player_snacks (
  snack_id TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE wild_encounters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  species_id TEXT NOT NULL,
  variant INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  difficulty TEXT NOT NULL DEFAULT 'normal',
  personality TEXT NOT NULL,
  stat_hp INTEGER NOT NULL,
  stat_atk INTEGER NOT NULL,
  stat_def INTEGER NOT NULL,
  stat_spd INTEGER NOT NULL,
  stat_cha INTEGER NOT NULL,
  fav_snack TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL
);
