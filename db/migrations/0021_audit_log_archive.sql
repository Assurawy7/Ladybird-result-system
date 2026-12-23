-- Additive only. Older audit-log entries are MOVED here (in the same transaction as the save) so the
-- school record stays small; nothing is discarded. Until this table exists the app trims nothing.
-- Apply only after a verified backup and explicit approval.
CREATE TABLE IF NOT EXISTS audit_log_archive (
  entry_key   TEXT PRIMARY KEY,          -- sha256 of the entry, so re-sent copies are stored once
  logged_at   TEXT NOT NULL DEFAULT '',  -- the entry's own ISO time
  entry       JSONB NOT NULL,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_log_archive_logged_at ON audit_log_archive (logged_at DESC);
