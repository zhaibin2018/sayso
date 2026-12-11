CREATE INDEX sb_observations_device_created ON sb_observations(device_id,created_at);
--> statement-breakpoint
CREATE INDEX sb_overflow_frame_proofs_device_created ON sb_overflow_frame_proofs(device_id,created_at);
--> statement-breakpoint
CREATE TRIGGER sb_frame_facts_visibility_changed
AFTER UPDATE OF capture_generation,capture_hidden ON sb_sessions
WHEN OLD.capture_generation IS NOT NEW.capture_generation OR OLD.capture_hidden IS NOT NEW.capture_hidden
BEGIN
  UPDATE sb_observations SET acceptance_json=NULL WHERE device_id=NEW.device_id AND acceptance_json IS NOT NULL;
  UPDATE sb_overflow_frame_proofs SET acceptance_json=NULL WHERE device_id=NEW.device_id AND acceptance_json IS NOT NULL;
END;

--> statement-breakpoint
ALTER TABLE sb_refreshes ADD COLUMN claim_via TEXT;
