ALTER TABLE sb_released_system_search_field_proofs ADD COLUMN published INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE sb_released_system_search_field_proofs ADD COLUMN delivery_seq INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE sb_visual_delivery_clock (id INTEGER PRIMARY KEY CHECK(id=1), seq INTEGER NOT NULL);
--> statement-breakpoint
INSERT INTO sb_visual_delivery_clock SELECT 1, coalesce(max(rowid),0) FROM sb_released_system_search_field_proofs;
--> statement-breakpoint
CREATE TRIGGER sb_visual_delivery_insert AFTER INSERT ON sb_released_system_search_field_proofs
WHEN NEW.command_id='visual_read'
BEGIN
  UPDATE sb_visual_delivery_clock SET seq=seq+1 WHERE id=1;
  UPDATE sb_released_system_search_field_proofs SET delivery_seq=(SELECT seq FROM sb_visual_delivery_clock WHERE id=1)
    WHERE rowid=NEW.rowid;
END;
--> statement-breakpoint
CREATE INDEX sb_visual_delivery_latest ON sb_released_system_search_field_proofs(owner_id,device_id,command_id,delivery_seq);
