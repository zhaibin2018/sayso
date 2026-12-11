DROP TRIGGER sb_control_scope_change;
--> statement-breakpoint
CREATE TRIGGER sb_control_scope_change AFTER UPDATE OF worker_id,lease_epoch,current_session,revoked,worker_expires ON sb_devices
 WHEN OLD.current_session IS NOT NULL BEGIN
 UPDATE sb_sessions SET mouse_enabled=0,input_end=0,control_epoch=control_epoch+1
 WHERE id=OLD.current_session AND mouse_enabled=1 AND (OLD.worker_id IS NOT NEW.worker_id OR OLD.lease_epoch<>NEW.lease_epoch
 OR OLD.current_session IS NOT NEW.current_session OR NEW.revoked<>0 OR NEW.worker_expires<=NEW.last_seen
 OR (OLD.worker_expires<=NEW.last_seen AND (control_protocol<>'share.v1' OR NEW.heartbeat_write_token IS NULL)));
 -- Heartbeat sequences restart when a new worker lease is claimed.
 UPDATE sb_sessions SET pause_after_seq=0 WHERE id=NEW.current_session AND pause_after_seq<>0
 AND (OLD.worker_id IS NOT NEW.worker_id OR OLD.lease_epoch<>NEW.lease_epoch);
 UPDATE sb_sessions SET input_end=CASE WHEN idle_seconds>0 THEN min(NEW.worker_expires,max(created_at,last_tool_at)+idle_seconds*1000)
 ELSE NEW.worker_expires END WHERE id=NEW.current_session AND control_protocol='share.v1' AND mouse_enabled=1 AND ui_blocked=0 AND execution_paused=0 AND capture_state='active';
END;
--> statement-breakpoint
-- Both heartbeat paths renew worker_expires and last_seen together. Handling
-- expiry on that write also catches a lease that expired in the D1 queue.
CREATE TRIGGER sb_expired_heartbeat AFTER UPDATE OF last_seen ON sb_devices
 WHEN NEW.heartbeat_write_token IS NOT NULL AND OLD.current_session=NEW.current_session
 AND OLD.worker_id=NEW.worker_id AND OLD.lease_epoch=NEW.lease_epoch AND NEW.revoked=0
 AND NEW.worker_expires>OLD.worker_expires AND NEW.worker_expires>NEW.last_seen
 AND OLD.worker_expires<=max(NEW.last_seen,CAST(ROUND((julianday('now')-2440587.5)*86400000) AS INTEGER))
 AND EXISTS(SELECT 1 FROM sb_sessions WHERE id=NEW.current_session AND device_id=NEW.id AND owner_id=NEW.owner_id
   AND mode='broadcast' AND control_protocol='share.v1' AND state='active')
 BEGIN
 -- Use the same last-evidence boundary as stale-sharing.ts, even if the
 -- heartbeat wins the race with maintenance. OLD still has the previous contact.
 UPDATE sb_sessions SET state='stopped',capture_state='stopped',stop_reason='offline_timeout',stopped_at=NEW.last_seen,
   mouse_enabled=0,input_end=0,control_epoch=control_epoch+1
 WHERE id=NEW.current_session AND max(created_at,OLD.worker_expires,OLD.last_seen,
   coalesce((SELECT max(received_at,coalesce(repeat_received_at,0)) FROM sb_frames
     WHERE device_id=NEW.id AND session_id=NEW.current_session AND owner_id=NEW.owner_id),0))
   <=max(NEW.last_seen,CAST(ROUND((julianday('now')-2440587.5)*86400000) AS INTEGER))-60000;
 UPDATE sb_hardware SET usb_connected=0 WHERE device_id=NEW.id AND owner_id=NEW.owner_id
   AND EXISTS(SELECT 1 FROM sb_sessions WHERE id=NEW.current_session AND state='stopped' AND stop_reason='offline_timeout');
 UPDATE sb_devices SET current_session=NULL,worker_id=NULL,worker_expires=0,lease_epoch=lease_epoch+1
 WHERE id=NEW.id AND EXISTS(SELECT 1 FROM sb_sessions WHERE id=NEW.current_session AND state='stopped' AND stop_reason='offline_timeout');
 -- The cold path applies its UI report after renewal. Fence that sequence
 -- as well, so only a strictly newer heartbeat can reopen the input window.
 UPDATE sb_sessions SET input_end=0,execution_paused=1,pause_after_seq=max(pause_after_seq,NEW.heartbeat_seq),
   control_epoch=control_epoch+1 WHERE id=NEW.current_session AND state='active' AND mouse_enabled=1;
END;
