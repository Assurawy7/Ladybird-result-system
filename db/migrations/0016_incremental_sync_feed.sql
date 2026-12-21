-- Phase 4.1 incremental sync feed.
-- Additive only. Apply later as part of the approved consolidated migration batch.
-- Each school has its own database, so revisions are naturally school-scoped.
CREATE TABLE IF NOT EXISTS school_state_changes (
  revision BIGINT PRIMARY KEY CHECK (revision > 0),
  changed_keys JSONB NOT NULL CHECK (jsonb_typeof(changed_keys) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_state_changes_created_at_idx
  ON school_state_changes (created_at);
