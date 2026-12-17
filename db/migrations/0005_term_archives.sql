-- 0005_term_archives
-- Additive only. Stores immutable, on-demand historical snapshots separately
-- from the frequently-polled school_state JSONB document.
-- Existing state, fees, attendance and student records are not modified.

CREATE TABLE IF NOT EXISTS term_archives (
  id              TEXT PRIMARY KEY,
  session_id      TEXT NOT NULL,
  term_id         TEXT NOT NULL,
  session_name    TEXT NOT NULL,
  term_name       TEXT NOT NULL,
  source_revision BIGINT NOT NULL,
  archived_by     TEXT NOT NULL,
  archived_by_name TEXT NOT NULL DEFAULT '',
  archived_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  record_counts   JSONB NOT NULL DEFAULT '{}'::jsonb,
  checksum        TEXT NOT NULL,
  snapshot        JSONB NOT NULL,
  status          TEXT NOT NULL DEFAULT 'COMPLETE'
                  CHECK (status IN ('COMPLETE')),
  UNIQUE (session_id, term_id)
);

CREATE INDEX IF NOT EXISTS idx_term_archives_archived_at
  ON term_archives (archived_at DESC);

CREATE INDEX IF NOT EXISTS idx_term_archives_session
  ON term_archives (session_id, archived_at DESC);

-- An archive is an immutable historical record. Corrections are handled by
-- a separately audited restore/correction workflow, never by editing it.
CREATE OR REPLACE FUNCTION term_archives_block_change() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'term_archives is immutable: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_term_archives_immutable ON term_archives;
CREATE TRIGGER trg_term_archives_immutable
  BEFORE UPDATE OR DELETE ON term_archives
  FOR EACH ROW EXECUTE FUNCTION term_archives_block_change();
