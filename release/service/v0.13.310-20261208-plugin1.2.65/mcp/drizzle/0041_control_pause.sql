ALTER TABLE sb_sessions ADD COLUMN execution_paused INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE sb_sessions ADD COLUMN pause_after_seq INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE sb_sessions ADD COLUMN state_paused INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE sb_sessions ADD COLUMN input_interrupted INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
DROP TRIGGER sb_control_capture_ended;
--> statement-breakpoint
CREATE TRIGGER sb_control_capture_ended AFTER UPDATE OF state,capture_state ON sb_sessions
 WHEN NEW.mouse_enabled=1 AND (NEW.state<>'active' OR
   (NEW.capture_state<>'active' AND (NEW.capture_state<>'paused' OR NEW.control_protocol<>'share.v1'))) BEGIN
 UPDATE sb_sessions SET mouse_enabled=0,input_end=0,control_epoch=control_epoch+1 WHERE id=NEW.id;
END;
--> statement-breakpoint
CREATE TRIGGER sb_control_capture_paused AFTER UPDATE OF capture_state ON sb_sessions
 WHEN NEW.state='active' AND NEW.capture_state='paused' AND NEW.control_protocol='share.v1' AND NEW.execution_paused=0 BEGIN
 UPDATE sb_sessions SET execution_paused=1,input_end=0,control_epoch=control_epoch+CASE WHEN ui_blocked=0 THEN mouse_enabled ELSE 0 END WHERE id=NEW.id;
END;
--> statement-breakpoint
-- An older Worker can write deadlines but cannot clear the 0.13.306 pause.
CREATE TRIGGER sb_control_paused_deadline AFTER UPDATE OF input_end ON sb_sessions
 WHEN NEW.control_protocol='share.v1' AND NEW.execution_paused=1 AND NEW.input_end>0 BEGIN
 UPDATE sb_sessions SET input_end=0 WHERE id=NEW.id;
END;
--> statement-breakpoint
DROP TRIGGER sb_control_scope_change;
--> statement-breakpoint
CREATE TRIGGER sb_control_scope_change AFTER UPDATE OF worker_id,lease_epoch,current_session,revoked,worker_expires ON sb_devices
 WHEN OLD.current_session IS NOT NULL BEGIN
 UPDATE sb_sessions SET mouse_enabled=0,input_end=0,control_epoch=control_epoch+1
 WHERE id=OLD.current_session AND mouse_enabled=1 AND (OLD.worker_id IS NOT NEW.worker_id OR OLD.lease_epoch<>NEW.lease_epoch
 OR OLD.current_session IS NOT NEW.current_session OR NEW.revoked<>0 OR OLD.worker_expires<=NEW.last_seen OR NEW.worker_expires<=NEW.last_seen);
 -- Heartbeat sequences restart when a new worker lease is claimed.
 UPDATE sb_sessions SET pause_after_seq=0 WHERE id=NEW.current_session AND pause_after_seq<>0
 AND (OLD.worker_id IS NOT NEW.worker_id OR OLD.lease_epoch<>NEW.lease_epoch);
 UPDATE sb_sessions SET input_end=CASE WHEN idle_seconds>0 THEN min(NEW.worker_expires,max(created_at,last_tool_at)+idle_seconds*1000)
 ELSE NEW.worker_expires END WHERE id=NEW.current_session AND control_protocol='share.v1' AND mouse_enabled=1 AND ui_blocked=0 AND execution_paused=0 AND capture_state='active';
END;
