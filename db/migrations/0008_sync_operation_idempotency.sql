-- Slice 5: server-side idempotency ledger for safely replaying offline operations.
-- Additive and compatible with the legacy sync_ops_applied table created by 0001_foundation.sql.
-- The foundation table has legacy NOT NULL op_type/status columns; defaults let the newer
-- state-save insert write only the idempotency fields without breaking older installations.
CREATE TABLE IF NOT EXISTS sync_ops_applied (
  op_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  request_hash TEXT,
  response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE sync_ops_applied ADD COLUMN IF NOT EXISTS request_hash TEXT;
ALTER TABLE sync_ops_applied ADD COLUMN IF NOT EXISTS response JSONB;
ALTER TABLE sync_ops_applied ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sync_ops_applied' AND column_name='op_type') THEN
    ALTER TABLE sync_ops_applied ALTER COLUMN op_type SET DEFAULT 'STATE_SAVE';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='sync_ops_applied' AND column_name='status') THEN
    ALTER TABLE sync_ops_applied ALTER COLUMN status SET DEFAULT 'APPLIED';
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_sync_ops_applied_created
  ON sync_ops_applied (created_at);
