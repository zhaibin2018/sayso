ALTER TABLE sb_maintenance_state ADD COLUMN telemetry_backlog INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE sb_maintenance_state ADD COLUMN telemetry_overloaded INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE sb_maintenance_state ADD COLUMN split_measured_at INTEGER;
--> statement-breakpoint
-- On code rollback, a leased 0032 writer only updates the combined backlog.
-- Mirror its conservative decision for diagnostics until a split-aware run completes.
CREATE TRIGGER sb_maintenance_legacy_result AFTER UPDATE OF backlog,overloaded ON sb_maintenance_state
 WHEN OLD.lock_token IS NOT NULL AND NEW.lock_token IS NULL AND NEW.split_measured_at IS NOT NEW.last_attempt_at
 BEGIN UPDATE sb_maintenance_state SET telemetry_backlog=NEW.backlog,telemetry_overloaded=NEW.overloaded WHERE id=1; END;
--> statement-breakpoint
-- Keep the existing content fence until a leased maintenance pass inventories all content.
-- Use the production 24-hour cutoff and include pending metric detail scrubs.
UPDATE sb_maintenance_state SET telemetry_backlog=min(10001,
  (SELECT count(*) FROM (SELECT 1 FROM sb_observations WHERE created_at <= CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-86400000 LIMIT 10001)) +
  (SELECT count(*) FROM (SELECT 1 FROM sb_metrics WHERE created_at <= CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-86400000 OR detail_json IS NOT NULL LIMIT 10001)) +
  (SELECT count(*) FROM (SELECT 1 FROM sb_timing_journal WHERE received_utc_ms <= CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-86400000 LIMIT 10001)) +
  (SELECT count(*) FROM (SELECT 1 FROM sb_voice_bench WHERE created_at <= CAST((julianday('now')-2440587.5)*86400000 AS INTEGER)-86400000 LIMIT 10001))) WHERE id=1;
--> statement-breakpoint
UPDATE sb_maintenance_state SET telemetry_overloaded=(telemetry_backlog>10000) WHERE id=1;
--> statement-breakpoint
DROP TRIGGER sb_metrics_backlog;
--> statement-breakpoint
CREATE TRIGGER sb_observations_backlog BEFORE INSERT ON sb_observations
 WHEN (SELECT telemetry_overloaded FROM sb_maintenance_state WHERE id=1)=1
 BEGIN SELECT RAISE(IGNORE); END;
--> statement-breakpoint
CREATE TRIGGER sb_metrics_backlog BEFORE INSERT ON sb_metrics
 WHEN (SELECT telemetry_overloaded FROM sb_maintenance_state WHERE id=1)=1
 BEGIN SELECT RAISE(IGNORE); END;
--> statement-breakpoint
CREATE TRIGGER sb_timing_journal_backlog BEFORE INSERT ON sb_timing_journal
 WHEN (SELECT telemetry_overloaded FROM sb_maintenance_state WHERE id=1)=1
 BEGIN SELECT RAISE(IGNORE); END;
--> statement-breakpoint
CREATE TRIGGER sb_voice_bench_backlog BEFORE INSERT ON sb_voice_bench
 WHEN (SELECT telemetry_overloaded FROM sb_maintenance_state WHERE id=1)=1
 BEGIN SELECT RAISE(IGNORE); END;
--> statement-breakpoint
-- Admission writes through the view; ordinary diagnostic inserts have no fallback.
CREATE TABLE sb_overflow_frame_proofs (
 id TEXT PRIMARY KEY NOT NULL, device_id TEXT NOT NULL, frame_id TEXT NOT NULL,
 created_at INTEGER NOT NULL, acceptance_json TEXT
);
--> statement-breakpoint
CREATE INDEX sb_overflow_frame_proofs_created ON sb_overflow_frame_proofs(created_at);
--> statement-breakpoint
-- Keep optional action joins indexed at production scale. A UNION ALL view on
-- the right of LEFT JOIN materializes both entire tables in SQLite.
-- The directory holds only the existing primary key and its source table.
CREATE TABLE sb_frame_proof_keys(id TEXT PRIMARY KEY NOT NULL, overflow INTEGER NOT NULL) WITHOUT ROWID;
--> statement-breakpoint
INSERT INTO sb_frame_proof_keys(id,overflow) SELECT id,0 FROM sb_observations;
--> statement-breakpoint
CREATE TRIGGER sb_observations_proof_key AFTER INSERT ON sb_observations BEGIN
 INSERT INTO sb_frame_proof_keys(id,overflow) VALUES(NEW.id,0);
END;
--> statement-breakpoint
CREATE TRIGGER sb_observations_proof_forget AFTER DELETE ON sb_observations BEGIN
 DELETE FROM sb_frame_proof_keys WHERE id=OLD.id AND overflow=0;
END;
--> statement-breakpoint
CREATE TRIGGER sb_overflow_frame_proofs_proof_key AFTER INSERT ON sb_overflow_frame_proofs BEGIN
 INSERT INTO sb_frame_proof_keys(id,overflow) VALUES(NEW.id,1);
END;
--> statement-breakpoint
CREATE TRIGGER sb_overflow_frame_proofs_proof_forget AFTER DELETE ON sb_overflow_frame_proofs BEGIN
 DELETE FROM sb_frame_proof_keys WHERE id=OLD.id AND overflow=1;
END;
--> statement-breakpoint
CREATE VIEW sb_frame_proofs AS SELECT k.id,
 CASE k.overflow WHEN 0 THEN (SELECT device_id FROM sb_observations WHERE id=k.id) ELSE (SELECT device_id FROM sb_overflow_frame_proofs WHERE id=k.id) END AS device_id,
 CASE k.overflow WHEN 0 THEN (SELECT frame_id FROM sb_observations WHERE id=k.id) ELSE (SELECT frame_id FROM sb_overflow_frame_proofs WHERE id=k.id) END AS frame_id,
 CASE k.overflow WHEN 0 THEN (SELECT created_at FROM sb_observations WHERE id=k.id) ELSE (SELECT created_at FROM sb_overflow_frame_proofs WHERE id=k.id) END AS created_at,
 CASE k.overflow WHEN 0 THEN (SELECT acceptance_json FROM sb_observations WHERE id=k.id) ELSE (SELECT acceptance_json FROM sb_overflow_frame_proofs WHERE id=k.id) END AS acceptance_json
 FROM sb_frame_proof_keys k;
--> statement-breakpoint
CREATE TRIGGER sb_frame_proof_insert INSTEAD OF INSERT ON sb_frame_proofs BEGIN
 SELECT RAISE(ABORT,'FRAME_ID_REUSED') WHERE EXISTS(SELECT 1 FROM sb_frame_proofs WHERE id=NEW.id);
 INSERT INTO sb_observations(id,device_id,frame_id,created_at)
 SELECT NEW.id,NEW.device_id,NEW.frame_id,NEW.created_at WHERE (SELECT telemetry_overloaded FROM sb_maintenance_state WHERE id=1)=0;
 INSERT INTO sb_overflow_frame_proofs(id,device_id,frame_id,created_at)
 SELECT NEW.id,NEW.device_id,NEW.frame_id,NEW.created_at WHERE (SELECT telemetry_overloaded FROM sb_maintenance_state WHERE id=1)=1;
END;
--> statement-breakpoint
CREATE TRIGGER sb_frame_proof_update INSTEAD OF UPDATE OF acceptance_json ON sb_frame_proofs BEGIN
 UPDATE sb_observations SET acceptance_json=NEW.acceptance_json WHERE id=OLD.id;
 UPDATE sb_overflow_frame_proofs SET acceptance_json=NEW.acceptance_json WHERE id=OLD.id;
END;
--> statement-breakpoint
CREATE TRIGGER sb_frame_proof_delete INSTEAD OF DELETE ON sb_frame_proofs BEGIN
 DELETE FROM sb_observations WHERE id=OLD.id;
 DELETE FROM sb_overflow_frame_proofs WHERE id=OLD.id;
END;
--> statement-breakpoint
CREATE TRIGGER sb_overflow_frame_proofs_erasure_insert BEFORE INSERT ON sb_overflow_frame_proofs
 WHEN EXISTS(SELECT 1 FROM sb_erasure_jobs j WHERE j.fenced=1 AND (j.scope='site' OR (j.device_id=NEW.device_id AND (j.scope='device' OR j.session_id=NULL))))
 BEGIN SELECT RAISE(ABORT,'ERASURE_SCOPE_CLOSED'); END;
--> statement-breakpoint
CREATE TRIGGER sb_overflow_frame_proofs_erasure_update BEFORE UPDATE ON sb_overflow_frame_proofs
 WHEN EXISTS(SELECT 1 FROM sb_erasure_jobs j WHERE j.fenced=1 AND ((j.scope='site' OR (j.device_id=NEW.device_id AND (j.scope='device' OR j.session_id=NULL))) OR (j.scope='site' OR (j.device_id=OLD.device_id AND (j.scope='device' OR j.session_id=NULL)))))
 BEGIN SELECT RAISE(ABORT,'ERASURE_SCOPE_CLOSED'); END;
--> statement-breakpoint
CREATE TRIGGER sb_frame_observation_backlog BEFORE UPDATE OF frame_id ON sb_frames
 WHEN NEW.frame_id<>OLD.frame_id AND (SELECT overloaded FROM sb_maintenance_state WHERE id=1)=1
 BEGIN SELECT RAISE(ABORT,'MAINTENANCE_BACKLOG_LIMIT'); END;
