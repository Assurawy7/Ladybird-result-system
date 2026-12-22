-- 0018_term_archive_rearchive
-- Additive archive history table. The original immutable term_archives table,
-- its unique constraint, snapshots and restore audit rows remain untouched.
-- Existing snapshots are copied once; no school_state or finance rows change.
CREATE TABLE IF NOT EXISTS term_archive_snapshots (
 id TEXT PRIMARY KEY, session_id TEXT NOT NULL, term_id TEXT NOT NULL,
 session_name TEXT NOT NULL, term_name TEXT NOT NULL, source_revision BIGINT NOT NULL,
 archived_by TEXT NOT NULL, archived_by_name TEXT NOT NULL DEFAULT '',
 archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), record_counts JSONB NOT NULL DEFAULT '{}'::jsonb,
 checksum TEXT NOT NULL, snapshot JSONB NOT NULL, storage_key TEXT,
 status TEXT NOT NULL DEFAULT 'COMPLETE' CHECK (status IN ('COMPLETE'))
);
CREATE INDEX IF NOT EXISTS idx_term_archive_snapshots_history ON term_archive_snapshots(session_id,term_id,archived_at DESC);
CREATE INDEX IF NOT EXISTS idx_term_archive_snapshots_archived_at ON term_archive_snapshots(archived_at DESC);
CREATE TABLE IF NOT EXISTS term_archive_snapshot_restores (
 snapshot_id TEXT PRIMARY KEY REFERENCES term_archive_snapshots(id),
 restored_by TEXT NOT NULL, restored_by_name TEXT NOT NULL DEFAULT '',
 restored_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), restored_revision BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_term_archive_snapshot_restores_at ON term_archive_snapshot_restores(restored_at DESC);
INSERT INTO term_archive_snapshots
(id,session_id,term_id,session_name,term_name,source_revision,archived_by,archived_by_name,archived_at,record_counts,checksum,snapshot,storage_key,status)
SELECT id,session_id,term_id,session_name,term_name,source_revision,archived_by,archived_by_name,archived_at,record_counts,checksum,snapshot,storage_key,status FROM term_archives
ON CONFLICT (id) DO NOTHING;
INSERT INTO term_archive_snapshot_restores(snapshot_id,restored_by,restored_by_name,restored_at,restored_revision)
SELECT archive_id,restored_by,restored_by_name,restored_at,restored_revision FROM term_archive_restores
ON CONFLICT(snapshot_id) DO NOTHING;
CREATE OR REPLACE FUNCTION ladybird_term_is_archived(p_session_id TEXT,p_term_id TEXT)
RETURNS BOOLEAN AS $$
 SELECT EXISTS (SELECT 1 FROM term_archive_snapshots a
 WHERE a.session_id=p_session_id AND a.term_id=p_term_id AND a.status='COMPLETE'
 AND NOT EXISTS (SELECT 1 FROM term_archive_snapshot_restores r WHERE r.snapshot_id=a.id));
$$ LANGUAGE sql STABLE;
CREATE OR REPLACE FUNCTION term_archive_snapshots_block_change() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'term_archive_snapshots is immutable: % is not allowed',TG_OP; END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS trg_term_archive_snapshots_immutable ON term_archive_snapshots;
CREATE TRIGGER trg_term_archive_snapshots_immutable BEFORE UPDATE OR DELETE ON term_archive_snapshots
FOR EACH ROW EXECUTE FUNCTION term_archive_snapshots_block_change();
