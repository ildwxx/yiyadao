CREATE TABLE pet_words (
  pet_id INTEGER NOT NULL,
  word TEXT NOT NULL,
  learned_at INTEGER NOT NULL,
  PRIMARY KEY (pet_id, word)
);
--> statement-breakpoint
CREATE TABLE pet_phrases (
  pet_id INTEGER NOT NULL,
  phrase TEXT NOT NULL,
  learned_at INTEGER NOT NULL,
  PRIMARY KEY (pet_id, phrase)
);
