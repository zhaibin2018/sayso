-- Existing visible sessions have no evidence of a recent unblock.
ALTER TABLE sb_sessions ADD COLUMN capture_reopened_at INTEGER;
--> statement-breakpoint
CREATE TRIGGER sb_capture_reopen_transition AFTER UPDATE OF capture_generation,capture_hidden ON sb_sessions
 WHEN OLD.capture_generation IS NOT NEW.capture_generation OR OLD.capture_hidden IS NOT NEW.capture_hidden BEGIN
 UPDATE sb_sessions SET capture_reopened_at=CASE
   WHEN OLD.capture_hidden IN (1,2) AND NEW.capture_hidden=0 AND NEW.capture_generation IS NOT NULL
   THEN CAST(ROUND((julianday('now')-2440587.5)*86400000) AS INTEGER) END
 WHERE id=NEW.id;
END;
