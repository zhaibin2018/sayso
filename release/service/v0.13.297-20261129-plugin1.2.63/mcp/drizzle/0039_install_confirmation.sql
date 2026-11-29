CREATE TABLE sb_install_owner (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  owner_id TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE sb_install_consumptions (
  request_hash TEXT PRIMARY KEY NOT NULL,
  pair_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  instance_id TEXT NOT NULL,
  consumed_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX sb_install_consumptions_time ON sb_install_consumptions(consumed_at);
--> statement-breakpoint
CREATE TRIGGER sb_install_owner_site_erasure BEFORE INSERT ON sb_install_owner
WHEN EXISTS (SELECT 1 FROM sb_erasure_jobs WHERE scope='site' AND fenced=1)
BEGIN SELECT RAISE(ABORT,'ERASURE_SCOPE_CLOSED'); END;
