ALTER TABLE pet_words ADD COLUMN last_seen_at integer;
--> statement-breakpoint
UPDATE pet_words SET last_seen_at = learned_at WHERE last_seen_at IS NULL;
