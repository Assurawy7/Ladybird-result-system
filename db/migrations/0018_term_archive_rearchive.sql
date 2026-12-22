-- 0018_term_archive_rearchive
-- Keep every immutable archive snapshot. A restored term may be archived again
-- as a new snapshot; older snapshots and restore audit rows remain untouched.
ALTER TABLE term_archives
  DROP CONSTRAINT IF EXISTS term_archives_session_id_term_id_key;

CREATE INDEX IF NOT EXISTS idx_term_archives_term_history
  ON term_archives (session_id, term_id, archived_at DESC);
