ALTER TABLE player_state ADD COLUMN battles_won integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE player_state ADD COLUMN battles_played integer DEFAULT 0 NOT NULL;
