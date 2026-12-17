-- Slice 5: server-side idempotency ledger for safely replaying offline operations.
-- Additive only. Each deployment has its own database, so op_id is unique per school.
CREATE TABLE IF NOT EXISTS sync_ops_applied (
  op_id         TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  request_hash  TEXT NOT NULL,
  response      JSONB NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sync_ops_applied_created
  ON sync_ops_applied (created_at);
