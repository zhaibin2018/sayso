ALTER TABLE sb_refreshes ADD COLUMN capture_generation TEXT;
--> statement-breakpoint
CREATE TRIGGER sb_read_refresh_visibility_changed AFTER UPDATE OF capture_generation,capture_hidden ON sb_sessions
 WHEN OLD.capture_generation IS NOT NEW.capture_generation OR OLD.capture_hidden IS NOT NEW.capture_hidden BEGIN
 DELETE FROM sb_refreshes WHERE session_id=NEW.id AND capture_generation IS NOT NULL;
END;
