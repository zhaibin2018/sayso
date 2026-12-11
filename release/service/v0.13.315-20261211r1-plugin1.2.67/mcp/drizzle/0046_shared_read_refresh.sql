ALTER TABLE sb_refreshes ADD COLUMN reader_count INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
DELETE FROM sb_refreshes WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (
      PARTITION BY device_id,capture_generation ORDER BY lease_epoch DESC,expires_at DESC,id
    ) AS position FROM sb_refreshes WHERE state='read_wait'
  ) WHERE position>1
);
--> statement-breakpoint
CREATE UNIQUE INDEX sb_pending_read_generation ON sb_refreshes(device_id,capture_generation) WHERE state='read_wait';
