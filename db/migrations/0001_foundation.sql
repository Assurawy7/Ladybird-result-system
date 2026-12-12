-- 0001_foundation  (ADDITIVE ONLY - creates new tables; touches no existing table or row)
-- * audit_events : tamper-resistant, append-only audit trail (UPDATE/DELETE are blocked by a trigger).
--                  Used for financial and security events. The legacy in-document auditLog is untouched.
-- * sync_ops_applied : idempotency ledger for offline operations (a replayed operation id is never applied twice).
-- * app_meta : small key/value table (schema/app version stamps).

CREATE TABLE IF NOT EXISTS audit_events (
  id          BIGSERIAL PRIMARY KEY,
  at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_id    TEXT NULL,
  actor_role  TEXT NULL,
  category    TEXT NOT NULL,
  action      TEXT NOT NULL,
  subject     TEXT NULL,
  details     JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_audit_events_at ON audit_events (at);
CREATE INDEX IF NOT EXISTS idx_audit_events_category ON audit_events (category, at);

CREATE OR REPLACE FUNCTION audit_events_block_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_events_immutable ON audit_events;
CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_block_change();

CREATE TABLE IF NOT EXISTS sync_ops_applied (
  op_id        TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  op_type      TEXT NOT NULL,
  applied_rev  BIGINT NULL,
  status       TEXT NOT NULL,
  result       JSONB NULL,
  applied_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sync_ops_user ON sync_ops_applied (user_id, applied_at);

CREATE TABLE IF NOT EXISTS app_meta (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
